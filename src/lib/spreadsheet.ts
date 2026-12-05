const FORMULA_PREFIX_PATTERN = /^[\t\r\n ]*[=+\-@]/

/**
 * Neutralizes spreadsheet formula injection in untrusted text cells by
 * prefixing formula-trigger characters (`=`, `+`, `-`, `@`, leading tabs/CR)
 * with an apostrophe (`'`).
 */
export function sanitizeSpreadsheetValue(value: string): string {
  if (!value) return value
  if (FORMULA_PREFIX_PATTERN.test(value) || value.startsWith('\t') || value.startsWith('\r')) {
    return `'${value}`
  }
  return value
}
