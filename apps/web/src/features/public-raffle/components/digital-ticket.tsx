'use client';

import { Alert } from '@drawly/ui/Alert';
import { Button } from '@drawly/ui/Button';
import { Download, MessageCircle } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useState } from 'react';

import { openWhatsApp } from '@/lib/whatsapp';

import { buildTicketShareMessage } from '../services/share-messages';
import { renderTicketImage, type DigitalTicketData } from '../services/ticket-image';

interface DigitalTicketProps {
  ticket: DigitalTicketData;
  /** Public raffle link quoted in the shared message. */
  raffleUrl: string;
}

function fileName(ticket: DigitalTicketData): string {
  return `boleta-${ticket.code}-${ticket.ticketLabel}.png`;
}

function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** The buyer's ticket as an image they can keep or send by WhatsApp. */
export function DigitalTicket({ ticket, raffleUrl }: DigitalTicketProps): React.JSX.Element {
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    renderTicketImage(ticket)
      .then((blob) => {
        if (cancelled) return;
        if (!blob) {
          setFailed(true);
          return;
        }
        url = URL.createObjectURL(blob);
        setImage({ blob, url });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [ticket]);

  const message = buildTicketShareMessage({
    raffleTitle: ticket.raffleTitle,
    ticketLabel: ticket.ticketLabel,
    participantName: ticket.participantName,
    url: raffleUrl,
  });

  const share = async (): Promise<void> => {
    if (!image) return;
    const file = new File([image.blob], fileName(ticket), { type: 'image/png' });
    // Phones share the image straight into WhatsApp; desktops get the file
    // downloaded and a chat with the text, to attach it there.
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text: message });
      } catch {
        // The buyer closed the share sheet: nothing to do.
      }
      return;
    }
    download(image.blob, fileName(ticket));
    openWhatsApp(message);
  };

  if (failed) {
    return (
      <Alert tone="warning">
        No pudimos crear la imagen de tu boleta, pero tu reserva quedó guardada.
      </Alert>
    );
  }

  return (
    <div className="flex w-full flex-col items-center gap-3">
      {image ? (
        <Image
          // Local blob URL: nothing for the image optimizer to fetch.
          unoptimized
          width={1080}
          height={1080}
          src={image.url}
          alt={`Boleta digital número ${ticket.ticketLabel} de ${ticket.raffleTitle} a nombre de ${ticket.participantName}`}
          className="border-border w-full max-w-xs rounded-xl border shadow-sm"
        />
      ) : (
        <div className="bg-muted aspect-square w-full max-w-xs animate-pulse rounded-xl" />
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <Button
          leftIcon={<MessageCircle size={16} aria-hidden="true" />}
          disabled={!image}
          onClick={() => void share()}
        >
          Compartir por WhatsApp
        </Button>
        <Button
          variant="outline"
          leftIcon={<Download size={16} aria-hidden="true" />}
          disabled={!image}
          onClick={() => image && download(image.blob, fileName(ticket))}
        >
          Descargar
        </Button>
      </div>
    </div>
  );
}
