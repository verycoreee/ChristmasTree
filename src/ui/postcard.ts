export interface PostcardOptions {
  moodName: string;
  wishText?: string;
  wishAuthor?: string;
  collectedShards: number;
  totalShards: number;
  finaleUnlocked: boolean;
}

export async function exportHolidayPostcard(
  sceneDataUrl: string,
  options: PostcardOptions
): Promise<void> {
  const img = await loadImage(sceneDataUrl);
  const w = 1600;
  const h = 1000;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Cover-crop rendered 3D scene onto 16:10 editorial canvas
  const imgAspect = img.width / Math.max(1, img.height);
  const targetAspect = w / h;
  let drawW = w;
  let drawH = h;
  let offsetX = 0;
  let offsetY = 0;

  if (imgAspect > targetAspect) {
    drawW = h * imgAspect;
    offsetX = (w - drawW) / 2;
  } else {
    drawH = w / imgAspect;
    offsetY = (h - drawH) / 2;
  }
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

  // Subtle top editorial scrim for crisp header contrast
  const topScrim = ctx.createLinearGradient(0, 0, 0, h * 0.28);
  topScrim.addColorStop(0, 'rgba(8, 14, 34, 0.72)');
  topScrim.addColorStop(1, 'rgba(8, 14, 34, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, w, h * 0.28);

  // Warm midnight bottom editorial scrim for wish quote legibility
  const bottomScrim = ctx.createLinearGradient(0, h * 0.58, 0, h);
  bottomScrim.addColorStop(0, 'rgba(8, 14, 34, 0)');
  bottomScrim.addColorStop(1, 'rgba(8, 14, 34, 0.84)');
  ctx.fillStyle = bottomScrim;
  ctx.fillRect(0, h * 0.58, w, h * 0.42);

  // Double-hairline gallery frame border
  ctx.strokeStyle = 'rgba(246, 200, 110, 0.34)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(34, 34, w - 68, h - 68);

  ctx.strokeStyle = 'rgba(255, 248, 232, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(42, 42, w - 84, h - 84);

  // Top-left editorial typography
  ctx.fillStyle = 'rgba(246, 200, 110, 0.88)';
  ctx.font = '600 14px "Plus Jakarta Sans", -apple-system, sans-serif';
  ctx.fillText('A JOURNEY TO WONDER · 圣诞奇境小镇 2026', 70, 88);

  ctx.fillStyle = 'rgba(255, 252, 245, 0.96)';
  ctx.font = '500 44px "Noto Serif SC", "Cormorant Garamond", Georgia, serif';
  ctx.fillText('圣诞奇境小镇', 70, 142);

  // Top-right Starlight Shard collector badge pill (vector star, zero emojis)
  const badgeLabel = options.finaleUnlocked
    ? `${options.collectedShards}/${options.totalShards} 奇境旅人`
    : `${options.collectedShards}/${options.totalShards} 星愿旅人`;

  ctx.font = '600 16px "Plus Jakarta Sans", "PingFang SC", sans-serif';
  const textW = ctx.measureText(badgeLabel).width;
  const pillH = 42;
  const pillW = textW + 58;
  const pillX = w - 70 - pillW;
  const pillY = 66;

  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = options.finaleUnlocked
    ? 'rgba(246, 200, 110, 0.2)'
    : 'rgba(14, 22, 48, 0.65)';
  ctx.fill();
  ctx.strokeStyle = options.finaleUnlocked
    ? 'rgba(246, 200, 110, 0.72)'
    : 'rgba(255, 246, 226, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  drawVectorStar(ctx, pillX + 24, pillY + pillH / 2, 8.5, 4.0, '#f6c86e');

  ctx.fillStyle = options.finaleUnlocked ? '#ffe5a3' : 'rgba(255, 252, 245, 0.94)';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeLabel, pillX + 41, pillY + pillH / 2 + 0.5);
  ctx.textBaseline = 'alphabetic';

  // Bottom editorial wish quote & metadata
  const quote =
    options.wishText?.trim() ||
    '愿这个冬夜的微光与初雪，都化作来年温柔的晴朗与重逢。';
  const author = options.wishAuthor?.trim() || '冬夜小旅人';

  ctx.fillStyle = 'rgba(255, 251, 244, 0.94)';
  ctx.font = '400 26px "Noto Serif SC", "Cormorant Garamond", Georgia, serif';
  ctx.fillText(`“${quote.slice(0, 48)}${quote.length > 48 ? '…' : ''}”`, 70, h - 102);

  ctx.fillStyle = 'rgba(214, 223, 242, 0.72)';
  ctx.font = '400 15px "Plus Jakarta Sans", "PingFang SC", sans-serif';
  ctx.fillText(
    `— ${author} · ${options.moodName} · ${new Date().toLocaleDateString('zh-CN')}`,
    70,
    h - 66
  );

  const link = document.createElement('a');
  link.download = 'a-journey-to-wonder-2026.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function drawVectorStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  fill: string
): void {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.restore();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
