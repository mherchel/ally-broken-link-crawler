import type { Browser, Page } from 'playwright';
import type { CrawlerConfig, CrawlResult, BrokenLink, AccessibilityIssue } from './types.js';
import { checkLinks } from './link-checker.js';
import { runAccessibilityTest } from './accessibility.js';

export async function crawl(
  browser: Browser,
  config: CrawlerConfig
): Promise<CrawlResult> {
  const startUrl = new URL(config.startUrl);
  const baseOrigin = startUrl.origin;

  const visited = new Set<string>();
  const queue: string[] = [normalizeUrl(config.startUrl)];
  const referrers = new Map<string, string>(); // Track where we found each link

  const allBrokenLinks: BrokenLink[] = [];
  const allAccessibilityIssues: AccessibilityIssue[] = [];

  // Create context that ignores HTTPS errors (for self-signed certs)
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
  });
  const page = await context.newPage();

  // Create API request context for link checking
  const request = await context.request;

  let pageCount = 0;
  const maxPages = config.maxPages || Infinity;

  console.log(`Starting crawl of ${config.startUrl}`);

  while (queue.length > 0 && pageCount < maxPages) {
    const url = queue.shift()!;

    if (visited.has(url)) {
      continue;
    }

    visited.add(url);
    pageCount++;

    try {
      console.log(`[${pageCount}] Crawling: ${url}`);

      // Navigate to the page
      const response = await page.goto(url, {
        waitUntil: 'networkidle',
        timeout: 30000,
      });

      if (!response) {
        console.log(`        No response received`);
        // Record as broken internal link if we have a referrer
        if (config.checkLinks) {
          const referrer = referrers.get(url);
          if (referrer) {
            allBrokenLinks.push({
              pageUrl: referrer,
              linkUrl: url,
              elementType: 'a',
              statusCode: 0,
              errorMessage: 'No response received',
            });
          }
        }
        continue;
      }

      if (!response.ok()) {
        console.log(`        HTTP ${response.status()}`);
        // Record as broken internal link
        if (config.checkLinks) {
          const referrer = referrers.get(url);
          if (referrer) {
            allBrokenLinks.push({
              pageUrl: referrer,
              linkUrl: url,
              elementType: 'a',
              statusCode: response.status(),
              errorMessage: response.statusText() || `HTTP ${response.status()}`,
            });
          }
        }
        continue;
      }

      // Run link checking (external links + internal resources)
      let linksFound = 0;
      let brokenCount = 0;
      if (config.checkLinks) {
        const { links, brokenLinks } = await checkLinks(request, page, url, baseOrigin);
        allBrokenLinks.push(...brokenLinks);
        linksFound = links.length;
        brokenCount = brokenLinks.length;
      }

      // Run accessibility testing
      let accessibilityCount = 0;
      if (config.checkAccessibility) {
        const accessibilityIssues = await runAccessibilityTest(page, url);
        allAccessibilityIssues.push(...accessibilityIssues);
        accessibilityCount = accessibilityIssues.length;
      }

      // Build status message
      const statusParts: string[] = [];
      if (config.checkLinks) {
        statusParts.push(`${linksFound} links, ${brokenCount} broken`);
      }
      if (config.checkAccessibility) {
        statusParts.push(`${accessibilityCount} accessibility issues`);
      }
      console.log(`        ${statusParts.join(', ')}`);

      // Discover new internal links to crawl
      const internalLinks = await discoverInternalLinks(page, url, baseOrigin);
      for (const link of internalLinks) {
        const normalized = normalizeUrl(link);
        if (!visited.has(normalized) && !queue.includes(normalized)) {
          queue.push(normalized);
          referrers.set(normalized, url); // Track where we found this link
        }
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`        Error: ${errorMessage}`);
      // Record as broken internal link if we have a referrer
      if (config.checkLinks) {
        const referrer = referrers.get(url);
        if (referrer) {
          allBrokenLinks.push({
            pageUrl: referrer,
            linkUrl: url,
            elementType: 'a',
            statusCode: 0,
            errorMessage,
          });
        }
      }
    }
  }

  await context.close();

  console.log(`\nCrawl complete. Processed ${pageCount} pages.`);

  return {
    pagesProcessed: pageCount,
    brokenLinks: allBrokenLinks,
    accessibilityIssues: allAccessibilityIssues,
  };
}

async function discoverInternalLinks(
  page: Page,
  currentUrl: string,
  baseOrigin: string
): Promise<string[]> {
  const links = await page.evaluate(() => {
    const anchors = document.querySelectorAll('a[href]');
    return Array.from(anchors)
      .map((a) => a.getAttribute('href'))
      .filter((href): href is string => href !== null);
  });

  const internalLinks: string[] = [];

  for (const href of links) {
    try {
      const resolved = new URL(href, currentUrl);

      // Only crawl same-origin links
      if (resolved.origin !== baseOrigin) {
        continue;
      }

      // Skip non-HTTP protocols
      if (!resolved.protocol.startsWith('http')) {
        continue;
      }

      // Skip file extensions that aren't HTML pages
      const pathname = resolved.pathname.toLowerCase();
      if (/\.(pdf|jpg|jpeg|png|gif|svg|webp|ico|css|js|woff|woff2|ttf|eot|mp4|mp3|zip|tar|gz)$/.test(pathname)) {
        continue;
      }

      internalLinks.push(resolved.href);
    } catch {
      // Invalid URL, skip
    }
  }

  return internalLinks;
}

function normalizeUrl(url: string): string {
  try {
    const parsed = new URL(url);

    // Remove fragment
    parsed.hash = '';

    // Remove trailing slash (except for root)
    if (parsed.pathname !== '/' && parsed.pathname.endsWith('/')) {
      parsed.pathname = parsed.pathname.slice(0, -1);
    }

    return parsed.href;
  } catch {
    return url;
  }
}
