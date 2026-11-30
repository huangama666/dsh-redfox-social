/** Input accepted by the platform composer's local browser and its legacy multipart editor. */

/** An approved asset supplied by native path, or as a bounded legacy payload. */
export type ComposerFile = { readonly name: string; readonly mimeType: string } & (
  | { readonly path: string }
  | { readonly buffer: Buffer }
)

/** Select the Playwright input that preserves native disk-backed video reads.
 * @param file - Host-authorized media selected for a single file input.
 * @returns Local browser path or legacy byte payload.
 */
export function composerFileInput(file: ComposerFile): string | Extract<ComposerFile, { readonly buffer: Buffer }> {
  return 'path' in file ? file.path : file
}
