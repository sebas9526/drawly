import { describe, expect, it } from 'vitest';

import { loginFormSchema, registerFormSchema } from './auth-forms';

describe('loginFormSchema', () => {
  it('accepts an email and any non-empty password', () => {
    expect(loginFormSchema.safeParse({ email: 'ana@example.com', password: 'x' }).success).toBe(
      true,
    );
  });

  it('rejects an empty password', () => {
    expect(loginFormSchema.safeParse({ email: 'ana@example.com', password: '' }).success).toBe(
      false,
    );
  });

  it('rejects a malformed email', () => {
    expect(loginFormSchema.safeParse({ email: 'ana', password: 'secret' }).success).toBe(false);
  });
});

describe('registerFormSchema', () => {
  const VALID = {
    full_name: 'Ana Gómez',
    email: 'ana@example.com',
    password: '12345678',
    accept_terms: true,
  };

  it('requires accepting the terms and the privacy policy', () => {
    const result = registerFormSchema.safeParse({ ...VALID, accept_terms: false });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(
      'Debes aceptar los términos y la política de privacidad',
    );
  });

  it('accepts a password at the 8-character backend minimum', () => {
    expect(registerFormSchema.safeParse(VALID).success).toBe(true);
  });

  it('rejects a password shorter than 8 characters', () => {
    expect(registerFormSchema.safeParse({ ...VALID, password: '1234567' }).success).toBe(false);
  });

  it('rejects a password longer than 128 characters', () => {
    expect(registerFormSchema.safeParse({ ...VALID, password: 'a'.repeat(129) }).success).toBe(
      false,
    );
  });

  it('rejects a name longer than 150 characters', () => {
    expect(registerFormSchema.safeParse({ ...VALID, full_name: 'a'.repeat(151) }).success).toBe(
      false,
    );
  });
});
