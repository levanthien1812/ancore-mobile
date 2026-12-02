import { z } from 'zod';

const email = z.string().trim().pipe(z.email('Enter a valid email address.'));
const password = z.string().min(8, 'Enter at least 8 characters.').max(100);
const newPassword = password.regex(/[A-Za-z]/, 'Include at least one letter.')
  .regex(/[0-9]/, 'Include at least one number.');

export const signInSchema = z.object({
  email,
  password,
});

export const emailSchema = z.object({ email });

export const signUpSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(100),
  email,
  password: newPassword,
  confirmPassword: z.string(),
}).refine((input) => input.password === input.confirmPassword, {
  path: ['confirmPassword'], message: 'Passwords do not match.',
});

export const verifyEmailSchema = z.object({
  email,
  token: z.string().trim().regex(/^\d{6}$/, 'Enter the six-digit verification code.'),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().transform((value) => {
    if (/^[a-f0-9]{64}$/.test(value)) return value;
    try {
      return new URL(value).searchParams.get('token') ?? '';
    } catch {
      return '';
    }
  }).pipe(z.string().regex(/^[a-f0-9]{64}$/, 'Enter the reset code or paste the link from your email.')),
  password: newPassword,
  confirmPassword: z.string(),
}).refine((input) => input.password === input.confirmPassword, {
  path: ['confirmPassword'], message: 'Passwords do not match.',
});

const token = z.string().min(1);

export const sessionUserSchema = z.object({
  id: z.string().min(1),
  email: z.email(),
  name: z.string().nullable(),
});

export const sessionSchema = z.object({
  accessToken: token,
  refreshToken: token,
  accessTokenExpiresAt: z.iso.datetime({ offset: true }),
  user: sessionUserSchema,
});

export const storedCredentialSchema = z.object({
  origin: z.string(),
  refreshToken: token,
});

export type SignInInput = z.infer<typeof signInSchema>;
export type Session = z.infer<typeof sessionSchema>;
