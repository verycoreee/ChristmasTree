export type TrailColorMode = 'azure' | 'theme';

export interface PointerWindState {
  ndcX: number;
  ndcY: number;
  vx: number;
  vy: number;
  active: boolean;
}

interface TrailParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  spriteIdx: number;
  rotation: number;
  vr: number;
}

interface PaletteSpec {
  inner: string;
  mid: string;
  outer: string;
  sparkle: string;
}

const AZURE_PALETTE: PaletteSpec = {
  inner: '#f6fcff',
  mid: '#52c8ff',
  outer: '#1e66ff',
  sparkle: '#a6e9ff',
};

const MAX_PARTICLES = 540;

export class MagicCursorTrail {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private particles: TrailParticle[] = [];
  private sprites: HTMLCanvasElement[] = [];
  private colorMode: TrailColorMode = 'azure';
  private themePalette: PaletteSpec = AZURE_PALETTE;
  private reducedMotion = false;

  private hasLast = false;
  private lastX = 0;
  private lastY = 0;
  private lastMoveTime = 0;
  private pointerNdcX = 0;
  private pointerNdcY = 0;
  private pointerVx = 0;
  private pointerVy = 0;

  private rafId = 0;
  private lastFrameMs = performance.now();
  private destroyed = false;

  private readonly handleResizeBound: () => void;
  private readonly handlePointerMoveBound: (e: PointerEvent) => void;
  private readonly handlePointerDownBound: (e: PointerEvent) => void;
  private readonly handlePointerLeaveBound: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: true });
    if (!context) {
      throw new Error('2D context unavailable for cursor trail');
    }
    this.ctx = context;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.buildSprites(AZURE_PALETTE);
    this.resize();

    this.handleResizeBound = () => this.resize();
    this.handlePointerMoveBound = (e) => this.onPointerMove(e);
    this.handlePointerDownBound = (e) => this.onPointerDown(e);
    this.handlePointerLeaveBound = () => {
      this.hasLast = false;
    };

    window.addEventListener('resize', this.handleResizeBound, { passive: true });
    window.addEventListener('pointermove', this.handlePointerMoveBound, { passive: true });
    window.addEventListener('pointerdown', this.handlePointerDownBound, { passive: true });
    window.addEventListener('pointerleave', this.handlePointerLeaveBound, { passive: true });

    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  public setColorMode(mode: TrailColorMode, themeColors?: string[]): void {
    this.colorMode = mode;
    if (themeColors && themeColors.length >= 2) {
      this.themePalette = {
        inner: '#ffffff',
        mid: themeColors[0],
        outer: themeColors[1],
        sparkle: themeColors[2] ?? themeColors[0],
      };
    }
    this.buildSprites(this.colorMode === 'azure' ? AZURE_PALETTE : this.themePalette);
  }

  public getColorMode(): TrailColorMode {
    return this.colorMode;
  }

  public getPointerState(): PointerWindState {
    const active = performance.now() - this.lastMoveTime < 220;
    return {
      ndcX: this.pointerNdcX,
      ndcY: this.pointerNdcY,
      vx: this.pointerVx,
      vy: this.pointerVy,
      active,
    };
  }

  public burstAt(x: number, y: number, count = 20): void {
    const actualCount = this.reducedMotion ? Math.ceil(count * 0.4) : count;
    for (let i = 0; i < actualCount; i++) {
      const angle = (Math.PI * 2 * i) / actualCount + (Math.random() - 0.5) * 0.35;
      const speed = 1.4 + Math.random() * 4.0;
      const isSparkle = i % 3 === 0;
      this.pushParticle({
        x: x + (Math.random() - 0.5) * 4,
        y: y + (Math.random() - 0.5) * 4,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: isSparkle ? 4 + Math.random() * 4 : 4.5 + Math.random() * 7.5,
        life: 0,
        maxLife: 420 + Math.random() * 340,
        spriteIdx: isSparkle ? 3 : Math.floor(Math.random() * 3),
        rotation: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.08,
      });
    }
  }

  public destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    window.removeEventListener('pointerdown', this.handlePointerDownBound);
    window.removeEventListener('pointerleave', this.handlePointerLeaveBound);
  }

  private resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private buildSprites(palette: PaletteSpec): void {
    this.sprites = [
      this.createOrbSprite(palette.inner, palette.mid, palette.outer, 0.98, 0.88),
      this.createOrbSprite('#e8f7ff', palette.mid, palette.outer, 0.94, 0.78),
      this.createOrbSprite(palette.mid, palette.outer, '#1646d6', 0.92, 0.65),
      this.createSparkleSprite('#ffffff', palette.sparkle),
    ];
  }

  private createOrbSprite(
    c0: string,
    c1: string,
    c2: string,
    coreAlpha: number,
    midAlpha: number
  ): HTMLCanvasElement {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d')!;
    const half = size / 2;
    const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, this.withAlpha(c0, coreAlpha));
    grad.addColorStop(0.32, this.withAlpha(c1, midAlpha));
    grad.addColorStop(0.68, this.withAlpha(c2, 0.42));
    grad.addColorStop(0.9, this.withAlpha(c2, 0.1));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  private createSparkleSprite(core: string, halo: string): HTMLCanvasElement {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d')!;
    const half = size / 2;

    const grad = gctx.createRadialGradient(half, half, 0, half, half, half * 0.72);
    grad.addColorStop(0, this.withAlpha(core, 1));
    grad.addColorStop(0.32, this.withAlpha(halo, 0.52));
    grad.addColorStop(0.75, this.withAlpha(halo, 0.08));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);

    gctx.save();
    gctx.translate(half, half);
    gctx.fillStyle = 'rgba(255,255,255,0.95)';
    for (let i = 0; i < 2; i++) {
      gctx.rotate(Math.PI / 2);
      gctx.beginPath();
      gctx.moveTo(0, -half * 0.84);
      gctx.quadraticCurveTo(2.0, -2.0, half * 0.84, 0);
      gctx.quadraticCurveTo(2.0, 2.0, 0, half * 0.84);
      gctx.quadraticCurveTo(-2.0, 2.0, -half * 0.84, 0);
      gctx.quadraticCurveTo(-2.0, -2.0, 0, -half * 0.84);
      gctx.fill();
    }
    gctx.restore();
    return c;
  }

  private withAlpha(hex: string, alpha: number): string {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return hex;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  private onPointerMove(e: PointerEvent): void {
    const x = e.clientX;
    const y = e.clientY;
    const now = performance.now();

    this.pointerNdcX = (x / Math.max(1, this.width)) * 2 - 1;
    this.pointerNdcY = -((y / Math.max(1, this.height)) * 2 - 1);
    this.lastMoveTime = now;

    if (!this.hasLast) {
      this.lastX = x;
      this.lastY = y;
      this.hasLast = true;
      this.spawnRibbonPoint(x, y, 0, 0, 1);
      return;
    }

    const dx = x - this.lastX;
    const dy = y - this.lastY;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.8) return;

    this.pointerVx = dx;
    this.pointerVy = dy;

    const stepSize = this.reducedMotion ? 11 : 4.5;
    const steps = Math.min(36, Math.max(1, Math.floor(dist / stepSize)));

    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const px = this.lastX + dx * t;
      const py = this.lastY + dy * t;
      this.spawnRibbonPoint(px, py, dx * 0.055, dy * 0.055, dist);
    }

    this.lastX = x;
    this.lastY = y;
  }

  private onPointerDown(e: PointerEvent): void {
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    this.hasLast = true;
    this.burstAt(e.clientX, e.clientY, 18);
  }

  private spawnRibbonPoint(
    x: number,
    y: number,
    inheritedVx: number,
    inheritedVy: number,
    dist: number
  ): void {
    const primaryCount = this.reducedMotion ? 1 : dist > 16 ? 2 : 1;
    const scatterScale = this.reducedMotion ? 4 : 8.5;

    for (let i = 0; i < primaryCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const offset = Math.random() * scatterScale;
      const speedJitter = 0.22 + Math.random() * 0.6;
      const isDeep = Math.random() < 0.42;

      this.pushParticle({
        x: x + Math.cos(angle) * offset,
        y: y + Math.sin(angle) * offset,
        vx: inheritedVx * 0.35 + Math.cos(angle) * speedJitter,
        vy: inheritedVy * 0.35 + Math.sin(angle) * speedJitter - 0.1,
        radius: 5.2 + Math.random() * 7.4,
        life: 0,
        maxLife: 480 + Math.random() * 300,
        spriteIdx: isDeep ? 2 : Math.random() < 0.55 ? 0 : 1,
        rotation: 0,
        vr: 0,
      });
    }

    if (!this.reducedMotion && Math.random() < 0.34) {
      const angle = Math.random() * Math.PI * 2;
      const offset = 6 + Math.random() * 11;
      const useSparkle = Math.random() < 0.38;
      this.pushParticle({
        x: x + Math.cos(angle) * offset,
        y: y + Math.sin(angle) * offset,
        vx: inheritedVx * 0.2 + Math.cos(angle) * (0.4 + Math.random() * 0.75),
        vy: inheritedVy * 0.2 + Math.sin(angle) * (0.4 + Math.random() * 0.75) - 0.16,
        radius: useSparkle ? 3.2 + Math.random() * 3.6 : 2.2 + Math.random() * 3.4,
        life: 0,
        maxLife: 540 + Math.random() * 320,
        spriteIdx: useSparkle ? 3 : 1,
        rotation: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.06,
      });
    }
  }

  private pushParticle(p: TrailParticle): void {
    if (this.particles.length >= MAX_PARTICLES) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  private loop = (now: number): void => {
    if (this.destroyed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const dtMs = Math.min(48, Math.max(4, now - this.lastFrameMs));
    this.lastFrameMs = now;
    const dtFactor = dtMs / 16.667;

    this.pointerVx *= Math.pow(0.86, dtFactor);
    this.pointerVy *= Math.pow(0.86, dtFactor);

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    if (this.particles.length === 0) return;

    ctx.save();

    const damping = Math.pow(0.94, dtFactor);
    let writeIdx = 0;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life += dtMs;
      if (p.life >= p.maxLife) continue;

      p.vx *= damping;
      p.vy *= damping;
      p.x += p.vx * dtFactor;
      p.y += p.vy * dtFactor;
      p.rotation += p.vr * dtFactor;

      const t = p.life / p.maxLife;
      const alpha = Math.pow(1 - t, 1.32);
      const scale = 1 - t * 0.62;
      const r = p.radius * scale;
      const sprite = this.sprites[p.spriteIdx];

      // Vivid cobalt/azure orbs use source-over (pops cleanly on BOTH dark sky AND bright snow, like the reference video!);
      // crisp white-cyan star glints use additive glow!
      ctx.globalCompositeOperation = p.spriteIdx === 3 ? 'lighter' : 'source-over';
      ctx.globalAlpha = alpha;
      if (p.spriteIdx === 3 && p.rotation !== 0) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.drawImage(sprite, -r, -r, r * 2, r * 2);
        ctx.restore();
      } else {
        ctx.drawImage(sprite, p.x - r, p.y - r, r * 2, r * 2);
      }

      this.particles[writeIdx++] = p;
    }

    this.particles.length = writeIdx;
    ctx.restore();
  };
}
