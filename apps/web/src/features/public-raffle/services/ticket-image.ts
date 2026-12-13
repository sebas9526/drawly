/** Everything printed on the digital ticket. */
export interface DigitalTicketData {
  ticketLabel: string;
  raffleTitle: string;
  prize: string;
  participantName: string;
  drawDate: string;
  lotteryName: string | null;
  /** Raffle code (public slug), to look the raffle up. */
  code: string;
}

// Design system tokens (docs/05-design-system/COLORS.md); canvas needs raw values.
const COLOR = {
  background: '#FAFAF9',
  surface: '#FFFFFF',
  border: '#E7E5E4',
  primary: '#5B3FDB',
  primarySoft: '#F2F1FD',
  text: '#1C1917',
  textSecondary: '#57534E',
  textMuted: '#78716C',
  warning: '#D97706',
  warningSoft: '#FFFBEB',
} as const;

const SIZE = 1080;
const MARGIN = 60;
const PAD = 110;

/** Shortens text with an ellipsis until it fits in `maxWidth`. */
function fit(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

function roundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | number[],
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/**
 * Draws the ticket as a 1080×1080 PNG (WhatsApp-friendly square) in the
 * browser, so no server or storage is involved. Null when canvas is missing.
 */
export async function renderTicketImage(ticket: DigitalTicketData): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  await document.fonts.ready;
  const family = getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
  const font = (weight: number, px: number): string => `${weight} ${px}px ${family}`;
  const inner = SIZE - PAD * 2;

  // Card
  ctx.fillStyle = COLOR.background;
  ctx.fillRect(0, 0, SIZE, SIZE);
  roundedRect(ctx, MARGIN, MARGIN, SIZE - MARGIN * 2, SIZE - MARGIN * 2, 40);
  ctx.fillStyle = COLOR.surface;
  ctx.fill();
  ctx.strokeStyle = COLOR.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Header band
  ctx.save();
  roundedRect(ctx, MARGIN, MARGIN, SIZE - MARGIN * 2, 190, [40, 40, 0, 0]);
  ctx.fillStyle = COLOR.primary;
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLOR.surface;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = font(700, 46);
  ctx.fillText('Drawly', PAD, 150);
  ctx.font = font(500, 30);
  ctx.globalAlpha = 0.85;
  ctx.fillText('Boleta digital', PAD, 200);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'right';
  ctx.font = font(500, 26);
  ctx.globalAlpha = 0.85;
  ctx.fillText('Código', SIZE - PAD, 150);
  ctx.globalAlpha = 1;
  ctx.font = font(600, 30);
  ctx.fillText(fit(ctx, ticket.code, 420), SIZE - PAD, 200);

  // Ticket number
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOR.textMuted;
  ctx.font = font(500, 32);
  ctx.fillText('Boleta número', SIZE / 2, 330);
  ctx.fillStyle = COLOR.primary;
  ctx.font = font(800, 210);
  ctx.fillText(`#${ticket.ticketLabel}`, SIZE / 2, 545);

  // Perforation with side notches
  ctx.setLineDash([14, 12]);
  ctx.strokeStyle = COLOR.border;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(MARGIN + 40, 615);
  ctx.lineTo(SIZE - MARGIN - 40, 615);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = COLOR.background;
  for (const x of [MARGIN, SIZE - MARGIN]) {
    ctx.beginPath();
    ctx.arc(x, 615, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  // Raffle
  ctx.textAlign = 'left';
  ctx.fillStyle = COLOR.text;
  ctx.font = font(700, 42);
  ctx.fillText(fit(ctx, ticket.raffleTitle, inner), PAD, 700);
  ctx.fillStyle = COLOR.textSecondary;
  ctx.font = font(400, 32);
  ctx.fillText(fit(ctx, `Premio: ${ticket.prize}`, inner), PAD, 750);

  // Holder and draw
  const column = (SIZE - PAD * 2 - 40) / 2;
  const rightX = PAD + column + 40;
  ctx.fillStyle = COLOR.textMuted;
  ctx.font = font(500, 26);
  ctx.fillText('A nombre de', PAD, 830);
  ctx.fillText('Sorteo', rightX, 830);
  ctx.fillStyle = COLOR.text;
  ctx.font = font(600, 34);
  ctx.fillText(fit(ctx, ticket.participantName, column), PAD, 872);
  ctx.fillText(fit(ctx, ticket.drawDate, column), rightX, 872);
  if (ticket.lotteryName) {
    ctx.fillStyle = COLOR.textSecondary;
    ctx.font = font(400, 26);
    ctx.fillText(fit(ctx, `Con la ${ticket.lotteryName}`, column), rightX, 910);
  }

  // Status pill
  const status = 'Reservada · pendiente de pago';
  ctx.font = font(600, 26);
  const pillWidth = ctx.measureText(status).width + 48;
  roundedRect(ctx, PAD, 940, pillWidth, 52, 26);
  ctx.fillStyle = COLOR.warningSoft;
  ctx.fill();
  ctx.fillStyle = COLOR.warning;
  ctx.textBaseline = 'middle';
  ctx.fillText(status, PAD + 24, 967);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
