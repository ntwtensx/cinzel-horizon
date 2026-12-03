import { Texture } from 'pixi.js';
import { hexToRgba } from './pixiPrimitives.js';

export const NADIA_COLORS = {
  DEEP_FOREST: '#0F2422',
  EMERALD: '#86EFAC',
  SAGE: '#BFE9DC',
  GOLD: '#FDE9C9',
  SAKURA: '#FBCFE8',
  BLUSH: '#F9A8D4',
  AMETHYST: '#DDD6FE',
  MAGENTA: '#F5D0FE',
  CYAN: '#BAE6FD',
  PEARL: '#FFFDF7',
};

const { EMERALD, SAGE, GOLD, SAKURA, BLUSH, AMETHYST, MAGENTA, CYAN, PEARL } = NADIA_COLORS;

export const SPRING_PALETTE = [BLUSH, GOLD, EMERALD, AMETHYST, '#FED7AA', SAGE, PEARL];
export const TREE_PALETTE = ['#C4B5FD', AMETHYST, MAGENTA, GOLD, BLUSH, EMERALD, CYAN, PEARL];

export const MULTICOLOR_BUTTERFLIES = [
  { outer: '#F9A8D4', inner: '#FCE7F3', rim: PEARL },
  { outer: '#93C5FD', inner: '#E0F2FE', rim: '#FFFFFF' },
  { outer: '#FDE68A', inner: '#FEF9C3', rim: PEARL },
  { outer: '#C4B5FD', inner: '#F3E8FF', rim: PEARL },
  { outer: '#86EFAC', inner: '#DCFCE7', rim: PEARL },
  { outer: '#FDBA8C', inner: '#FFEDD5', rim: PEARL },
];

export const MEADOW_PALETTES = [
  { outer: '#F9A8D4', inner: '#FDF2F8', core: '#FEF08A', kind: 'sakura' },
  { outer: '#C4B5FD', inner: '#F5F3FF', core: '#FDE68A', kind: 'rose' },
  { outer: '#FDA4AF', inner: '#FFF1F2', core: PEARL, kind: 'rose' },
  { outer: '#86EFAC', inner: '#ECFDF5', core: '#FEF08A', kind: 'sakura' },
  { outer: '#FCD34D', inner: '#FEFCE8', core: '#FFFFFF', kind: 'rose' },
  { outer: '#93C5FD', inner: '#EFF6FF', core: '#FEF08A', kind: 'sakura' },
];

const TEX_CACHE = new Map();

function getCached(key, w, h, drawFn) {
  if (typeof document === 'undefined') return Texture.WHITE;
  if (TEX_CACHE.has(key)) return TEX_CACHE.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) drawFn(ctx, w, h);
  const tex = Texture.from(canvas);
  TEX_CACHE.set(key, tex);
  return tex;
}

function drawFourStar(ctx, x, y, r, fillStyle) {
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.22, y - r * 0.22, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.22, y + r * 0.22, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.22, y + r * 0.22, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.22, y - r * 0.22, x, y - r);
  ctx.closePath();
  ctx.fill();
}

