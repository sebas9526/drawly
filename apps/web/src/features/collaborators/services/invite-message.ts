/** WhatsApp message that hands a collaborator their personal sales link. */
export function buildCollaboratorInvite(collaboratorName: string, url: string): string {
  const firstName = collaboratorName.trim().split(/\s+/)[0] ?? '';
  return [
    `Hola ${firstName}, este es tu link personal para vender boletas.`,
    'Compártelo con tus clientes: las boletas que reserven por ahí quedan a tu nombre.',
    '',
    url,
  ].join('\n');
}
