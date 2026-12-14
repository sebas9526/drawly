'use client';

import { isApiError } from '@drawly/api-client';
import { ROUTES } from '@drawly/constants';
import { Alert } from '@drawly/ui/Alert';
import { Button } from '@drawly/ui/Button';
import { Checkbox } from '@drawly/ui/Checkbox';
import { Field } from '@drawly/ui/Field';
import { Input } from '@drawly/ui/Input';
import Link from 'next/link';
import { useForm } from 'react-hook-form';

import { LEGAL_VERSION } from '@/features/legal';

import { useRegister } from '../hooks/use-auth-mutations';
import { registerFormSchema, type RegisterFormValues } from '../validators/auth-forms';

export function RegisterForm(): React.JSX.Element {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    defaultValues: { full_name: '', email: '', password: '', accept_terms: false },
  });
  const registerUser = useRegister();

  const onSubmit = handleSubmit((values) => {
    const parsed = registerFormSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (
          field === 'full_name' ||
          field === 'email' ||
          field === 'password' ||
          field === 'accept_terms'
        ) {
          setError(field, { message: issue.message });
        }
      }
      return;
    }
    const { full_name, email, password } = parsed.data;
    registerUser.mutate({ full_name, email, password, terms_version: LEGAL_VERSION });
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      <Field label="Nombre completo" htmlFor="full_name" error={errors.full_name?.message}>
        <Input
          id="full_name"
          autoComplete="name"
          placeholder="María Pérez"
          {...register('full_name')}
        />
      </Field>
      <Field label="Correo" htmlFor="email" error={errors.email?.message}>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="tucorreo@ejemplo.com"
          {...register('email')}
        />
      </Field>
      <Field
        label="Contraseña"
        htmlFor="password"
        error={errors.password?.message}
        hint="Mínimo 8 caracteres"
      >
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          {...register('password')}
        />
      </Field>

      <div className="flex flex-col gap-1">
        <Checkbox
          id="accept_terms"
          aria-invalid={errors.accept_terms ? true : undefined}
          aria-describedby={errors.accept_terms ? 'accept_terms-error' : undefined}
          label={
            <span className="text-text-secondary">
              Acepto los{' '}
              <Link href={ROUTES.TERMS} target="_blank" className="text-primary hover:underline">
                Términos y condiciones
              </Link>{' '}
              y autorizo el tratamiento de mis datos según la{' '}
              <Link href={ROUTES.PRIVACY} target="_blank" className="text-primary hover:underline">
                Política de privacidad
              </Link>
              .
            </span>
          }
          {...register('accept_terms')}
        />
        {errors.accept_terms && (
          <p id="accept_terms-error" role="alert" className="text-danger text-xs">
            {errors.accept_terms.message}
          </p>
        )}
      </div>

      {registerUser.isError && (
        <Alert tone="danger">
          {isApiError(registerUser.error) && registerUser.error.status === 409
            ? 'Ese correo ya está registrado.'
            : 'No se pudo crear la cuenta. Intenta de nuevo.'}
        </Alert>
      )}

      <Button type="submit" className="w-full" loading={registerUser.isPending}>
        Crear cuenta
      </Button>
    </form>
  );
}