// 1. ม่านพนาสวรรค์ยามค่ำคืนพาสเทล
export function getEnchantedGroveBackdropTexture(variant = 'emerald') {
  return getCached(`nadia:bg:${variant}`, 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = w * 0.48;

    const bgStops = {
      amethyst: ['rgba(26,18,46,0.82)', 'rgba(42,30,68,0.66)', 'rgba(62,46,90,0.3)', 'rgba(26,18,46,0)'],
      blossom: ['rgba(30,20,44,0.8)', 'rgba(40,32,60,0.68)', 'rgba(30,54,54,0.38)', 'rgba(22,26,40,0)'],
      emerald: ['rgba(12,30,28,0.84)', 'rgba(20,48,44,0.72)', 'rgba(36,64,68,0.4)', 'rgba(12,30,28,0)'],
    }[variant] || ['rgba(12,30,28,0.84)', 'rgba(20,48,44,0.72)', 'rgba(36,64,68,0.4)', 'rgba(12,30,28,0)'];

    const base = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    base.addColorStop(0, bgStops[0]);
    base.addColorStop(0.55, bgStops[1]);
    base.addColorStop(0.84, bgStops[2]);
    base.addColorStop(1, bgStops[3]);
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    const clouds =
      variant === 'amethyst'
        ? [[-38, -26, 70, '#C4B5FD', 0.24], [38, -20, 68, BLUSH, 0.22], [22, 36, 66, EMERALD, 0.18], [-30, 32, 64, CYAN, 0.16]]
        : [[-35, -25, 68, variant === 'blossom' ? BLUSH : EMERALD, 0.34], [36, -18, 66, variant === 'blossom' ? EMERALD : AMETHYST, 0.3], [24, 34, 65, GOLD, 0.3], [-28, 30, 60, variant === 'blossom' ? AMETHYST : BLUSH, 0.28]];

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [ox, oy, nr, hex, a] of clouds) {
      const ng = ctx.createRadialGradient(cx + ox, cy + oy, 2, cx + ox, cy + oy, nr);
      ng.addColorStop(0, hexToRgba(hex, a));
      ng.addColorStop(0.55, hexToRgba(hex, a * 0.34));
      ng.addColorStop(1, hexToRgba(hex, 0));
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, nr, 0, Math.PI * 2);
      ctx.fill();
    }

    const pal = variant === 'amethyst' ? TREE_PALETTE : SPRING_PALETTE;
    for (let i = 0; i < 48; i++) {
      const a = i * 2.39996;
      const d = Math.sqrt((i + 1) / 48) * (r * 0.86);
      ctx.fillStyle = hexToRgba(pal[i % pal.length], 0.65);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1 + (i % 3) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
}

// 2. วงแหวนบุปผาพาสเทล (ใช้กับสกิลทั่วไป)
export function getSylvanMandalaTexture(variant = 'emerald') {
  return getCached(`nadia:mandala:${variant}`, 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = 108;
    const stops =
      variant === 'amethyst'
        ? ['#C4B5FD', MAGENTA, GOLD, BLUSH]
        : variant === 'blossom'
          ? [BLUSH, GOLD, EMERALD, AMETHYST]
          : [EMERALD, GOLD, AMETHYST, BLUSH];

    const grad = ctx.createLinearGradient(16, 16, w - 16, h - 16);
    stops.forEach((c, idx) => grad.addColorStop(idx / (stops.length - 1), c));

    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(stops[1], 0.68);
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(r * 0.3, -r * 0.25, r * 0.72, -r * 0.16, r * 0.88, 0);
      ctx.bezierCurveTo(r * 0.72, r * 0.16, r * 0.3, r * 0.25, 0, 0);
      ctx.closePath();
      ctx.fillStyle = hexToRgba(stops[0], 0.12);
      ctx.fill();
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.35;
      ctx.stroke();
      ctx.restore();
    }

    const pal = variant === 'amethyst' ? TREE_PALETTE : SPRING_PALETTE;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      drawFourStar(ctx, cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95, i % 2 === 0 ? 7.8 : 4.8, pal[i % pal.length]);
    }

    ctx.strokeStyle = hexToRgba(GOLD, 0.8);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.38, 0, Math.PI * 2);
    ctx.stroke();
  });
}

