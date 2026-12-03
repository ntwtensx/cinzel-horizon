import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import {
  createPixiButterfly,
  createPixiFlower,
  drawStrokePath,
  drawThornyVinePixi,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  getGlowTexture,
  getPetalTexture,
  getSparkTexture,
  getStarTexture,
  getTaperedCutTexture,
  hexToInt,
  hexToRgba,
  rand,
  sampleFlowingVinePoints,
  sampleSineWavePath,
  sampleSpiralPath,
} from './pixiPrimitives.js';

const DEEP_FOREST = '#041210';
const EMERALD = '#34D399';
const SAGE = '#A4D0C1';
const GOLD = '#F4DDA7';
const SAKURA = '#F472B6';
const AMETHYST = '#C084FC';
const MAGENTA = '#E879F9';
const PEARL = '#FFFBEB';

const SPRING_PALETTE = [SAKURA, GOLD, EMERALD, AMETHYST, '#FB923C', '#6EE7B7', PEARL];
const TREE_PALETTE = ['#A855F7', AMETHYST, MAGENTA, GOLD, SAKURA, SAGE, PEARL];

const NADIA_TEX_CACHE = new Map();

function getLocalTexture(key, w, h, drawFn) {
  if (typeof document === 'undefined') return Texture.WHITE;
  if (NADIA_TEX_CACHE.has(key)) return NADIA_TEX_CACHE.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) drawFn(ctx, w, h);
  const tex = Texture.from(canvas);
  NADIA_TEX_CACHE.set(key, tex);
  return tex;
}

// ==================== Texture 1: ม่านพนาสวรรค์ยามค่ำคืน (normal blend ขับสีกลีบดอกและผีเสื้อให้สว่างตัดฉาก) ====================
function getEnchantedGroveBackdropTexture(variant = 'emerald') {
  return getLocalTexture(`nadia:grove_backdrop:${variant}`, 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = w * 0.48;

    const isAmethyst = variant === 'amethyst';
    const isBlossom = variant === 'blossom';

    const base = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    if (isAmethyst) {
      base.addColorStop(0, 'rgba(11, 3, 26, 0.98)');
      base.addColorStop(0.54, 'rgba(28, 8, 52, 0.92)');
      base.addColorStop(0.82, 'rgba(48, 16, 80, 0.62)');
      base.addColorStop(1, 'rgba(11, 3, 26, 0)');
    } else if (isBlossom) {
      base.addColorStop(0, 'rgba(18, 8, 28, 0.92)');
      base.addColorStop(0.55, 'rgba(26, 20, 44, 0.84)');
      base.addColorStop(0.82, 'rgba(18, 42, 40, 0.52)');
      base.addColorStop(1, 'rgba(12, 18, 26, 0)');
    } else {
      base.addColorStop(0, 'rgba(3, 18, 16, 0.96)');
      base.addColorStop(0.54, 'rgba(8, 34, 30, 0.88)');
      base.addColorStop(0.82, 'rgba(22, 46, 52, 0.54)');
      base.addColorStop(1, 'rgba(3, 18, 16, 0)');
    }
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    const clouds = isAmethyst
      ? [
          [cx - 38, cy - 26, 72, '#A855F7', 0.5],
          [cx + 38, cy - 20, 70, MAGENTA, 0.48],
          [cx + 22, cy + 36, 68, GOLD, 0.38],
          [cx - 30, cy + 32, 64, SAKURA, 0.44],
          [cx, cy, 60, '#7E22CE', 0.45],
        ]
      : isBlossom
        ? [
            [cx - 34, cy - 26, 68, SAKURA, 0.46],
            [cx + 36, cy - 18, 66, EMERALD, 0.44],
            [cx + 24, cy + 34, 66, GOLD, 0.42],
            [cx - 28, cy + 30, 62, AMETHYST, 0.42],
          ]
        : [
            [cx - 36, cy - 24, 68, EMERALD, 0.48],
            [cx + 36, cy - 18, 66, AMETHYST, 0.4],
            [cx + 24, cy + 34, 64, GOLD, 0.36],
            [cx - 28, cy + 30, 60, SAKURA, 0.36],
          ];

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [nx, ny, nr, hex, alpha] of clouds) {
      const ng = ctx.createRadialGradient(nx, ny, 2, nx, ny, nr);
      ng.addColorStop(0, hexToRgba(hex, alpha));
      ng.addColorStop(0.55, hexToRgba(hex, alpha * 0.34));
      ng.addColorStop(1, hexToRgba(hex, 0));
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(nx, ny, nr, 0, Math.PI * 2);
      ctx.fill();
    }

    const motesPal = isAmethyst ? TREE_PALETTE : SPRING_PALETTE;
    for (let i = 0; i < 64; i++) {
      const a = i * 2.39996;
      const dist = Math.sqrt((i + 1) / 64) * (r * 0.86);
      const sx = cx + Math.cos(a) * dist;
      const sy = cy + Math.sin(a) * dist;
      const hex = motesPal[i % motesPal.length];

      if (i % 5 === 0) {
        const len = 5.5 + (i % 3) * 1.8;
        ctx.strokeStyle = hexToRgba(hex, 0.94);
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(sx - len, sy);
        ctx.lineTo(sx + len, sy);
        ctx.moveTo(sx, sy - len);
        ctx.lineTo(sx, sy + len);
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = hexToRgba(hex, 0.88);
        ctx.beginPath();
        ctx.arc(sx, sy, 1.0 + (i % 3) * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  });
}

// ==================== Texture 2: วงแหวนบุปผาพฤกษาไล่สีเส้นเพรียวคม (ไร้เส้นประ) ====================
function getSylvanMandalaTexture(variant = 'emerald') {
  return getLocalTexture(`nadia:mandala:${variant}`, 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = 108;

    const isAmethyst = variant === 'amethyst';
    const isBlossom = variant === 'blossom';

    ctx.save();
    const ringGrad = ctx.createLinearGradient(16, 16, w - 16, h - 16);
    if (isAmethyst) {
      ringGrad.addColorStop(0, '#A855F7');
      ringGrad.addColorStop(0.32, MAGENTA);
      ringGrad.addColorStop(0.65, GOLD);
      ringGrad.addColorStop(1, SAKURA);
    } else if (isBlossom) {
      ringGrad.addColorStop(0, SAKURA);
      ringGrad.addColorStop(0.34, GOLD);
      ringGrad.addColorStop(0.68, EMERALD);
      ringGrad.addColorStop(1, AMETHYST);
    } else {
      ringGrad.addColorStop(0, EMERALD);
      ringGrad.addColorStop(0.35, GOLD);
      ringGrad.addColorStop(0.7, AMETHYST);
      ringGrad.addColorStop(1, SAKURA);
    }

    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(r * 0.3, -r * 0.25, r * 0.72, -r * 0.16, r * 0.88, 0);
      ctx.bezierCurveTo(r * 0.72, r * 0.16, r * 0.3, r * 0.25, 0, 0);
      ctx.closePath();
      ctx.fillStyle = hexToRgba(isAmethyst ? AMETHYST : isBlossom ? SAKURA : EMERALD, 0.14);
      ctx.fill();
      ctx.strokeStyle = ringGrad;
      ctx.lineWidth = 1.45;
      ctx.stroke();
      ctx.restore();
    }

    const pal = isAmethyst ? TREE_PALETTE : SPRING_PALETTE;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const sx = cx + Math.cos(a) * (r * 0.95);
      const sy = cy + Math.sin(a) * (r * 0.95);
      const starR = i % 2 === 0 ? 8.5 : 5;
      ctx.fillStyle = pal[i % pal.length];
      ctx.beginPath();
      ctx.moveTo(sx, sy - starR);
      ctx.quadraticCurveTo(sx + 1.6, sy - 1.6, sx + starR, sy);
      ctx.quadraticCurveTo(sx + 1.6, sy + 1.6, sx, sy + starR);
      ctx.quadraticCurveTo(sx - 1.6, sy + 1.6, sx - starR, sy);
      ctx.quadraticCurveTo(sx - 1.6, sy - 1.6, sx, sy - starR);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = hexToRgba(GOLD, 0.84);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });
}

// ==================== Texture 3: ประกายบุปผาดารา 6 กลีบขนาดใหญ่คมชัด ====================
function getBloomFlareTexture(hex = EMERALD, coreHex = GOLD) {
  return getLocalTexture(`nadia:bloom_flare:${hex}:${coreHex}`, 128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 56);
    halo.addColorStop(0, '#FFFFFF');
    halo.addColorStop(0.24, hexToRgba(hex, 0.9));
    halo.addColorStop(0.56, hexToRgba(hex, 0.32));
    halo.addColorStop(1, hexToRgba(hex, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(22, -13, 56, 0);
      ctx.quadraticCurveTo(22, 13, 0, 0);
      ctx.closePath();
      ctx.fillStyle = hexToRgba(hex, 0.86);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(16, -5.5, 42, 0);
      ctx.quadraticCurveTo(16, 5.5, 0, 0);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();
    }

    const core = ctx.createRadialGradient(cx, cy, 1, cx, cy, 16);
    core.addColorStop(0, '#FFFFFF');
    core.addColorStop(0.5, hexToRgba(coreHex, 0.95));
    core.addColorStop(1, hexToRgba(coreHex, 0));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
  });
}

