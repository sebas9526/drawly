/**
 * Facts shared by the legal documents. Bump LEGAL_VERSION whenever the terms
 * or the privacy policy change: new accounts record the version they accepted.
 */
export const LEGAL_VERSION = '2026-12-13';

export const LEGAL_UPDATED_AT_LABEL = '13 de diciembre de 2026';

/** Public support address published in the legal documents. */
export const DEFAULT_CONTACT_EMAIL = 'soporte.momu@gmail.com';

/**
 * Channel where people exercise their data rights and send complaints.
 * NEXT_PUBLIC_CONTACT_EMAIL overrides the default per deployment.
 */
export function legalContactEmail(): string {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
  return email ? email : DEFAULT_CONTACT_EMAIL;
}
