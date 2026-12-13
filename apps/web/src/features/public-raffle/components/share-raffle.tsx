'use client';

import type { PublicRaffleView } from '@drawly/api-client';
import { Button } from '@drawly/ui/Button';
import { Check, Link2, MessageCircle } from 'lucide-react';
import { useState } from 'react';

import { openWhatsApp } from '@/lib/whatsapp';

import { buildRaffleShareMessage } from '../services/share-messages';

/** Sharing is how raffles sell: WhatsApp first, a plain link for anything
 * else. The current URL is shared so a collaborator's ?ref= is kept. */
export function ShareRaffle({ raffle }: { raffle: PublicRaffleView }): React.JSX.Element {
  const [copied, setCopied] = useState(false);

  const copyLink = async (): Promise<void> => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="border-border flex flex-col gap-3 rounded-lg border p-4">
      <p className="text-text-primary text-sm font-medium">
        ¿Conoces a alguien que quiera participar?
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          leftIcon={<MessageCircle size={16} aria-hidden="true" />}
          onClick={() => openWhatsApp(buildRaffleShareMessage(raffle, window.location.href))}
        >
          Compartir por WhatsApp
        </Button>
        <Button
          variant="outline"
          leftIcon={
            copied ? (
              <Check size={16} className="text-success" aria-hidden="true" />
            ) : (
              <Link2 size={16} aria-hidden="true" />
            )
          }
          onClick={() => void copyLink()}
        >
          <span aria-live="polite">{copied ? 'Enlace copiado' : 'Copiar enlace'}</span>
        </Button>
      </div>
    </div>
  );
}
