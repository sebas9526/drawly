import { describe, expect, it } from 'vitest';

import { toWhatsAppNumber, whatsappLink } from './whatsapp';

describe('toWhatsAppNumber', () => {
  it('adds the Colombian code to a 10-digit mobile number', () => {
    expect(toWhatsAppNumber('300 123 4567')).toBe('573001234567');
    expect(toWhatsAppNumber('300-123-4567')).toBe('573001234567');
  });

  it('keeps numbers that already carry a country code', () => {
    expect(toWhatsAppNumber('+57 300 123 4567')).toBe('573001234567');
    expect(toWhatsAppNumber('+1 (415) 555-0100')).toBe('14155550100');
  });

  it('rejects values that cannot be a phone number', () => {
    expect(toWhatsAppNumber('')).toBeNull();
    expect(toWhatsAppNumber(null)).toBeNull();
    expect(toWhatsAppNumber('12345')).toBeNull();
  });
});

describe('whatsappLink', () => {
  it('encodes the message and targets the phone when given', () => {
    expect(whatsappLink('Hola & bienvenido', '3001234567')).toBe(
      'https://wa.me/573001234567?text=Hola%20%26%20bienvenido',
    );
  });

  it('lets the user pick the chat when there is no valid phone', () => {
    expect(whatsappLink('Hola', null)).toBe('https://wa.me/?text=Hola');
    expect(whatsappLink('Hola', 'abc')).toBe('https://wa.me/?text=Hola');
  });
});
