export interface PostcardOptions {
  themeName: string;
  wishText?: string;
  wishAuthor?: string;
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

  // Cover-fit 3D snapshot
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

  // Subtle bottom editorial scrim
  const scrim = ctx.createLinearGradient(0, h * 0.58, 0, h);
  scrim.addColorStop(0, 'rgba(4, 8, 20, 0)');
  scrim.addColorStop(1, 'rgba(4, 8, 20, 0.78)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);

  // Champagne-gold hairline frame
  ctx.strokeStyle = 'rgba(246, 200, 110, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, w - 64, h - 64);

  // Top badge
  ctx.fillStyle = 'rgba(246, 200, 110, 0.9)';
  ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('MERRY CHRISTMAS · 2026', 64, 84);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.font = '600 46px "Cormorant Garamond", "Noto Serif SC", serif';
  ctx.fillText('冬夜星愿树', 64, 138);

  // Bottom wish quote or holiday blessing
  const quote =
    options.wishText?.trim() || '愿冬夜漫天星光与飞雪，化作你此刻眼底的温柔与晴朗。';
  const author = options.wishAuthor?.trim() || options.themeName;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.font = '500 28px "Noto Serif SC", "Cormorant Garamond", serif';
  ctx.fillText(`“${quote.slice(0, 48)}${quote.length > 48 ? '…' : ''}”`, 64, h - 98);

  ctx.fillStyle = 'rgba(214, 226, 248, 0.78)';
  ctx.font = '500 18px "Plus Jakarta Sans", "PingFang SC", sans-serif';
  ctx.fillText(`— ${author} · ${new Date().toLocaleDateString('zh-CN')}`, 64, h - 58);

  const link = document.createElement('a');
  link.download = 'christmas-wish-2026.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
