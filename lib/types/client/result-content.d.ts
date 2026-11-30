/** Recognize RedFox media URLs and body fields for inline presentation. */
/** A provider body kept in its original HTML or plain-text form. */
export interface ResultArticleBody {
    readonly source: string;
    readonly html: boolean;
}
/** Inline media, readable text, and a source link for one result. */
export interface ResultContent {
    readonly cover?: string;
    readonly avatar?: string;
    readonly images: readonly string[];
    readonly videos: readonly string[];
    readonly body?: ResultArticleBody;
    readonly original?: string;
}
/** Resolve provider media from known public CDNs, upgrading a legacy HTTP URL without changing its signature.
 * @param value - A URL returned in a provider media field or an article image.
 * @returns An HTTPS URL for inline media, or undefined for other locations.
 */
export declare function publicMediaUrl(value: string): string | undefined;
/** Extract presentation fields without fetching resources or interpreting remote markup.
 * @param record - JSON object for one selected result.
 * @param includeBody - Whether the operation returns body content or a transcript.
 * @returns The record's presentation data, when it has media or text to render.
 */
export declare function describeContent(record: Readonly<Record<string, unknown>>, includeBody: boolean): ResultContent | undefined;
