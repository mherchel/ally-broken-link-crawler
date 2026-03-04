import type { Page, APIRequestContext } from 'playwright';
import type { BrokenLink, LinkInfo } from './types.js';

export async function extractLinks(page: Page, pageUrl: string): Promise<LinkInfo[]> {
  const links = await page.evaluate(() => {
    const result: { url: string; elementType: string }[] = [];

    // Extract <a> links
    document.querySelectorAll('a[href]').forEach((el) => {
      const href = el.getAttribute('href');
      if (href) {
        result.push({ url: href, elementType: 'a' });
      }
    });

    // Extract <img> sources
    document.querySelectorAll('img[src]').forEach((el) => {
      const src = el.getAttribute('src');
      if (src) {
        result.push({ url: src, elementType: 'img' });
      }
    });

    // Extract <script> sources
    document.querySelectorAll('script[src]').forEach((el) => {
      const src = el.getAttribute('src');
      if (src) {
        result.push({ url: src, elementType: 'script' });
      }
    });

    // Extract <link> hrefs (stylesheets, etc.)
    document.querySelectorAll('link[href]').forEach((el) => {
      const href = el.getAttribute('href');
      if (href) {
        result.push({ url: href, elementType: 'link' });
      }
    });

    return result;
  });

  // Resolve relative URLs
  return links.map((link) => ({
    url: resolveUrl(link.url, pageUrl),
    elementType: link.elementType,
  }));
}

function resolveUrl(href: string, baseUrl: string): string {
  try {
    return new URL(href, baseUrl).href;
  } catch {
    return href;
  }
}

export async function checkLink(
  request: APIRequestContext,
  linkInfo: LinkInfo,
  pageUrl: string,
  baseOrigin: string
): Promise<BrokenLink | null> {
  const { url, elementType } = linkInfo;

  // Skip javascript:, mailto:, tel:, data:, and fragment-only URLs
  if (/^(javascript:|mailto:|tel:|data:|#)/.test(url)) {
    return null;
  }

  // Skip internal <a> links - we'll detect broken pages via navigation
  try {
    const parsedUrl = new URL(url);
    const isInternal = parsedUrl.origin === baseOrigin;
    if (isInternal && elementType === 'a') {
      return null;
    }
  } catch {
    // Invalid URL
    return {
      pageUrl,
      linkUrl: url,
      elementType,
      statusCode: 0,
      errorMessage: 'Invalid URL',
    };
  }

  try {
    // Use HEAD request for efficiency
    const response = await request.head(url, {
      timeout: 10000,
      failOnStatusCode: false,
    });

    if (!response.ok()) {
      // Some servers don't support HEAD, try GET
      if (response.status() === 405) {
        const getResponse = await request.get(url, {
          timeout: 10000,
          failOnStatusCode: false,
        });

        if (!getResponse.ok()) {
          return {
            pageUrl,
            linkUrl: url,
            elementType,
            statusCode: getResponse.status(),
            errorMessage: getResponse.statusText() || `HTTP ${getResponse.status()}`,
          };
        }
        return null;
      }

      return {
        pageUrl,
        linkUrl: url,
        elementType,
        statusCode: response.status(),
        errorMessage: response.statusText() || `HTTP ${response.status()}`,
      };
    }

    return null;
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : 'Unknown error';

    return {
      pageUrl,
      linkUrl: url,
      elementType,
      statusCode: 0,
      errorMessage,
    };
  }
}

export async function checkLinks(
  request: APIRequestContext,
  page: Page,
  pageUrl: string,
  baseOrigin: string
): Promise<{ links: LinkInfo[]; brokenLinks: BrokenLink[] }> {
  const links = await extractLinks(page, pageUrl);
  const brokenLinks: BrokenLink[] = [];

  // Filter to only links we need to check (external links + internal resources)
  const linksToCheck = links.filter((link) => {
    if (/^(javascript:|mailto:|tel:|data:|#)/.test(link.url)) {
      return false;
    }
    try {
      const parsedUrl = new URL(link.url);
      const isInternal = parsedUrl.origin === baseOrigin;
      // Skip internal <a> links (we detect those via navigation)
      if (isInternal && link.elementType === 'a') {
        return false;
      }
      return true;
    } catch {
      return true; // Check invalid URLs to report them
    }
  });

  // Check links sequentially to avoid overwhelming the server
  for (const link of linksToCheck) {
    const result = await checkLink(request, link, pageUrl, baseOrigin);
    if (result) {
      brokenLinks.push(result);
    }
  }

  return { links, brokenLinks };
}
