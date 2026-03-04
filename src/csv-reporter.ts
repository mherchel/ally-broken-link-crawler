import { createObjectCsvWriter } from 'csv-writer';
import path from 'path';
import fs from 'fs';
import type { BrokenLink, AccessibilityIssue } from './types.js';

export async function writeBrokenLinksReport(
  brokenLinks: BrokenLink[],
  outputDir: string
): Promise<string> {
  ensureDirectory(outputDir);

  const timestamp = getTimestamp();
  const filePath = path.join(outputDir, `broken-links-${timestamp}.csv`);

  const csvWriter = createObjectCsvWriter({
    path: filePath,
    header: [
      { id: 'pageUrl', title: 'page_url' },
      { id: 'linkUrl', title: 'link_url' },
      { id: 'elementType', title: 'element_type' },
      { id: 'statusCode', title: 'status_code' },
      { id: 'errorMessage', title: 'error_message' },
    ],
  });

  await csvWriter.writeRecords(brokenLinks);

  return filePath;
}

export async function writeAccessibilityReport(
  issues: AccessibilityIssue[],
  outputDir: string
): Promise<string> {
  ensureDirectory(outputDir);

  const timestamp = getTimestamp();
  const filePath = path.join(outputDir, `accessibility-issues-${timestamp}.csv`);

  const csvWriter = createObjectCsvWriter({
    path: filePath,
    header: [
      { id: 'pageUrl', title: 'page_url' },
      { id: 'ruleId', title: 'rule_id' },
      { id: 'impact', title: 'impact' },
      { id: 'description', title: 'description' },
      { id: 'wcagTags', title: 'wcag_tags' },
      { id: 'elementSelector', title: 'element_selector' },
      { id: 'htmlSnippet', title: 'html_snippet' },
    ],
  });

  await csvWriter.writeRecords(issues);

  return filePath;
}

function ensureDirectory(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function getTimestamp(): string {
  const now = new Date();
  return now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
}
