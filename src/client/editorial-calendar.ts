/** Format a local civil date without UTC conversion.
 * @param date - Date whose local calendar fields should be preserved.
 * @returns Date string accepted by a native date input.
 */
function localDay(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Convert an ISO timestamp to the user's local time for native editing.
 * @param timestamp - Stored UTC timestamp.
 * @returns Local date and time formatted for a datetime-local input.
 */
export function localDateTime(timestamp: string): string {
  const date = new Date(timestamp)
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${localDay(date)}T${hours}:${minutes}`
}
