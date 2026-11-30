/** Owner-only Web paths and response types for the RedFox workbench. */
import type { Branded } from '@deepseek-ai/dsh-brand';
import type { EditorialPlatform } from './editorial-contract.ts';
import type { Category, Fields } from './types.ts';
/** Path carrying credential presence, replacement, and removal. */
export declare const SETTINGS_PATH = "/api/redfox-social.settings";
/** Path carrying one explicitly requested catalog operation. */
export declare const QUERY_PATH = "/api/redfox-social.query";
/** Path for stored queries, task checks, and local result search. */
export declare const ARCHIVE_PATH = "/api/redfox-social.archive";
/** Path for the plugin-owned workbench, account, and skill-launch data. */
export declare const WORKSPACE_PATH = "/api/redfox-social.workspace";
/** Path for image generation, image history, and durable image bytes. */
export declare const IMAGE_PATH = "/api/redfox-social.image";
/** Path for analyzing a supplied post with the active Harness model. */
export declare const BREAKDOWN_PATH = "/api/redfox-social.breakdown";
/** Path for adapting a draft to one selected publishing platform. */
export declare const ADAPT_POST_PATH = "/api/redfox-social.adapt-post";
/** Path for adapting a shared draft to multiple publishing platforms in one model turn. */
export declare const ADAPT_POSTS_PATH = "/api/redfox-social.adapt-posts";
/** Path for advisory review of a shared or platform-specific draft. */
export declare const REVIEW_POST_PATH = "/api/redfox-social.review-post";
/** Tool-free breakdown outcome suitable for display or saving as an idea. */
export type BreakdownResult = {
    readonly ok: true;
    readonly text: string;
} | {
    readonly ok: false;
    readonly reason: 'invalid' | 'modelMissing' | 'modelFailed' | 'cancelled' | 'sensitiveContent';
};
/** Shared source and the currently effective title for each selected platform. */
export interface BatchAdaptInput {
    readonly title: string;
    readonly text: string;
    readonly targets: readonly {
        readonly platform: EditorialPlatform;
        readonly title: string;
    }[];
}
/** Batch adaptations can include a subset of the requested platforms. */
export type BatchAdaptResult = {
    readonly ok: true;
    readonly versions: readonly {
        readonly platform: EditorialPlatform;
        readonly body: string;
    }[];
} | Extract<BreakdownResult, {
    ok: false;
}>;
/** A decoded body fragment that is never an adoptable platform version. */
export interface BatchAdaptPartial {
    readonly platform: EditorialPlatform;
    readonly text: string;
    readonly reset: boolean;
}
/** One normalized platform version submitted for advisory review. */
export interface EditorialReviewInput {
    readonly platform?: EditorialPlatform;
    readonly title: string;
    readonly text: string;
    readonly topics?: readonly string[];
    readonly summary?: string;
}
/** Advisory findings for exactly the requested versions and their shared comparison. */
export type BatchEditorialReviewResult = {
    readonly ok: true;
    readonly comparison: string;
    readonly versions: readonly {
        readonly platform: EditorialPlatform;
        readonly advice: string;
    }[];
} | Extract<BreakdownResult, {
    ok: false;
}>;
/** Page size for local result, task, and query listings. */
export declare const ARCHIVE_PAGE_SIZE = 30;
/** Local ID of one persisted provider request. */
export type RunId = Branded<'redfox-social.run'>;
/** ID assigned by RedFox when a task is accepted. */
export type ProviderTaskId = Branded<'redfox-social.provider-task'>;
/** Plugin-local social account record. */
export type SocialAccountId = Branded<'redfox-social.account'>;
/** Plugin-local content task record. */
export type ContentItemId = Branded<'redfox-social.content-item'>;
/** Plugin-local skill launch record. */
export type SkillLaunchId = Branded<'redfox-social.skill-launch'>;
/** Plugin-local image generation record. */
export type ImageGenerationId = Branded<'redfox-social.image-generation'>;
/** Position of a source object in one preserved query response. */
export interface ResultReference {
    readonly runId: RunId;
    readonly index: number;
}
/** Lifecycle of one provider request recorded before dispatch. */
export type RunState = 'running' | 'succeeded' | 'failed' | 'interrupted';
/** Provider task lifecycle across browser reloads and Host restarts. */
export type TaskState = 'submitting' | 'pending' | 'processing' | 'completed' | 'failed' | 'uncertain';
/** Query history row without the provider payload. */
export interface SavedRun {
    readonly id: RunId;
    readonly operationId: string;
    readonly platform: string;
    readonly category: Category;
    readonly parameters: Fields;
    readonly createdAt: number;
    readonly finishedAt?: number | undefined;
    readonly count: number;
    readonly state: RunState;
    readonly deletable: boolean;
    readonly reason?: FailureReason | undefined;
    readonly parent?: ResultReference | undefined;
}
/** Searchable observation attached to an exact response row. */
export interface SavedResult extends ResultReference {
    readonly platform: string;
    readonly category: Category;
    readonly title: string;
    readonly author?: string | undefined;
    readonly publishedAt?: string | undefined;
    readonly capturedAt: number;
}
/** Durable task identity, last observed state, and saved output. */
export interface SavedTask {
    readonly id: RunId;
    readonly providerId?: ProviderTaskId | undefined;
    readonly submitOperationId: string;
    readonly resultOperationId: string;
    readonly platform: string;
    readonly parameters: Fields;
    readonly state: TaskState;
    readonly submittedAt: number;
    readonly visibleAt?: number | undefined;
    readonly checkedAt?: number | undefined;
    readonly nextCheckAt?: number | undefined;
    readonly outputRunId?: RunId | undefined;
    readonly reason?: FailureReason | undefined;
    readonly parent?: ResultReference | undefined;
}
/** Connection state recorded without platform credentials. */
export type SocialAccountState = 'planned' | 'connected';
/** User-managed account label and public profile reference. */
export interface SocialAccount {
    readonly id: SocialAccountId;
    readonly platform: string;
    readonly displayName: string;
    readonly handle?: string | undefined;
    readonly profileUrl?: string | undefined;
    readonly state: SocialAccountState;
    readonly createdAt: number;
    readonly updatedAt: number;
}
/** Stage of one self-media content task. */
export type ContentStage = 'idea' | 'draft' | 'scheduled' | 'published';
/** Content task managed from the plugin workbench. */
export interface ContentItem {
    readonly id: ContentItemId;
    readonly title: string;
    readonly platform: string;
    readonly stage: ContentStage;
    readonly scheduledFor?: string | undefined;
    readonly createdAt: number;
    readonly updatedAt: number;
}
/** Easel-derived skill layer shown in the plugin catalog. */
export type SkillLayer = 'discover' | 'plan' | 'produce' | 'publish' | 'attribute' | 'general';
/** Static skill metadata safe to display in the browser. */
export interface SkillCatalogEntry {
    readonly name: string;
    readonly description: string;
    readonly layer: SkillLayer;
    readonly image: boolean;
}
/** Recent handoff from the plugin catalog into a DSH conversation. */
export interface SkillLaunch {
    readonly id: SkillLaunchId;
    readonly skillName: string;
    readonly input: string;
    readonly createdAt: number;
}
/** Durable status of one image request submitted from this plugin. */
export interface ImageGeneration {
    readonly id: ImageGenerationId;
    readonly prompt: string;
    readonly aspectRatio: string;
    readonly model: string;
    readonly state: 'running' | 'succeeded' | 'failed' | 'interrupted';
    readonly hasReference: boolean;
    readonly createdAt: number;
    readonly finishedAt?: number | undefined;
    readonly error?: string | undefined;
    readonly hasImage: boolean;
}
/** Data required by the workbench dashboard and account page. */
export interface SocialWorkspaceSnapshot {
    readonly accounts: readonly SocialAccount[];
    readonly content: readonly ContentItem[];
    readonly skillLaunches: readonly SkillLaunch[];
    readonly images: readonly ImageGeneration[];
}
/** Workspace reads and mutations return only persisted plugin-owned data. */
export type WorkspaceResult = {
    readonly ok: true;
    readonly view: 'snapshot';
    readonly snapshot: SocialWorkspaceSnapshot;
} | {
    readonly ok: true;
    readonly view: 'skills';
    readonly skills: readonly SkillCatalogEntry[];
} | {
    readonly ok: true;
    readonly view: 'skill';
    readonly instructions: string;
} | Failure;
/** Image submission returns its persisted record after the request settles. */
export type ImageGenerationResult = {
    readonly ok: true;
    readonly generation: ImageGeneration;
} | Failure;
/** Paginated local query or retained response. */
export type ArchiveResult = {
    readonly ok: true;
    readonly view: 'history';
    readonly runs: readonly SavedRun[];
    readonly more: boolean;
} | {
    readonly ok: true;
    readonly view: 'records';
    readonly records: readonly SavedResult[];
    readonly more: boolean;
} | {
    readonly ok: true;
    readonly view: 'tasks';
    readonly tasks: readonly SavedTask[];
    readonly more: boolean;
} | {
    readonly ok: true;
    readonly view: 'related';
    readonly runs: readonly SavedRun[];
    readonly tasks: readonly SavedTask[];
    readonly observations: readonly SavedResult[];
    readonly more: boolean;
} | {
    readonly ok: true;
    readonly view: 'run';
    readonly run: SavedRun;
    readonly body: string;
} | {
    readonly ok: true;
    readonly view: 'task';
    readonly task: SavedTask;
} | {
    readonly ok: true;
    readonly view: 'deletedHistory';
    readonly count: number;
} | Failure;
/** Credential presence without secret material. A saved key takes precedence. */
export interface KeyStatus {
    readonly source: 'saved' | 'environment' | 'none';
}
/** Expected query, credential, and transport failures. */
export type FailureReason = 'invalid' | 'missingKey' | 'storage' | 'auth' | 'forbidden' | 'balance' | 'rateLimit' | 'providerParameters' | 'provider' | 'timeout' | 'network' | 'tooLarge' | 'invalidResponse' | 'cancelled' | 'session' | 'offline' | 'notFound' | 'taskBusy' | 'taskUncertain' | 'historyBusy' | 'imageUnavailable';
/** No provider error message or credential value crosses this response. */
export interface Failure {
    readonly ok: false;
    readonly reason: FailureReason;
    readonly code?: number;
    readonly fields?: readonly string[];
}
/** The complete JSON text retains numeric platform identifiers as published. */
export type QueryResult = {
    readonly ok: true;
    readonly body: string;
    readonly runId?: RunId;
    readonly task?: SavedTask;
} | Failure;
/** Credential responses carry presence or a structured error. */
export type SettingsResult = {
    readonly ok: true;
} & KeyStatus | Failure;
