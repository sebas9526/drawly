'use client';

import { getApiErrorMessage, type RaffleDto } from '@drawly/api-client';
import { Alert } from '@drawly/ui/Alert';
import { Button } from '@drawly/ui/Button';
import { Modal } from '@drawly/ui/Modal';
import { ImagePlus, Trash2 } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useId, useState } from 'react';

import { useRaffleCover } from '../hooks/use-raffles';
import { COVER_ACCEPT, prepareCoverImage, validateCoverFile } from '../services/cover-image';

interface CoverModalProps {
  raffle: RaffleDto;
  open: boolean;
  onClose: () => void;
}

/** Uploads, replaces or removes the prize photo shown on the public page. */
export function CoverModal({ raffle, open, onClose }: CoverModalProps): React.JSX.Element {
  const { upload, remove } = useRaffleCover();
  const inputId = useId();
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const pending = preparing || upload.isPending || remove.isPending;
  const error = upload.error ?? remove.error;

  useEffect(() => {
    return () => {
      if (image) URL.revokeObjectURL(image.url);
    };
  }, [image]);

  const close = (): void => {
    setImage(null);
    setProblem(null);
    upload.reset();
    remove.reset();
    onClose();
  };

  const pick = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    const invalid = validateCoverFile(file);
    setProblem(invalid);
    if (invalid) return;
    setPreparing(true);
    try {
      const blob = await prepareCoverImage(file);
      setImage({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setProblem('No pudimos procesar esta foto. Prueba con otra.');
    } finally {
      setPreparing(false);
    }
  };

  const preview = image?.url ?? raffle.cover_image;

  return (
    <Modal open={open} onClose={close} closeDisabled={pending} title="Foto del premio">
      <div className="flex flex-col gap-4">
        <p className="text-text-secondary text-sm">
          Una foto real del premio da confianza y vende más. Se muestra en la página pública de la
          rifa.
        </p>
        {preview ? (
          <Image
            // Storage or local blob URL; already resized before upload.
            unoptimized
            src={preview}
            alt={`Foto del premio: ${raffle.prize}`}
            width={1600}
            height={900}
            className="border-border aspect-video w-full rounded-lg border object-cover"
          />
        ) : (
          <div className="bg-muted text-text-muted flex aspect-video w-full items-center justify-center rounded-lg">
            <ImagePlus size={32} aria-hidden="true" />
          </div>
        )}

        <div>
          <label
            htmlFor={inputId}
            className="border-border text-text-primary hover:bg-muted focus-within:ring-primary inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium focus-within:ring-2"
          >
            <ImagePlus size={16} aria-hidden="true" />
            {preview ? 'Elegir otra foto' : 'Elegir foto'}
            <input
              id={inputId}
              type="file"
              accept={COVER_ACCEPT}
              className="sr-only"
              disabled={pending}
              onChange={(event) => {
                void pick(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </label>
          <p className="text-text-muted mt-1.5 text-xs">JPG, PNG o WebP. La ajustamos por ti.</p>
        </div>

        {problem && <Alert tone="warning">{problem}</Alert>}
        {error && (
          <Alert tone="danger">{getApiErrorMessage(error, 'No se pudo guardar la foto.')}</Alert>
        )}

        <div className="flex flex-wrap justify-between gap-2">
          {raffle.cover_image && !image ? (
            <Button
              variant="ghost"
              leftIcon={<Trash2 size={14} aria-hidden="true" />}
              loading={remove.isPending}
              disabled={pending}
              onClick={() => remove.mutate(raffle.id, { onSuccess: close })}
            >
              Quitar foto
            </Button>
          ) : (
            <span />
          )}
          <Button
            loading={upload.isPending || preparing}
            disabled={!image || pending}
            onClick={() =>
              image && upload.mutate({ id: raffle.id, image: image.blob }, { onSuccess: close })
            }
          >
            Guardar foto
          </Button>
        </div>
      </div>
    </Modal>
  );
}
