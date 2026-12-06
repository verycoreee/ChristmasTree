import * as THREE from 'three';

type WindowStyle = 'arched' | 'round' | 'shop';

const textureCache = new Map<string, THREE.CanvasTexture>();

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for procedural toy texture.');
  }
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  wrap = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic PRNG for repeatable hand-painted texture variation */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getSnowMicroBumpTexture(): THREE.CanvasTexture {
  const key = 'snow-micro-bump';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  const rand = mulberry32(1225);
  for (let i = 0; i < 1600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 1.5 + rand() * 5.5;
    const v = Math.floor(110 + rand() * 36);
    ctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finalizeDataTexture(canvas, 4, 4);
  textureCache.set(key, tex);
  return tex;
}

function getBrushedMetalBumpTexture(): THREE.CanvasTexture {
  const key = 'brushed-brass-bump';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  const rand = mulberry32(7711);
  for (let y = 0; y < 256; y++) {
    const lum = Math.floor(116 + rand() * 26);
    ctx.fillStyle = `rgb(${lum},${lum},${lum})`;
    ctx.fillRect(0, y, 256, 1);
  }
  for (let i = 0; i < 180; i++) {
    const y = rand() * 256;
    const lum = Math.floor(105 + rand() * 48);
    ctx.fillStyle = `rgba(${lum},${lum},${lum},0.35)`;
    ctx.fillRect(0, y, 256, 1.5);
  }

  const tex = finalizeDataTexture(canvas, 2, 2);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Matte frosting snow with creamy highlights and subtle cool-indigo twilight bounce.
 */
export function createFrostingSnowMaterial(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#c8d6ed'),
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.12,
    sheenRoughness: 0.9,
    sheenColor: new THREE.Color('#8ea8dc'),
    bumpMap: getSnowMicroBumpTexture(),
    bumpScale: 0.018,
  });
}

/**
 * Warm satin vinyl-clay / painted timber material for cottages, foliage, and accents.
 */
export function createGingerbreadClayMaterial(
  colorHex: string | number,
  map?: THREE.Texture,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    map: map ?? null,
    roughness: 0.72,
    metalness: 0.04,
  });
}

/**
 * High-gloss clearcoat vinyl lacquer for candy-red baubles, ribbons, gift boxes, and spires.
 */
export function createGlossLacquerMaterial(
  colorHex: string | number,
  map?: THREE.Texture,
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    map: map ?? null,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    reflectivity: 0.9,
  });
}

/**
 * Warm brushed-brass metallic finish for bells, lamp posts, clock rims, and ornament caps.
 */
export function createBrushedBrassMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e5b85c'),
    metalness: 0.86,
    roughness: 0.24,
    bumpMap: getBrushedMetalBumpTexture(),
    bumpScale: 0.008,
  });
}

/**
 * Hand-painted warm amber paned window textures for cottages & shops.
 */
