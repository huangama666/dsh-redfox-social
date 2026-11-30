import { type PlatformAccountsRequest, type PlatformAccountsResult, type PlatformPasswordAction, type PlatformPasswordResult } from '../platform-account-contract.ts';
/** Feedback for failures reaching or operating the local account service. */
export declare const platformAccountFailureLabels: {
    readonly busy: "platformAccountsBusy";
    readonly browser: "platformAccountsNeedBrowser";
    readonly navigation: "platformAccountsNavigation";
    readonly storage: "platformAccountsStorage";
    readonly invalid: "platformAccountsInvalid";
    readonly offline: "platformAccountsOffline";
    readonly session: "platformAccountsSession";
};
/** Read creator session status or submit one owner-approved browser action.
 * @param signal - Cancels the Client's wait.
 * @param action - Omit for saved status.
 * @returns Sanitized platform account status or a safe failure.
 */
export declare function requestPlatformAccounts(signal: AbortSignal, action?: PlatformAccountsRequest): Promise<PlatformAccountsResult>;
/** Read or change saved password presence without fetching any password value.
 * @param signal - Cancels the active password request.
 * @param action - Explicit save, fill, or remove operation.
 * @returns The platforms with saved passwords or a public error reason.
 */
export declare function requestPlatformPasswords(signal: AbortSignal, action?: PlatformPasswordAction): Promise<PlatformPasswordResult>;