// 3. วงแหวนเวทมนตร์ 3 ชั้นเฉพาะท่าไม้ตาย (outer / mid / inner)
export function getGrandMagicCircleTexture(layerKind = 'outer') {
  return getCached(`nadia:grand_circle:${layerKind}`, 320, 320, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = 140;

    if (layerKind === 'outer') {
      const grad = ctx.createLinearGradient(16, 16, w - 16, h - 16);
      ['#C4B5FD', MAGENTA, GOLD, EMERALD, CYAN].forEach((c, i) => grad.addColorStop(i / 4, c));

      for (const [rr, lw, st] of [[r, 2.6, grad], [r * 0.91, 1.4, hexToRgba(GOLD, 0.78)], [r * 0.84, 1.0, hexToRgba(AMETHYST, 0.56)]]) {
        ctx.strokeStyle = st;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const major = i % 2 === 0;
        const r1 = r * (major ? 0.84 : 0.87);
        ctx.strokeStyle = major ? PEARL : hexToRgba(GOLD, 0.68);
        ctx.lineWidth = major ? 1.8 : 1.0;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r * 0.91, cy + Math.sin(a) * r * 0.91);
        ctx.stroke();

        if (major) {
          drawFourStar(ctx, cx + Math.cos(a) * r * 0.955, cy + Math.sin(a) * r * 0.955, i % 4 === 0 ? 8 : 5.2, TREE_PALETTE[(i / 2) % TREE_PALETTE.length]);
          const aNext = ((i + 2) / 24) * Math.PI * 2;
          const aMid = (a + aNext) / 2;
          ctx.strokeStyle = hexToRgba(BLUSH, 0.52);
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r * 0.84, cy + Math.sin(a) * r * 0.84);
          ctx.quadraticCurveTo(cx + Math.cos(aMid) * r * 0.99, cy + Math.sin(aMid) * r * 0.99, cx + Math.cos(aNext) * r * 0.84, cy + Math.sin(aNext) * r * 0.84);
          ctx.stroke();
        }
      }
      return;
    }

    if (layerKind === 'mid') {
      const midR = r * 0.92;
      const grad = ctx.createLinearGradient(24, 24, w - 24, h - 24);
      grad.addColorStop(0, GOLD);
      grad.addColorStop(0.5, BLUSH);
      grad.addColorStop(1, EMERALD);

      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(cx, cy, midR, 0, Math.PI * 2);
      ctx.stroke();

      for (let k = 0; k < 2; k++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((k * Math.PI) / 4);
        ctx.strokeStyle = hexToRgba(k === 0 ? GOLD : BLUSH, 0.82);
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * midR, Math.sin(a) * midR);
          else ctx.lineTo(Math.cos(a) * midR, Math.sin(a) * midR);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.fillStyle = PEARL;
        ctx.strokeStyle = i % 2 === 0 ? GOLD : BLUSH;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * midR, cy + Math.sin(a) * midR, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.strokeStyle = hexToRgba(EMERALD, 0.68);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(cx, cy, midR * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      return;
    }

    const inR = r * 0.9;
    ctx.strokeStyle = hexToRgba(EMERALD, 0.84);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(cx, cy, inR, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(inR * 0.34, -inR * 0.32, inR * 0.76, -inR * 0.22, inR * 0.96, 0);
      ctx.bezierCurveTo(inR * 0.76, inR * 0.22, inR * 0.34, inR * 0.32, 0, 0);
      ctx.closePath();
      ctx.fillStyle = hexToRgba(i % 2 === 0 ? EMERALD : AMETHYST, 0.11);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(i % 2 === 0 ? GOLD : PEARL, 0.84);
      ctx.lineWidth = 1.55;
      ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = PEARL;
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.arc(cx, cy, inR * 0.34, 0, Math.PI * 2);
    ctx.stroke();
  });
}

// 4. ประกายบุปผา 6 กลีบ
export function getBloomFlareTexture(hex = EMERALD, coreHex = GOLD) {
  return getCached(`nadia:flare:${hex}:${coreHex}`, 128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 56);
    halo.addColorStop(0, '#FFFFFF');
    halo.addColorStop(0.24, hexToRgba(hex, 0.82));
    halo.addColorStop(0.56, hexToRgba(hex, 0.28));
    halo.addColorStop(1, hexToRgba(hex, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((i * Math.PI) / 3);
      for (const [len, wid, col] of [[56, 13, hexToRgba(hex, 0.78)], [42, 5.5, '#FFFFFF']]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(len * 0.4, -wid, len, 0);
        ctx.quadraticCurveTo(len * 0.4, wid, 0, 0);
        ctx.closePath();
        ctx.fillStyle = col;
        ctx.fill();
      }
      ctx.restore();
    }

    const core = ctx.createRadialGradient(cx, cy, 1, cx, cy, 16);
    core.addColorStop(0, '#FFFFFF');
    core.addColorStop(0.5, hexToRgba(coreHex, 0.92));
    core.addColorStop(1, hexToRgba(coreHex, 0));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
  });
}

