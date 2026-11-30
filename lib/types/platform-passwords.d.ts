/** Store author-provided login passwords in DSH credentials and pass them to the designated first-party browser. */
import { type CredentialProvider } from '@deepseek-ai/dsh-credentials';
import { type PlatformAccountId } from './platform-account-contract.ts';
/** Create the password route without exposing secrets in any response.
 * @param credentials - DSH's persistent profile credential provider.
 * @param fill - Fill a unique sign-in field in the already open creator browser.
 * @returns The owner-only GET and POST handler.
 */
export declare function platformPasswordRoute(credentials: Pick<CredentialProvider, 'readRecord' | 'modifyRecord' | 'deleteRecord' | 'listRecords'>, fill: (platform: PlatformAccountId, password: string, signal: AbortSignal) => Promise<'filled' | 'loginRequired' | 'busy'>): (request: Request) => Promise<Response>;
