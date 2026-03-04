# Local Website Crawler

A Node.js CLI tool that crawls websites to detect broken links and accessibility issues. Outputs results to CSV files.

## Features

- Crawls all internal pages starting from a given URL
- Detects broken links (4xx, 5xx, connection errors)
- Runs Axe-core accessibility testing on each page
- Outputs results to timestamped CSV files
- Handles self-signed SSL certificates (for local dev environments)

## Installation

```bash
npm install
npx playwright install chromium
```

## Usage

```bash
npx tsx src/index.ts --url <starting-url> [options]
```

### Options

| Option | Short | Description | Default |
|--------|-------|-------------|---------|
| `--url` | `-u` | Starting URL to crawl (required) | - |
| `--output` | `-o` | Output directory for CSV reports | `./reports` |
| `--max-pages` | `-m` | Maximum number of pages to crawl | unlimited |
| `--links-only` | `-l` | Only check for broken links (skip accessibility) | - |
| `--accessibility-only` | `-a` | Only check accessibility (skip link checking) | - |
| `--help` | `-h` | Show help message | - |

### Examples

```bash
# Crawl a local Drupal site (runs both checks)
npx tsx src/index.ts --url http://localhost:8080

# Only check for broken links
npx tsx src/index.ts --url http://localhost:8080 --links-only

# Only check accessibility
npx tsx src/index.ts --url http://localhost:8080 --accessibility-only

# Crawl with a page limit
npx tsx src/index.ts --url https://example.com --max-pages 50

# Specify output directory
npx tsx src/index.ts --url https://example.com --output ./my-reports

# Using npm script
npm run crawl -- --url http://localhost:8080
```

## Output

The crawler generates two CSV files in the output directory:

### broken-links-{timestamp}.csv

| Column | Description |
|--------|-------------|
| page_url | Page where the broken link was found |
| link_url | The broken link URL |
| element_type | HTML element type (a, img, script, link) |
| status_code | HTTP status code (0 for connection errors) |
| error_message | Error description |

### accessibility-issues-{timestamp}.csv

| Column | Description |
|--------|-------------|
| page_url | Page where the issue was found |
| rule_id | Axe-core rule identifier |
| impact | Severity (minor, moderate, serious, critical) |
| description | Human-readable description |
| wcag_tags | Related WCAG criteria |
| element_selector | CSS selector for the element |
| html_snippet | HTML snippet of the affected element |

## Console Output

```
Starting crawl of http://localhost:8080
[1] Crawling: http://localhost:8080/
        Found 45 links, 0 broken, 2 accessibility issues
[2] Crawling: http://localhost:8080/about
        Found 32 links, 1 broken, 0 accessibility issues
...
Crawl complete. Processed 25 pages.

Reports written to:
  - ./reports/broken-links-2024-01-15T10-30-00.csv (3 issues)
  - ./reports/accessibility-issues-2024-01-15T10-30-00.csv (12 issues)
```
