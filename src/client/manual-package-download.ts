/** Hand a reviewed publication archive URL to the browser's native downloader. */

/** Start a same-origin download without reading the response body into JavaScript.
 * @param url - Owner-only archive URL for the reviewed saved revision.
 * @param filename - Suggested archive file name.
 */
export function startManualPackageDownload(url: URL, filename: string): void {
  const link = document.createElement('a')
  link.href = url.href
  link.download = filename
  document.body.append(link)
  try {
    link.click()
  } finally {
    link.remove()
  }
}
