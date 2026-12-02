import { z } from 'zod';

import { apiRequest } from '@/shared/api/client';

import {
  emailSchema, resetPasswordSchema, sessionSchema, sessionUserSchema,
  signUpSchema, verifyEmailSchema, type SignInInput,
} from './session-contract';

const post = (path: `/auth/${string}`, json: object) =>
  apiRequest(path, z.undefined(), { method: 'POST', json });

export const authApi = {
  signIn: (input: SignInInput) =>
    apiRequest('/auth/sign-in', sessionSchema, { method: 'POST', json: input }),
  signUp: (input: z.infer<typeof signUpSchema>) => post('/auth/sign-up', input),
  verifyEmail: (input: z.infer<typeof verifyEmailSchema>) => post('/auth/verify-email', input),
  resendVerification: (input: z.infer<typeof emailSchema>) => post('/auth/resend-verification', input),
  forgotPassword: (input: z.infer<typeof emailSchema>) => post('/auth/forgot-password', input),
  resetPassword: (input: z.infer<typeof resetPasswordSchema>) => post('/auth/reset-password', input),
  refresh: (refreshToken: string) =>
    apiRequest('/auth/refresh', sessionSchema, { method: 'POST', json: { refreshToken } }),
  signOut: (refreshToken: string) =>
    post('/auth/sign-out', { refreshToken }),
  me: (accessToken: string) => apiRequest('/me', sessionUserSchema, { accessToken }),
};
