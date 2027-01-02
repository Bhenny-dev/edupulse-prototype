/**
 * Export utility functions for generating downloadable files.
 * All exports produce client-side blob downloads (no server required).
 */

/**
 * Convert an array of objects to CSV string.
 * Handles values with commas, quotes, and newlines.
 */
export function toCSV(data, columns) {
  if (!data.length) return ''
  const headers = columns || Object.keys(data[0])
  const escape = (val) => {
    const str = val == null ? '' : String(val)
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }
  const lines = [
    headers.map(escape).join(','),
    ...data.map(row => headers.map(h => escape(row[h])).join(','))
  ]
  return lines.join('\n')
}

/**
 * Trigger a client-side file download from a string.
 */
export function downloadBlob(content, filename, mimeType = 'text/csv') {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Export data as CSV file.
 */
export function exportCSV(data, filename, columns) {
  const csv = toCSV(data, columns)
  downloadBlob(csv, filename.endsWith('.csv') ? filename : `${filename}.csv`, 'text/csv')
}

/**
 * Generate a timestamped filename.
 */
export function timestampedFilename(base, ext = 'csv') {
  const ts = new Date().toISOString().replace(/[:.]/g, '-').substring(0, 19)
  return `${base}_${ts}.${ext}`
}