// 5. กลีบกุหลาบเวทมนตร์ชั้นนอก (deep) & ชั้นกลางเรืองปลายโปร่งแสง (luminous) — ยุบเส้นโค้งร่วมกัน
export function getRoseTierPetalTexture(tier = 'outer') {
  const isOuter = tier === 'outer';
  return getCached(`nadia:rose_tier:${tier}`, 216, 204, (ctx, w, h) => {
    const cy = h / 2;
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(16, cy - 9);
      ctx.bezierCurveTo(44, cy - 72, 122, 12, 170, 25);
      ctx.bezierCurveTo(198, 34, 204, 70, 194, cy - 11);
      ctx.quadraticCurveTo(186, cy, 194, cy + 11);
      ctx.bezierCurveTo(204, h - 70, 198, h - 34, 170, h - 25);
      ctx.bezierCurveTo(122, h - 12, 44, cy + 72, 16, cy + 9);
      ctx.quadraticCurveTo(11, cy, 16, cy - 9);
      ctx.closePath();
    };

    ctx.save();
    if (isOuter) {
      const g = ctx.createRadialGradient(162, cy, 12, 102, cy, 114);
      g.addColorStop(0, 'rgba(245, 208, 254, 0.62)');
      g.addColorStop(0.36, 'rgba(181, 146, 224, 0.72)');
      g.addColorStop(0.72, 'rgba(116, 86, 162, 0.78)');
      g.addColorStop(1, 'rgba(72, 48, 112, 0.84)');
      trace();
      ctx.fillStyle = g;
      ctx.fill();
    } else {
      const g = ctx.createLinearGradient(16, cy, 198, cy);
      g.addColorStop(0, 'rgba(249, 168, 212, 0.44)');
      g.addColorStop(0.45, 'rgba(252, 231, 243, 0.32)');
      g.addColorStop(0.8, 'rgba(255, 251, 235, 0.2)');
      g.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
      trace();
      ctx.fillStyle = g;
      ctx.fill();
    }

    ctx.save();
    trace();
    ctx.clip();

    const tipGlow = isOuter
      ? (() => {
          const g = ctx.createLinearGradient(126, cy, 204, cy);
          g.addColorStop(0, 'rgba(249, 168, 212, 0)');
          g.addColorStop(0.6, 'rgba(245, 208, 254, 0.28)');
          g.addColorStop(1, 'rgba(255, 253, 247, 0.48)');
          return g;
        })()
      : (() => {
          const g = ctx.createRadialGradient(178, cy, 6, 164, cy, 74);
          g.addColorStop(0, 'rgba(255, 255, 255, 0.84)');
          g.addColorStop(0.35, 'rgba(253, 233, 201, 0.48)');
          g.addColorStop(0.72, 'rgba(251, 207, 232, 0.18)');
          g.addColorStop(1, 'rgba(251, 207, 232, 0)');
          return g;
        })();
    ctx.fillStyle = tipGlow;
    ctx.fillRect(84, 0, w - 84, h);

    // เส้นโค้งขอบม้วนและประกายดาวในกลีบ
    ctx.beginPath();
    ctx.moveTo(140, 32);
    ctx.bezierCurveTo(174, 50, 176, cy - 18, 172, cy);
    ctx.bezierCurveTo(176, cy + 18, 174, h - 50, 140, h - 32);
    ctx.strokeStyle = 'rgba(255, 253, 247, 0.48)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    for (const [sx, sy, sr] of [[120, cy - 30, 4.6], [150, cy + 28, 4.0], [168, cy - 10, 5.4], [136, cy, 3.6]]) {
      drawFourStar(ctx, sx, sy, sr, 'rgba(255, 253, 247, 0.9)');
    }
    ctx.restore();

    ctx.shadowColor = isOuter ? 'rgba(216, 180, 254, 0.82)' : GOLD;
    ctx.shadowBlur = isOuter ? 11 : 13;
    const rim = ctx.createLinearGradient(16, cy, 198, cy);
    rim.addColorStop(0, isOuter ? 'rgba(196, 181, 253, 0.68)' : 'rgba(249, 168, 212, 0.48)');
    rim.addColorStop(0.55, isOuter ? hexToRgba(GOLD, 0.9) : 'rgba(255, 251, 235, 0.86)');
    rim.addColorStop(1, '#FFFFFF');
    trace();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.shadowBlur = 0;
    trace();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.lineWidth = 0.95;
    ctx.stroke();
    ctx.restore();
  });
}