function createWindowTextures(style: WindowStyle): {
  colorMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const colorKey = `window-color-${style}`;
  const emissiveKey = `window-emissive-${style}`;
  const cachedColor = textureCache.get(colorKey);
  const cachedEmissive = textureCache.get(emissiveKey);
  if (cachedColor && cachedEmissive) {
    return { colorMap: cachedColor, emissiveMap: cachedEmissive };
  }

  const size = 256;
  const [colorCanvas, cCtx] = createCanvas(size, size);
  const [emCanvas, eCtx] = createCanvas(size, size);

  const drawInterior = (ctx: CanvasRenderingContext2D, isEmissive: boolean) => {
    ctx.fillStyle = isEmissive ? '#000000' : '#4a291b';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    if (style === 'round') {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.44, 0, Math.PI * 2);
      ctx.clip();
    } else if (style === 'arched') {
      ctx.beginPath();
      ctx.moveTo(22, size - 16);
      ctx.lineTo(22, 108);
      ctx.arc(size / 2, 108, size / 2 - 22, Math.PI, 0, false);
      ctx.lineTo(size - 22, size - 16);
      ctx.closePath();
      ctx.clip();
    } else {
      ctx.beginPath();
      ctx.roundRect(14, 16, size - 28, size - 32, 14);
      ctx.clip();
    }

    // Warm lamp-lit amber glow gradient inside the room
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.56,
      14,
      size * 0.5,
      size * 0.52,
      size * 0.6,
    );
    grad.addColorStop(0, '#fff5cc');
    grad.addColorStop(0.42, '#ffd074');
    grad.addColorStop(0.82, '#e8933b');
    grad.addColorStop(1, '#a85722');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Cozy curtain silhouettes or bakery interior details
    if (style === 'shop') {
      // Soft glowing shelf silhouettes & bakery cake domes
      ctx.fillStyle = isEmissive ? 'rgba(130, 62, 16, 0.55)' : 'rgba(110, 52, 24, 0.65)';
      ctx.fillRect(14, size * 0.68, size - 28, 12);
      ctx.beginPath();
      ctx.arc(size * 0.3, size * 0.68, 22, Math.PI, 0);
      ctx.arc(size * 0.54, size * 0.68, 18, Math.PI, 0);
      ctx.arc(size * 0.74, size * 0.68, 24, Math.PI, 0);
      ctx.fill();

      // Festive bunting scalloped garland at top
      ctx.strokeStyle = isEmissive ? 'rgba(90, 35, 10, 0.5)' : '#5d2618';
      ctx.lineWidth = 5;
      for (let i = 0; i < 4; i++) {
        const sx = 24 + i * 52;
        ctx.beginPath();
        ctx.arc(sx + 26, 26, 26, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    } else if (style === 'arched') {
      // Cozy drawn-back warm curtains
      ctx.fillStyle = isEmissive ? 'rgba(120, 42, 18, 0.58)' : 'rgba(136, 46, 36, 0.72)';
      ctx.beginPath();
      ctx.moveTo(20, 20);
      ctx.quadraticCurveTo(90, 95, 22, 190);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(size - 20, 20);
      ctx.quadraticCurveTo(size - 90, 95, size - 22, 190);
      ctx.closePath();
      ctx.fill();
    } else {
      // Subtle hanging star silhouette in attic porthole
      ctx.fillStyle = '#fff9df';
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, 14, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft frosty snow crystals in lower corners
    ctx.fillStyle = isEmissive ? 'rgba(255, 246, 220, 0.25)' : 'rgba(236, 244, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(28, size - 22, 22, 0, Math.PI * 2);
    ctx.arc(size - 28, size - 22, 22, 0, Math.PI * 2);
    ctx.fill();

    // Wooden paned mullions
    const mullionColor = isEmissive ? '#080402' : '#4a291b';
    ctx.strokeStyle = mullionColor;
    ctx.fillStyle = mullionColor;
    ctx.lineWidth = 10;

    if (style === 'round') {
      ctx.beginPath();
      ctx.moveTo(size / 2, 0);
      ctx.lineTo(size / 2, size);
      ctx.moveTo(0, size / 2);
      ctx.lineTo(size, size / 2);
      ctx.stroke();
    } else if (style === 'arched') {
      ctx.beginPath();
      ctx.moveTo(size / 2, 14);
      ctx.lineTo(size / 2, size - 14);
      ctx.moveTo(18, size * 0.52);
      ctx.lineTo(size - 18, size * 0.52);
      ctx.moveTo(18, size * 0.76);
      ctx.lineTo(size - 18, size * 0.76);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(size * 0.35, 14);
      ctx.lineTo(size * 0.35, size - 14);
      ctx.moveTo(size * 0.65, 14);
      ctx.lineTo(size * 0.65, size - 14);
      ctx.moveTo(14, size * 0.5);
      ctx.lineTo(size - 14, size * 0.5);
      ctx.stroke();
    }

    ctx.restore();

    // Outer cozy frame outline
    ctx.strokeStyle = isEmissive ? '#000000' : '#52301f';
    ctx.lineWidth = 14;
    if (style === 'round') {
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.44, 0, Math.PI * 2);
      ctx.stroke();
    } else if (style === 'arched') {
      ctx.beginPath();
      ctx.moveTo(22, size - 16);
      ctx.lineTo(22, 108);
      ctx.arc(size / 2, 108, size / 2 - 22, Math.PI, 0, false);
      ctx.lineTo(size - 22, size - 16);
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(14, 16, size - 28, size - 32, 14);
      ctx.stroke();
    }
  };

  drawInterior(cCtx, false);
  drawInterior(eCtx, true);

  const colorMap = finalizeColorTexture(colorCanvas, 1, 1, false);
  const emissiveMap = finalizeColorTexture(emCanvas, 1, 1, false);
  textureCache.set(colorKey, colorMap);
  textureCache.set(emissiveKey, emissiveMap);

  return { colorMap, emissiveMap };
}

