import type { ImageGenerationResult } from './wire.ts';
import type { createWorkspaceStore } from './workspace-store.ts';
/** Minimal same-process image service provided by `dsh-apii-image-local`. */
export interface DshImageService {
    readonly models: readonly {
        readonly id: string;
        readonly family: 'gpt' | 'banana';
    }[];
    readonly defaultModel: string;
    /** Submit one text-to-image operation. */
    generate(input: Readonly<Record<string, unknown>>, options: {
        readonly signal: AbortSignal;
        readonly idempotencyKey: string;
    }): Promise<unknown>;
    /** Submit one reference-image editing operation. */
    edit(input: Readonly<Record<string, unknown>>, options: {
        readonly signal: AbortSignal;
        readonly idempotencyKey: string;
    }): Promise<unknown>;
}
declare module '@deepseek-ai/cordis' {
    interface Context {
        /** Optional local image plugin service used without a second credential configuration. */
        apiiImage?: DshImageService;
    }
}
type Store = ReturnType<typeof createWorkspaceStore>;
/** Submit one validated image request through the optional DSH image plugin.
 * @param value - Parsed browser request.
 * @param image - Current image service, when enabled.
 * @param store - Profile-local durable store.
 * @param signal - Browser, plugin lifetime, and request cancellation.
 * @returns The settled durable generation record or a structured refusal.
 */
export declare function generateWorkspaceImage(value: unknown, image: DshImageService | undefined, store: Store, signal: AbortSignal): Promise<ImageGenerationResult>;
/** Return a durable generated image with a browser-safe content type.
 * @param store - Profile-local durable store.
 * @param id - Requested generation ID.
 * @returns Saved media bytes or no record.
 */
export declare function readWorkspaceImage(store: Store, id: string | null): {
    readonly type: string;
    readonly bytes: Buffer;
} | undefined;
export {};
