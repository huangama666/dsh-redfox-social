/** Native Douyin verification prompts that require the browser owner's interaction. */
import type { Page } from 'playwright-core';
import type { DouyinVerificationAction, DouyinVerificationPrompt } from './platform-account-contract.ts';
/** Detect an official verification dialog without inspecting its inputs.
 * @param page - Visible official creator tab.
 * @returns Whether Douyin is waiting for the user to complete account verification.
 */
export declare function hasDouyinVerification(page: Page): Promise<boolean>;
/** Read capabilities of the native SMS dialog without reading any code or phone number.
 * @param page - The tab already waiting after the approved post click.
 * @param id - Ephemeral identity generated for this particular verification.
 * @returns Supported controls, if the original tab still has an SMS dialog.
 */
export declare function readDouyinSmsPrompt(page: Page, id: string): Promise<DouyinVerificationPrompt | undefined>;
/** Operate only the currently visible SMS controls on the original Douyin tab.
 * @param page - Tab already waiting for verification after the owner-confirmed post click.
 * @param action - Explicit request to send or enter an owner-provided one-time code.
 * @param timeout - Maximum time to wait for each known native control.
 * @param active - Checks the current challenge and request lifetimes.
 * @returns Whether the selected native control was clicked.
 */
export declare function actOnDouyinSms(page: Page, action: DouyinVerificationAction, timeout: number, active: () => boolean): Promise<boolean>;