// 6. กลีบชั้นใน 5 กลีบทรงซากุระพาสเทล (ปลายหยัก V-notch)
export function getInnerSakuraPetalTexture() {
  return getCached('nadia:inner_sakura', 176, 148, (ctx, w, h) => {
    const cy = h / 2;
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(14, cy);
      ctx.bezierCurveTo(36, cy - 42, 110, 12, 152, 26);
      ctx.bezierCurveTo(168, 32, 166, cy - 10, 144, cy);
      ctx.bezierCurveTo(166, cy + 10, 168, h - 32, 152, h - 26);
      ctx.bezierCurveTo(110, h - 12, 36, cy + 42, 14, cy);
      ctx.closePath();
    };

    ctx.save();
    const grad = ctx.createLinearGradient(14, cy, 164, cy);
    grad.addColorStop(0, 'rgba(249, 168, 212, 0.5)');
    grad.addColorStop(0.48, 'rgba(253, 242, 248, 0.48)');
    grad.addColorStop(0.86, 'rgba(255, 253, 247, 0.38)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.3)');
    trace();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.save();
    trace();
    ctx.clip();
    const blush = ctx.createRadialGradient(28, cy, 4, 42, cy, 62);
    blush.addColorStop(0, 'rgba(244, 114, 182, 0.28)');
    blush.addColorStop(1, 'rgba(249, 168, 212, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(0, 0, w, h);
    drawFourStar(ctx, 114, cy - 16, 3.6, 'rgba(255,253,247,0.9)');
    drawFourStar(ctx, 124, cy + 16, 3.4, 'rgba(255,253,247,0.9)');
    ctx.restore();

    ctx.shadowColor = SAKURA;
    ctx.shadowBlur = 10;
    trace();
    ctx.strokeStyle = 'rgba(255, 253, 247, 0.92)';
    ctx.lineWidth = 2.0;
    ctx.stroke();
    ctx.restore();
  });
}

// 7. เกสรกลางดอกซากุระ-ทองนวล
export function getMagicalBlossomCoreTexture() {
  return getCached('nadia:pastel_core', 160, 160, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, 68);
    aura.addColorStop(0, '#FFFFFF');
    aura.addColorStop(0.24, hexToRgba(GOLD, 0.78));
    aura.addColorStop(0.54, hexToRgba(SAKURA, 0.36));
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 68, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const len = i % 2 === 0 ? 46 : 34;
      const tx = cx + Math.cos(a) * len;
      const ty = cy + Math.sin(a) * len;
      ctx.strokeStyle = 'rgba(255, 253, 247, 0.8)';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(tx, ty, i % 2 === 0 ? 3.5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
  });
}

