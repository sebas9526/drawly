# ADR-007: Legal documents and consent

- **Status:** Accepted (2026-12-13)

## Context

Drawly stores personal data (organizer accounts, buyers' names and phones) and
is used to sell raffle tickets in Colombia. The data protection law (Ley 1581
de 2012, Decreto 1074 de 2015) requires a published privacy policy and proof
of the holder's authorization. Raffles themselves need authorization under Ley
643 de 2001, which is the organizer's duty, not Drawly's.

## Decision

- Two public pages, `/terminos` and `/privacidad`, rendered by one
  `LegalPage` component from typed content in
  `apps/web/src/features/legal/services/{terms,privacy}.ts`.
- Roles are explicit: the organizer owns each raffle (permits, payments, draw,
  prize) and is the data controller for its buyers and sellers; Drawly is the
  controller for organizer accounts and the processor for raffle data. Drawly
  does not receive or hold money.
- **Organizers** must tick an acceptance checkbox to register. The accepted
  `LEGAL_VERSION` and the acceptance time are stored in the account's user
  metadata (`terms_version`, `terms_accepted_at`).
- **Buyers** see a notice under "Confirmar reserva" linking both documents;
  reserving implies acceptance (no extra step on the buyer's critical path).
- The contact channel is the public support address `DEFAULT_CONTACT_EMAIL`
  (`legal-info.ts`); `NEXT_PUBLIC_CONTACT_EMAIL` can override it per deployment.
- Footers of the landing page, the public raffle pages and the legal pages link
  both documents.

## Alternatives

- Hosting the documents outside the app (Google Docs, Notion): rejected; the
  version shown would drift from the version recorded at sign-up.
- A checkbox for buyers too: deferred; it adds friction to every reservation
  and the notice plus the organizer's own authorization covers the MVP.

## Consequences

- Changing either document means editing its content file and bumping
  `LEGAL_VERSION` and `LEGAL_UPDATED_AT_LABEL`.
- User metadata is editable by its owner, so it is a record, not tamper-proof
  evidence. If stronger proof is needed, move acceptance to a table written by a
  database function.
- The texts are a reasonable base, not legal advice: have a lawyer review them
  before scaling, and before enabling online payments.
