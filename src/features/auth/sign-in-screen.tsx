import { router, useLocalSearchParams } from 'expo-router';

import { ApiError } from '@/shared/api/api-error';

import { AuthForm, AuthLink, emailField } from './auth-form';
import { signInSchema } from './session-contract';
import { useSessionStore } from './session-store';

export function SignInScreen() {
  const signIn = useSessionStore((store) => store.signIn);
  const { email, status } = useLocalSearchParams<{ email?: string; status?: string }>();
  const notice = status === 'verified'
    ? 'Email verified. You can sign in now.'
    : status === 'reset' ? 'Password updated. Sign in with your new password.'
      : status === 'email-changed' ? 'Email updated. Sign in and verify your new email address.' : undefined;

  return (
    <AuthForm
      title="Ancore"
      description="Sign in with your Ancore account."
      label="Sign in"
      fields={[
        emailField,
        { name: 'password', label: 'Password', input: { secureTextEntry: true, autoComplete: 'current-password' } },
      ]}
      defaults={{ email: typeof email === 'string' ? email : '' }}
      notice={notice}
      schema={signInSchema}
      onSubmit={async (input) => {
        try {
          await signIn(input);
        } catch (error) {
          if (error instanceof ApiError && error.code === 'EMAIL_NOT_VERIFIED') {
            router.push({ pathname: '/verify-email', params: { email: input.email } });
            return;
          }
          throw error;
        }
      }}>
      <AuthLink href="/forgot-password">Forgot password?</AuthLink>
      <AuthLink href="/sign-up">Create an account</AuthLink>
      <AuthLink href="/verify-email">Verify your email</AuthLink>
    </AuthForm>
  );
}
