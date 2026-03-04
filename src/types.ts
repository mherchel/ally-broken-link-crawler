export interface CrawlerConfig {
  startUrl: string;
  outputDir: string;
  maxPages?: number;
  checkLinks: boolean;
  checkAccessibility: boolean;
}

export interface BrokenLink {
  pageUrl: string;
  linkUrl: string;
  elementType: string;
  statusCode: number;
  errorMessage: string;
}

export interface AccessibilityIssue {
  pageUrl: string;
  ruleId: string;
  impact: string;
  description: string;
  wcagTags: string;
  elementSelector: string;
  htmlSnippet: string;
}

export interface PageResult {
  url: string;
  linksFound: number;
  brokenLinks: BrokenLink[];
  accessibilityIssues: AccessibilityIssue[];
}

export interface CrawlResult {
  pagesProcessed: number;
  brokenLinks: BrokenLink[];
  accessibilityIssues: AccessibilityIssue[];
}

export interface LinkInfo {
  url: string;
  elementType: string;
}
