'use client';

import Link from 'next/link';

import { ROUTES } from '@drawly/constants';

import { AuthCard, ForgotPasswordForm, RedirectAuthenticated } from '@/features/auth';

export default function ForgotPasswordRoute(): React.JSX.Element {
  return (
    <RedirectAuthenticated>
      <AuthCard
        title="Recupera tu contraseña"
        subtitle="Te enviaremos un enlace para crear una nueva"
        footer={
          <>
            ¿La recordaste?{' '}
            <Link href={ROUTES.LOGIN} className="text-primary font-medium hover:underline">
              Iniciar sesión
            </Link>
          </>
        }
      >
        <ForgotPasswordForm />
      </AuthCard>
    </RedirectAuthenticated>
  );
}
