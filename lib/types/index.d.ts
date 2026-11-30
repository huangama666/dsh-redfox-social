import type { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
/** Cordis plugin ID. */
export declare const name = "redfox-social";
/** Host services used for owner access and secret storage. */
export declare const inject: string[];
/** Upstream request deadline and maximum provider response size. */
export interface Config {
    /** Allow writes and form preparation in signed-in creator browsers. */
    automaticPublishing?: boolean;
    /** Deadline for one provider request including body consumption. */
    timeoutMs: number;
    /** Deadline for one multi-platform writing turn. */
    writingBatchTimeoutMs: number;
    /** Allow public trend sources to load when the owner opens the workbench. */
    publicTrendsEnabled: boolean;
    /** Bound one connection and response read from a public ranking source. */
    publicTrendTimeoutMs: number;
    /** Reuse a public ranking without fetching on page open for this long. */
    publicTrendCacheMs: number;
    /** Keep a previously read ranking available through provider outages. */
    publicTrendStaleMs: number;
    /** Time allowed for a creator site to process an uploaded video. */
    creatorUploadTimeoutMs: number;
    /** Maximum provider JSON body size in UTF-8 bytes. */
    maxResponseBytes: number;
    /** Earliest automatic check and base delay between task checks. */
    taskPollIntervalMs: number;
    /** Upper bound on automatic retry delay. */
    taskPollMaxDelayMs: number;
    /** Maximum automatic checks for one accepted provider task. */
    taskPollMaxChecks: number;
}
/** Deployment controls validated by the Loader. */
export declare const Config: z<Schemastery.ObjectS<NoInfer<{
    automaticPublishing: z<boolean, boolean, "defined">;
    timeoutMs: z<number, number, "defined">;
    writingBatchTimeoutMs: z<number, number, "defined">;
    publicTrendsEnabled: z<boolean, boolean, "defined">;
    publicTrendTimeoutMs: z<number, number, "defined">;
    publicTrendCacheMs: z<number, number, "defined">;
    publicTrendStaleMs: z<number, number, "defined">;
    creatorUploadTimeoutMs: z<number, number, "defined">;
    maxResponseBytes: z<number, number, "defined">;
    taskPollIntervalMs: z<number, number, "defined">;
    taskPollMaxDelayMs: z<number, number, "defined">;
    taskPollMaxChecks: z<number, number, "defined">;
}>>, Schemastery.ObjectT<NoInfer<{
    automaticPublishing: z<boolean, boolean, "defined">;
    timeoutMs: z<number, number, "defined">;
    writingBatchTimeoutMs: z<number, number, "defined">;
    publicTrendsEnabled: z<boolean, boolean, "defined">;
    publicTrendTimeoutMs: z<number, number, "defined">;
    publicTrendCacheMs: z<number, number, "defined">;
    publicTrendStaleMs: z<number, number, "defined">;
    creatorUploadTimeoutMs: z<number, number, "defined">;
    maxResponseBytes: z<number, number, "defined">;
    taskPollIntervalMs: z<number, number, "defined">;
    taskPollMaxDelayMs: z<number, number, "defined">;
    taskPollMaxChecks: z<number, number, "defined">;
}>>, "plain">;
/** Mount owner-only routes for querying, history, task checks, and credential management.
 * @param ctx - Cordis Host realm that owns route registration and saved credentials.
 * @param config - Validated upstream bounds.
 */
export declare function apply(ctx: Context, config: Config): void;
