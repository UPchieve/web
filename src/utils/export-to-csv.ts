// https://gist.github.com/changhuixu/de092ee55a9e115abba988910bd68d41#file-csv-data-service-ts

// Excel and Sheets treat a cell starting with one of these as a formula.
// Prefixing with a single quote keeps it text (OWASP CSV injection guidance).
const FORMULA_INJECTION_LEAD = /^[=+\-@\t\r]/

// Without a BOM, Excel on Windows reads the file in the system code page and
// garbles accented names.
const UTF8_BOM = '\uFEFF'

type CsvValue = string | number | boolean | Date | null | undefined
type CsvRow = Map<string, CsvValue> | Record<string, CsvValue>

export interface CsvOptions {
  guardFormulas?: boolean
  bom?: boolean
  lineEnding?: string
}

function quoteCell(text: string): string {
  const escaped = text.replace(/"/g, '""')
  return /("|,|\r|\n)/.test(escaped) ? `"${escaped}"` : escaped
}

// The formula guard skips non-string cells, so a number like -3 stays numeric.
// Admin reports leave it off and write their values unchanged.
function toCsv(
  rows: CsvRow[],
  { guardFormulas = false, bom = false, lineEnding = '\n' }: CsvOptions = {}
): string {
  const separator = ','
  let keys: string[]
  if (rows[0] instanceof Map) keys = [...rows[0].keys()]
  else keys = Object.keys(rows[0])
  const csvContent =
    keys.map((k) => quoteCell(String(k))).join(separator) +
    lineEnding +
    rows
      .map((row) => {
        return keys
          .map((k) => {
            const value = row instanceof Map ? row.get(k) : row[k]
            let cell: Exclude<CsvValue, null | undefined> =
              value === null || value === undefined ? '' : value
            if (
              guardFormulas &&
              typeof cell === 'string' &&
              FORMULA_INJECTION_LEAD.test(cell)
            )
              cell = `'${cell}`
            return quoteCell(
              cell instanceof Date ? cell.toLocaleString() : cell.toString()
            )
          })
          .join(separator)
      })
      .join(lineEnding)
  return bom ? UTF8_BOM + csvContent : csvContent
}

export default function exportToCsv(
  filename: string,
  rows: CsvRow[] | null | undefined,
  options?: CsvOptions
): void {
  if (!rows || !rows.length) {
    return
  }
  const blob = new Blob([toCsv(rows, options)], {
    type: 'text/csv;charset=utf-8;',
  })
  if (navigator.msSaveBlob) {
    // IE 10+
    navigator.msSaveBlob(blob, filename)
  } else {
    const link = document.createElement('a')
    if (link.download !== undefined) {
      // Browsers that support HTML5 download attribute
      const url = URL.createObjectURL(blob)
      link.setAttribute('href', url)
      link.setAttribute('download', filename)
      link.style.visibility = 'hidden'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    }
  }
}
