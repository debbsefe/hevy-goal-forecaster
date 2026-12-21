import type { ApiErrorBody, ErrorCode } from '../shared/api.ts';
import { PROVIDER } from '../shared/provider.ts';

// Every error the API can return, in one place: code -> HTTP status, message, and whether
// the browser should send the user back to the connect screen.
export const ERRORS: Record<ErrorCode, { status: number; reauth: boolean; message: string }> = {
  not_signed_in:        { status: 401, reauth: true,  message: `Connect your ${PROVIDER} account first.` },
  login_expired:        { status: 401, reauth: true,  message: `${PROVIDER} no longer accepts this login. Connect your account again.` },
  provider_unavailable: { status: 503, reauth: false, message: `${PROVIDER} is not responding right now. Try again in a moment.` },
  rate_limited:         { status: 503, reauth: false, message: `${PROVIDER} is getting too many requests right now. Wait a few minutes and try again.` },
  // Personal-key mode is Hevy-only (env var name, Pro requirement), so this one names Hevy directly.
  bad_api_key:          { status: 502, reauth: false, message: 'Hevy rejected the API key. Check HEVY_API_KEY in .env (the key needs Hevy Pro).' },
  not_permitted:        { status: 502, reauth: false, message: `${PROVIDER} didn't allow this app to read that. Check the app's permissions in the ${PROVIDER} developer portal.` },
  provider_error:       { status: 502, reauth: false, message: `${PROVIDER} returned an error. Try again in a moment.` },
  cross_site:           { status: 403, reauth: false, message: 'This request came from another website, so it was blocked. Open the app directly and try again.' },
  unknown_host:         { status: 421, reauth: false, message: 'Unknown host. Set APP_URL to the address you open this app at.' },
  not_found:            { status: 404, reauth: false, message: 'That page doesn’t exist.' },
  internal:             { status: 500, reauth: false, message: 'Something went wrong on our side. Try again in a moment.' },
};

export class AppError extends Error {
  readonly code: ErrorCode;
  /** Goes to the server log only. */
  readonly detail?: string;

  constructor(code: ErrorCode, { detail }: { detail?: string } = {}) {
    super(ERRORS[code].message);
    this.code = code;
    this.detail = detail;
  }

  get status() { return ERRORS[this.code].status; }
  get reauth() { return ERRORS[this.code].reauth; }

  /** What the browser gets. */
  toJSON(): ApiErrorBody { return { code: this.code, error: this.message, reauth: this.reauth }; }
}
