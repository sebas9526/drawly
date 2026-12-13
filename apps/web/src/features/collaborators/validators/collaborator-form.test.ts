import { describe, expect, it } from 'vitest';

import {
  COLLABORATOR_COLORS,
  collaboratorFormSchema,
  type CollaboratorFormValues,
} from './collaborator-form';

const VALID: CollaboratorFormValues = {
  raffle_ids: ['c0ffee00-0000-4000-8000-000000000001'],
  name: 'Carlos',
  phone: '',
  email: '',
  color: '#5B3FDB',
  notes: '',
  is_active: true,
};

function errorPaths(values: CollaboratorFormValues): string[] {
  const result = collaboratorFormSchema.safeParse(values);
  if (result.success) return [];
  return [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
}

describe('collaboratorFormSchema', () => {
  it('accepts a collaborator with empty optional contact fields', () => {
    expect(errorPaths(VALID)).toEqual([]);
  });

  it('requires at least one raffle', () => {
    expect(errorPaths({ ...VALID, raffle_ids: [] })).toEqual(['raffle_ids']);
  });

  it('validates phone and email only when provided', () => {
    expect(errorPaths({ ...VALID, phone: '12', email: 'nope' }).sort()).toEqual(['email', 'phone']);
    expect(errorPaths({ ...VALID, phone: '3001234567', email: 'c@example.com' })).toEqual([]);
  });

  it.each(['#abc', '#A1B2C3', '#a1b2c3d4'])('accepts the hex color %s', (color) => {
    expect(errorPaths({ ...VALID, color })).toEqual([]);
  });

  it.each(['5B3FDB', '#12', '#GGGGGG', 'red'])('rejects the color %s', (color) => {
    expect(errorPaths({ ...VALID, color })).toEqual(['color']);
  });

  it('accepts every color offered by the picker', () => {
    for (const color of COLLABORATOR_COLORS) {
      expect(errorPaths({ ...VALID, color })).toEqual([]);
    }
  });

  it('caps notes at 2000 characters', () => {
    expect(errorPaths({ ...VALID, notes: 'a'.repeat(2000) })).toEqual([]);
    expect(errorPaths({ ...VALID, notes: 'a'.repeat(2001) })).toEqual(['notes']);
  });
});
