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

  // Subtle editorial vignette scrim
  const scrim = ctx.createLinearGradient(0, h * 0.62, 0, h);
  scrim.addColorStop(0, 'rgba(2, 3, 7, 0)');
  scrim.addColorStop(1, 'rgba(2, 3, 7, 0.82)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);

  // Gallery hairline border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(36, 36, w - 72, h - 72);

  // Top minimal editorial typography
  ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
  ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('NOËL · 2026', 68, 84);

  ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.font = '400 42px "Noto Serif SC", "Cormorant Garamond", serif';
  ctx.fillText('冬夜星愿', 68, 134);

  // Bottom quote
  const quote =
    options.wishText?.trim() || '愿冬夜的微光与飞雪，化作来年温柔的晴朗与重逢。';
  const author = options.wishAuthor?.trim() || options.themeName;

  ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.font = '400 26px "Noto Serif SC", "Cormorant Garamond", serif';
  ctx.fillText(`“${quote.slice(0, 48)}${quote.length > 48 ? '…' : ''}”`, 68, h - 98);

  ctx.fillStyle = 'rgba(203, 213, 225, 0.64)';
  ctx.font = '400 15px "Plus Jakarta Sans", "PingFang SC", sans-serif';
  ctx.fillText(`— ${author} · ${new Date().toLocaleDateString('zh-CN')}`, 68, h - 62);

  const link = document.createElement('a');
  link.download = 'noel-lumiere-2026.png';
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
