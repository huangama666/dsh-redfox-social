/** Hand a reviewed publication archive URL to the browser's native downloader. */
/** Start a same-origin download without reading the response body into JavaScript.
 * @param url - Owner-only archive URL for the reviewed saved revision.
 * @param filename - Suggested archive file name.
 */
export declare function startManualPackageDownload(url: URL, filename: string): void;
