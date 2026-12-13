# ADR-006: Lottery-decided draws and WhatsApp sharing

- **Status:** Accepted (2026-12-13)

## Context

Buyers in Colombia trust a raffle when its winner does not depend on the
organizer. The usual practice is to play with the main prize of an official
lottery (e.g. the last two digits of the Lotería de Medellín). Raffles are also
sold almost entirely through WhatsApp, by the organizer and their collaborators.

## Decision

**Lottery draws (transparency)**

- A raffle may name the lottery that decides it (`raffles.lottery_name`).
- The winner is derived, never typed: `register_lottery_result` stores the
  official result (and an optional https link to it) and the winning ticket is
  its last N digits. The paid / unpaid rule is the same as `register_winner`
  (shared in `private.apply_winner`).
- For every result to map to exactly one ticket, such a raffle must number from
  0 and have 10^N tickets (10, 100, ..., 100000); N is derived, not stored.
- The public page states the rule while the raffle is open and shows the result,
  the digits that played and the link once it is closed.

**WhatsApp (no paid API)**

- Click-to-chat links (`wa.me/<phone>?text=`) built in the browser
  (`apps/web/src/lib/whatsapp.ts`): share the raffle (keeps the collaborator's
  `?ref=`), send a collaborator their personal link, remind a buyer with a
  reserved ticket to pay.
- The digital ticket is a PNG drawn on a canvas in the buyer's browser; phones
  share it straight to WhatsApp (Web Share API), desktops download it.

## Alternatives

- **Random draw inside Drawly:** fast, but buyers would have to trust our code
  and the organizer; an official lottery is verifiable by anyone.
- **WhatsApp Business API:** automated messages, but paid, needs Meta approval and
  a server-side sender. Deferred until reminders must be sent without a click.
- **Server-rendered ticket image:** needs storage or an image function; the
  browser already has everything it needs.

## Consequences

- No new tables, servers or secrets; buyers' phones never leave the organizer's
  panel (the reminder opens their own WhatsApp).
- Lottery raffles are limited to power-of-ten sizes numbered from 0.
- Messages are sent by people, one chat at a time; bulk messaging is out of scope.
