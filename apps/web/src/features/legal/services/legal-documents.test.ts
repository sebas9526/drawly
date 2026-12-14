import { afterEach, describe, expect, it, vi } from 'vitest';

import type { LegalDocument } from '../types/legal-document';

import { DEFAULT_CONTACT_EMAIL, legalContactEmail } from './legal-info';
import { PRIVACY_POLICY } from './privacy';
import { TERMS_OF_SERVICE } from './terms';

const DOCUMENTS: Record<string, LegalDocument> = {
  terms: TERMS_OF_SERVICE,
  privacy: PRIVACY_POLICY,
};

describe.each(Object.entries(DOCUMENTS))('%s document', (_, document) => {
  it('has unique, URL-safe section anchors that do not clash with the contact section', () => {
    const ids = document.sections.map((section) => section.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
    expect(ids).not.toContain('contacto');
  });

  it('gives every section some content', () => {
    for (const section of document.sections) {
      expect(section.paragraphs.length + (section.items?.length ?? 0)).toBeGreaterThan(0);
    }
  });
});

describe('legal content', () => {
  const text = (document: LegalDocument): string => JSON.stringify(document);

  it('states that organizers own their raffles and Drawly holds no money', () => {
    expect(text(TERMS_OF_SERVICE)).toContain('Ley 643 de 2001');
    expect(text(TERMS_OF_SERVICE)).toContain('no procesa, recibe ni custodia dinero');
  });

  it('follows the Colombian data protection law and discloses what is public', () => {
    expect(text(PRIVACY_POLICY)).toContain('Ley 1581 de 2012');
    expect(text(PRIVACY_POLICY)).toContain('nombre del ganador');
  });
});

describe('legalContactEmail', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('reads the configured contact email', () => {
    vi.stubEnv('NEXT_PUBLIC_CONTACT_EMAIL', ' soporte@example.com ');
    expect(legalContactEmail()).toBe('soporte@example.com');
  });

  it('falls back to the default support address', () => {
    vi.stubEnv('NEXT_PUBLIC_CONTACT_EMAIL', '');
    expect(legalContactEmail()).toBe(DEFAULT_CONTACT_EMAIL);
  });
});
