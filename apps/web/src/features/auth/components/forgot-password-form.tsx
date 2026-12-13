'use client';

import { getApiErrorMessage, isApiError } from '@drawly/api-client';
import { Alert } from '@drawly/ui/Alert';
import { Button } from '@drawly/ui/Button';
import { Field } from '@drawly/ui/Field';
import { Input } from '@drawly/ui/Input';
import { useForm } from 'react-hook-form';

import { useRequestPasswordReset } from '../hooks/use-auth-mutations';
import { forgotPasswordFormSchema, type ForgotPasswordFormValues } from '../validators/auth-forms';

export function ForgotPasswordForm(): React.JSX.Element {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({ defaultValues: { email: '' } });
  const request = useRequestPasswordReset();

  const onSubmit = handleSubmit((values) => {
    const parsed = forgotPasswordFormSchema.safeParse(values);
    if (!parsed.success) {
      setError('email', { message: parsed.error.issues[0]?.message ?? 'Correo inválido' });
      return;
    }
    request.mutate(parsed.data.email);
  });

  if (request.isSuccess) {
    return (
      <Alert tone="success" title="Revisa tu correo">
        Si el correo está registrado, te enviamos un enlace para crear una contraseña nueva.
      </Alert>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <Field label="Correo" htmlFor="email" error={errors.email?.message}>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="tucorreo@ejemplo.com"
          {...register('email')}
        />
      </Field>

      {request.isError && (
        <Alert tone="danger">
          {isApiError(request.error) && request.error.status === 429
            ? 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.'
            : getApiErrorMessage(request.error, 'No se pudo enviar el enlace. Intenta de nuevo.')}
        </Alert>
      )}

      <Button type="submit" className="w-full" loading={request.isPending}>
        Enviar enlace
      </Button>
    </form>
  );
}
