export type ApiErrorKind = 'configuration' | 'network' | 'timeout' | 'http' | 'invalid-response';

export class ApiError extends Error {
  constructor(
    public readonly kind: ApiErrorKind,
    message: string,
    public readonly status?: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function httpError(status: number, code?: string) {
  const codes: Record<string, string> = {
    INVALID_CREDENTIALS: 'The email or password is incorrect.',
    EMAIL_NOT_VERIFIED: 'Verify your email to sign in.',
    ACCOUNT_EXISTS: 'An account already exists for this email. Sign in or verify your email.',
    INVALID_VERIFICATION_CODE: 'This verification code is invalid or expired.',
    INVALID_RESET_CODE: 'This reset code is invalid or expired. Request a new one.',
    INVALID_SESSION: 'Your session has expired. Sign in again.',
    WORD_CONFLICT: 'This word or phrase could not be saved because it already exists.',
    WORD_NOT_FOUND: 'This word is no longer available.',
    REVIEW_SESSION_NOT_FOUND: 'This review session is no longer available.',
    REVIEW_WORD_UNAVAILABLE: 'This word was removed or is no longer due. You can skip it and continue.',
    REVIEW_SETTINGS_MISSING: 'Your review settings could not be loaded.',
    NO_MEANINGS_GENERATED: 'No meanings were generated. Check the spelling or your AI request quota.',
    INVALID_DICTIONARY_CONTENT: 'Copy a Cambridge Dictionary entry with its word and definition, then try again.',
  };
  const messages: Record<number, string> = {
    400: 'Check the information you entered and try again.',
    401: 'Your credentials are invalid or your session has expired.',
    403: 'You do not have access to this operation.',
    404: 'This service or resource is unavailable.',
    409: 'This information conflicts with a recent change. Try again.',
    422: 'Check the information you entered and try again.',
    429: 'Too many requests. Try again in a moment.',
  };

  const message = (code && Object.hasOwn(codes, code) ? codes[code] : undefined) ??
    messages[status] ?? 'The server could not complete the request.';
  return new ApiError('http', message, status, code);
}

export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Try again.') {
  return error instanceof ApiError ? error.message : fallback;
}