// 8. ดอกไม้พาสเทลโปร่งแสงสำหรับทุ่งดอกไม้ & ประดับเถาวัลย์ (ซากุระ / กุหลาบ)
export function getTranslucentMeadowFlowerTexture(outerHex, innerHex, coreHex = '#FEF08A', kind = 'sakura') {
  return getCached(`nadia:meadow:${kind}:${outerHex}:${innerHex}:${coreHex}`, 96, 96, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 44);
    halo.addColorStop(0, hexToRgba(outerHex, 0.28));
    halo.addColorStop(1, hexToRgba(outerHex, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    if (kind === 'sakura') {
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 5);
        const grad = ctx.createLinearGradient(4, 0, 38, 0);
        grad.addColorStop(0, hexToRgba(outerHex, 0.44));
        grad.addColorStop(0.55, hexToRgba(innerHex, 0.38));
        grad.addColorStop(1, 'rgba(255, 255, 255, 0.34)');
        ctx.beginPath();
        ctx.moveTo(3, 0);
        ctx.bezierCurveTo(10, -14, 28, -16, 36, -8);
        ctx.bezierCurveTo(39, -5, 38, -2, 32, 0);
        ctx.bezierCurveTo(38, 2, 39, 5, 36, 8);
        ctx.bezierCurveTo(28, 16, 10, 14, 3, 0);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 253, 247, 0.86)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
    } else {
      for (const [count, radius, rotOff, fAlpha] of [[5, 35, 0, 0.32], [4, 21, Math.PI / 5, 0.4]]) {
        for (let i = 0; i < count; i++) {
          ctx.save();
          ctx.rotate(rotOff + (i * Math.PI * 2) / count);
          const grad = ctx.createRadialGradient(radius * 0.65, 0, 2, radius * 0.52, 0, radius * 0.65);
          grad.addColorStop(0, `rgba(255, 255, 255, ${fAlpha * 1.12})`);
          grad.addColorStop(0.5, hexToRgba(innerHex, fAlpha));
          grad.addColorStop(1, hexToRgba(outerHex, fAlpha * 1.08));
          ctx.beginPath();
          ctx.moveTo(2, -2);
          ctx.bezierCurveTo(radius * 0.25, -radius * 0.56, radius * 0.78, -radius * 0.68, radius * 0.96, -radius * 0.24);
          ctx.quadraticCurveTo(radius * 0.88, 0, radius * 0.96, radius * 0.24);
          ctx.bezierCurveTo(radius * 0.78, radius * 0.68, radius * 0.25, radius * 0.56, 2, 2);
          ctx.closePath();
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 253, 247, 0.86)';
          ctx.lineWidth = 1.15;
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    ctx.fillStyle = hexToRgba(coreHex, 0.92);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
}

// 9. ผีเสื้อพาสเทลหลากสีคมชัด
export function getCrispButterflyTexture(outerHex, innerHex, rimHex = PEARL) {
  return getCached(`nadia:bf:${outerHex}:${innerHex}`, 96, 84, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2 + 2;

    for (const dir of [-1, 1]) {
      const topG = ctx.createRadialGradient(cx + dir * 14, cy - 10, 3, cx + dir * 20, cy - 10, 34);
      topG.addColorStop(0, '#FFFFFF');
      topG.addColorStop(0.36, innerHex);
      topG.addColorStop(0.84, outerHex);
      topG.addColorStop(1, '#4C3A6E');
      ctx.beginPath();
      ctx.moveTo(cx, cy - 2);
      ctx.bezierCurveTo(cx + dir * 16, cy - 34, cx + dir * 44, cy - 26, cx + dir * 40, cy - 4);
      ctx.bezierCurveTo(cx + dir * 36, cy + 6, cx + dir * 16, cy + 6, cx, cy + 2);
      ctx.closePath();
      ctx.fillStyle = topG;
      ctx.fill();
      ctx.strokeStyle = rimHex;
      ctx.lineWidth = 1.45;
      ctx.stroke();

      const botG = ctx.createRadialGradient(cx + dir * 12, cy + 12, 2, cx + dir * 16, cy + 14, 24);
      botG.addColorStop(0, innerHex);
      botG.addColorStop(0.78, outerHex);
      botG.addColorStop(1, '#4C3A6E');
      ctx.beginPath();
      ctx.moveTo(cx, cy + 2);
      ctx.bezierCurveTo(cx + dir * 22, cy + 4, cx + dir * 30, cy + 22, cx + dir * 16, cy + 30);
      ctx.bezierCurveTo(cx + dir * 8, cy + 32, cx + dir * 2, cy + 18, cx, cy + 8);
      ctx.closePath();
      ctx.fillStyle = botG;
      ctx.fill();
      ctx.strokeStyle = rimHex;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx + dir * 24, cy - 11, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#4C3A6E';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 2.2, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}