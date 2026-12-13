import { describe, expect, it } from 'vitest';

import { buildCollaboratorInvite } from './invite-message';

describe('buildCollaboratorInvite', () => {
  it('greets by first name and ends with the link', () => {
    const message = buildCollaboratorInvite('Carlos Gómez', 'https://drawly.app/ref/abc');
    expect(message.startsWith('Hola Carlos, ')).toBe(true);
    expect(message.endsWith('https://drawly.app/ref/abc')).toBe(true);
  });
});
