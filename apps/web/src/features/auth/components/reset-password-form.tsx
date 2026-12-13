'use client';

import { isApiError } from '@drawly/api-client';
import { Alert } from '@drawly/ui/Alert';
import { Button } from '@drawly/ui/Button';
import { Field } from '@drawly/ui/Field';
import { Input } from '@drawly/ui/Input';
import { Loader } from '@drawly/ui/Loader';
import Link from 'next/link';
import { useForm } from 'react-hook-form';

import { ROUTES } from '@drawly/constants';

import { useUpdatePassword } from '../hooks/use-auth-mutations';
import { usePasswordRecovery } from '../hooks/use-password-recovery';
import { resetPasswordFormSchema, type ResetPasswordFormValues } from '../validators/auth-forms';

function updateErrorMessage(error: unknown): string {
  if (isApiError(error) && error.status === 422 && error.message.includes('different')) {
    return 'La contraseña nueva debe ser distinta de la actual.';
  }
  if (isApiError(error) && error.status === 401) {
    return 'El enlace expiró. Pide uno nuevo.';
  }
  return 'No se pudo cambiar la contraseña. Intenta de nuevo.';
}

export function ResetPasswordForm(): React.JSX.Element {
  const status = usePasswordRecovery();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    defaultValues: { password: '', confirm_password: '' },
  });
  const update = useUpdatePassword();

  const onSubmit = handleSubmit((values) => {
    const parsed = resetPasswordFormSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'password' || field === 'confirm_password') {
          setError(field, { message: issue.message });
        }
      }
      return;
    }
    update.mutate(parsed.data.password);
  });

  if (status === 'checking') return <Loader label="Validando enlace…" />;

  if (status === 'invalid') {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone="danger" title="Enlace no válido">
          El enlace para restablecer la contraseña expiró o ya se usó.
        </Alert>
        <Link
          href={ROUTES.FORGOT_PASSWORD}
          className="text-primary text-center text-sm font-medium hover:underline"
        >
          Pedir un enlace nuevo
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <Field label="Contraseña nueva" htmlFor="password" error={errors.password?.message}>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          {...register('password')}
        />
      </Field>
      <Field
        label="Confirmar contraseña"
        htmlFor="confirm_password"
        error={errors.confirm_password?.message}
      >
        <Input
          id="confirm_password"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          {...register('confirm_password')}
        />
      </Field>

      {update.isError && <Alert tone="danger">{updateErrorMessage(update.error)}</Alert>}

      <Button type="submit" className="w-full" loading={update.isPending}>
        Guardar contraseña
      </Button>
    </form>
  );
}
