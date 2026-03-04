import { chromium } from 'playwright';
import { crawl } from './crawler.js';
import { writeBrokenLinksReport, writeAccessibilityReport } from './csv-reporter.js';
import type { CrawlerConfig } from './types.js';

function parseArgs(): CrawlerConfig {
  const args = process.argv.slice(2);
  let startUrl = '';
  let outputDir = './reports';
  let maxPages: number | undefined;
  let linksOnly = false;
  let accessibilityOnly = false;

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--url':
      case '-u':
        startUrl = args[++i];
        break;
      case '--output':
      case '-o':
        outputDir = args[++i];
        break;
      case '--max-pages':
      case '-m':
        maxPages = parseInt(args[++i], 10);
        break;
      case '--links-only':
      case '-l':
        linksOnly = true;
        break;
      case '--accessibility-only':
      case '-a':
        accessibilityOnly = true;
        break;
      case '--help':
      case '-h':
        printHelp();
        process.exit(0);
    }
  }

  if (!startUrl) {
    console.error('Error: --url is required');
    printHelp();
    process.exit(1);
  }

  if (linksOnly && accessibilityOnly) {
    console.error('Error: Cannot use both --links-only and --accessibility-only');
    process.exit(1);
  }

  try {
    new URL(startUrl);
  } catch {
    console.error(`Error: Invalid URL: ${startUrl}`);
    process.exit(1);
  }

  // Determine what to check
  const checkLinks = !accessibilityOnly;
  const checkAccessibility = !linksOnly;

  return { startUrl, outputDir, maxPages, checkLinks, checkAccessibility };
}

function printHelp(): void {
  console.log(`
Local Website Crawler - Broken Link & Accessibility Checker

Usage:
  npx tsx src/index.ts --url <url> [options]

Options:
  --url, -u <url>        Starting URL to crawl (required)
  --output, -o <dir>     Output directory for reports (default: ./reports)
  --max-pages, -m <n>    Maximum number of pages to crawl
  --links-only, -l       Only check for broken links (skip accessibility)
  --accessibility-only, -a  Only check accessibility (skip link checking)
  --help, -h             Show this help message

Examples:
  npx tsx src/index.ts --url http://localhost:8080
  npx tsx src/index.ts --url http://localhost:8080 --links-only
  npx tsx src/index.ts --url http://localhost:8080 --accessibility-only
  npx tsx src/index.ts --url http://localhost:8080 --output ./reports --max-pages 50
  npm run crawl -- --url http://localhost:8080
`);
}

async function main(): Promise<void> {
  const config = parseArgs();

  console.log('Launching browser...');
  const browser = await chromium.launch({ headless: true });

  try {
    const result = await crawl(browser, config);

    console.log('\nReports written to:');

    // Write reports based on what was checked
    if (config.checkLinks) {
      const brokenLinksPath = await writeBrokenLinksReport(
        result.brokenLinks,
        config.outputDir
      );
      console.log(`  - ${brokenLinksPath} (${result.brokenLinks.length} issues)`);
    }

    if (config.checkAccessibility) {
      const accessibilityPath = await writeAccessibilityReport(
        result.accessibilityIssues,
        config.outputDir
      );
      console.log(`  - ${accessibilityPath} (${result.accessibilityIssues.length} issues)`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
