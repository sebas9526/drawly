'use client';

import { getApiErrorMessage, type CollaboratorDto } from '@drawly/api-client';
import { ActionMenu } from '@drawly/ui/ActionMenu';
import { Alert } from '@drawly/ui/Alert';
import { Badge } from '@drawly/ui/Badge';
import { Card } from '@drawly/ui/Card';
import { ConfirmDialog } from '@drawly/ui/ConfirmDialog';
import { DataTable, type Column } from '@drawly/ui/DataTable';
import { IconButton } from '@drawly/ui/IconButton';
import { Switch } from '@drawly/ui/Switch';
import { Tooltip } from '@drawly/ui/Tooltip';
import { Check, Copy, Link2, MessageCircle, Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';

interface CollaboratorTableProps {
  collaborators: CollaboratorDto[];
  raffleNameById: (raffleId: string) => string;
  deletingId: string | null;
  deleteError: unknown;
  onEdit: (collaborator: CollaboratorDto) => void;
  onToggleActive: (collaborator: CollaboratorDto) => void;
  onDelete: (id: string) => void;
  /** Copies the collaborator's personal referral link (/ref/{id}) — always
   * works, doesn't depend on any specific raffle. */
  onCopyPersonalLink: (collaborator: CollaboratorDto) => Promise<void>;
  /** Copies the link for one specific raffle (/r/{slug}?ref=) — returns
   * false when that raffle has no public slug yet (e.g. still a draft). */
  onCopyRaffleLink: (collaborator: CollaboratorDto, raffleId: string) => Promise<boolean>;
  /** Sends the personal link to the collaborator's WhatsApp. */
  onSendPersonalLink: (collaborator: CollaboratorDto) => void;
}

export function CollaboratorTable({
  collaborators,
  raffleNameById,
  deletingId,
  deleteError,
  onEdit,
  onToggleActive,
  onDelete,
  onCopyPersonalLink,
  onCopyRaffleLink,
  onSendPersonalLink,
}: CollaboratorTableProps): React.JSX.Element {
  const [confirming, setConfirming] = useState<CollaboratorDto | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const flashCopied = (collaboratorId: string): void => {
    setCopiedId(collaboratorId);
    setTimeout(() => setCopiedId((current) => (current === collaboratorId ? null : current)), 1500);
  };

  const handleCopyPersonal = async (collaborator: CollaboratorDto): Promise<void> => {
    await onCopyPersonalLink(collaborator);
    flashCopied(collaborator.id);
  };

  const handleCopyRaffle = async (
    collaborator: CollaboratorDto,
    raffleId: string,
  ): Promise<void> => {
    const copied = await onCopyRaffleLink(collaborator, raffleId);
    if (copied) flashCopied(collaborator.id);
  };

  const columns: Column<CollaboratorDto>[] = [
    {
      key: 'name',
      header: 'Colaborador',
      sortable: true,
      sortValue: (c) => c.name,
      render: (c) => (
        <span className="flex items-center gap-2 font-medium">
          <span
            className="inline-block h-3 w-3 shrink-0 rounded-full"
            style={{ backgroundColor: c.color }}
            aria-hidden
          />
          {c.name}
        </span>
      ),
    },
    {
      key: 'raffle',
      header: 'Rifas',
      render: (c) => (
        <div className="flex flex-wrap gap-1">
          {c.raffle_ids.map((raffleId) => (
            <Badge key={raffleId} tone="neutral">
              {raffleNameById(raffleId)}
            </Badge>
          ))}
        </div>
      ),
    },
    { key: 'phone', header: 'Teléfono', render: (c) => c.phone ?? '—' },
    { key: 'email', header: 'Correo', render: (c) => c.email ?? '—' },
    {
      key: 'active',
      header: 'Activo',
      sortable: true,
      sortValue: (c) => (c.is_active ? 1 : 0),
      render: (c) => (
        <Switch
          checked={c.is_active}
          onCheckedChange={() => onToggleActive(c)}
          aria-label={c.is_active ? 'Desactivar' : 'Activar'}
        />
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (c) => (
        <div className="flex justify-end gap-1">
          <Tooltip label={copiedId === c.id ? 'Copiado' : 'Copiar link personal'}>
            <IconButton
              size="sm"
              variant="ghost"
              aria-label="Copiar link personal"
              onClick={() => void handleCopyPersonal(c)}
            >
              {copiedId === c.id ? (
                <Check size={16} className="text-success" />
              ) : (
                <Link2 size={16} />
              )}
            </IconButton>
          </Tooltip>
          {c.phone && (
            <Tooltip label="Enviar link por WhatsApp">
              <IconButton
                size="sm"
                variant="ghost"
                aria-label={`Enviar link personal a ${c.name} por WhatsApp`}
                onClick={() => onSendPersonalLink(c)}
              >
                <MessageCircle size={16} />
              </IconButton>
            </Tooltip>
          )}
          {c.raffle_ids.length > 0 && (
            <ActionMenu
              ariaLabel={`Copiar link de una rifa específica para ${c.name}`}
              items={c.raffle_ids.map((raffleId) => ({
                label: `Copiar link: ${raffleNameById(raffleId)}`,
                icon: <Copy size={14} />,
                onSelect: () => void handleCopyRaffle(c, raffleId),
              }))}
            />
          )}
          <IconButton size="sm" variant="ghost" aria-label="Editar" onClick={() => onEdit(c)}>
            <Pencil size={16} />
          </IconButton>
          <IconButton
            size="sm"
            variant="danger"
            aria-label="Eliminar"
            disabled={deletingId === c.id}
            onClick={() => setConfirming(c)}
          >
            <Trash2 size={16} />
          </IconButton>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      {deleteError != null && (
        <Alert tone="danger">
          {getApiErrorMessage(deleteError, 'No se pudo eliminar el colaborador.')}
        </Alert>
      )}
      <Card className="p-2 sm:p-4">
        <DataTable columns={columns} rows={collaborators} getRowKey={(c) => c.id} pageSize={10} />
      </Card>

      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming) onDelete(confirming.id);
          setConfirming(null);
        }}
        title="Eliminar colaborador"
        description={
          confirming
            ? `¿Seguro que quieres eliminar a ${confirming.name}? Las boletas que vendió conservarán el registro.`
            : undefined
        }
        confirmLabel="Eliminar"
        tone="danger"
        loading={confirming !== null && deletingId === confirming.id}
      />
    </div>
  );
}
