import { z } from 'zod';

export const MOBILE_API_PATH = '/api/mobile/v1';

const apiBasePaths = new Set(['/', '/api', '/api/', MOBILE_API_PATH, `${MOBILE_API_PATH}/`]);

const missingOriginMessage = __DEV__
  ? 'Set EXPO_PUBLIC_API_ORIGIN to the backend origin, for example http://localhost:3000.'
  : 'Set EXPO_PUBLIC_API_ORIGIN to the HTTPS origin of the Ancore backend.';

const apiOriginSchema = z
  .string({ error: missingOriginMessage })
  .trim()
  .pipe(z.url({ error: missingOriginMessage }))
  .transform((value, ctx) => {
    const url = new URL(value);
    const validProtocol = url.protocol === 'https:' || (__DEV__ && url.protocol === 'http:');

    if (!validProtocol) {
      ctx.addIssue({ code: 'custom', message: missingOriginMessage });
      return z.NEVER;
    }

    if (url.username || url.password || !apiBasePaths.has(url.pathname) || url.search || url.hash) {
      ctx.addIssue({
        code: 'custom',
        message: 'Set EXPO_PUBLIC_API_ORIGIN to the backend origin. Remove endpoint paths, query strings, and credentials.',
      });
      return z.NEVER;
    }

    return url.origin;
  });

const apiOrigin = apiOriginSchema.safeParse(process.env.EXPO_PUBLIC_API_ORIGIN);

export const env = {
  apiOrigin: apiOrigin.success ? apiOrigin.data : null,
  configurationError: apiOrigin.success
    ? null
    : (apiOrigin.error.issues[0]?.message ?? missingOriginMessage),
};
