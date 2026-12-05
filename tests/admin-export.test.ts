import { describe, expect, it } from 'vitest'
import { sanitizeSpreadsheetValue } from '@/lib/admin-export'

describe('sanitizeSpreadsheetValue (LOW formula injection protection)', () => {
  it('neutralizes formula trigger prefixes with a leading apostrophe', () => {
    expect(sanitizeSpreadsheetValue('=HYPERLINK("https://evil.example")')).toBe('\'=HYPERLINK("https://evil.example")')
    expect(sanitizeSpreadsheetValue('+1+1')).toBe('\'+1+1')
    expect(sanitizeSpreadsheetValue('-2+3')).toBe('\'-2+3')
    expect(sanitizeSpreadsheetValue('@SUM(A1:A2)')).toBe('\'@SUM(A1:A2)')
    expect(sanitizeSpreadsheetValue('\t=cmd|calc')).toBe('\'\t=cmd|calc')
    expect(sanitizeSpreadsheetValue('  =1+1')).toBe('\'  =1+1')
  })

  it('keeps normal text and empty strings unchanged', () => {
    expect(sanitizeSpreadsheetValue('')).toBe('')
    expect(sanitizeSpreadsheetValue('Lampu jalan mati di Blok C2')).toBe('Lampu jalan mati di Blok C2')
    expect(sanitizeSpreadsheetValue('RT 003 / RW 008')).toBe('RT 003 / RW 008')
  })
})
