import { describe, expect, it } from 'vitest';

import { EMPTY_RESERVE_FORM, reserveFormSchema, type ReserveFormValues } from './reserve-form';

const VALID: ReserveFormValues = {
  full_name: 'Ana Gómez',
  phone: '+57 300 123 4567',
  email: 'ana@example.com',
  document: '1020304050',
  collaborator_id: 'c0ffee00-0000-4000-8000-000000000001',
};

function errorPaths(values: ReserveFormValues): string[] {
  const result = reserveFormSchema.safeParse(values);
  if (result.success) return [];
  return [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
}

describe('reserveFormSchema', () => {
  it('accepts a complete reservation', () => {
    expect(reserveFormSchema.safeParse(VALID).success).toBe(true);
  });

  it('accepts an empty optional email and document', () => {
    expect(reserveFormSchema.safeParse({ ...VALID, email: '', document: '' }).success).toBe(true);
  });

  it('requires the seller so every reservation is attributable', () => {
    expect(errorPaths({ ...VALID, collaborator_id: '' })).toEqual(['collaborator_id']);
  });

  it('rejects a malformed email', () => {
    expect(errorPaths({ ...VALID, email: 'not-an-email' })).toEqual(['email']);
  });

  it.each(['123', 'abc-defg-hij'])('rejects the invalid phone %s', (phone) => {
    expect(errorPaths({ ...VALID, phone })).toEqual(['phone']);
  });

  it('flags every required field on the empty form', () => {
    expect(errorPaths(EMPTY_RESERVE_FORM).sort()).toEqual([
      'collaborator_id',
      'full_name',
      'phone',
    ]);
  });
});
