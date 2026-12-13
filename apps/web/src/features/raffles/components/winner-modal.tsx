'use client';

import { getApiErrorMessage, type RaffleDto, type RegisterWinnerResult } from '@drawly/api-client';
import { Alert } from '@drawly/ui/Alert';
import { Button } from '@drawly/ui/Button';
import { Field } from '@drawly/ui/Field';
import { Input } from '@drawly/ui/Input';
import { Modal } from '@drawly/ui/Modal';
import { formatTicketNumber } from '@drawly/utils';
import { useState } from 'react';

import { useRegisterLotteryResult, useRegisterWinner } from '../hooks/use-raffles';
import { lotteryDigits, winningNumberFromResult } from '../services/lottery';

interface WinnerModalProps {
  raffle: RaffleDto;
  open: boolean;
  onClose: () => void;
}

/** Registers the winner: from the official lottery result when the raffle
 * plays with one, otherwise by typing the winning number. */
export function WinnerModal({ raffle, open, onClose }: WinnerModalProps): React.JSX.Element {
  const manual = useRegisterWinner();
  const lottery = useRegisterLotteryResult();
  const [ticketNumber, setTicketNumber] = useState('');
  const [result, setResult] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');

  const digits = raffle.lottery_name
    ? lotteryDigits(raffle.total_tickets, raffle.starting_number)
    : null;
  const mutation = digits !== null ? lottery : manual;
  const maxNumber = raffle.starting_number + raffle.total_tickets - 1;
  const preview = digits !== null ? winningNumberFromResult(result, digits) : null;

  const reset = (): void => {
    setTicketNumber('');
    setResult('');
    setSourceUrl('');
    manual.reset();
    lottery.reset();
  };
  const close = (): void => {
    onClose();
    reset();
  };

  const outcome: RegisterWinnerResult | undefined = mutation.data;

  return (
    <Modal open={open} onClose={close} closeDisabled={mutation.isPending} title="Registrar ganador">
      {outcome ? (
        <div className="flex flex-col gap-4">
          {outcome.valid ? (
            <Alert tone="success">
              Boleta #{formatTicketNumber(outcome.ticket_number, maxNumber)} confirmada como
              ganadora. La rifa se cerró.
            </Alert>
          ) : (
            <Alert tone="warning">
              La boleta #{formatTicketNumber(outcome.ticket_number, maxNumber)} no está pagada, así
              que no se registró ganador.
              {digits !== null
                ? ' Si el resultado fue un error, corrígelo e inténtalo de nuevo.'
                : ' Puedes intentar con otro número.'}
            </Alert>
          )}
          <div className="flex gap-2">
            {!outcome.valid && (
              <Button variant="outline" onClick={reset}>
                {digits !== null ? 'Corregir resultado' : 'Intentar otro número'}
              </Button>
            )}
            <Button variant={outcome.valid ? 'primary' : 'ghost'} onClick={close}>
              Cerrar
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (digits !== null) {
              if (preview === null) return;
              lottery.mutate({
                id: raffle.id,
                payload: { result: result.trim(), source_url: sourceUrl.trim() || undefined },
              });
              return;
            }
            const number = Number(ticketNumber);
            if (!Number.isInteger(number) || number < 0) return;
            manual.mutate({ id: raffle.id, payload: { ticket_number: number } });
          }}
        >
          {digits !== null ? (
            <>
              <p className="text-text-secondary text-sm">
                Esta rifa juega con la <strong>{raffle.lottery_name}</strong>. Escribe el número del
                premio mayor: gana la boleta con sus últimas {digits} cifras.
              </p>
              <Field label="Resultado del premio mayor" htmlFor="lottery_result">
                <Input
                  id="lottery_result"
                  inputMode="numeric"
                  maxLength={10}
                  value={result}
                  onChange={(event) => setResult(event.target.value.replace(/\D/g, ''))}
                  placeholder="Ej. 4583"
                  autoFocus
                />
              </Field>
              <Field
                label="Enlace al resultado oficial (opcional)"
                htmlFor="lottery_url"
                hint="Se muestra en la página pública como prueba del sorteo."
              >
                <Input
                  id="lottery_url"
                  type="url"
                  value={sourceUrl}
                  onChange={(event) => setSourceUrl(event.target.value)}
                  placeholder="https://"
                />
              </Field>
              {preview !== null && (
                <Alert tone="info">
                  Boleta ganadora: <strong>#{formatTicketNumber(preview, maxNumber)}</strong>
                </Alert>
              )}
            </>
          ) : (
            <Field label="Número de boleta ganadora" htmlFor="winner_number">
              <Input
                id="winner_number"
                type="number"
                min={0}
                value={ticketNumber}
                onChange={(event) => setTicketNumber(event.target.value)}
                placeholder="Ej. 42"
                autoFocus
              />
            </Field>
          )}
          {mutation.isError && (
            <Alert tone="danger">
              {getApiErrorMessage(mutation.error, 'No se pudo registrar el ganador.')}
            </Alert>
          )}
          <Button
            type="submit"
            loading={mutation.isPending}
            disabled={digits !== null ? preview === null : !ticketNumber}
          >
            Confirmar
          </Button>
        </form>
      )}
    </Modal>
  );
}
