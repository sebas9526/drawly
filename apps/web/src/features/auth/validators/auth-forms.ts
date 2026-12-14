import { emailSchema } from '@drawly/validators';
import { z } from 'zod';

/**
 * Client-side auth validation. Supabase Auth re-validates everything; this only
 * improves UX. Password length mirrors the backend minimum (8).
 */
export const passwordSchema = z
  .string()
  .min(8, 'Mínimo 8 caracteres')
  .max(128, 'Máximo 128 caracteres');

export const loginFormSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'La contraseña es obligatoria'),
});

export const registerFormSchema = z.object({
  full_name: z.string().min(1, 'El nombre es obligatorio').max(150),
  email: emailSchema,
  password: passwordSchema,
  accept_terms: z.literal(true, {
    errorMap: () => ({ message: 'Debes aceptar los términos y la política de privacidad' }),
  }),
});

export const forgotPasswordFormSchema = z.object({
  email: emailSchema,
});

export const resetPasswordFormSchema = z
  .object({
    password: passwordSchema,
    confirm_password: z.string(),
  })
  .refine((values) => values.password === values.confirm_password, {
    message: 'Las contraseñas no coinciden',
    path: ['confirm_password'],
  });

export interface ForgotPasswordFormValues {
  email: string;
}

export interface ResetPasswordFormValues {
  password: string;
  confirm_password: string;
}

export interface LoginFormValues {
  email: string;
  password: string;
}

export interface RegisterFormValues {
  full_name: string;
  email: string;
  password: string;
  accept_terms: boolean;
}
