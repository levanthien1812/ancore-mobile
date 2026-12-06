export type ApiErrorKind = 'configuration' | 'network' | 'timeout' | 'http' | 'invalid-response';
export type CreditDetails = { required: number; remaining: number; resetAt: string };

export class ApiError extends Error {
  constructor(
    public readonly kind: ApiErrorKind,
    message: string,
    public readonly status?: number,
    public readonly code?: string,
    public readonly creditDetails?: CreditDetails,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function httpError(status: number, code?: string, serverMessage?: string, creditDetails?: CreditDetails) {
  const codes: Record<string, string> = {
    INVALID_CREDENTIALS: 'The email or password is incorrect.',
    EMAIL_NOT_VERIFIED: 'Verify your email to sign in.',
    ACCOUNT_EXISTS: 'An account already exists for this email. Sign in or verify your email.',
    ACCOUNT_NOT_FOUND: 'This account is no longer available.',
    ACCOUNT_PASSWORD_INCORRECT: 'Your current password is incorrect.',
    ACCOUNT_CHANGED: 'Your account changed. Reload the page and try again.',
    INVALID_VERIFICATION_CODE: 'This verification code is invalid or expired.',
    INVALID_RESET_CODE: 'This reset code is invalid or expired. Request a new one.',
    INVALID_SESSION: 'Your session has expired. Sign in again.',
    WORD_CONFLICT: 'This word or phrase could not be saved because it already exists.',
    WORD_NOT_FOUND: 'This word is no longer available.',
    REVIEW_SESSION_NOT_FOUND: 'This review session is no longer available.',
    REVIEW_WORD_UNAVAILABLE: 'This word was removed or is no longer due. You can skip it and continue.',
    REVIEW_SETTINGS_MISSING: 'Your review settings could not be loaded.',
    QUIZ_NOT_FOUND: 'This quiz is no longer available.',
    QUIZ_NO_QUESTIONS: 'A quiz could not be made from these words. Try another selection.',
    QUIZ_SETTINGS_MISSING: 'Your quiz settings could not be loaded.',
    QUIZ_ANSWER_UNAVAILABLE: 'This answer is no longer available. Reload the quiz to continue.',
    DASHBOARD_SETTINGS_MISSING: 'Your learning settings could not be loaded.',
    DASHBOARD_DAILY_WORD_QUOTA: 'Your daily or monthly AI request limit has been reached.',
    DASHBOARD_DAILY_WORD_UNAVAILABLE: 'Word of the Day is unavailable right now.',
    NO_MEANINGS_GENERATED: 'No meanings were generated. Check the spelling or your AI request quota.',
    INVALID_DICTIONARY_CONTENT: 'Copy a Cambridge Dictionary entry with its word and definition, then try again.',
    DICTIONARY_UNAVAILABLE: 'Free Dictionary API is unavailable right now.',
    TALK_QUOTA_REACHED: 'Your daily or monthly AI request limit has been reached.',
    TALK_REPLY_FAILED: 'The tutor could not reply. Try regenerating the response.',
    TALK_TRANSCRIPTION_FAILED: 'Transcription failed. Retry the recording or switch to text.',
    TALK_NO_SPEECH: 'No speech was detected. Record your message again.',
    TALK_INVALID_AUDIO: 'The transcription service could not accept this audio file. Record a new message.',
    TALK_AUDIO_TOO_LARGE: 'This recording is too large. Try a shorter message.',
    TALK_SESSION_NOT_FOUND: 'This conversation is no longer available.',
    TALK_SESSION_CHANGED: 'This conversation changed elsewhere. Open the latest version in Talk History.',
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

  const message = (code?.startsWith('AI_') ? serverMessage : undefined) ??
    (code && Object.hasOwn(codes, code) ? codes[code] : undefined) ??
    messages[status] ?? 'The server could not complete the request.';
  return new ApiError('http', message, status, code, creditDetails);
}

export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Try again.') {
  return error instanceof ApiError ? error.message : fallback;
}
