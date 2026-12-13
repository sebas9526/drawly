'use client';

import Link from 'next/link';

import { ROUTES } from '@drawly/constants';

import { AuthCard, ResetPasswordForm } from '@/features/auth';

// Not wrapped in RedirectAuthenticated: the recovery link itself signs the
// user in, and they must stay here to choose the new password.
export default function ResetPasswordRoute(): React.JSX.Element {
  return (
    <AuthCard
      title="Crea una contraseña nueva"
      subtitle="Mínimo 8 caracteres"
      footer={
        <Link href={ROUTES.LOGIN} className="text-primary font-medium hover:underline">
          Volver a iniciar sesión
        </Link>
      }
    >
      <ResetPasswordForm />
    </AuthCard>
  );
}
