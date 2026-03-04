import type { Page } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import type { AccessibilityIssue } from './types.js';

export async function runAccessibilityTest(
  page: Page,
  pageUrl: string
): Promise<AccessibilityIssue[]> {
  try {
    const results = await new AxeBuilder({ page }).analyze();

    const issues: AccessibilityIssue[] = [];

    for (const violation of results.violations) {
      const wcagTags = violation.tags
        .filter((tag) => tag.startsWith('wcag'))
        .join(', ');

      for (const node of violation.nodes) {
        issues.push({
          pageUrl,
          ruleId: violation.id,
          impact: violation.impact || 'unknown',
          description: violation.help,
          wcagTags,
          elementSelector: node.target.join(' '),
          htmlSnippet: truncateHtml(node.html, 200),
        });
      }
    }

    return issues;
  } catch (error) {
    console.error(`Accessibility test failed for ${pageUrl}:`, error);
    return [];
  }
}

function truncateHtml(html: string, maxLength: number): string {
  if (html.length <= maxLength) {
    return html;
  }
  return html.substring(0, maxLength) + '...';
}
