import { Link, type Href } from 'expo-router';
import { type ReactNode, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, View, type TextInputProps } from 'react-native';
import type { ZodType } from 'zod';

import { getErrorMessage } from '@/shared/api/api-error';
import { env } from '@/shared/config/env';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Screen } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';

type FieldName = 'name' | 'email' | 'password' | 'confirmPassword' | 'token';
type Values = Partial<Record<FieldName, string>>;
type AuthField = { name: FieldName; label: string; input?: TextInputProps };

export const emailField: AuthField = {
  name: 'email',
  label: 'Email',
  input: { keyboardType: 'email-address', autoComplete: 'email' },
};

export const newPasswordFields: AuthField[] = [
  { name: 'password', label: 'Password', input: { secureTextEntry: true, autoComplete: 'new-password' } },
  { name: 'confirmPassword', label: 'Confirm password', input: { secureTextEntry: true } },
];

export function AuthLink({ href, children }: { href: Href; children: ReactNode }) {
  return (
    <Link href={href} asChild>
      <Pressable accessibilityRole="link" className="min-h-11 justify-center self-start">
        <AppText className="font-semibold text-light-primary dark:text-dark-primary">{children}</AppText>
      </Pressable>
    </Link>
  );
}

type AuthFormProps<T, S> = {
  title: string;
  description?: string;
  label: string;
  fields: AuthField[];
  schema: ZodType<T>;
  defaults?: Values;
  notice?: string;
  onSubmit: (input: T) => Promise<string | void>;
  secondary?: { label: string; schema: ZodType<S>; action: (input: S) => Promise<string | void> };
  children?: ReactNode;
};

export function AuthForm<T, S>({
  title, description, label, fields, schema, defaults, notice, onSubmit, secondary, children,
}: AuthFormProps<T, S>) {
  const { control, getValues, clearErrors, setError } = useForm<Values>({ defaultValues: defaults });
  const [error, setMessage] = useState<string>();
  const [success, setSuccess] = useState<string>();
  const [busy, setBusy] = useState<'submit' | 'secondary'>();
  const inFlight = useRef(false);

  async function run<P>(kind: 'submit' | 'secondary', validator: ZodType<P>, action: (input: P) => Promise<string | void>) {
    if (inFlight.current || !env.apiOrigin) return;
    clearErrors();
    setMessage(undefined);
    setSuccess(undefined);
    const result = validator.safeParse(getValues());
    if (!result.success) {
      for (const issue of result.error.issues) {
        const name = fields.find((field) => field.name === issue.path[0])?.name;
        if (name) setError(name, { message: issue.message });
        else setMessage(issue.message);
      }
      return;
    }

    inFlight.current = true;
    setBusy(kind);
    try {
      const message = await action(result.data);
      if (message) setSuccess(message);
    } catch (cause) {
      setMessage(getErrorMessage(cause));
    } finally {
      inFlight.current = false;
      setBusy(undefined);
    }
  }

  const submit = () => run('submit', schema, onSubmit);

  return (
    <Screen>
      <View className="flex-1 justify-center gap-6">
        <View className="gap-3">
          <AppText variant="title" accessibilityRole="header">{title}</AppText>
          {description && <AppText variant="muted">{description}</AppText>}
        </View>
        <View className="gap-4">
          {fields.map(({ name, label: fieldLabel, input }, index) => (
            <Controller
              key={name}
              control={control}
              name={name}
              defaultValue={defaults?.[name] ?? ''}
              render={({ field, fieldState }) => (
                <Field
                  label={fieldLabel}
                  error={fieldState.error?.message}
                  value={field.value ?? ''}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!busy}
                  returnKeyType={index === fields.length - 1 ? 'go' : 'done'}
                  onSubmitEditing={index === fields.length - 1 ? submit : undefined}
                  {...input}
                />
              )}
            />
          ))}
          {(env.configurationError || error) && (
            <AppText variant="error" accessibilityRole="alert">{env.configurationError ?? error}</AppText>
          )}
          {!error && (success || notice) && (
            <AppText variant="muted" accessibilityLiveRegion="polite">{success ?? notice}</AppText>
          )}
          <Button label={label} busy={busy === 'submit'} disabled={!env.apiOrigin || busy === 'secondary'} onPress={submit} />
          {secondary && (
            <Button
              label={secondary.label}
              variant="secondary"
              busy={busy === 'secondary'}
              disabled={!env.apiOrigin || busy === 'submit'}
              onPress={() => run('secondary', secondary.schema, secondary.action)}
            />
          )}
        </View>
        {children && <View className="gap-1">{children}</View>}
      </View>
    </Screen>
  );
}
