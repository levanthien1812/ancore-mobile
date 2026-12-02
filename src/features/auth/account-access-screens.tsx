import { router, useLocalSearchParams } from 'expo-router';

import { authApi } from './auth-api';
import { AuthForm, AuthLink, emailField, newPasswordFields } from './auth-form';
import { emailSchema, resetPasswordSchema, signUpSchema, verifyEmailSchema } from './session-contract';

export function SignUpScreen() {
  return (
    <AuthForm
      title="Create an account"
      label="Create account"
      fields={[
        { name: 'name', label: 'Name', input: { autoCapitalize: 'words', autoComplete: 'name' } },
        emailField,
        ...newPasswordFields,
      ]}
      schema={signUpSchema}
      onSubmit={async (input) => {
        await authApi.signUp(input);
        router.replace({ pathname: '/verify-email', params: { email: input.email } });
      }}>
      <AuthLink href="/sign-in">Sign in</AuthLink>
      <AuthLink href="/verify-email">Verify an existing account</AuthLink>
    </AuthForm>
  );
}

export function VerifyEmailScreen() {
  const { email } = useLocalSearchParams<{ email?: string }>();

  return (
    <AuthForm
      title="Verify your email"
      description="Enter the six-digit code sent to your email."
      label="Verify email"
      fields={[emailField, { name: 'token', label: 'Verification code', input: {
        keyboardType: 'number-pad', autoComplete: 'one-time-code', maxLength: 6,
      } }]}
      defaults={{ email: typeof email === 'string' ? email : '' }}
      schema={verifyEmailSchema}
      onSubmit={async (input) => {
        await authApi.verifyEmail(input);
        router.replace({ pathname: '/sign-in', params: { email: input.email, status: 'verified' } });
      }}
      secondary={{
        label: 'Send a new code',
        schema: emailSchema,
        action: async (input) => {
          await authApi.resendVerification(input);
          return 'If this account needs verification, a new code will arrive by email.';
        },
      }}>
      <AuthLink href="/sign-in">Back to sign in</AuthLink>
    </AuthForm>
  );
}

export function ForgotPasswordScreen() {
  return (
    <AuthForm
      title="Forgot password"
      description="Enter your account email to request a reset code."
      label="Send reset email"
      fields={[emailField]}
      schema={emailSchema}
      onSubmit={async (input) => {
        await authApi.forgotPassword(input);
        return 'If an account matches this email, you’ll receive a reset link and code.';
      }}>
      <AuthLink href="/reset-password">I have a reset code</AuthLink>
      <AuthLink href="/sign-in">Back to sign in</AuthLink>
    </AuthForm>
  );
}

export function ResetPasswordScreen() {
  const { token } = useLocalSearchParams<{ token?: string }>();

  return (
    <AuthForm
      title="Reset password"
      description="Enter the reset code or paste the link from your email."
      label="Reset password"
      fields={[{ name: 'token', label: 'Reset code or link' }, ...newPasswordFields]}
      defaults={{ token: typeof token === 'string' ? token : '' }}
      schema={resetPasswordSchema}
      onSubmit={async (input) => {
        await authApi.resetPassword(input);
        router.replace({ pathname: '/sign-in', params: { status: 'reset' } });
      }}>
      <AuthLink href="/forgot-password">Request a new code</AuthLink>
      <AuthLink href="/sign-in">Back to sign in</AuthLink>
    </AuthForm>
  );
}
