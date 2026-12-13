import { z } from 'zod';

import { lotteryDigits } from '../services/lottery';

/**
 * Client-side create-raffle validation + coercion. The backend re-validates
 * everything (database functions) — this only improves UX. Numbers arrive as strings from
 * the form inputs and are coerced here into the API payload shape.
 */
export const createRaffleFormSchema = z
  .object({
    title: z.string().min(1, 'El título es obligatorio'),
    prize: z.string().min(1, 'El premio es obligatorio'),
    description: z.string().optional().default(''),
    ticket_price: z.coerce.number().min(0, 'El precio no puede ser negativo'),
    total_tickets: z.coerce
      .number()
      .int('Debe ser un número entero')
      .min(1, 'Debe haber al menos 1 boleta')
      .max(100000, 'Máximo 100000 boletas'),
    starting_number: z.coerce
      .number()
      .int('Debe ser un número entero')
      .refine((value) => value === 0 || value === 1, 'Debe ser 0 o 1'),
    draw_date: z.string().min(1, 'La fecha del sorteo es obligatoria'),
    // Optional: empty means "sin fecha de activación" (publicar manualmente,
    // como hoy). Normalized to undefined here so the request payload omits it
    // entirely instead of sending an empty string.
    publish_at: z
      .string()
      .optional()
      .transform((value) => (value && value.trim() !== '' ? value : undefined)),
    // Not part of the raffle API payload (POST/PUT /raffles forbid unknown
    // fields) — sent separately via PUT /collaborators/raffle/{id} on submit.
    collaborator_ids: z.array(z.string()).default([]),
    // Optional official lottery; blank means a manual draw.
    lottery_name: z
      .string()
      .max(100, 'Máximo 100 caracteres')
      .optional()
      .transform((value) => (value && value.trim() !== '' ? value.trim() : undefined)),
  })
  .superRefine((values, ctx) => {
    if (
      values.lottery_name &&
      lotteryDigits(values.total_tickets, values.starting_number) === null
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['lottery_name'],
        message:
          'Para jugar con lotería la numeración debe empezar en 0 y tener 10, 100, 1000, 10000 o 100000 boletas.',
      });
    }
  });

export interface CreateRaffleFormValues {
  title: string;
  prize: string;
  description: string;
  ticket_price: string;
  total_tickets: string;
  starting_number: string;
  draw_date: string;
  publish_at: string;
  collaborator_ids: string[];
  lottery_name: string;
}