/**
 * Glowing warm amber paned cottage/shop window material.
 */
export function createWarmWindowMaterial(style: WindowStyle): THREE.MeshStandardMaterial {
  const { colorMap, emissiveMap } = createWindowTextures(style);
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fff5dc'),
    map: colorMap,
    emissive: new THREE.Color('#ffbf5e'),
    emissiveMap,
    emissiveIntensity: 1.35,
    roughness: 0.28,
    metalness: 0.05,
  });
}

/**
 * Charming festive red-and-cream checkered square tiles with soft hand-painted mortar bevels.
 */
export function createCheckeredPlazaTexture(): THREE.CanvasTexture {
  const key = 'checkered-plaza';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const cells = 4;
  const cellSize = size / cells;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = mulberry32(2026);

  // Soft creamy mortar groove base
  ctx.fillStyle = '#d5c9b8';
  ctx.fillRect(0, 0, size, size);

  for (let row = 0; row < cells; row++) {
    for (let col = 0; col < cells; col++) {
      const isRed = (row + col) % 2 === 0;
      const x = col * cellSize;
      const y = row * cellSize;
      const pad = 4;
      const w = cellSize - pad * 2;

      const jitter = (rand() - 0.5) * 12;
      if (isRed) {
        const r = Math.min(255, Math.max(0, Math.round(186 + jitter)));
        const g = Math.min(255, Math.max(0, Math.round(52 + jitter * 0.4)));
        const b = Math.min(255, Math.max(0, Math.round(62 + jitter * 0.4)));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
      } else {
        const r = Math.min(255, Math.max(0, Math.round(240 + jitter * 0.5)));
        const g = Math.min(255, Math.max(0, Math.round(231 + jitter * 0.5)));
        const b = Math.min(255, Math.max(0, Math.round(214 + jitter * 0.5)));
        ctx.fillStyle = `rgb(${r},${g},${b})`;
      }

      // Soft rounded tile bevel
      ctx.beginPath();
      ctx.roundRect(x + pad, y + pad, w, w, 10);
      ctx.fill();

      // Subtle painted top-left highlight & bottom-right bevel shadow
      const bevelGrad = ctx.createLinearGradient(x, y, x + cellSize, y + cellSize);
      bevelGrad.addColorStop(0, 'rgba(255,250,242,0.18)');
      bevelGrad.addColorStop(0.5, 'rgba(255,255,255,0)');
      bevelGrad.addColorStop(1, 'rgba(42,18,22,0.14)');
      ctx.fillStyle = bevelGrad;
      ctx.beginPath();
      ctx.roundRect(x + pad, y + pad, w, w, 10);
      ctx.fill();

      // Delicate snowflake/frosting corner speckling
      for (let s = 0; s < 14; s++) {
        const sx = x + pad + rand() * w;
        const sy = y + pad + rand() * w;
        ctx.fillStyle = isRed
          ? 'rgba(255, 240, 232, 0.08)'
          : 'rgba(182, 165, 148, 0.08)';
        ctx.beginPath();
        ctx.arc(sx, sy, 1.5 + rand() * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = finalizeColorTexture(canvas, 5, 5, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Warm terracotta gingerbread-house bricks with creamy icing-like mortar.
 */
export function createBrickTexture(): THREE.CanvasTexture {
  const key = 'gingerbread-brick';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = mulberry32(4109);

  // Creamy mortar background
  ctx.fillStyle = '#eadec9';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset + 4;
      const by = r * rowH + 4;
      const bw = colW - 8;
      const bh = rowH - 8;

      const shade = (rand() - 0.5) * 24;
      const red = Math.round(178 + shade);
      const green = Math.round(88 + shade * 0.55);
      const blue = Math.round(66 + shade * 0.45);
      ctx.fillStyle = `rgb(${red},${green},${blue})`;

      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 8);
      ctx.fill();

      // Soft warm rounded clay highlight
      const hl = ctx.createLinearGradient(bx, by, bx, by + bh);
      hl.addColorStop(0, 'rgba(255, 235, 210, 0.22)');
      hl.addColorStop(0.55, 'rgba(255, 235, 210, 0)');
      hl.addColorStop(1, 'rgba(72, 24, 14, 0.20)');
      ctx.fillStyle = hl;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 8);
      ctx.fill();
    }
  }

  const tex = finalizeColorTexture(canvas, 2, 2, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Cozy warm gingerbread biscuit wall with delicate creamy vanilla icing piping lines.
 */
export function createGingerbreadTrimTexture(): THREE.CanvasTexture {
  const key = 'gingerbread-trim';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  const rand = mulberry32(9912);

  // Baked gingerbread biscuit gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
  baseGrad.addColorStop(0, '#c7834e');
  baseGrad.addColorStop(0.5, '#b87240');
  baseGrad.addColorStop(1, '#a46134');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle baked spice crumb speckles
  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 0.8 + rand() * 2.4;
    ctx.fillStyle =
      rand() > 0.5 ? 'rgba(92, 46, 18, 0.14)' : 'rgba(242, 198, 152, 0.12)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle vertical wood-plank/cookie scoring lines
  ctx.strokeStyle = 'rgba(95, 48, 22, 0.18)';
  ctx.lineWidth = 3;
  for (let x = 32; x < size; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  // Creamy icing horizontal piping trims (top & mid-band)
  const drawScallopBand = (bandY: number) => {
    ctx.strokeStyle = '#f5efe4';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, bandY);
    ctx.lineTo(size, bandY);
    ctx.stroke();

    ctx.lineWidth = 6;
    const arches = 8;
    const step = size / arches;
    for (let i = 0; i < arches; i++) {
      ctx.beginPath();
      ctx.arc(i * step + step * 0.5, bandY + 4, step * 0.48, 0, Math.PI, false);
      ctx.stroke();

      ctx.fillStyle = '#fff9f0';
      ctx.beginPath();
      ctx.arc(i * step + step * 0.5, bandY + step * 0.34, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  drawScallopBand(34);
  drawScallopBand(size - 56);

  // Subtle warm cream dot accents across mid wall
  ctx.fillStyle = 'rgba(248, 238, 222, 0.55)';
  for (let x = 32; x < size; x += 64) {
    ctx.beginPath();
    ctx.arc(x, size * 0.5, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finalizeColorTexture(canvas, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

function drawPaintedSnowflake(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  lineWidth: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(255, 252, 248, 0.94)';
  ctx.fillStyle = 'rgba(255, 252, 248, 0.94)';
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';

  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    ctx.stroke();

    // Outer chevron branches
    const b1 = -radius * 0.62;
    const len1 = radius * 0.28;
    ctx.beginPath();
    ctx.moveTo(0, b1);
    ctx.lineTo(-len1 * 0.72, b1 - len1 * 0.72);
    ctx.moveTo(0, b1);
    ctx.lineTo(len1 * 0.72, b1 - len1 * 0.72);
    ctx.stroke();

    // Inner tiny chevron
    const b2 = -radius * 0.34;
    const len2 = radius * 0.18;
    ctx.beginPath();
    ctx.moveTo(0, b2);
    ctx.lineTo(-len2 * 0.72, b2 - len2 * 0.72);
    ctx.moveTo(0, b2);
    ctx.lineTo(len2 * 0.72, b2 - len2 * 0.72);
    ctx.stroke();

    // Tip pearl dot
    ctx.beginPath();
    ctx.arc(0, -radius, lineWidth * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Center jewel hexagon dot
  ctx.beginPath();
  ctx.arc(0, 0, lineWidth * 1.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Rich ruby-red metallic lacquer base with crisp hand-painted white snowflake motifs.
 */
export function createSnowflakeBaubleTexture(): THREE.CanvasTexture {
  const key = 'snowflake-bauble';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const width = 1024;
  const height = 512;
  const [canvas, ctx] = createCanvas(width, height);
  const rand = mulberry32(1224);

  // Lush candy-ruby lacquer gradient (richer deeper crimson near poles)
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#8d0e1f');
  grad.addColorStop(0.22, '#be172c');
  grad.addColorStop(0.5, '#d42037');
  grad.addColorStop(0.78, '#b81529');
  grad.addColorStop(1, '#7a0c1b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative gold equator dotted ribbon
  ctx.fillStyle = 'rgba(246, 212, 132, 0.25)';
  for (let x = 16; x < width; x += 32) {
    ctx.beginPath();
    ctx.arc(x, height * 0.22, 3, 0, Math.PI * 2);
    ctx.arc(x, height * 0.78, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hero row of large snowflakes along the equator
  const bigCount = 6;
  for (let i = 0; i < bigCount; i++) {
    const cx = ((i + 0.5) / bigCount) * width;
    const cy = height * (0.48 + (i % 2 === 0 ? -0.04 : 0.05));
    drawPaintedSnowflake(ctx, cx, cy, 52, 4.2);
  }

  // Secondary staggered row of smaller crisp snowflakes
  for (let i = 0; i < bigCount; i++) {
    const cx = (i / bigCount) * width + 18;
    drawPaintedSnowflake(ctx, cx, height * 0.29, 28, 2.8);
    drawPaintedSnowflake(ctx, cx + 44, height * 0.71, 28, 2.8);
  }

  // Gentle flurry of painted snow dots & 4-point sparkles
  ctx.fillStyle = 'rgba(255, 250, 245, 0.85)';
  for (let i = 0; i < 110; i++) {
    const x = rand() * width;
    const y = 55 + rand() * (height - 110);
    const r = 1.6 + rand() * 3.4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finalizeColorTexture(canvas, 1, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Ornate dark-chocolate & brushed-gold rounded storybook plaque with glowing cursive
 * "A Journey to Wonder".
 */
export function createWonderSignTexture(): THREE.CanvasTexture {
  const key = 'wonder-sign-plaque';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const width = 1024;
  const height = 384;
  const [canvas, ctx] = createCanvas(width, height);

  // Transparent outer margins with rounded plaque card
  ctx.clearRect(0, 0, width, height);

  // Dark chocolate velvet lacquer plaque background
  const bg = ctx.createLinearGradient(0, 14, 0, height - 14);
  bg.addColorStop(0, '#3a1f16');
  bg.addColorStop(0.5, '#28140e');
  bg.addColorStop(1, '#1f0e0a');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(18, 18, width - 36, height - 36, 72);
  ctx.fill();

  // Warm golden inner glow behind text
  const glow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.52,
    24,
    width * 0.5,
    height * 0.52,
    width * 0.44,
  );
  glow.addColorStop(0, 'rgba(255, 205, 108, 0.28)');
  glow.addColorStop(0.65, 'rgba(255, 175, 72, 0.08)');
  glow.addColorStop(1, 'rgba(255, 175, 72, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.roundRect(24, 24, width - 48, height - 48, 66);
  ctx.fill();

  // Outer thick brushed-gold filigree frame
  const goldGrad = ctx.createLinearGradient(0, 18, width, height - 18);
  goldGrad.addColorStop(0, '#ffe39a');
  goldGrad.addColorStop(0.35, '#e8b654');
  goldGrad.addColorStop(0.7, '#fff0be');
  goldGrad.addColorStop(1, '#cf9434');

  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.roundRect(22, 22, width - 44, height - 44, 68);
  ctx.stroke();

  // Inner thin hairline gold border
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255, 232, 166, 0.72)';
  ctx.beginPath();
  ctx.roundRect(42, 42, width - 84, height - 84, 52);
  ctx.stroke();

  // Ornate 4-point corner sparkles
  const drawFourStar = (x: number, y: number, r: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ffebb2';
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(0, 0, r, 0);
    ctx.quadraticCurveTo(0, 0, 0, r);
    ctx.quadraticCurveTo(0, 0, -r, 0);
    ctx.quadraticCurveTo(0, 0, 0, -r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawFourStar(88, 86, 17);
  drawFourStar(width - 88, 86, 17);
  drawFourStar(88, height - 86, 17);
  drawFourStar(width - 88, height - 86, 17);
  drawFourStar(width * 0.5, 68, 14);
  drawFourStar(width * 0.5, height - 66, 12);

  // Subtle decorative flourish dots flanking center stars
  ctx.fillStyle = 'rgba(255, 226, 152, 0.78)';
  for (const offset of [-36, -22, 22, 36]) {
    ctx.beginPath();
    ctx.arc(width * 0.5 + offset, 68, 3.2, 0, Math.PI * 2);
    ctx.arc(width * 0.5 + offset, height - 66, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous cursive "A Journey to Wonder"
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 700 94px "Georgia", "Palatino Linotype", "Times New Roman", serif';

  ctx.shadowColor = 'rgba(255, 200, 90, 0.92)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#fff3ca';
  ctx.fillText('A Journey to Wonder', width * 0.5, height * 0.52);

  ctx.shadowBlur = 6;
  ctx.fillStyle = '#ffe599';
  ctx.fillText('A Journey to Wonder', width * 0.5, height * 0.52);
  ctx.restore();

  const tex = finalizeColorTexture(canvas, 1, 1, false);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Festive candy-red and cream striped awning fabric texture for bakery & gift shop canopies.
 */
export function createStripedAwningTexture(): THREE.CanvasTexture {
  const key = 'striped-awning';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const stripes = 8;
  const stripeW = size / stripes;

  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#cc2b3a' : '#f7efe0';
    ctx.fillRect(i * stripeW, 0, stripeW, size);

    // Subtle fabric crease shading
    const grad = ctx.createLinearGradient(i * stripeW, 0, (i + 1) * stripeW, 0);
    grad.addColorStop(0, 'rgba(35,10,12,0.12)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.08)');
    grad.addColorStop(1, 'rgba(35,10,12,0.12)');
    ctx.fillStyle = grad;
    ctx.fillRect(i * stripeW, 0, stripeW, size);
  }

  // Gold piping border along lower edge
  ctx.fillStyle = '#e5b85c';
  ctx.fillRect(0, size - 16, size, 10);

  const tex = finalizeColorTexture(canvas, 2, 1, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Storybook warm-glowing radial sprite texture for star crown halo & street lamp glow.
 */
export function createRadialGlowTexture(innerHex = '#fff7d6', outerHex = '#ffaa38'): THREE.CanvasTexture {
  const key = `radial-glow-${innerHex}-${outerHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.48);
  grad.addColorStop(0, innerHex);
  grad.addColorStop(0.28, outerHex);
  grad.addColorStop(0.62, 'rgba(255, 178, 66, 0.22)');
  grad.addColorStop(1, 'rgba(255, 178, 66, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle star-ray shimmer
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    const rayGrad = ctx.createLinearGradient(0, 0, 0, -size * 0.46);
    rayGrad.addColorStop(0, 'rgba(255, 250, 224, 0.45)');
    rayGrad.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(0, -size * 0.46);
    ctx.lineTo(4, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = finalizeColorTexture(canvas, 1, 1, false);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Miniature glowing clock-face texture for the NE Bell Turret.
 */
export function createClockFaceTexture(): THREE.CanvasTexture {
  const key = 'turret-clock-face';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const [canvas, ctx] = createCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.44;

  // Glowing ivory dial
  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, r);
  grad.addColorStop(0, '#fffbf0');
  grad.addColorStop(0.8, '#fae4b4');
  grad.addColorStop(1, '#d9ad68');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Inner filigree ring
  ctx.strokeStyle = '#6c3e20';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  ctx.stroke();

  // Hour ticks
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const isMajor = i % 3 === 0;
    const r0 = r * (isMajor ? 0.66 : 0.74);
    const r1 = r * 0.84;
    ctx.strokeStyle = '#3b2113';
    ctx.lineWidth = isMajor ? 7 : 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Hands set right near Christmas Eve midnight (11:55)
  ctx.strokeStyle = '#2d170d';
  ctx.lineCap = 'round';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - r * 0.24, cy - r * 0.44);
  ctx.stroke();

  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - r * 0.14, cy - r * 0.66);
  ctx.stroke();

  ctx.fillStyle = '#c88b32';
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();

  const tex = finalizeColorTexture(canvas, 1, 1, false);
  textureCache.set(key, tex);
  return tex;
}
