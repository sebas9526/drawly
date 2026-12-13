import { describe, expect, it } from 'vitest';

import { EMPTY_PARTICIPANT_FORM, participantFormSchema } from './participant-form';

describe('participantFormSchema', () => {
  it('accepts only name and phone, leaving optional fields empty', () => {
    const values = { ...EMPTY_PARTICIPANT_FORM, full_name: 'Ana Gómez', phone: '3001234567' };

    expect(participantFormSchema.safeParse(values).success).toBe(true);
  });

  it('flags name and phone on the empty form', () => {
    const result = participantFormSchema.safeParse(EMPTY_PARTICIPANT_FORM);

    expect(result.success).toBe(false);
    if (!result.success) {
      expect([...new Set(result.error.issues.map((issue) => issue.path.join('.')))].sort()).toEqual(
        ['full_name', 'phone'],
      );
    }
  });

  it('rejects a malformed email', () => {
    const values = {
      ...EMPTY_PARTICIPANT_FORM,
      full_name: 'Ana Gómez',
      phone: '3001234567',
      email: 'ana@',
    };

    expect(participantFormSchema.safeParse(values).success).toBe(false);
  });
});