// ==================== Texture 4: กลีบดอกมหาบุปผาศักดิ์สิทธิ์ ====================
function getSacredPetalTexture(baseHex = '#7E22CE', midHex = '#E879F9', tipHex = '#FFFBEB') {
  return getLocalTexture(`nadia:sacred_petal:${baseHex}:${midHex}:${tipHex}`, 176, 108, (ctx, w, h) => {
    const cy = h / 2;

    const tracePetal = () => {
      ctx.beginPath();
      ctx.moveTo(10, cy);
      ctx.bezierCurveTo(40, 8, 118, 6, w - 10, cy);
      ctx.bezierCurveTo(118, h - 6, 40, h - 8, 10, cy);
      ctx.closePath();
    };

    ctx.save();
    const softGrad = ctx.createLinearGradient(8, cy, w - 8, cy);
    softGrad.addColorStop(0, hexToRgba(baseHex, 0.35));
    softGrad.addColorStop(0.55, hexToRgba(midHex, 0.25));
    softGrad.addColorStop(1, hexToRgba(tipHex, 0.12));
    tracePetal();
    ctx.strokeStyle = softGrad;
    ctx.lineWidth = 10;
    ctx.stroke();

    const bodyGrad = ctx.createLinearGradient(10, cy, w - 10, cy);
    bodyGrad.addColorStop(0, hexToRgba(baseHex, 0.88));
    bodyGrad.addColorStop(0.42, hexToRgba(midHex, 0.78));
    bodyGrad.addColorStop(0.84, hexToRgba(tipHex, 0.82));
    bodyGrad.addColorStop(1, 'rgba(255, 255, 255, 0.96)');
    tracePetal();
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    ctx.strokeStyle = hexToRgba(tipHex, 0.62);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(16, cy);
    ctx.lineTo(w - 18, cy);
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(GOLD, 0.44);
    ctx.lineWidth = 1.1;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(22, cy);
      ctx.bezierCurveTo(64, cy + dir * 20, 114, cy + dir * 18, w - 26, cy + dir * 4);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(34, cy);
      ctx.bezierCurveTo(72, cy + dir * 32, 112, cy + dir * 28, w - 34, cy + dir * 8);
      ctx.stroke();
    }

    const rimGrad = ctx.createLinearGradient(10, cy, w - 10, cy);
    rimGrad.addColorStop(0, hexToRgba(midHex, 0.65));
    rimGrad.addColorStop(0.55, hexToRgba(GOLD, 0.92));
    rimGrad.addColorStop(1, '#FFFFFF');
    tracePetal();
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    const tipGlow = ctx.createRadialGradient(w - 14, cy, 1, w - 14, cy, 18);
    tipGlow.addColorStop(0, '#FFFFFF');
    tipGlow.addColorStop(0.45, hexToRgba(tipHex, 0.72));
    tipGlow.addColorStop(1, hexToRgba(tipHex, 0));
    ctx.fillStyle = tipGlow;
    ctx.beginPath();
    ctx.arc(w - 14, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

// ==================== Texture 5: ใจกลางเกสรทองคำเรืองแสงของมหาบุปผา ====================
function getStamenHeartTexture() {
  return getLocalTexture('nadia:stamen_heart_v1', 192, 192, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, 86);
    aura.addColorStop(0, '#FFFFFF');
    aura.addColorStop(0.24, hexToRgba(GOLD, 0.95));
    aura.addColorStop(0.52, hexToRgba(MAGENTA, 0.48));
    aura.addColorStop(0.78, hexToRgba(EMERALD, 0.24));
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 86, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const isLong = i % 2 === 0;
      const len = isLong ? 66 : 48;
      const tx = cx + Math.cos(a) * len;
      const ty = cy + Math.sin(a) * len;

      ctx.strokeStyle = isLong ? hexToRgba(GOLD, 0.94) : hexToRgba(PEARL, 0.85);
      ctx.lineWidth = isLong ? 2.0 : 1.35;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      const dotHex = isLong ? '#FDE047' : i % 4 === 1 ? SAKURA : EMERALD;
      const dotHalo = ctx.createRadialGradient(tx, ty, 0.5, tx, ty, isLong ? 9 : 6.5);
      dotHalo.addColorStop(0, '#FFFFFF');
      dotHalo.addColorStop(0.45, hexToRgba(dotHex, 0.9));
      dotHalo.addColorStop(1, hexToRgba(dotHex, 0));
      ctx.fillStyle = dotHalo;
      ctx.beginPath();
      ctx.arc(tx, ty, isLong ? 9 : 6.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
  });
}

function addGroveBackdrop(
  fx,
  x,
  y,
  maxDiameter,
  { delay = 0, dur = 1800, peak = 0.88, variant = 'emerald', rotSpeed = 0.2 } = {}
) {
  const sp = new Sprite(getEnchantedGroveBackdropTexture(variant));
  sp.anchor.set(0.5);
  sp.position.set(x, y);
  sp.width = maxDiameter * 0.25;
  sp.height = maxDiameter * 0.25;
  sp.alpha = 0;
  sp.blendMode = 'normal';
  fx.addChild(sp);

  fx.addUpdater((mt) => {
    const lt = mt - delay;
    if (lt < 0 || lt > dur) {
      sp.alpha = 0;
      return;
    }
    const p = lt / dur;
    const grow = easeOutExpo(Math.min(1, p / 0.24));
    const sz = maxDiameter * (0.28 + grow * 0.72);
    sp.width = sz;
    sp.height = sz;
    sp.rotation = (lt / 1000) * rotSpeed;
    const fade = p < 0.16 ? p / 0.16 : p < 0.72 ? 1 : Math.max(0, 1 - (p - 0.72) / 0.28);
    sp.alpha = fade * peak;
  });

  return sp;
}

export const PIXI_NADIA_HANDLERS = {
  // ==================== 1. ★ แส้หนามพฤกษา (Thorn Whip) ====================
  thorn_whip(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1960);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;

    const latchAt = 280;
    const yankStart = 480;
    const yankPeak = 580;

    addGroveBackdrop(fx, p2.x, p2.y, 170, {
      delay: 140,
      dur: 1520,
      peak: 0.82,
      variant: 'emerald',
      rotSpeed: 0.28,
    });

    const whipG = new Graphics();
    whipG.blendMode = 'add';
    fx.addChild(whipG);

    const whipFlares = Array.from({ length: 5 }).map((_, i) => {
      const hex = i % 2 === 0 ? SAKURA : i === 1 ? EMERALD : GOLD;
      const sp = new Sprite(getBloomFlareTexture(hex, PEARL));
      sp.anchor.set(0.5);
      const baseSz = i === 4 ? 76 : rand(44, 62);
      sp.width = baseSz;
      sp.height = baseSz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return {
        node: sp,
        tFrac: (i + 1) / 5.2,
        baseSz,
        phase: rand(0, Math.PI * 2),
      };
    });

    const gripCoil = new Container();
    gripCoil.position.set(p2.x, p2.y);
    gripCoil.alpha = 0;

    const coilG = new Graphics();
    coilG.blendMode = 'add';
    drawStrokePath(coilG, sampleSpiralPath(0, 0, 12, 40, 2.4, 0, 38), {
      colorHex: EMERALD,
      width: 5.6,
      alpha: 0.96,
    });
    drawStrokePath(coilG, sampleSpiralPath(0, 0, 10, 36, 2.2, Math.PI, 34), {
      colorHex: SAKURA,
      width: 3.6,
      alpha: 0.94,
    });
    drawStrokePath(coilG, sampleSpiralPath(0, 0, 8, 30, 1.8, Math.PI * 0.5, 28), {
      colorHex: GOLD,
      width: 2.2,
      alpha: 0.86,
    });
    gripCoil.addChild(coilG);
    fx.addChild(gripCoil);

    fx.addUpdater((mt) => {
      whipG.clear();
      let mainPts = [];

      if (mt <= 1320) {
        let progress = 1;
        let bend = 0;
        let waveAmp = 0;
        const phase = mt * 0.022;
        let alpha = 1;
        let endPt = p2;

        if (mt < latchAt) {
          const p = easeOutCubic(mt / latchAt);
          progress = p;
          bend = Math.min(80, len * 0.46) * Math.sin(p * Math.PI * 0.88);
          waveAmp = 16 * (1 - p * 0.25);
        } else if (mt < yankStart) {
          const p = (mt - latchAt) / (yankStart - latchAt);
          bend = Math.min(36, len * 0.22) * (1 - p);
          waveAmp = 7 * (1 - p * 0.75) + Math.sin(mt * 0.14) * 2.8 * p;
        } else if (mt < 820) {
          const p = (mt - yankStart) / (820 - yankStart);
          const pullCurve = Math.sin(Math.min(1, p * 1.15) * Math.PI);
          const yankBack = pullCurve * Math.min(44, len * 0.4);
          endPt = { x: p2.x - ux * yankBack, y: p2.y - uy * yankBack };
          bend = Math.sin(mt * 0.1) * 8 * (1 - p);
          waveAmp = Math.sin(mt * 0.13) * 5 * (1 - p);
        } else {
          const p = (mt - 820) / 500;
          bend = -16 * p;
          waveAmp = 7 * p;
          alpha = Math.max(0, 1 - p);
        }

        mainPts = sampleFlowingVinePoints(p1, endPt, {
          bend,
          waveAmp,
          waveCycles: 1.8,
          phase,
          steps: 24,
          progress,
        });
        drawThornyVinePixi(whipG, mainPts, {
          width: 7.4,
          vineHex: EMERALD,
          glowHex: SAGE,
          thornHex: SAKURA,
          coreHex: GOLD,
          thornEvery: 3,
          thornLen: 14,
          alpha,
          leafTips: true,
        });

        const subPts = sampleFlowingVinePoints(p1, endPt, {
          bend: -bend * 0.45,
          waveAmp: waveAmp * 1.15,
          waveCycles: 2.4,
          phase: phase + Math.PI,
          steps: 22,
          progress,
        });
        drawThornyVinePixi(whipG, subPts, {
          width: 3.8,
          vineHex: AMETHYST,
          glowHex: EMERALD,
          thornHex: GOLD,
          coreHex: '#FFFFFF',
          thornEvery: 4,
          thornLen: 9.5,
          alpha: alpha * 0.9,
          leafTips: false,
        });

        for (const fl of whipFlares) {
          const idx = Math.floor(fl.tFrac * (mainPts.length - 1));
          const pt = mainPts[idx];
          if (!pt || progress < fl.tFrac) {
            fl.node.alpha = 0;
            continue;
          }
          const yankBoost = mt >= yankStart && mt < 840 ? 1.32 : 0.9;
          const tw = 0.8 + Math.sin(mt * 0.02 + fl.phase) * 0.25;
          const sz = fl.baseSz * yankBoost * tw;
          fl.node.position.set(pt.x, pt.y);
          fl.node.width = sz;
          fl.node.height = sz;
          fl.node.rotation = mt * 0.004 + fl.phase;
          fl.node.alpha = alpha * 0.92;
        }
      } else {
        for (const fl of whipFlares) fl.node.alpha = 0;
      }

      if (mt >= latchAt - 20 && mt < 1080) {
        const lt = mt - (latchAt - 20);
        let sc = 1;
        let pullShift = 0;

        if (mt < yankStart) {
          const p = (mt - (latchAt - 20)) / (yankStart - (latchAt - 20));
          sc = 1.42 - easeOutExpo(p) * 0.45;
        } else if (mt < 840) {
          const p = (mt - yankStart) / (840 - yankStart);
          sc = 0.96 - Math.sin(p * Math.PI) * 0.24;
          pullShift = easeOutExpo(Math.min(1, (mt - yankStart) / 220)) * Math.min(36, len * 0.36);
        } else {
          sc = 0.82;
          pullShift = Math.min(36, len * 0.36);
        }

        gripCoil.position.set(p2.x - ux * pullShift, p2.y - uy * pullShift);
        gripCoil.scale.set(sc);
        gripCoil.rotation = (lt / 1000) * 2.4;
        gripCoil.alpha = mt < 780 ? 0.96 : Math.max(0, 0.96 * (1 - (mt - 780) / 300));
      } else {
        gripCoil.alpha = 0;
      }
    });

    fx.addGlowBurst(p2.x, p2.y, EMERALD, 22, 128, latchAt, 400, 0.9);
    fx.addShockwave(p2.x, p2.y, EMERALD, 12, 62, latchAt, 420, 0.9);

    fx.addGlowBurst(p2.x, p2.y, SAKURA, 30, 182, yankPeak, 560, 0.96);
    fx.addShockwave(p2.x, p2.y, SAKURA, 68, 10, yankPeak - 30, 440, 0.96);
    fx.addShockwave(p2.x, p2.y, EMERALD, 14, 84, yankPeak, 560, 0.94);
    fx.addShockwave(p2.x, p2.y, GOLD, 10, 68, yankPeak + 55, 520, 0.88);
    fx.addBloom(createPixiFlower(p2.x, p2.y, SAKURA, PEARL, 1.32, 6), yankPeak, 1.2, 1.1, 1050);

    fx.spawnParticles(p2.x, p2.y, 34, SPRING_PALETTE, {
      kind: 'petal',
      speedMin: 60,
      speedMax: 235,
      upDraft: 42,
      delayBase: yankPeak - 20,
      sizeMin: 16,
      sizeMax: 30,
    });
    fx.spawnParticles(p2.x, p2.y, 24, [SAKURA, GOLD, EMERALD, '#FFFFFF'], {
      kind: 'spark',
      speedMin: 95,
      speedMax: 270,
      delayBase: yankPeak,
    });
  },

  // ==================== 2. ★ พิโรธแห่งพงไพร (Nature's Wrath) — ลำแสงบุปผา + ฝูงผีเสื้อเรืองแสงและกลีบดอกไม้พริ้วตามเส้น ====================
  natures_wrath(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(2240);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    const rad = Math.atan2(dy, dx);
    const ux = dx / len;
    const uy = dy / len;
    const nx = -uy;
    const ny = ux;

    const fireAt = 240;
    const impactAt = 480; // ตรง impactMs = 480ms
    const beamTravel = impactAt - fireAt;

    const muzzlePt = {
      x: p1.x + ux * Math.min(26, len * 0.25),
      y: p1.y + uy * Math.min(26, len * 0.25),
    };
    const beamDist = Math.hypot(p2.x - muzzlePt.x, p2.y - muzzlePt.y) || 1;

    addGroveBackdrop(fx, p2.x, p2.y, 224, {
      delay: impactAt - 80,
      dur: 1680,
      peak: 0.9,
      variant: 'blossom',
      rotSpeed: -0.24,
    });

    const darkBeamG = new Graphics();
    darkBeamG.blendMode = 'normal';
    fx.addChild(darkBeamG);

    const muzzleGroup = new Container();
    muzzleGroup.position.set(muzzlePt.x, muzzlePt.y);

    const muzzleMandala = new Sprite(getSylvanMandalaTexture('blossom'));
    muzzleMandala.anchor.set(0.5);
    muzzleMandala.width = 96;
    muzzleMandala.height = 96;
    muzzleMandala.alpha = 0;
    muzzleMandala.blendMode = 'add';
    muzzleGroup.addChild(muzzleMandala);

    const muzzleGlow = new Sprite(getGlowTexture(EMERALD));
    muzzleGlow.anchor.set(0.5);
    muzzleGlow.width = 92;
    muzzleGlow.height = 92;
    muzzleGlow.alpha = 0;
    muzzleGlow.blendMode = 'add';
    muzzleGroup.addChild(muzzleGlow);

    const muzzlePetals = Array.from({ length: 8 }).map((_, i) => {
      const hex = SPRING_PALETTE[i % SPRING_PALETTE.length];
      const sp = new Sprite(getPetalTexture(hex, PEARL));
      sp.anchor.set(0.2, 0.5);
      sp.width = 32;
      sp.height = 18;
      sp.alpha = 0;
      sp.blendMode = 'add';
      muzzleGroup.addChild(sp);
      return { node: sp, baseAng: (i / 8) * Math.PI * 2 };
    });

    const beamG = new Graphics();
    beamG.blendMode = 'add';
    fx.addChild(beamG, muzzleGroup);

    // ประกายบุปผาดาราขนาดใหญ่เกิดพร้อมปลายลำแสงตลอดแนว
    const spineCount = Math.max(5, Math.min(10, Math.round(beamDist / 58)));
    const spineBlooms = Array.from({ length: spineCount }).map((_, i) => {
      const frac = (i + 0.5) / spineCount;
      const dist = frac * beamDist;
      const hex = SPRING_PALETTE[i % SPRING_PALETTE.length];
      const baseSz = i % 2 === 0 ? rand(72, 90) : rand(54, 68);
      const sp = new Sprite(getBloomFlareTexture(hex, GOLD));
      sp.anchor.set(0.5);
      sp.width = baseSz;
      sp.height = baseSz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return {
        node: sp,
        dist,
        perp: (i % 2 === 0 ? 1 : -1) * rand(2, 12),
        baseSz,
        spawnAt: null,
        phase: rand(0, Math.PI * 2),
        rotSpd: (i % 2 === 0 ? 1 : -1) * rand(0.0025, 0.005),
      };
    });

    // กลีบดอกไม้ 34 กลีบ + ประกายแสงพุ่งวนเป็นเกลียวตามแนวลำแสงอย่างสวยงาม
    const streamNodes = Array.from({ length: 34 }).map((_, i) => {
      const hex = SPRING_PALETTE[i % SPRING_PALETTE.length];
      const isPetal = i % 5 !== 4; // เน้นกลีบดอกไม้ 80%
      const sz = isPetal ? rand(17, 30) : rand(14, 24);
      const sp = new Sprite(isPetal ? getPetalTexture(hex, PEARL) : getSparkTexture(hex));
      sp.anchor.set(0.5);
      sp.width = isPetal ? sz * 1.38 : sz * 1.65;
      sp.height = isPetal ? sz * 0.8 : sz * 0.44;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return {
        node: sp,
        isPetal,
        delay: fireAt + i * 18,
        dur: rand(340, 560),
        swirlAmp: rand(14, 34),
        swirlPhase: rand(0, Math.PI * 2),
        driftEnd: rand(-26, 26),
      };
    });

    // ผีเสื้อภูตพราย 7 ตัวบินเรียงตามเกลียวลำแสงแล้วโผขึ้นฟ้าตอนปะทะ
    const beamButterflies = Array.from({ length: 7 }).map((_, i) => {
      const scaleBase = rand(0.92, 1.32);
      const wingHex = SPRING_PALETTE[i % SPRING_PALETTE.length];
      const bf = fx.addChild(createPixiButterfly(wingHex, PEARL, scaleBase));
      bf.alpha = 0;
      return {
        node: bf,
        scaleBase,
        delay: fireAt + i * 52,
        life: rand(880, 1180),
        swirlAmp: rand(18, 38) * (i % 2 === 0 ? 1 : -1),
        swirlCycles: rand(1.4, 2.2),
        phase: rand(0, Math.PI * 2),
        scatterX: rand(-48, 48),
        scatterY: rand(-68, -22),
      };
    });

    // ผีเสื้อ 4 ตัวเพิ่มเติมบินแตกตัวออกจากดอกบัวตรงจุดปะทะ (480ms)
    const impactButterflies = Array.from({ length: 4 }).map((_, i) => {
      const scaleBase = rand(0.95, 1.35);
      const bf = fx.addChild(createPixiButterfly(SPRING_PALETTE[(i + 2) % SPRING_PALETTE.length], PEARL, scaleBase));
      bf.alpha = 0;
      return {
        node: bf,
        scaleBase,
        ang0: (i / 4) * Math.PI * 2 + rand(-0.3, 0.3),
        speed: rand(1.3, 2.0) * (i % 2 === 0 ? 1 : -1),
        climb: rand(56, 98),
        phase: rand(0, Math.PI * 2),
        delay: impactAt + i * 48,
        life: 1380,
      };
    });

    const lance = new Container();
    lance.rotation = rad;
    const l1 = new Sprite(getTaperedCutTexture(EMERALD, PEARL));
    l1.anchor.set(0.5);
    l1.width = 108;
    l1.height = 38;
    l1.blendMode = 'add';
    const l2 = new Sprite(getTaperedCutTexture(SAKURA, '#FFFFFF'));
    l2.anchor.set(0.5);
    l2.width = 74;
    l2.height = 22;
    l2.blendMode = 'add';
    lance.addChild(l1, l2);
    fx.addProjectile(lance, muzzlePt, p2, beamTravel, fireAt);

    fx.addGlowBurst(muzzlePt.x, muzzlePt.y, EMERALD, 24, 152, fireAt, 520, 0.96);
    fx.addShockwave(muzzlePt.x, muzzlePt.y, GOLD, 10, 68, fireAt, 480, 0.92);

    fx.addUpdater((mt) => {
      darkBeamG.clear();
      beamG.clear();

      if (mt < 720) {
        if (mt < fireAt) {
          const cp = easeOutCubic(mt / fireAt);
          muzzleMandala.alpha = cp * 0.9;
          muzzleMandala.rotation = mt * 0.006;
          muzzleMandala.scale.set(0.4 + cp * 0.7);
          muzzleGlow.alpha = cp * 0.92;
          muzzleGlow.scale.set(0.5 + cp * 0.75);
          for (const mp of muzzlePetals) {
            const r = 38 * (1 - cp * 0.65);
            const a = mp.baseAng + cp * 2.1;
            mp.node.position.set(Math.cos(a) * r, Math.sin(a) * r);
            mp.node.rotation = a + Math.PI;
            mp.node.alpha = Math.min(0.98, cp * 1.45);
          }
        } else {
          const rp = (mt - fireAt) / 480;
          const fade = Math.max(0, 1 - rp);
          muzzleMandala.alpha = fade * 0.85;
          muzzleMandala.rotation = mt * 0.008;
          muzzleMandala.scale.set(1.1 + rp * 0.45);
          muzzleGlow.alpha = fade * 0.88;
          muzzleGlow.scale.set(1.25 + rp * 0.5);
          for (const mp of muzzlePetals) {
            const r = 13 + easeOutExpo(rp) * 34;
            const a = mp.baseAng + 2.1 + rp * 1.2;
            mp.node.position.set(Math.cos(a) * r, Math.sin(a) * r);
            mp.node.rotation = a;
            mp.node.alpha = fade * 0.92;
          }
        }
      } else {
        muzzleMandala.alpha = 0;
        muzzleGlow.alpha = 0;
        for (const mp of muzzlePetals) mp.node.alpha = 0;
      }

      if (mt >= fireAt) {
        const bt = mt - fireAt;
        const reach = easeOutExpo(Math.min(1, bt / beamTravel));
        const curLen = beamDist * reach;
        const tip = {
          x: muzzlePt.x + (p2.x - muzzlePt.x) * reach,
          y: muzzlePt.y + (p2.y - muzzlePt.y) * reach,
        };
        const fade = bt < 560 ? 1 : Math.max(0, 1 - (bt - 560) / 560);

        if (fade > 0.01) {
          const pulse = 1 + Math.sin(bt * 0.042) * 0.14;
          const wScale = pulse * (0.45 + fade * 0.55);

          darkBeamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(tip.x, tip.y);
          darkBeamG.stroke({ width: 46 * wScale, color: hexToInt(DEEP_FOREST), alpha: fade * 0.76, cap: 'round' });

          beamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(tip.x, tip.y);
          beamG.stroke({ width: 36 * wScale, color: hexToInt(EMERALD), alpha: fade * 0.48, cap: 'round' });
          beamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(tip.x, tip.y);
          beamG.stroke({ width: 20 * wScale, color: hexToInt(SAGE), alpha: fade * 0.86, cap: 'round' });
          beamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(tip.x, tip.y);
          beamG.stroke({ width: 11 * wScale, color: hexToInt(GOLD), alpha: fade * 0.9, cap: 'round' });
          beamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(tip.x, tip.y);
          beamG.stroke({ width: 5.5 * fade, color: 0xffffff, alpha: fade, cap: 'round' });

          const cycles = Math.max(2.6, len / 74);
          const amp = 22 * (0.55 + fade * 0.45);
          const phase = -bt * 0.036;
          drawStrokePath(beamG, sampleSineWavePath(muzzlePt, tip, cycles, amp, phase, 32), {
            colorHex: SAKURA,
            width: 5.8,
            alpha: fade * 0.92,
          });
          drawStrokePath(beamG, sampleSineWavePath(muzzlePt, tip, cycles, amp * 0.9, phase + (Math.PI * 2) / 3, 32), {
            colorHex: AMETHYST,
            width: 5.0,
            alpha: fade * 0.88,
          });
          drawStrokePath(beamG, sampleSineWavePath(muzzlePt, tip, cycles, amp * 0.85, phase + (Math.PI * 4) / 3, 32), {
            colorHex: GOLD,
            width: 4.6,
            alpha: fade * 0.92,
          });
        }

        for (const sb of spineBlooms) {
          if (curLen < sb.dist || fade <= 0.01) {
            sb.node.alpha = 0;
            continue;
          }
          if (sb.spawnAt === null) sb.spawnAt = bt;
          const age = bt - sb.spawnAt;
          const pop = age < 110 ? 0.35 + easeOutExpo(age / 110) * 0.92 : 1.27 - Math.min(0.24, ((age - 110) / 260) * 0.24);
          const tw = 0.88 + Math.sin(age * 0.022 + sb.phase) * 0.2;
          const sz = sb.baseSz * pop * tw * (0.55 + fade * 0.45);
          sb.node.position.set(
            muzzlePt.x + ux * sb.dist + nx * sb.perp,
            muzzlePt.y + uy * sb.dist + ny * sb.perp
          );
          sb.node.width = sz;
          sb.node.height = sz;
          sb.node.rotation = age * sb.rotSpd + sb.phase;
          sb.node.alpha = Math.min(1, fade * 1.1);
        }
      }

      // กลีบดอกไม้พริ้ววนตามแนวลำแสง
      for (const st of streamNodes) {
        const lt = mt - st.delay;
        if (lt < 0 || lt > st.dur) {
          st.node.alpha = 0;
          continue;
        }
        const sp = lt / st.dur;
        const off =
          Math.sin(sp * Math.PI * 3.2 + st.swirlPhase) * st.swirlAmp * Math.sin(sp * Math.PI) +
          sp * st.driftEnd;
        st.node.position.set(
          muzzlePt.x + (p2.x - muzzlePt.x) * sp + nx * off,
          muzzlePt.y + (p2.y - muzzlePt.y) * sp + ny * off
        );
        st.node.rotation = st.isPetal ? rad + sp * 5.2 + st.swirlPhase : rad;
        st.node.alpha = Math.sin(sp * Math.PI) * 0.98;
      }

      // ผีเสื้อ 7 ตัวบินตามเกลียวลำแสงแล้วโผกระจายออกตรงปลายทาง
      for (const bf of beamButterflies) {
        const lt = mt - bf.delay;
        if (lt < 0 || lt > bf.life) {
          bf.node.alpha = 0;
          continue;
        }
        const p = lt / bf.life;
        const travelP = easeOutCubic(Math.min(1, p / 0.58));
        const afterP = p > 0.58 ? (p - 0.58) / 0.42 : 0;
        const swirl =
          Math.sin(travelP * Math.PI * 2 * bf.swirlCycles + bf.phase) *
          bf.swirlAmp *
          (0.45 + Math.sin(travelP * Math.PI) * 0.55);

        const bx = muzzlePt.x + (p2.x - muzzlePt.x) * travelP + nx * swirl + bf.scatterX * easeOutCubic(afterP);
        const by = muzzlePt.y + (p2.y - muzzlePt.y) * travelP + ny * swirl + bf.scatterY * easeOutCubic(afterP);

        bf.node.position.set(bx, by);
        bf.node.rotation = rad + Math.PI / 2 + Math.cos(travelP * Math.PI * 2 * bf.swirlCycles + bf.phase) * 0.45;
        const flap = (0.32 + Math.abs(Math.sin(lt * 0.026 + bf.phase)) * 0.78) * bf.scaleBase;
        bf.node.scale.set(flap, bf.scaleBase);
        bf.node.alpha = p < 0.12 ? p / 0.12 : Math.pow(1 - (p - 0.12) / 0.88, 1.18);
      }

      // ผีเสื้อ 4 ตัวบินวนออกจากจุดปะทะ
      for (const ib of impactButterflies) {
        const lt = mt - ib.delay;
        if (lt < 0 || lt > ib.life) {
          ib.node.alpha = 0;
          continue;
        }
        const p = lt / ib.life;
        const sec = lt / 1000;
        const a = ib.ang0 + sec * ib.speed;
        const r = 16 + easeOutCubic(p) * 74;
        ib.node.position.set(
          p2.x + Math.cos(a) * r,
          p2.y + Math.sin(a) * r * 0.85 - p * ib.climb
        );
        ib.node.rotation = a + Math.PI / 2;
        const flap = (0.34 + Math.abs(Math.sin(lt * 0.024 + ib.phase)) * 0.76) * ib.scaleBase;
        ib.node.scale.set(flap, ib.scaleBase);
        ib.node.alpha = p < 0.14 ? p / 0.14 : Math.pow(1 - (p - 0.14) / 0.86, 1.25);
      }
    });

    // จังหวะปะทะ (480ms): ระเบิดดอกบัว 3 ชั้น + กลีบดอกไม้ฟุ้งเต็มวง
    fx.addGlowBurst(p2.x, p2.y, '#FFFFFF', 40, 224, impactAt, 640, 0.98);
    fx.addGlowBurst(p2.x, p2.y, SAKURA, 30, 198, impactAt + 30, 700, 0.9);
    fx.addShockwave(p2.x, p2.y, EMERALD, 16, 108, impactAt, 740, 0.98);
    fx.addShockwave(p2.x, p2.y, SAKURA, 14, 92, impactAt + 55, 700, 0.92);
    fx.addShockwave(p2.x, p2.y, GOLD, 12, 78, impactAt + 110, 660, 0.88);

    fx.addBloom(createPixiFlower(p2.x, p2.y, SAKURA, PEARL, 1.65, 6), impactAt, 1.3, 1.2);
    fx.addBloom(createPixiFlower(p2.x, p2.y, EMERALD, GOLD, 1.26, 6), impactAt + 35, 1.24, -1.4);
    fx.addBloom(createPixiFlower(p2.x, p2.y, AMETHYST, '#FFFFFF', 0.94, 5), impactAt + 70, 1.18, 1.6);

    fx.spawnParticles(p2.x, p2.y, 58, SPRING_PALETTE, {
      kind: 'petal',
      delayBase: impactAt - 10,
      speedMin: 75,
      speedMax: 285,
      upDraft: 42,
      lifeMin: 720,
      lifeMax: 1450,
      sizeMin: 16,
      sizeMax: 32,
    });
    fx.spawnParticles(p2.x, p2.y, 28, [GOLD, SAGE, SAKURA, '#FFFFFF'], {
      kind: 'star',
      delayBase: impactAt,
      speedMin: 60,
      speedMax: 235,
      sizeMin: 14,
      sizeMax: 26,
    });
  },

  // ==================== 3. ★ เถาวัลย์พันธนาการ (Vine Ensnarement) — ตัดเถาวัลย์เลื้อยยาวออก เหลือรากแผ่จากใต้เท้าแล้วโค้งหุ้มตัวเป้าหมาย ====================
  vine_ensnarement(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2080);
    const wrapLockAt = 520; // ตรง impactMs = 520ms

    // ฉากเงาพนาสวรรค์บางๆ + วงแหวนบอกขอบเขตพื้นที่ 3×3
    addGroveBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.35, {
      dur: 1920,
      peak: 0.78,
      variant: 'emerald',
      rotSpeed: 0.14,
    });

    const areaRing = new Sprite(getSylvanMandalaTexture('emerald'));
    areaRing.anchor.set(0.5);
    areaRing.position.set(fxCenter.x, fxCenter.y);
    areaRing.width = areaR * 1.92;
    areaRing.height = areaR * 1.92;
    areaRing.blendMode = 'add';
    fx.addSpinner(areaRing, 0.3, 1, 1880);

    fx.addShockwave(fxCenter.x, fxCenter.y, EMERALD, 16, areaR * 1.04, 60, 760, 0.78);

    const wrapTargets = hitPoints.length > 0 ? hitPoints : [fxCenter];
    const rootG = new Graphics();
    rootG.blendMode = 'add';
    fx.addChild(rootG);

    // ข้อมูลกระเปาะรากหุ้มของแต่ละเป้าหมาย (ราก 7 แขนงแผ่ออกรอบฐาน -> โค้งยกขึ้นโอบหุ้มเข้าหากันตรงกลาง)
    const cocoons = wrapTargets.map((pt, idx) => {
      const startAt = idx * 55;
      const lockAt = wrapLockAt + idx * 55;
      const armCount = 7;
      const arms = Array.from({ length: armCount }).map((_, k) => ({
        baseAng: (k / armCount) * Math.PI * 2 + rand(-0.12, 0.12),
        spreadR: rand(34, 42),
        curveDir: k % 2 === 0 ? 1 : -1,
        width: rand(4.2, 5.8),
        hex: k % 3 === 0 ? EMERALD : k % 3 === 1 ? SAGE : AMETHYST,
      }));

      fx.addShockwave(pt.x, pt.y, EMERALD, 50, 14, lockAt - 20, 440, 0.92);
      fx.addGlowBurst(pt.x, pt.y, AMETHYST, 20, 124, lockAt, 560, 0.88);
      fx.addBloom(createPixiFlower(pt.x, pt.y - 10, AMETHYST, GOLD, 1.08, 6), lockAt + 20, 1.15, 0.65, 1380);
      fx.spawnParticles(pt.x, pt.y, 18, [EMERALD, SAGE, AMETHYST, GOLD, SAKURA], {
        kind: 'petal',
        delayBase: lockAt,
        speedMin: 30,
        speedMax: 135,
        upDraft: 34,
        sizeMin: 14,
        sizeMax: 24,
      });

      return { pt, startAt, lockAt, arms };
    });

    fx.addUpdater((mt) => {
      rootG.clear();
      if (mt > 1920) return;

      for (const c of cocoons) {
        const lt = mt - c.startAt;
        if (lt < 0 || lt > 1680) continue;

        const fade = lt < 1200 ? 0.96 : Math.max(0, 0.96 * (1 - (lt - 1200) / 480));
        // เฟส 1 (0–240ms): รากแผ่ออกจากใต้เท้าเป้าหมาย
        const spreadP = easeOutCubic(Math.min(1, lt / 240));
        // เฟส 2 (200–520ms): ปลายรากโค้งยกขึ้นแล้วโอบหุ้มเข้าหากันรอบตัวเป้าหมาย
        const wrapP = easeInOutCubic(Math.min(1, Math.max(0, (lt - 200) / 320)));
        const lockFlash =
          mt >= c.lockAt && mt < c.lockAt + 220 ? Math.sin(((mt - c.lockAt) / 220) * Math.PI) : 0;

        // วงรากฐานใต้เท้า
        const baseRingR = 10 + spreadP * 28 - wrapP * 6;
        rootG.circle(c.pt.x, c.pt.y, baseRingR).stroke({
          width: 2.2 + lockFlash * 1.4,
          color: hexToInt(EMERALD),
          alpha: 0.72 * fade,
        });

        for (const arm of c.arms) {
          const a = arm.baseAng + wrapP * 0.28 * arm.curveDir;
          const rOut = arm.spreadR * spreadP;

          // จุดโคนรากที่แผ่ออกไปรอบฐาน
          const sx = c.pt.x + Math.cos(a) * 6;
          const sy = c.pt.y + Math.sin(a) * 6;
          const outX = c.pt.x + Math.cos(a) * rOut;
          const outY = c.pt.y + Math.sin(a) * rOut;

          // จุดปลายราก: เริ่มจากแผ่ออกด้านนอก -> โค้งโอบเข้าหุ้มตรงกลางเหนือตัวเป้าหมาย
          const claspR = 13 + (1 - wrapP) * (rOut - 13);
          const claspAng = a + wrapP * 0.62 * arm.curveDir;
          const tipX = c.pt.x + Math.cos(claspAng) * claspR;
          const tipY = c.pt.y + Math.sin(claspAng) * claspR - wrapP * 14;

          // จุดโค้งป่องออกด้านข้างให้ดูเหมือนกลีบรากโอบหุ้มเป็นกระเปาะ
          const ctrlR = rOut * (1.06 + wrapP * 0.14);
          const ctrlAng = a + wrapP * 0.25 * arm.curveDir;
          const ctrlX = c.pt.x + Math.cos(ctrlAng) * ctrlR;
          const ctrlY = c.pt.y + Math.sin(ctrlAng) * ctrlR - wrapP * 6;

          const curEndX = outX + (tipX - outX) * wrapP;
          const curEndY = outY + (tipY - outY) * wrapP;

          // วาดรากโค้งเรียว 3 ชั้น (ออร่า + ลำรากหลัก + เส้นแสงทองด้านใน)
          rootG.moveTo(sx, sy).quadraticCurveTo(ctrlX, ctrlY, curEndX, curEndY);
          rootG.stroke({
            width: arm.width * 2.1 + lockFlash * 2,
            color: hexToInt(SAGE),
            alpha: 0.28 * fade,
            cap: 'round',
          });
          rootG.moveTo(sx, sy).quadraticCurveTo(ctrlX, ctrlY, curEndX, curEndY);
          rootG.stroke({
            width: arm.width,
            color: hexToInt(arm.hex),
            alpha: 0.92 * fade,
            cap: 'round',
          });
          rootG.moveTo(sx, sy).quadraticCurveTo(ctrlX, ctrlY, curEndX, curEndY);
          rootG.stroke({
            width: 1.5,
            color: hexToInt(GOLD),
            alpha: (0.7 + lockFlash * 0.3) * fade,
            cap: 'round',
          });
        }

        // แสงเรืองหุ้มเป็นโดมกระเปาะบางๆ ตอนรากรัดสมบูรณ์
        if (wrapP > 0.35) {
          const shellA = ((wrapP - 0.35) / 0.65) * (0.16 + lockFlash * 0.18) * fade;
          rootG.circle(c.pt.x, c.pt.y - 4, 28).fill({ color: hexToInt(AMETHYST), alpha: shellA });
          rootG.circle(c.pt.x, c.pt.y - 4, 28).stroke({
            width: 1.8 + lockFlash * 1.2,
            color: hexToInt(GOLD),
            alpha: ((wrapP - 0.35) / 0.65) * 0.78 * fade,
          });
        }
      }
    });
  },

  // ==================== 4. ★ ปราการพฤกษา (Sylvan Shield) — โดมสวนบุปผา + วงกลีบดอกไม้หมุนวน 18 กลีบ + ผีเสื้อภูตพราย 8 ตัว ====================
  sylvan_shield(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2320);
    const lockAt = 420; // ตรง impactMs = 420ms
    const domeR = areaR * 0.94;

    addGroveBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.5, {
      dur: 2180,
      peak: 0.88,
      variant: 'blossom',
      rotSpeed: 0.18,
    });

    const mandala = new Sprite(getSylvanMandalaTexture('blossom'));
    mandala.anchor.set(0.5);
    mandala.position.set(fxCenter.x, fxCenter.y);
    mandala.width = areaR * 1.88;
    mandala.height = areaR * 1.88;
    mandala.blendMode = 'add';
    fx.addSpinner(mandala, 0.44, 1, 2120);

    const domeGlow = new Sprite(getGlowTexture(EMERALD));
    domeGlow.anchor.set(0.5);
    domeGlow.position.set(fxCenter.x, fxCenter.y);
    domeGlow.width = domeR * 2.35;
    domeGlow.height = domeR * 2.35;
    domeGlow.alpha = 0;
    domeGlow.blendMode = 'add';

    const weaveG = new Graphics();
    weaveG.position.set(fxCenter.x, fxCenter.y);
    weaveG.blendMode = 'add';
    fx.addChild(domeGlow, weaveG);

    // วงกลีบดอกไม้ 18 กลีบ ลอยหมุนโอบรอบขอบโดม 2 ชั้นสวนทางกัน
    const orbitingPetals = Array.from({ length: 18 }).map((_, i) => {
      const hex = SPRING_PALETTE[i % SPRING_PALETTE.length];
      const sp = new Sprite(getPetalTexture(hex, PEARL));
      sp.anchor.set(0.5);
      const sz = rand(18, 28);
      sp.width = sz * 1.32;
      sp.height = sz * 0.78;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      const isOuter = i < 10;
      return {
        node: sp,
        ang0: (i / (isOuter ? 10 : 8)) * Math.PI * 2,
        rMult: isOuter ? rand(0.92, 1.06) : rand(0.62, 0.78),
        speed: isOuter ? 0.92 : -1.25,
        bobAmp: rand(4, 9),
        phase: rand(0, Math.PI * 2),
      };
    });

    // ผีเสื้อภูตพราย 8 ตัวบินวนโอบรอบโดมโล่อย่างสง่างาม
    const shieldButterflies = Array.from({ length: 8 }).map((_, i) => {
      const scaleBase = rand(0.95, 1.38);
      const wingHex = SPRING_PALETTE[i % SPRING_PALETTE.length];
      const bf = fx.addChild(createPixiButterfly(wingHex, PEARL, scaleBase));
      bf.alpha = 0;
      return {
        node: bf,
        scaleBase,
        ang0: (i / 8) * Math.PI * 2,
        rMult: i % 2 === 0 ? rand(0.84, 1.08) : rand(0.56, 0.78),
        speed: (i % 2 === 0 ? 1 : -1) * rand(1.05, 1.65),
        climb: rand(24, 58),
        phase: rand(0, Math.PI * 2),
        delay: 70 + i * 52,
        life: 2020,
      };
    });

    fx.addUpdater((mt) => {
      weaveG.clear();
      const masterFade = mt < 1580 ? 1 : Math.max(0, 1 - (mt - 1580) / 560);
      const lockFlash = mt >= lockAt && mt < lockAt + 240 ? Math.sin(((mt - lockAt) / 240) * Math.PI) : 0;
      const openP = easeOutCubic(Math.min(1, mt / lockAt));
      const rCur = domeR * (0.38 + openP * 0.62);
      const sec = mt / 1000;

      if (mt <= 2140) {
        weaveG.rotation = sec * 0.28;
        domeGlow.alpha = (0.16 + openP * 0.24 + lockFlash * 0.24) * masterFade;

        // ขอบโดมเพรียวนุ่มนวลสีมรกต-ทอง-ซากุระ
        weaveG.circle(0, 0, rCur).fill({
          color: hexToInt(EMERALD),
          alpha: (0.08 + lockFlash * 0.09) * masterFade,
        });
        weaveG.circle(0, 0, rCur).stroke({
          width: 2.2 + lockFlash * 1.4,
          color: hexToInt(SAGE),
          alpha: 0.92 * masterFade,
        });
        weaveG.circle(0, 0, rCur * 0.84).stroke({
          width: 1.25,
          color: hexToInt(GOLD),
          alpha: 0.78 * openP * masterFade,
        });
        weaveG.circle(0, 0, rCur * 0.66).stroke({
          width: 1.0,
          color: hexToInt(SAKURA),
          alpha: 0.56 * openP * masterFade,
        });

        // กลีบบัวโค้งอ่อนช้อย 6 แฉกด้านในโดม
        for (let i = 0; i < 6; i++) {
          const strandAt = i * 48;
          if (mt < strandAt) continue;
          const sp = easeOutCubic(Math.min(1, (mt - strandAt) / 180));
          const a0 = (i / 6) * Math.PI * 2;
          const a1 = ((i + 2) / 6) * Math.PI * 2;
          const aMid = (a0 + a1) / 2;
          const p0x = Math.cos(a0) * rCur;
          const p0y = Math.sin(a0) * rCur;
          const p1x = Math.cos(a1) * rCur;
          const p1y = Math.sin(a1) * rCur;
          const tx = p0x + (p1x - p0x) * sp;
          const ty = p0y + (p1y - p0y) * sp;
          const cx = Math.cos(aMid) * (rCur * 0.26) * sp + p0x * (1 - sp);
          const cy = Math.sin(aMid) * (rCur * 0.26) * sp + p0y * (1 - sp);

          weaveG.moveTo(p0x, p0y).quadraticCurveTo(cx, cy, tx, ty);
          weaveG.stroke({
            width: 1.8 + lockFlash * 1.0,
            color: hexToInt(i % 3 === 0 ? EMERALD : i % 3 === 1 ? GOLD : SAKURA),
            alpha: 0.82 * masterFade,
            cap: 'round',
          });
        }

        // อัปเดตกลีบดอกไม้ 18 กลีบที่หมุนโอบรอบขอบโดม
        for (const op of orbitingPetals) {
          const a = op.ang0 + sec * op.speed;
          const r = rCur * op.rMult + Math.sin(sec * 3.4 + op.phase) * op.bobAmp;
          op.node.position.set(fxCenter.x + Math.cos(a) * r, fxCenter.y + Math.sin(a) * r);
          op.node.rotation = a + Math.PI * 0.5 + Math.sin(sec * 4 + op.phase) * 0.35;
          op.node.alpha = Math.min(1, openP * 1.25) * 0.94 * masterFade;
        }
      } else {
        domeGlow.alpha = 0;
        for (const op of orbitingPetals) op.node.alpha = 0;
      }

      // อัปเดตผีเสื้อ 8 ตัวบินวนรอบโดมโล่
      for (const b of shieldButterflies) {
        const lt = mt - b.delay;
        if (lt < 0 || lt > b.life) {
          b.node.alpha = 0;
          continue;
        }
        const p = lt / b.life;
        const bSec = lt / 1000;
        const a = b.ang0 + bSec * b.speed;
        const r = rCur * b.rMult + Math.sin(bSec * 2.8 + b.phase) * 10;
        const bob = Math.sin(bSec * 5.2 + b.phase) * 7;
        b.node.position.set(
          fxCenter.x + Math.cos(a) * r,
          fxCenter.y + Math.sin(a) * r * 0.86 - p * b.climb + bob
        );
        b.node.rotation = a + (b.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
        const flap = (0.34 + Math.abs(Math.sin(lt * 0.024 + b.phase)) * 0.76) * b.scaleBase;
        b.node.scale.set(flap, b.scaleBase);
        b.node.alpha = p < 0.14 ? p / 0.14 : Math.pow(1 - (p - 0.14) / 0.86, 1.2);
      }
    });

    // ดอกบัว 6 ดอกผลิบานตามขอบโดม
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      fx.addBloom(
        createPixiFlower(
          fxCenter.x + Math.cos(a) * domeR * 0.92,
          fxCenter.y + Math.sin(a) * domeR * 0.92,
          SPRING_PALETTE[i % SPRING_PALETTE.length],
          PEARL,
          1.08,
          6
        ),
        lockAt - 40 + i * 32,
        1.16,
        i % 2 === 0 ? 0.55 : -0.55,
        1620
      );
    }

    fx.addShockwave(fxCenter.x, fxCenter.y, EMERALD, 16, domeR * 1.14, lockAt, 880, 0.96);
    fx.addShockwave(fxCenter.x, fxCenter.y, SAKURA, 12, domeR * 1.04, lockAt + 95, 820, 0.92);
    fx.addShockwave(fxCenter.x, fxCenter.y, GOLD, 10, domeR * 1.18, lockAt + 185, 780, 0.86);

    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, SAKURA, GOLD, 1.85, 6), 120, 1.2, 0.58, 1780);
    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, SAGE, '#FFFFFF', 1.28, 6), lockAt, 1.16, -0.78, 1620);

    for (const pt of hitPoints) {
      const allyCage = new Sprite(getSylvanMandalaTexture('blossom'));
      allyCage.anchor.set(0.5);
      allyCage.position.set(pt.x, pt.y);
      allyCage.width = 88;
      allyCage.height = 88;
      allyCage.blendMode = 'add';
      allyCage.visible = false;
      fx.addSpinner(allyCage, -0.9, 1, 1940);
      fx.addUpdater((mt) => {
        if (mt >= lockAt) allyCage.visible = true;
      });

      fx.addGlowBurst(pt.x, pt.y, SAKURA, 24, 122, lockAt, 680, 0.88);
      fx.addShockwave(pt.x, pt.y, GOLD, 10, 58, lockAt, 680, 0.92);
    }

    // กลีบดอกไม้ฟุ้งละเอียดรอบโดมตอนล็อกเกราะ
    fx.spawnParticles(fxCenter.x, fxCenter.y, 48, SPRING_PALETTE, {
      kind: 'petal',
      delayBase: lockAt - 60,
      speedMin: 28,
      speedMax: 155,
      upDraft: 62,
      spread: areaR * 0.58,
      lifeMin: 880,
      lifeMax: 1680,
      sizeMin: 15,
      sizeMax: 28,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 32, SPRING_PALETTE, {
      kind: 'star',
      delayBase: lockAt,
      speedMin: 36,
      speedMax: 160,
      upDraft: 54,
      spread: areaR * 0.52,
      sizeMin: 12,
      sizeMax: 24,
    });
  },

  // ==================== 5. ★ บุปผาการุณย์ (Blossom of Benevolence) ====================
  blossom_of_benevolence(fx, { fxCenter, areaR, ts }) {
    fx.setDuration(2420);

    addGroveBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.55, {
      dur: 2280,
      peak: 0.9,
      variant: 'blossom',
      rotSpeed: 0.2,
    });

    const mandala = new Sprite(getSylvanMandalaTexture('blossom'));
    mandala.anchor.set(0.5);
    mandala.position.set(fxCenter.x, fxCenter.y);
    mandala.width = areaR * 2.02;
    mandala.height = areaR * 2.02;
    mandala.blendMode = 'add';
    fx.addSpinner(mandala, 0.38, 1, 2220);

    fx.addPillar(fxCenter.x, fxCenter.y + 20, SAKURA, 64, 245, 80, 960);
    fx.addPillar(fxCenter.x, fxCenter.y + 20, GOLD, 34, 245, 180, 880);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, SAKURA, 48, areaR * 2.25, 80, 1180, 0.72);
    fx.addShockwave(fxCenter.x, fxCenter.y, SAKURA, 16, areaR * 1.12, 120, 1120, 0.96);
    fx.addShockwave(fxCenter.x, fxCenter.y, GOLD, 14, areaR * 1.02, 300, 1080, 0.9);
    fx.addShockwave(fxCenter.x, fxCenter.y, EMERALD, 12, areaR * 1.18, 460, 1040, 0.86);

    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, SAKURA, PEARL, 1.92, 6), 60, 1.24, 0.42, 1980);
    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, GOLD, '#FFFFFF', 1.24, 6), 200, 1.18, -0.58, 1780);

    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + rand(-0.18, 0.18);
      const dist = rand(ts * 0.5, areaR * 0.92);
      const fl = createPixiFlower(
        fxCenter.x + Math.cos(ang) * dist,
        fxCenter.y + Math.sin(ang) * dist,
        SPRING_PALETTE[i % SPRING_PALETTE.length],
        PEARL,
        rand(1.0, 1.56),
        i % 2 === 0 ? 5 : 6
      );
      fx.addBloom(fl, 90 + i * 52, 1.2, rand(-0.75, 0.75), 1780);
    }

    const butterflies = [];
    for (let i = 0; i < 10; i++) {
      const scaleBase = rand(0.95, 1.38);
      const wingHex = SPRING_PALETTE[i % SPRING_PALETTE.length];
      const bf = fx.addChild(createPixiButterfly(wingHex, PEARL, scaleBase));
      bf.alpha = 0;
      butterflies.push({
        node: bf,
        scaleBase,
        ang0: (i / 10) * Math.PI * 2,
        r0: rand(20, areaR * 0.58),
        speed: rand(1.15, 1.95) * (i % 2 === 0 ? 1 : -1),
        climb: rand(64, 118),
        phase: rand(0, Math.PI * 2),
        delay: 90 + i * 58,
        life: 1980,
      });
    }

    fx.addUpdater((mt) => {
      for (const b of butterflies) {
        const lt = mt - b.delay;
        if (lt < 0 || lt > b.life) {
          b.node.alpha = 0;
          continue;
        }
        const p = lt / b.life;
        const sec = lt / 1000;
        const a = b.ang0 + sec * b.speed;
        const r = b.r0 + easeOutCubic(p) * (areaR * 0.52);
        const bob = Math.sin(sec * 5.2 + b.phase) * 9;
        b.node.position.set(
          fxCenter.x + Math.cos(a) * r,
          fxCenter.y + Math.sin(a) * r * 0.85 - p * b.climb + bob
        );
        b.node.rotation = a + Math.PI / 2;
        const flap = (0.34 + Math.abs(Math.sin(lt * 0.022 + b.phase)) * 0.76) * b.scaleBase;
        b.node.scale.set(flap, b.scaleBase);
        b.node.alpha = p < 0.14 ? p / 0.14 : Math.pow(1 - (p - 0.14) / 0.86, 1.25);
      }
    });

    fx.spawnParticles(fxCenter.x, fxCenter.y, 52, SPRING_PALETTE, {
      kind: 'petal',
      delayBase: 120,
      speedMin: 34,
      speedMax: 165,
      upDraft: 54,
      spread: areaR * 0.52,
      lifeMin: 950,
      lifeMax: 1800,
      sizeMin: 16,
      sizeMax: 30,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 38, [GOLD, SAKURA, EMERALD, AMETHYST, PEARL], {
      kind: 'star',
      delayBase: 140,
      speedMin: 18,
      speedMax: 78,
      upDraft: 84,
      spread: areaR * 0.72,
      lifeMin: 950,
      lifeMax: 1750,
      sizeMin: 14,
      sizeMax: 28,
    });
  },

  // ==================== 6. ★ BURST 3 องก์: มหาบุปผาพิพากษา (Colossal 4-Tier Sacred Blossom) ====================
  wrath_of_the_ancient_tree(fx, { fxCenter, areaR }) {
    fx.setDuration(3250);
    const climaxAt = 1180;

    addGroveBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.85, {
      dur: 3120,
      peak: 0.96,
      variant: 'amethyst',
      rotSpeed: 0.16,
    });

    const mandalaOuter = new Sprite(getSylvanMandalaTexture('amethyst'));
    mandalaOuter.anchor.set(0.5);
    mandalaOuter.position.set(fxCenter.x, fxCenter.y);
    mandalaOuter.width = areaR * 2.32;
    mandalaOuter.height = areaR * 2.32;
    mandalaOuter.blendMode = 'add';
    fx.addSpinner(mandalaOuter, 0.36, 1, 3050);

    const mandalaInner = new Sprite(getSylvanMandalaTexture('blossom'));
    mandalaInner.anchor.set(0.5);
    mandalaInner.position.set(fxCenter.x, fxCenter.y);
    mandalaInner.width = areaR * 1.48;
    mandalaInner.height = areaR * 1.48;
    mandalaInner.blendMode = 'add';
    fx.addSpinner(mandalaInner, -0.68, 1, 2980);

    const fissureAngles = Array.from({ length: 8 }).map(
      (_, i) => (i / 8) * Math.PI * 2 + rand(-0.1, 0.1)
    );

    const burstRoots = Array.from({ length: 12 }).map((_, i) => {
      const ang = (i / 12) * Math.PI * 2 + rand(-0.08, 0.08);
      return {
        endPt: {
          x: fxCenter.x + Math.cos(ang) * areaR * 1.06,
          y: fxCenter.y + Math.sin(ang) * areaR * 1.06,
        },
        delay: i * 20,
        bend: (i % 2 === 0 ? 1 : -1) * rand(20, 38),
        waveAmp: rand(10, 18),
        phase: rand(0, Math.PI * 2),
        vineHex: i % 3 === 0 ? MAGENTA : i % 3 === 1 ? '#A855F7' : EMERALD,
        thornHex: i % 2 === 0 ? GOLD : SAKURA,
      };
    });

    const dynamicG = new Graphics();
    dynamicG.blendMode = 'add';
    fx.addChild(dynamicG);

    const blossomRoot = new Container();
    blossomRoot.position.set(fxCenter.x, fxCenter.y);
    fx.addChild(blossomRoot);

    const blossomBackGlow = new Sprite(getGlowTexture(MAGENTA));
    blossomBackGlow.anchor.set(0.5);
    blossomBackGlow.width = areaR * 2.45;
    blossomBackGlow.height = areaR * 2.45;
    blossomBackGlow.alpha = 0;
    blossomBackGlow.blendMode = 'add';
    blossomRoot.addChild(blossomBackGlow);

    const tierSpecs = [
      {
        count: 12,
        startMs: 360,
        openDur: 520,
        petalW: areaR * 1.06,
        petalH: areaR * 0.56,
        offsetAngle: 0,
        rotSpeed: 0.16,
        tex: getSacredPetalTexture('#4C1D95', '#A855F7', '#F5D0FE'),
        maxAlpha: 0.92,
      },
      {
        count: 10,
        startMs: 520,
        openDur: 500,
        petalW: areaR * 0.86,
        petalH: areaR * 0.48,
        offsetAngle: Math.PI / 10,
        rotSpeed: -0.22,
        tex: getSacredPetalTexture('#9D174D', SAKURA, '#FCE7F3'),
        maxAlpha: 0.94,
      },
      {
        count: 8,
        startMs: 680,
        openDur: 460,
        petalW: areaR * 0.64,
        petalH: areaR * 0.38,
        offsetAngle: Math.PI / 8,
        rotSpeed: 0.3,
        tex: getSacredPetalTexture('#065F46', EMERALD, GOLD),
        maxAlpha: 0.95,
      },
      {
        count: 6,
        startMs: 840,
        openDur: 360,
        petalW: areaR * 0.44,
        petalH: areaR * 0.28,
        offsetAngle: 0,
        rotSpeed: -0.38,
        tex: getSacredPetalTexture('#B45309', GOLD, '#FFFFFF'),
        maxAlpha: 0.98,
      },
    ];

    const blossomTiers = tierSpecs.map((spec) => {
      const tierGroup = new Container();
      const petals = [];
      for (let i = 0; i < spec.count; i++) {
        const sp = new Sprite(spec.tex);
        sp.anchor.set(0.08, 0.5);
        sp.rotation = spec.offsetAngle + (i / spec.count) * Math.PI * 2;
        sp.width = 1;
        sp.height = 1;
        sp.alpha = 0;
        sp.blendMode = 'add';
        tierGroup.addChild(sp);
        petals.push({
          node: sp,
          baseAng: spec.offsetAngle + (i / spec.count) * Math.PI * 2,
          stagger: i * 16,
        });
      }
      blossomRoot.addChild(tierGroup);
      return { ...spec, group: tierGroup, petals };
    });

    const stamenHeart = new Sprite(getStamenHeartTexture());
    stamenHeart.anchor.set(0.5);
    stamenHeart.width = areaR * 0.78;
    stamenHeart.height = areaR * 0.78;
    stamenHeart.alpha = 0;
    stamenHeart.blendMode = 'add';
    blossomRoot.addChild(stamenHeart);

    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const fl = createPixiFlower(
        fxCenter.x + Math.cos(ang) * areaR * 0.92,
        fxCenter.y + Math.sin(ang) * areaR * 0.92,
        TREE_PALETTE[i % TREE_PALETTE.length],
        GOLD,
        1.28,
        6
      );
      fx.addBloom(fl, climaxAt + i * 38, 1.18, i % 2 === 0 ? 0.65 : -0.65, 1780);
    }

    const climaxFlares = Array.from({ length: 8 }).map((_, i) => {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const r = i % 2 === 0 ? areaR * 0.64 : areaR * 0.96;
      const hex = TREE_PALETTE[i % TREE_PALETTE.length];
      const baseSz = i % 2 === 0 ? 112 : 88;
      const sp = new Sprite(getBloomFlareTexture(hex, GOLD));
      sp.anchor.set(0.5);
      sp.position.set(fxCenter.x + Math.cos(a) * r, fxCenter.y + Math.sin(a) * r);
      sp.width = baseSz;
      sp.height = baseSz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return { node: sp, baseSz, delay: climaxAt + i * 32, phase: rand(0, Math.PI * 2) };
    });

    const spiritButterflies = Array.from({ length: 12 }).map((_, i) => {
      const scaleBase = rand(0.96, 1.44);
      const bf = fx.addChild(createPixiButterfly(TREE_PALETTE[i % TREE_PALETTE.length], PEARL, scaleBase));
      bf.alpha = 0;
      return {
        node: bf,
        scaleBase,
        ang0: (i / 12) * Math.PI * 2,
        r0: rand(18, areaR * 0.52),
        speed: rand(1.15, 1.95) * (i % 2 === 0 ? 1 : -1),
        climb: rand(78, 148),
        phase: rand(0, Math.PI * 2),
        delay: climaxAt - 40 + i * 44,
        life: 1850,
      };
    });

    fx.addUpdater((mt) => {
      dynamicG.clear();
      if (mt > 3120) {
        blossomBackGlow.alpha = 0;
        stamenHeart.alpha = 0;
        for (const tier of blossomTiers) {
          for (const p of tier.petals) p.node.alpha = 0;
        }
        for (const cf of climaxFlares) cf.node.alpha = 0;
        return;
      }

      const masterFade = mt < 2520 ? 1 : Math.max(0, 1 - (mt - 2520) / 600);
      const sec = mt / 1000;

      const fisP = easeOutCubic(Math.min(1, mt / 440));
      const fisFade = mt < climaxAt ? 0.94 : Math.max(0, 0.94 * (1 - (mt - climaxAt) / 960));
      if (fisFade > 0.02) {
        for (let i = 0; i < fissureAngles.length; i++) {
          const a = fissureAngles[i];
          const rMax = areaR * 0.92 * fisP;
          const midR = rMax * 0.52;
          const mx = fxCenter.x + Math.cos(a + 0.12) * midR;
          const my = fxCenter.y + Math.sin(a + 0.12) * midR;
          const ex = fxCenter.x + Math.cos(a) * rMax;
          const ey = fxCenter.y + Math.sin(a) * rMax;

          dynamicG.moveTo(fxCenter.x, fxCenter.y).lineTo(mx, my).lineTo(ex, ey);
          dynamicG.stroke({ width: 8.5, color: hexToInt('#A855F7'), alpha: 0.5 * fisFade, cap: 'round', join: 'round' });
          dynamicG.moveTo(fxCenter.x, fxCenter.y).lineTo(mx, my).lineTo(ex, ey);
          dynamicG.stroke({ width: 2.8, color: hexToInt(GOLD), alpha: 0.94 * fisFade, cap: 'round', join: 'round' });
        }
      }

      const yank = mt >= climaxAt && mt < climaxAt + 280 ? Math.sin(((mt - climaxAt) / 280) * Math.PI) : 0;
      for (const br of burstRoots) {
        const lt = mt - br.delay;
        if (lt < 0) continue;
        const growP = easeOutCubic(Math.min(1, lt / 520));
        const pts = sampleFlowingVinePoints(fxCenter, br.endPt, {
          bend: br.bend * (1 - yank * 0.42),
          waveAmp: br.waveAmp * (1 - yank * 0.35),
          waveCycles: 2.0,
          phase: br.phase + mt * 0.007,
          steps: 20,
          progress: growP,
        });
        drawThornyVinePixi(dynamicG, pts, {
          width: 6.0,
          vineHex: br.vineHex,
          glowHex: AMETHYST,
          thornHex: br.thornHex,
          coreHex: PEARL,
          thornEvery: 3,
          thornLen: 11.5,
          alpha: 0.92 * masterFade,
          leafTips: true,
        });
      }

      const climaxPulse =
        mt >= climaxAt
          ? 1 + Math.sin(((mt - climaxAt) / 1000) * 5.2) * 0.055 + Math.max(0, 1 - (mt - climaxAt) / 280) * 0.14
          : 1;

      const bloomGlowP = easeOutCubic(Math.min(1, Math.max(0, mt - 240) / 940));
      blossomBackGlow.alpha = bloomGlowP * 0.72 * masterFade;
      blossomBackGlow.scale.set((0.45 + bloomGlowP * 0.65) * climaxPulse);

      for (const tier of blossomTiers) {
        tier.group.rotation = sec * tier.rotSpeed;

        for (const p of tier.petals) {
          const lt = mt - (tier.startMs + p.stagger);
          if (lt <= 0) {
            p.node.alpha = 0;
            continue;
          }
          const openP = Math.min(1, lt / tier.openDur);
          const eased = easeOutExpo(openP);
          const lenScale = (0.14 + eased * 0.86) * climaxPulse;
          const widScale = (0.28 + easeInOutCubic(openP) * 0.72) * climaxPulse;
          const unfurlTwist = (1 - eased) * 0.42;

          p.node.width = Math.max(1, tier.petalW * lenScale);
          p.node.height = Math.max(1, tier.petalH * widScale);
          p.node.rotation = p.baseAng + unfurlTwist;
          p.node.alpha = Math.min(1, openP * 1.9) * tier.maxAlpha * masterFade;
        }
      }

      if (mt >= 160) {
        const heartP = easeOutExpo(Math.min(1, (mt - 160) / 1020));
        const heartSize = areaR * (0.22 + heartP * 0.66) * climaxPulse;
        stamenHeart.width = heartSize;
        stamenHeart.height = heartSize;
        stamenHeart.rotation = sec * 0.55;
        stamenHeart.alpha = Math.min(1, heartP * 1.35) * masterFade;
      }

      for (const cf of climaxFlares) {
        const lt = mt - cf.delay;
        if (lt < 0 || lt > 1750) {
          cf.node.alpha = 0;
          continue;
        }
        const p = lt / 1750;
        const pop = lt < 140 ? 0.25 + easeOutExpo(lt / 140) * 1.08 : 1.33 - Math.min(0.25, ((lt - 140) / 340) * 0.25);
        const tw = 0.88 + Math.sin(lt * 0.022 + cf.phase) * 0.2;
        const sz = cf.baseSz * pop * tw;
        cf.node.width = sz;
        cf.node.height = sz;
        cf.node.rotation = lt * 0.003 + cf.phase;
        cf.node.alpha = p < 0.62 ? 0.98 : Math.max(0, (1 - (p - 0.62) / 0.38) * 0.98);
      }

      for (const b of spiritButterflies) {
        const lt = mt - b.delay;
        if (lt < 0 || lt > b.life) {
          b.node.alpha = 0;
          continue;
        }
        const p = lt / b.life;
        const bSec = lt / 1000;
        const a = b.ang0 + bSec * b.speed;
        const r = b.r0 + easeOutCubic(p) * (areaR * 0.62);
        const bob = Math.sin(bSec * 5 + b.phase) * 10;
        b.node.position.set(
          fxCenter.x + Math.cos(a) * r,
          fxCenter.y + Math.sin(a) * r * 0.84 - p * b.climb + bob
        );
        b.node.rotation = a + Math.PI / 2;
        const flap = (0.34 + Math.abs(Math.sin(lt * 0.022 + b.phase)) * 0.76) * b.scaleBase;
        b.node.scale.set(flap, b.scaleBase);
        b.node.alpha = p < 0.14 ? p / 0.14 : Math.pow(1 - (p - 0.14) / 0.86, 1.25);
      }
    });

    fx.addPillar(fxCenter.x, fxCenter.y + 20, MAGENTA, 108, 340, climaxAt, 1380);
    fx.addPillar(fxCenter.x, fxCenter.y + 20, GOLD, 54, 340, climaxAt + 55, 1220);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, PEARL, 60, areaR * 2.8, climaxAt, 1080, 0.98);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, SAKURA, 52, areaR * 2.6, climaxAt + 60, 1180, 0.9);

    fx.addShockwave(fxCenter.x, fxCenter.y, AMETHYST, 24, areaR * 1.24, climaxAt, 1240, 0.98);
    fx.addShockwave(fxCenter.x, fxCenter.y, GOLD, 18, areaR * 1.34, climaxAt + 115, 1180, 0.95);
    fx.addShockwave(fxCenter.x, fxCenter.y, SAKURA, 14, areaR * 1.42, climaxAt + 230, 1140, 0.92);
    fx.addShockwave(fxCenter.x, fxCenter.y, EMERALD, 12, areaR * 1.5, climaxAt + 345, 1100, 0.86);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 76, TREE_PALETTE, {
      kind: 'petal',
      delayBase: climaxAt - 20,
      speedMin: 60,
      speedMax: 285,
      upDraft: 56,
      spread: areaR * 0.52,
      lifeMin: 1050,
      lifeMax: 1880,
      sizeMin: 18,
      sizeMax: 36,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 48, [GOLD, MAGENTA, SAKURA, EMERALD, PEARL], {
      kind: 'glow',
      delayBase: climaxAt - 120,
      speedMin: 16,
      speedMax: 84,
      upDraft: 102,
      spread: areaR * 0.84,
      lifeMin: 1120,
      lifeMax: 1920,
      sizeMin: 14,
      sizeMax: 28,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 42, TREE_PALETTE, {
      kind: 'star',
      delayBase: climaxAt + 15,
      speedMin: 36,
      speedMax: 175,
      upDraft: 108,
      spread: areaR * 0.8,
      lifeMin: 1000,
      lifeMax: 1820,
      sizeMin: 14,
      sizeMax: 32,
    });
  },
};