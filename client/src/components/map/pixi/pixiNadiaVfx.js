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
const CYAN = '#38BDF8';
const PEARL = '#FFFBEB';

const SPRING_PALETTE = [SAKURA, GOLD, EMERALD, AMETHYST, '#FB923C', '#6EE7B7', PEARL];
const TREE_PALETTE = ['#A855F7', AMETHYST, MAGENTA, GOLD, SAKURA, EMERALD, CYAN, PEARL];

const MULTICOLOR_BUTTERFLIES = [
  { outer: '#F472B6', inner: '#FBCFE8', rim: '#FFFBEB' }, // ชมพูซากุระ
  { outer: '#38BDF8', inner: '#BAE6FD', rim: '#FFFFFF' }, // ฟ้าดารา
  { outer: '#F59E0B', inner: '#FDE68A', rim: '#FFFBEB' }, // ทองอำพัน
  { outer: '#A855F7', inner: '#E9D5FF', rim: '#FFFBEB' }, // ม่วงอเมทิสต์
  { outer: '#34D399', inner: '#A7F3D0', rim: '#FFFBEB' }, // มรกตมิ้นต์
  { outer: '#FB7185', inner: '#FED7AA', rim: '#FFFBEB' }, // พีชคอรัล
];

const MEADOW_PALETTES = [
  { outer: '#F472B6', inner: '#FCE7F3', core: '#FEF08A', kind: 'sakura' }, // ซากุระชมพู
  { outer: '#A855F7', inner: '#F5D0FE', core: '#FDE047', kind: 'rose' },   // กุหลาบอเมทิสต์
  { outer: '#F43F5E', inner: '#FECDD3', core: '#FFFBEB', kind: 'rose' },   // กุหลาบแดงชมพู
  { outer: '#34D399', inner: '#D1FAE5', core: '#FDE047', kind: 'sakura' }, // บุปผามรกต
  { outer: '#F59E0B', inner: '#FEF3C7', core: '#FFFFFF', kind: 'rose' },   // กุหลาบทองอำพัน
  { outer: '#38BDF8', inner: '#E0F2FE', core: '#FEF08A', kind: 'sakura' }, // ซากุระฟ้าดารา
];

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

// ==================== Texture 1: ม่านพนาสวรรค์ยามค่ำคืน ====================
function getEnchantedGroveBackdropTexture(variant = 'emerald') {
  return getLocalTexture(`nadia:grove_backdrop_v3:${variant}`, 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = w * 0.48;

    const isAmethyst = variant === 'amethyst';
    const isBlossom = variant === 'blossom';

    const base = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    if (isAmethyst) {
      base.addColorStop(0, 'rgba(10, 4, 24, 0.9)');
      base.addColorStop(0.56, 'rgba(22, 10, 44, 0.78)');
      base.addColorStop(0.84, 'rgba(38, 16, 66, 0.38)');
      base.addColorStop(1, 'rgba(10, 4, 24, 0)');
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
          [cx - 38, cy - 26, 70, '#7E22CE', 0.28],
          [cx + 38, cy - 20, 68, SAKURA, 0.22],
          [cx + 22, cy + 36, 66, EMERALD, 0.2],
          [cx - 30, cy + 32, 64, CYAN, 0.16],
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
    const dotCount = isAmethyst ? 44 : 64;
    for (let i = 0; i < dotCount; i++) {
      const a = i * 2.39996;
      const dist = Math.sqrt((i + 1) / dotCount) * (r * 0.86);
      const sx = cx + Math.cos(a) * dist;
      const sy = cy + Math.sin(a) * dist;
      const hex = motesPal[i % motesPal.length];
      ctx.fillStyle = hexToRgba(hex, isAmethyst ? 0.62 : 0.88);
      ctx.beginPath();
      ctx.arc(sx, sy, 1.0 + (i % 3) * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
}

// ==================== Texture 2: วงแหวนบุปผาพฤกษาไล่สีเส้นเพรียวคม ====================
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

// ==================== Texture 2B: วงแหวนเวทมนตร์ 3 ชั้นเฉพาะท่าไม้ตาย (outer / mid / inner) ====================
function getGrandMagicCircleTexture(layerKind = 'outer') {
  return getLocalTexture(`nadia:grand_circle_v1:${layerKind}`, 320, 320, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = 140;

    ctx.save();
    if (layerKind === 'outer') {
      const grad = ctx.createLinearGradient(16, 16, w - 16, h - 16);
      grad.addColorStop(0, '#A855F7');
      grad.addColorStop(0.28, MAGENTA);
      grad.addColorStop(0.55, GOLD);
      grad.addColorStop(0.8, EMERALD);
      grad.addColorStop(1, CYAN);

      ctx.strokeStyle = grad;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(GOLD, 0.82);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.91, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(AMETHYST, 0.62);
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        const isMajor = i % 2 === 0;
        const r1 = r * (isMajor ? 0.84 : 0.87);
        const r2 = r * 0.91;
        ctx.strokeStyle = isMajor ? '#FFFBEB' : hexToRgba(GOLD, 0.72);
        ctx.lineWidth = isMajor ? 2.0 : 1.1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();

        if (isMajor) {
          const sx = cx + Math.cos(a) * (r * 0.955);
          const sy = cy + Math.sin(a) * (r * 0.955);
          const starR = i % 4 === 0 ? 8.5 : 5.5;
          ctx.fillStyle = TREE_PALETTE[(i / 2) % TREE_PALETTE.length];
          ctx.beginPath();
          ctx.moveTo(sx, sy - starR);
          ctx.quadraticCurveTo(sx + 1.8, sy - 1.8, sx + starR, sy);
          ctx.quadraticCurveTo(sx + 1.8, sy + 1.8, sx, sy + starR);
          ctx.quadraticCurveTo(sx - 1.8, sy + 1.8, sx - starR, sy);
          ctx.quadraticCurveTo(sx - 1.8, sy - 1.8, sx, sy - starR);
          ctx.closePath();
          ctx.fill();

          const aNext = ((i + 2) / 24) * Math.PI * 2;
          const aMid = (a + aNext) / 2;
          ctx.strokeStyle = hexToRgba(SAKURA, 0.56);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * (r * 0.84), cy + Math.sin(a) * (r * 0.84));
          ctx.quadraticCurveTo(
            cx + Math.cos(aMid) * (r * 0.99),
            cy + Math.sin(aMid) * (r * 0.99),
            cx + Math.cos(aNext) * (r * 0.84),
            cy + Math.sin(aNext) * (r * 0.84)
          );
          ctx.stroke();
        }
      }
    } else if (layerKind === 'mid') {
      const midR = r * 0.92;
      const grad = ctx.createLinearGradient(24, 24, w - 24, h - 24);
      grad.addColorStop(0, GOLD);
      grad.addColorStop(0.5, SAKURA);
      grad.addColorStop(1, EMERALD);

      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, midR, 0, Math.PI * 2);
      ctx.stroke();

      for (let k = 0; k < 2; k++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((k * Math.PI) / 4);
        ctx.strokeStyle = k === 0 ? hexToRgba(GOLD, 0.9) : hexToRgba(SAKURA, 0.84);
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          const px = Math.cos(a) * midR;
          const py = Math.sin(a) * midR;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const vx = cx + Math.cos(a) * midR;
        const vy = cy + Math.sin(a) * midR;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = i % 2 === 0 ? GOLD : SAKURA;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(vx, vy, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.strokeStyle = hexToRgba(EMERALD, 0.72);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, midR * 0.68, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const inR = r * 0.9;
      ctx.strokeStyle = hexToRgba(EMERALD, 0.9);
      ctx.lineWidth = 2.2;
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
        ctx.fillStyle = hexToRgba(i % 2 === 0 ? EMERALD : AMETHYST, 0.12);
        ctx.fill();
        ctx.strokeStyle = i % 2 === 0 ? hexToRgba(GOLD, 0.88) : hexToRgba(PEARL, 0.84);
        ctx.lineWidth = 1.7;
        ctx.stroke();
        ctx.restore();
      }

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, inR * 0.34, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  });
}

// ==================== Texture 3: ประกายบุปผาดารา 6 กลีบ ====================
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

// ตัวช่วยวาดประกายดาว 4 แฉกเล็กๆ ฝังในเนื้อกลีบเวทมนตร์
function drawTinyPetalSparkles(ctx, points) {
  for (const [sx, sy, sr] of points) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr);
    ctx.quadraticCurveTo(sx + sr * 0.22, sy - sr * 0.22, sx + sr, sy);
    ctx.quadraticCurveTo(sx + sr * 0.22, sy + sr * 0.22, sx, sy + sr);
    ctx.quadraticCurveTo(sx - sr * 0.22, sy + sr * 0.22, sx - sr, sy);
    ctx.quadraticCurveTo(sx - sr * 0.22, sy - sr * 0.22, sx, sy - sr);
    ctx.closePath();
    ctx.fill();
  }
}

// ==================== Texture 4A: กลีบชั้นนอก 4 กลีบใหญ่ (ไล่สีเข้มมีมิติแต่ยังคงความเป็นเวทมนตร์) ====================
function getOuterDeepMagicRosePetalTexture() {
  return getLocalTexture('nadia:tier1_outer_deep_rose_v6', 224, 212, (ctx, w, h) => {
    const cy = h / 2;

    const traceBroadRose = () => {
      ctx.beginPath();
      ctx.moveTo(18, cy - 10);
      ctx.bezierCurveTo(46, cy - 78, 128, 10, 178, 24);
      ctx.bezierCurveTo(208, 34, 214, 72, 202, cy - 12);
      ctx.quadraticCurveTo(194, cy, 202, cy + 12);
      ctx.bezierCurveTo(214, h - 72, 208, h - 34, 178, h - 24);
      ctx.bezierCurveTo(128, h - 10, 46, cy + 78, 18, cy + 10);
      ctx.quadraticCurveTo(12, cy, 18, cy - 10);
      ctx.closePath();
    };

    ctx.save();
    // 1. ไล่สีเข้มจากโคนม่วงอวกาศลึก -> กลางอเมทิสต์-แดงกุหลาบเข้ม -> ปลายเรืองประกายม่วงมุก
    const bodyGrad = ctx.createRadialGradient(168, cy, 12, 106, cy, 118);
    bodyGrad.addColorStop(0, 'rgba(232, 121, 249, 0.72)');
    bodyGrad.addColorStop(0.36, 'rgba(126, 34, 206, 0.82)');
    bodyGrad.addColorStop(0.72, 'rgba(59, 7, 100, 0.86)');
    bodyGrad.addColorStop(1, 'rgba(26, 5, 48, 0.9)');
    traceBroadRose();
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    ctx.save();
    traceBroadRose();
    ctx.clip();

    // ออร่าโค้งสีทอง-มาเจนต้าเรืองที่ปลายกลีบให้ดูเป็นเวทมนตร์ชัดเจน
    const tipAura = ctx.createLinearGradient(132, cy, 212, cy);
    tipAura.addColorStop(0, 'rgba(244, 114, 182, 0)');
    tipAura.addColorStop(0.6, 'rgba(232, 121, 249, 0.34)');
    tipAura.addColorStop(1, 'rgba(255, 251, 235, 0.56)');
    ctx.fillStyle = tipAura;
    ctx.fillRect(128, 0, 96, h);

    // เส้นอักขระเวทมนตร์โค้งด้านในกลีบ
    ctx.beginPath();
    ctx.moveTo(36, cy);
    ctx.bezierCurveTo(72, cy - 52, 146, 34, 182, 46);
    ctx.moveTo(36, cy);
    ctx.bezierCurveTo(72, cy + 52, 146, h - 34, 182, h - 46);
    ctx.strokeStyle = hexToRgba(GOLD, 0.44);
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(148, 30);
    ctx.bezierCurveTo(182, 50, 186, cy - 20, 180, cy);
    ctx.bezierCurveTo(186, cy + 20, 182, h - 50, 148, h - 30);
    ctx.strokeStyle = 'rgba(245, 208, 254, 0.48)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    drawTinyPetalSparkles(ctx, [
      [126, cy - 36, 5.2],
      [158, cy + 32, 4.4],
      [174, cy - 12, 6.0],
      [96, cy + 22, 3.6],
      [142, cy, 4.0],
    ]);
    ctx.restore();

    // ขอบกลีบเวทมนตร์สีทอง-อเมทิสต์เรืองแสงคม
    ctx.shadowColor = hexToRgba(MAGENTA, 0.88);
    ctx.shadowBlur = 12;
    const rimGrad = ctx.createLinearGradient(18, cy, 206, cy);
    rimGrad.addColorStop(0, 'rgba(168, 85, 247, 0.72)');
    rimGrad.addColorStop(0.55, hexToRgba(GOLD, 0.94));
    rimGrad.addColorStop(1, '#FFFFFF');
    traceBroadRose();
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.shadowBlur = 0;
    traceBroadRose();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.lineWidth = 1.0;
    ctx.stroke();
    ctx.restore();
  });
}

// ==================== Texture 4B: กลีบชั้นกลาง 4 กลีบวางขวาง (เรืองแสง ปลายโปร่งแสงและเรืองรอง) ====================
function getMidLuminousTipPetalTexture() {
  return getLocalTexture('nadia:tier2_mid_luminous_v6', 208, 196, (ctx, w, h) => {
    const cy = h / 2;

    const traceMidRose = () => {
      ctx.beginPath();
      ctx.moveTo(16, cy - 8);
      ctx.bezierCurveTo(44, cy - 68, 118, 14, 166, 28);
      ctx.bezierCurveTo(192, 36, 198, 70, 188, cy - 10);
      ctx.quadraticCurveTo(182, cy, 188, cy + 10);
      ctx.bezierCurveTo(198, h - 70, 192, h - 36, 166, h - 28);
      ctx.bezierCurveTo(118, h - 14, 44, cy + 68, 16, cy + 8);
      ctx.quadraticCurveTo(11, cy, 16, cy - 8);
      ctx.closePath();
    };

    ctx.save();
    // เนื้อกลีบเรืองแสงจากโคนซากุระ-อเมทิสต์แล้วไล่ปลายให้โปร่งแสงและเรืองรองอ่อนละมุน
    const bodyGrad = ctx.createLinearGradient(16, cy, 196, cy);
    bodyGrad.addColorStop(0, 'rgba(244, 114, 182, 0.54)');
    bodyGrad.addColorStop(0.45, 'rgba(249, 168, 212, 0.36)');
    bodyGrad.addColorStop(0.8, 'rgba(255, 251, 235, 0.24)');
    bodyGrad.addColorStop(1, 'rgba(255, 255, 255, 0.14)');
    traceMidRose();
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    ctx.save();
    traceMidRose();
    ctx.clip();

    // แสงเรืองรองฟุ้งตรงปลายกลีบที่โปร่งแสง (Glowing Translucent Tip)
    const tipGlow = ctx.createRadialGradient(176, cy, 6, 162, cy, 74);
    tipGlow.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
    tipGlow.addColorStop(0.32, 'rgba(244, 221, 167, 0.54)');
    tipGlow.addColorStop(0.68, 'rgba(244, 114, 182, 0.22)');
    tipGlow.addColorStop(1, 'rgba(244, 114, 182, 0)');
    ctx.fillStyle = tipGlow;
    ctx.fillRect(80, 0, w - 80, h);

    // เส้นออร่าม้วนขอบบางๆ
    ctx.beginPath();
    ctx.moveTo(134, 34);
    ctx.bezierCurveTo(168, 52, 170, cy - 16, 166, cy);
    ctx.bezierCurveTo(170, cy + 16, 168, h - 52, 134, h - 34);
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.52)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    drawTinyPetalSparkles(ctx, [
      [118, cy - 26, 4.4],
      [148, cy + 24, 4.0],
      [166, cy - 8, 5.4],
      [134, cy + 2, 3.6],
    ]);
    ctx.restore();

    // ขอบเรืองแสงสีขาวทองฟุ้งนุ่ม (ให้ปลายกลีบเรืองรองชัดเจน)
    ctx.shadowColor = '#F4DDA7';
    ctx.shadowBlur = 14;
    const rimGrad = ctx.createLinearGradient(16, cy, 194, cy);
    rimGrad.addColorStop(0, 'rgba(244, 114, 182, 0.55)');
    rimGrad.addColorStop(0.55, 'rgba(255, 251, 235, 0.88)');
    rimGrad.addColorStop(1, '#FFFFFF');
    traceMidRose();
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.shadowBlur = 0;
    traceMidRose();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.0;
    ctx.stroke();
    ctx.restore();
  });
}

// ==================== Texture 4C: กลีบชั้นใน 5 กลีบทรงซากุระ (ปลายหยักเว้าซากุระโปร่งแสงละมุน) ====================
function getInnerSakuraPetalTexture() {
  return getLocalTexture('nadia:tier3_inner_sakura_v6', 176, 148, (ctx, w, h) => {
    const cy = h / 2;

    // ทรงกลีบซากุระแท้: โคนเรียว -> ข้างกลีบโค้งมน -> ปลายกลีบมีรอยเว้า V-notch ตรงกลาง
    const traceSakura = () => {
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
    grad.addColorStop(0, 'rgba(244, 114, 182, 0.64)');
    grad.addColorStop(0.48, 'rgba(252, 231, 243, 0.56)');
    grad.addColorStop(0.86, 'rgba(255, 251, 235, 0.44)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.34)');
    traceSakura();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.save();
    traceSakura();
    ctx.clip();

    // สีชมพูซากุระเข้มนุ่มๆ ตรงโคนกลีบตัดกับปลายขาวเรืองรอง
    const baseBlush = ctx.createRadialGradient(28, cy, 4, 42, cy, 62);
    baseBlush.addColorStop(0, 'rgba(219, 39, 119, 0.45)');
    baseBlush.addColorStop(0.6, 'rgba(244, 114, 182, 0.14)');
    baseBlush.addColorStop(1, 'rgba(244, 114, 182, 0)');
    ctx.fillStyle = baseBlush;
    ctx.fillRect(0, 0, w, h);

    drawTinyPetalSparkles(ctx, [
      [108, cy - 18, 3.8],
      [126, cy + 16, 3.6],
      [92, cy, 3.2],
    ]);
    ctx.restore();

    ctx.shadowColor = '#F472B6';
    ctx.shadowBlur = 10;
    traceSakura();
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.94)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.shadowBlur = 0;
    traceSakura();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.restore();
  });
}

// ==================== Texture 5: ใจกลางเกสรซากุระ-ทองคำเรืองแสง ====================
function getMagicalBlossomCoreTexture() {
  return getLocalTexture('nadia:magic_sakura_core_v6', 160, 160, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, 68);
    aura.addColorStop(0, '#FFFFFF');
    aura.addColorStop(0.24, hexToRgba(GOLD, 0.85));
    aura.addColorStop(0.54, hexToRgba(SAKURA, 0.42));
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 68, 0, Math.PI * 2);
    ctx.fill();

    // ก้านเกสรซากุระ 12 เส้นพร้อมเม็ดเกสรสีทอง-ขาว
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const len = i % 2 === 0 ? 46 : 34;
      const tx = cx + Math.cos(a) * len;
      const ty = cy + Math.sin(a) * len;
      ctx.strokeStyle = 'rgba(255, 251, 235, 0.82)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      ctx.fillStyle = i % 2 === 0 ? '#FDE047' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(tx, ty, i % 2 === 0 ? 3.8 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();
  });
}

// ==================== Texture 6: ดอกไม้โปร่งแสงสำหรับทุ่งดอกไม้ (ซากุระ & กุหลาบ) ====================
function getTranslucentMeadowFlowerTexture(outerHex, innerHex, coreHex = '#FDE047', kind = 'sakura') {
  return getLocalTexture(`nadia:sheer_meadow_v6:${kind}:${outerHex}:${innerHex}:${coreHex}`, 96, 96, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 44);
    halo.addColorStop(0, hexToRgba(outerHex, 0.36));
    halo.addColorStop(0.65, hexToRgba(outerHex, 0.12));
    halo.addColorStop(1, hexToRgba(outerHex, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    if (kind === 'sakura') {
      // ดอกซากุระ 5 กลีบโปร่งแสงมีรอยหยักปลายกลีบ
      for (let i = 0; i < 5; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI * 2) / 5);
        const grad = ctx.createLinearGradient(4, 0, 38, 0);
        grad.addColorStop(0, hexToRgba(outerHex, 0.56));
        grad.addColorStop(0.55, hexToRgba(innerHex, 0.44));
        grad.addColorStop(1, 'rgba(255, 255, 255, 0.38)');

        ctx.beginPath();
        ctx.moveTo(3, 0);
        ctx.bezierCurveTo(10, -14, 28, -16, 36, -8);
        ctx.bezierCurveTo(39, -5, 38, -2, 32, 0);
        ctx.bezierCurveTo(38, 2, 39, 5, 36, 8);
        ctx.bezierCurveTo(28, 16, 10, 14, 3, 0);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 251, 235, 0.88)';
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.restore();
      }
    } else {
      // ดอกกุหลาบโปร่งแสงซ้อน 2 ชั้น
      const drawRing = (count, radius, rotOff, fAlpha) => {
        for (let i = 0; i < count; i++) {
          ctx.save();
          ctx.rotate(rotOff + (i * Math.PI * 2) / count);
          const grad = ctx.createRadialGradient(radius * 0.65, 0, 2, radius * 0.52, 0, radius * 0.65);
          grad.addColorStop(0, `rgba(255, 255, 255, ${fAlpha * 1.15})`);
          grad.addColorStop(0.48, hexToRgba(innerHex, fAlpha));
          grad.addColorStop(1, hexToRgba(outerHex, fAlpha * 1.15));

          ctx.beginPath();
          ctx.moveTo(2, -2);
          ctx.bezierCurveTo(radius * 0.25, -radius * 0.56, radius * 0.78, -radius * 0.68, radius * 0.96, -radius * 0.24);
          ctx.quadraticCurveTo(radius * 0.88, 0, radius * 0.96, radius * 0.24);
          ctx.bezierCurveTo(radius * 0.78, radius * 0.68, radius * 0.25, radius * 0.56, 2, 2);
          ctx.closePath();
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 251, 235, 0.88)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();
        }
      };
      drawRing(5, 35, 0, 0.36);
      drawRing(4, 21, Math.PI / 5, 0.44);
    }

    ctx.fillStyle = hexToRgba(coreHex, 0.94);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
}

// ==================== Texture 7: ผีเสื้อหลากสีรายละเอียดคมชัด ====================
function getCrispButterflyTexture(outerHex, innerHex, rimHex = '#FFFBEB') {
  return getLocalTexture(`nadia:crisp_bf:${outerHex}:${innerHex}`, 96, 84, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2 + 2;

    const drawSide = (dir) => {
      const topGrad = ctx.createRadialGradient(cx + dir * 14, cy - 10, 3, cx + dir * 20, cy - 10, 34);
      topGrad.addColorStop(0, '#FFFFFF');
      topGrad.addColorStop(0.32, innerHex);
      topGrad.addColorStop(0.8, outerHex);
      topGrad.addColorStop(1, '#1E1B4B');

      ctx.beginPath();
      ctx.moveTo(cx, cy - 2);
      ctx.bezierCurveTo(cx + dir * 16, cy - 34, cx + dir * 44, cy - 26, cx + dir * 40, cy - 4);
      ctx.bezierCurveTo(cx + dir * 36, cy + 6, cx + dir * 16, cy + 6, cx, cy + 2);
      ctx.closePath();
      ctx.fillStyle = topGrad;
      ctx.fill();
      ctx.strokeStyle = rimHex;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const botGrad = ctx.createRadialGradient(cx + dir * 12, cy + 12, 2, cx + dir * 16, cy + 14, 24);
      botGrad.addColorStop(0, innerHex);
      botGrad.addColorStop(0.75, outerHex);
      botGrad.addColorStop(1, '#1E1B4B');

      ctx.beginPath();
      ctx.moveTo(cx, cy + 2);
      ctx.bezierCurveTo(cx + dir * 22, cy + 4, cx + dir * 30, cy + 22, cx + dir * 16, cy + 30);
      ctx.bezierCurveTo(cx + dir * 8, cy + 32, cx + dir * 2, cy + 18, cx, cy + 8);
      ctx.closePath();
      ctx.fillStyle = botGrad;
      ctx.fill();
      ctx.strokeStyle = rimHex;
      ctx.lineWidth = 1.3;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx + dir * 24, cy - 11, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + dir * 14, cy + 16, 2.0, 0, Math.PI * 2);
      ctx.fill();
    };

    ctx.save();
    drawSide(-1);
    drawSide(1);

    ctx.fillStyle = '#1E1B4B';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 2.4, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rimHex;
    ctx.lineWidth = 1.1;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8);
      ctx.quadraticCurveTo(cx + dir * 4, cy - 18, cx + dir * 9, cy - 22);
      ctx.stroke();
    }
    ctx.restore();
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
    const grow = easeOutExpo(Math.min(1, p / 0.2));
    const sz = maxDiameter * (0.28 + grow * 0.72);
    sp.width = sz;
    sp.height = sz;
    sp.rotation = (lt / 1000) * rotSpeed;
    const fade = p < 0.14 ? p / 0.14 : p < 0.78 ? 1 : Math.max(0, 1 - (p - 0.78) / 0.22);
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

  // ==================== 2. ★ พิโรธแห่งพงไพร (Nature's Wrath) ====================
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
    const impactAt = 480;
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

    const streamNodes = Array.from({ length: 34 }).map((_, i) => {
      const hex = SPRING_PALETTE[i % SPRING_PALETTE.length];
      const isPetal = i % 5 !== 4;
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

  // ==================== 3. ★ เถาวัลย์พันธนาการ (Vine Ensnarement) ====================
  vine_ensnarement(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2080);
    const wrapLockAt = 520;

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
        const spreadP = easeOutCubic(Math.min(1, lt / 240));
        const wrapP = easeInOutCubic(Math.min(1, Math.max(0, (lt - 200) / 320)));
        const lockFlash =
          mt >= c.lockAt && mt < c.lockAt + 220 ? Math.sin(((mt - c.lockAt) / 220) * Math.PI) : 0;

        const baseRingR = 10 + spreadP * 28 - wrapP * 6;
        rootG.circle(c.pt.x, c.pt.y, baseRingR).stroke({
          width: 2.2 + lockFlash * 1.4,
          color: hexToInt(EMERALD),
          alpha: 0.72 * fade,
        });

        for (const arm of c.arms) {
          const a = arm.baseAng + wrapP * 0.28 * arm.curveDir;
          const rOut = arm.spreadR * spreadP;

          const sx = c.pt.x + Math.cos(a) * 6;
          const sy = c.pt.y + Math.sin(a) * 6;
          const outX = c.pt.x + Math.cos(a) * rOut;
          const outY = c.pt.y + Math.sin(a) * rOut;

          const claspR = 13 + (1 - wrapP) * (rOut - 13);
          const claspAng = a + wrapP * 0.62 * arm.curveDir;
          const tipX = c.pt.x + Math.cos(claspAng) * claspR;
          const tipY = c.pt.y + Math.sin(claspAng) * claspR - wrapP * 14;

          const ctrlR = rOut * (1.06 + wrapP * 0.14);
          const ctrlAng = a + wrapP * 0.25 * arm.curveDir;
          const ctrlX = c.pt.x + Math.cos(ctrlAng) * ctrlR;
          const ctrlY = c.pt.y + Math.sin(ctrlAng) * ctrlR - wrapP * 6;

          const curEndX = outX + (tipX - outX) * wrapP;
          const curEndY = outY + (tipY - outY) * wrapP;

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

  // ==================== 4. ★ ปราการพฤกษา (Sylvan Shield) ====================
  sylvan_shield(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2320);
    const lockAt = 420;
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

  // ==================== 6. ★ BURST: วงแหวน 3 ชั้น -> ดอกไม้ 3 ชั้น (4+4 ขวาง+5 ซากุระ) บานแล้วหุบ -> ระเบิดแสง -> ทุ่งดอกไม้ 72 ดอกบานกระเพื่อมเป็นน้ำ & สลายละออง ====================
  wrath_of_the_ancient_tree(fx, { fxCenter, areaR }) {
    fx.setDuration(4000);
    const closeStart = 1100;     // จังหวะกลีบดอกทั้ง 3 ชั้นเริ่มหุบตัวม้วนเข้าหากัน
    const closeDur = 360;        // 1100–1460ms หุบรวมพลังแน่น
    const climaxAt = 1480;       // 1480ms ระเบิดแสงออก + กลีบกระจายเป็นละออง (ซิงค์ impactMs = 1500ms)
    const meadowStart = 1580;    // 1580ms คลื่นผิวน้ำปลุกทุ่งดอกไม้ 72 ดอกบานกระเพื่อม
    const meadowMaxR = areaR * 1.15;

    // 1. พื้นพนาราตรีเข้มนุ่มๆ คุมคอนทราสต์ให้วงแหวนและดอกไม้ 3 ชั้นเด่นชัด
    addGroveBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.8, {
      dur: 3900,
      peak: 0.84,
      variant: 'amethyst',
      rotSpeed: 0.11,
    });

    // 2. ช่วงที่ 1 (0–460ms): วงแหวนเวทมนตร์ 3 ชั้นหมุนซ้อนกันก่อน
    const circleSpecs = [
      { kind: 'inner', startMs: 0, openDur: 240, diameter: areaR * 1.24, rotSpeed: 0.85, peakAlpha: 0.92 },
      { kind: 'mid', startMs: 95, openDur: 280, diameter: areaR * 1.88, rotSpeed: -0.56, peakAlpha: 0.9 },
      { kind: 'outer', startMs: 190, openDur: 300, diameter: areaR * 2.42, rotSpeed: 0.34, peakAlpha: 0.95 },
    ];

    const magicCircles = circleSpecs.map((spec) => {
      const sp = new Sprite(getGrandMagicCircleTexture(spec.kind));
      sp.anchor.set(0.5);
      sp.position.set(fxCenter.x, fxCenter.y);
      sp.width = 1;
      sp.height = 1;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return { ...spec, node: sp };
    });

    const ritualMotes = Array.from({ length: 18 }).map((_, i) => {
      const hex = TREE_PALETTE[i % TREE_PALETTE.length];
      const sp = new Sprite(getStarTexture(hex));
      sp.anchor.set(0.5);
      const sz = rand(14, 24);
      sp.width = sz;
      sp.height = sz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return {
        node: sp,
        ang0: (i / 18) * Math.PI * 2,
        r0: rand(areaR * 0.82, areaR * 1.24),
      };
    });

    fx.addShockwave(fxCenter.x, fxCenter.y, GOLD, 16, areaR * 1.12, 340, 520, 0.7);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, AMETHYST, 28, areaR * 1.48, 350, 480, 0.54);

    // 3. ทุ่งดอกไม้เล็กใหญ่ 72 ดอกประปรายมหาศาล บานกระเพื่อมเป็นระลอกน้ำ -> สลายเป็นละอองแสง
    const waterRippleG = new Graphics();
    waterRippleG.blendMode = 'add';
    fx.addChild(waterRippleG);

    const meadowContainer = new Container();
    meadowContainer.position.set(fxCenter.x, fxCenter.y);
    fx.addChild(meadowContainer);

    const meadowFlowers = [];
    const meadowMist = [];

    // กระจายดอกไม้ 72 ดอกแบบ Golden-Angle + จุดสุ่มประปรายทั้งดอกจิ๋ว กลาง และใหญ่ทั่ววงแหวน
    const totalMeadow = 72;
    for (let i = 0; i < totalMeadow; i++) {
      const normR = i === 0 ? 0.02 : Math.sqrt((i + 0.35) / totalMeadow);
      const dist = Math.min(meadowMaxR, normR * meadowMaxR + rand(-8, 8));
      const ang = i * 2.39996 + rand(-0.18, 0.18);
      const x = Math.cos(ang) * dist;
      const y = Math.sin(ang) * dist;

      // คละขนาดเล็ก-กลาง-ใหญ่ประปรายให้ดูเป็นทุ่งดอกไม้ธรรมชาติ
      const sizeRoll = Math.random();
      const baseSz =
        i === 0
          ? 56
          : sizeRoll < 0.45
            ? rand(16, 25)
            : sizeRoll < 0.82
              ? rand(27, 40)
              : rand(42, 56);

      const pal = MEADOW_PALETTES[i % MEADOW_PALETTES.length];
      const sp = new Sprite(
        getTranslucentMeadowFlowerTexture(pal.outer, pal.inner, pal.core, pal.kind)
      );
      sp.anchor.set(0.5);
      sp.position.set(x, y);
      sp.width = 1;
      sp.height = 1;
      sp.alpha = 0;
      sp.blendMode = 'normal';
      meadowContainer.addChild(sp);

      const radialDelay = (dist / meadowMaxR) * 680;
      const dissolveStart = 2960 + (dist / meadowMaxR) * 340 + rand(-40, 40);

      meadowFlowers.push({
        node: sp,
        x0: x,
        y0: y,
        ux: Math.cos(ang),
        uy: Math.sin(ang),
        dist,
        baseSz,
        delay: meadowStart + radialDelay + rand(-22, 22),
        dissolveStart,
        dissolveDur: rand(420, 620),
        rot0: rand(0, Math.PI * 2),
        rotSpd: (i % 2 === 0 ? 1 : -1) * rand(0.16, 0.44),
        phase: rand(0, Math.PI * 2),
      });

      // ผูกละอองแสงสลายตัวให้ลอยขึ้นจากตำแหน่งดอกไม้ตอนสลาย
      if (i % 1 === 0 && meadowMist.length < 64) {
        const useStar = i % 3 === 0;
        const dustSp = new Sprite(useStar ? getStarTexture(pal.inner) : getGlowTexture(pal.outer));
        dustSp.anchor.set(0.5);
        const dSz = useStar ? rand(10, 18) : rand(14, 24);
        dustSp.width = dSz;
        dustSp.height = dSz;
        dustSp.alpha = 0;
        dustSp.blendMode = 'add';
        meadowContainer.addChild(dustSp);

        meadowMist.push({
          node: dustSp,
          x0: x + rand(-6, 6),
          y0: y + rand(-6, 6),
          baseSz: dSz,
          startAt: dissolveStart + rand(30, 140),
          life: rand(520, 780),
          driftX: rand(-18, 18),
          riseY: rand(34, 72),
          phase: rand(0, Math.PI * 2),
        });
      }
    }

    // 4. ช่วงที่ 2 (360–1460ms): ดอกไม้เวทมนตร์ 3 ชั้น (นอก 4 กลีบเข้ม -> กลาง 4 กลีบขวางเรืองปลาย -> ใน 5 กลีบซากุระ) บานแล้วหุบ
    const blossomRoot = new Container();
    blossomRoot.position.set(fxCenter.x, fxCenter.y);
    fx.addChild(blossomRoot);

    const tierSpecs = [
      // ชั้น 1 (นอกสุด): 4 กลีบใหญ่สุด สีเข้มมีมิติเวทมนตร์ (0°, 90°, 180°, 270°)
      {
        count: 4,
        startMs: 360,
        openDur: 400,
        petalW: areaR * 1.14,
        petalH: areaR * 1.12,
        offsetAngle: 0,
        rotSpeed: 0.16,
        maxAlpha: 0.94,
        tex: getOuterDeepMagicRosePetalTexture(),
      },
      // ชั้น 2 (กลาง): 4 กลีบวางขวางสับหว่าง 45° กับชั้นนอก เรืองแสง ปลายโปร่งแสงและเรืองรอง
      {
        count: 4,
        startMs: 490,
        openDur: 380,
        petalW: areaR * 0.92,
        petalH: areaR * 0.88,
        offsetAngle: Math.PI / 4,
        rotSpeed: -0.2,
        maxAlpha: 0.92,
        tex: getMidLuminousTipPetalTexture(),
      },
      // ชั้น 3 (ในสุด): 5 กลีบทรงดอกซากุระ ปลายหยักอ่อนช้อย
      {
        count: 5,
        startMs: 620,
        openDur: 350,
        petalW: areaR * 0.62,
        petalH: areaR * 0.56,
        offsetAngle: -Math.PI / 2,
        rotSpeed: 0.26,
        maxAlpha: 0.95,
        tex: getInnerSakuraPetalTexture(),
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
        sp.blendMode = 'normal';
        tierGroup.addChild(sp);
        petals.push({
          node: sp,
          baseAng: spec.offsetAngle + (i / spec.count) * Math.PI * 2,
          stagger: i * 24,
        });
      }
      blossomRoot.addChild(tierGroup);
      return { ...spec, group: tierGroup, petals };
    });

    const magicHeart = new Sprite(getMagicalBlossomCoreTexture());
    magicHeart.anchor.set(0.5);
    magicHeart.width = areaR * 0.48;
    magicHeart.height = areaR * 0.48;
    magicHeart.alpha = 0;
    magicHeart.blendMode = 'add';
    blossomRoot.addChild(magicHeart);

    // วงแหวนบีบอัดพลังงานตอนดอกไม้หุบ (1100–1480ms) + รัศมีระเบิดแสง 16 แฉก (1480ms+)
    const energyFxG = new Graphics();
    energyFxG.blendMode = 'add';
    fx.addChild(energyFxG);

    const rimFlares = Array.from({ length: 6 }).map((_, i) => {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const r = areaR * 1.06;
      const hex = TREE_PALETTE[i % TREE_PALETTE.length];
      const sp = new Sprite(getBloomFlareTexture(hex, PEARL));
      sp.anchor.set(0.5);
      sp.position.set(fxCenter.x + Math.cos(a) * r, fxCenter.y + Math.sin(a) * r);
      sp.width = 1;
      sp.height = 1;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return { node: sp, baseSz: 88, delay: climaxAt + i * 35, phase: rand(0, Math.PI * 2) };
    });

    // 5. ผีเสื้อหลากสีคมชัด 24 ตัว บินทะยานพุ่งโค้งขึ้นฟ้าในจังหวะระเบิดแสง
    const soaringButterflies = Array.from({ length: 24 }).map((_, i) => {
      const pal = MULTICOLOR_BUTTERFLIES[i % MULTICOLOR_BUTTERFLIES.length];
      const sp = new Sprite(getCrispButterflyTexture(pal.outer, pal.inner, pal.rim));
      sp.anchor.set(0.5);
      const baseSz = rand(28, 46);
      sp.width = baseSz;
      sp.height = baseSz * 0.88;
      sp.alpha = 0;
      sp.blendMode = 'normal';
      fx.addChild(sp);

      const launchAng = (i / 24) * Math.PI * 2 + rand(-0.16, 0.16);
      return {
        node: sp,
        baseW: baseSz,
        baseH: baseSz * 0.88,
        delay: climaxAt - 40 + i * 36,
        life: rand(1620, 2150),
        launchAng,
        curveSpin: (i % 2 === 0 ? 1 : -1) * rand(0.75, 1.5),
        maxDist: rand(areaR * 0.85, areaR * 1.58),
        soarUp: rand(78, 175),
        phase: rand(0, Math.PI * 2),
        flapRate: rand(0.022, 0.033),
      };
    });

    fx.addUpdater((mt) => {
      energyFxG.clear();
      waterRippleG.clear();
      const sec = mt / 1000;

      // --- ช่วง 1: วงแหวนเวทมนตร์ 3 ชั้นหมุนซ้อน ---
      const circlesEndFade = mt < 3320 ? 1 : Math.max(0, 1 - (mt - 3320) / 620);
      const climaxRingBoost =
        mt >= climaxAt && mt < climaxAt + 340
          ? 1 + Math.sin(((mt - climaxAt) / 340) * Math.PI) * 0.1
          : 1;

      for (const mc of magicCircles) {
        const lt = mt - mc.startMs;
        if (lt <= 0 || circlesEndFade <= 0.01) {
          mc.node.alpha = 0;
          continue;
        }
        const openP = easeOutExpo(Math.min(1, lt / mc.openDur));
        const sz = mc.diameter * (0.14 + openP * 0.86) * climaxRingBoost;
        mc.node.width = sz;
        mc.node.height = sz;
        mc.node.rotation = (lt / 1000) * mc.rotSpeed;
        const meadowDim =
          mt < meadowStart ? 1 : 1 - Math.min(0.48, ((mt - meadowStart) / 600) * 0.48);
        mc.node.alpha = Math.min(1, openP * 1.6) * mc.peakAlpha * meadowDim * circlesEndFade;
      }

      for (const rm of ritualMotes) {
        if (mt >= 480) {
          rm.node.alpha = 0;
          continue;
        }
        const p = mt / 480;
        const dist = rm.r0 * (1 - Math.pow(p, 1.35));
        const a = rm.ang0 + p * 4.4;
        rm.node.position.set(fxCenter.x + Math.cos(a) * dist, fxCenter.y + Math.sin(a) * dist);
        rm.node.rotation = mt * 0.012;
        rm.node.alpha = Math.sin(p * Math.PI) * 0.96;
      }

      // --- ช่วง 2: ดอกไม้ 3 ชั้น บาน (360–1100ms) -> หุบรวมพลัง (1100–1460ms) -> ระเบิดสลาย (1480–1660ms) ---
      let closeP = 0;
      let burstP = 0;
      if (mt >= closeStart && mt < climaxAt) {
        closeP = easeInOutCubic(Math.min(1, (mt - closeStart) / closeDur));
      } else if (mt >= climaxAt) {
        closeP = 1;
        burstP = Math.min(1, (mt - climaxAt) / 190);
      }

      // ตัวคูณขนาดตอนหุบและตอนระเบิดสลาย
      const lenMult =
        mt < climaxAt
          ? 1 - closeP * 0.62
          : 0.38 + easeOutExpo(burstP) * 1.12;
      const widMult =
        mt < climaxAt
          ? 1 - closeP * 0.5
          : 0.5 + easeOutExpo(burstP) * 0.65;
      const blossomGlobalAlpha = mt < climaxAt ? 1 : Math.pow(1 - burstP, 1.3);

      for (const tier of blossomTiers) {
        // หมุนเร็วขึ้นตอนหุบตัวสร้างแรงเหวี่ยงก่อนระเบิด
        tier.group.rotation = sec * tier.rotSpeed + closeP * tier.rotSpeed * 2.2;

        for (const p of tier.petals) {
          const lt = mt - (tier.startMs + p.stagger);
          if (lt <= 0 || blossomGlobalAlpha <= 0.01) {
            p.node.alpha = 0;
            continue;
          }
          const openP = Math.min(1, lt / tier.openDur);
          const eased = easeOutExpo(openP);
          const openLen = 0.14 + eased * 0.86;
          const openWid = 0.24 + easeInOutCubic(openP) * 0.76;

          const unfurlTwist = (1 - eased) * 0.42;
          const foldTwist = closeP * 0.44 - burstP * 0.55;

          p.node.width = Math.max(1, tier.petalW * openLen * lenMult);
          p.node.height = Math.max(1, tier.petalH * openWid * widMult);
          p.node.rotation = p.baseAng + unfurlTwist + foldTwist;
          p.node.alpha = Math.min(1, openP * 1.8) * tier.maxAlpha * blossomGlobalAlpha;
        }
      }

      // แกนกลางดอกสว่างจ้าขึ้นตอนกลีบหุบรวมพลัง (1100–1480ms) แล้วระเบิดออก
      if (mt >= 680 && blossomGlobalAlpha > 0.01) {
        const hp = easeOutExpo(Math.min(1, (mt - 680) / 420));
        const chargeBoost = 1 + closeP * 0.55 + Math.sin(mt * 0.04) * closeP * 0.12;
        const heartSize = areaR * (0.18 + hp * 0.34) * chargeBoost * (1 + burstP * 1.4);
        magicHeart.width = heartSize;
        magicHeart.height = heartSize;
        magicHeart.rotation = sec * 0.6 + closeP * 2.5;
        magicHeart.alpha = Math.min(1, hp * 1.4) * blossomGlobalAlpha;
      } else {
        magicHeart.alpha = 0;
      }

      // วงแหวนบีบอัดพลังงานตอนดอกไม้กำลังหุบ (1100–1480ms)
      if (mt >= closeStart && mt < climaxAt) {
        const rIn = Math.max(12, areaR * (1.12 - closeP * 0.92));
        energyFxG.circle(fxCenter.x, fxCenter.y, rIn).stroke({
          width: 2.5 + closeP * 4.5,
          color: hexToInt(SAKURA),
          alpha: Math.sin(closeP * Math.PI) * 0.9,
        });
        energyFxG.circle(fxCenter.x, fxCenter.y, rIn * 0.72).stroke({
          width: 2 + closeP * 3.5,
          color: hexToInt(GOLD),
          alpha: closeP * 0.95,
        });
        energyFxG.circle(fxCenter.x, fxCenter.y, 10 + closeP * 26).fill({
          color: 0xffffff,
          alpha: Math.pow(closeP, 1.6) * 0.9,
        });
      }

      // --- ช่วง 3: รัศมีระเบิดแสง 16 แฉกตอนดอกไม้ระเบิด (1480ms+) ---
      if (mt >= climaxAt && mt < climaxAt + 640) {
        const bp = (mt - climaxAt) / 640;
        const rayLen = areaR * (0.28 + easeOutExpo(bp) * 1.28);
        const rayFade = bp < 0.12 ? bp / 0.12 : Math.pow(1 - (bp - 0.12) / 0.88, 1.45);
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2 + bp * 0.3;
          const hex = TREE_PALETTE[i % TREE_PALETTE.length];
          const lenMultRay = i % 2 === 0 ? 1 : 0.72;
          energyFxG
            .moveTo(fxCenter.x, fxCenter.y)
            .lineTo(fxCenter.x + Math.cos(a) * rayLen * lenMultRay, fxCenter.y + Math.sin(a) * rayLen * lenMultRay);
          energyFxG.stroke({
            width: (i % 2 === 0 ? 9.5 : 4.8) * rayFade,
            color: hexToInt(hex),
            alpha: 0.78 * rayFade,
            cap: 'round',
          });
        }
      }

      for (const rf of rimFlares) {
        const lt = mt - rf.delay;
        if (lt < 0 || lt > 940) {
          rf.node.alpha = 0;
          continue;
        }
        const fp = lt / 940;
        const pop = lt < 130 ? 0.25 + easeOutExpo(lt / 130) * 1.05 : 1.3 - ((lt - 130) / 810) * 0.45;
        const sz = rf.baseSz * pop;
        rf.node.width = sz;
        rf.node.height = sz;
        rf.node.rotation = lt * 0.004 + rf.phase;
        rf.node.alpha = (fp < 0.14 ? fp / 0.14 : Math.pow(1 - (fp - 0.14) / 0.86, 1.35)) * 0.92;
      }

      // --- ช่วง 4: ระลอกคลื่นผิวน้ำ 3 วง + ทุ่งดอกไม้ 72 ดอกบานกระเพื่อมเป็นน้ำ -> สลายเป็นละออง ---
      const waterWaves = [
        { delay: meadowStart, dur: 980, hex: CYAN, width: 4.4, peak: 0.74 },
        { delay: meadowStart + 220, dur: 980, hex: EMERALD, width: 3.4, peak: 0.66 },
        { delay: meadowStart + 460, dur: 960, hex: GOLD, width: 2.6, peak: 0.58 },
      ];
      for (const ww of waterWaves) {
        const wt = mt - ww.delay;
        if (wt < 0 || wt > ww.dur) continue;
        const wp = wt / ww.dur;
        const rWave = areaR * (0.05 + easeOutCubic(wp) * 1.15);
        const wAlpha = (wp < 0.14 ? wp / 0.14 : Math.pow(1 - (wp - 0.14) / 0.86, 1.25)) * ww.peak;
        waterRippleG.circle(fxCenter.x, fxCenter.y, rWave).stroke({
          width: ww.width * (1 - wp * 0.45),
          color: hexToInt(ww.hex),
          alpha: wAlpha,
        });
      }

      const waveElapsed = Math.max(0, mt - meadowStart);
      const waveEnergy = Math.max(0, 1 - waveElapsed / 2250);

      for (const mf of meadowFlowers) {
        const lt = mt - mf.delay;
        if (lt <= 0) {
          mf.node.alpha = 0;
          continue;
        }
        const dissT = mt - mf.dissolveStart;
        if (dissT >= mf.dissolveDur) {
          mf.node.alpha = 0;
          continue;
        }

        const popP = Math.min(1, lt / 300);
        const popScale =
          popP < 0.68
            ? easeOutExpo(popP / 0.68) * 1.16
            : 1.16 - ((popP - 0.68) / 0.32) * 0.16;

        // ระลอกคลื่นน้ำกระเพื่อมจากศูนย์กลางออกไปด้านนอก
        const wavePhase = waveElapsed * 0.0095 - (mf.dist / meadowMaxR) * 6.8;
        const rippleWave = Math.sin(wavePhase) * waveEnergy;
        const rippleScale = 1 + rippleWave * 0.18;
        const radialBob = rippleWave * 5.5;

        // ช่วงสลายละออง: ค่อยๆ จาง หดเบาๆ และลอยขึ้น
        const dissP = dissT > 0 ? easeInOutCubic(dissT / mf.dissolveDur) : 0;
        const dissAlpha = 1 - dissP;
        const dissScale = 1 - dissP * 0.35;

        const finalSz = Math.max(1, mf.baseSz * popScale * rippleScale * dissScale);
        mf.node.position.set(
          mf.x0 + mf.ux * radialBob,
          mf.y0 + mf.uy * radialBob - dissP * 14
        );
        mf.node.width = finalSz;
        mf.node.height = finalSz;
        mf.node.rotation = mf.rot0 + (lt / 1000) * mf.rotSpd + rippleWave * 0.14;
        mf.node.alpha = Math.min(1, popP * 1.8) * 0.9 * dissAlpha;
      }

      // ละอองแสง 64 ดวงลอยขึ้นจากทุ่งดอกไม้ตอนสลาย
      for (const dm of meadowMist) {
        const dt = mt - dm.startAt;
        if (dt < 0 || dt > dm.life) {
          dm.node.alpha = 0;
          continue;
        }
        const dp = dt / dm.life;
        const sway = Math.sin(dt * 0.008 + dm.phase) * 8;
        dm.node.position.set(
          dm.x0 + dm.driftX * dp + sway,
          dm.y0 - easeOutCubic(dp) * dm.riseY
        );
        const sc = 0.55 + Math.sin(dp * Math.PI) * 0.7;
        dm.node.width = dm.baseSz * sc;
        dm.node.height = dm.baseSz * sc;
        dm.node.rotation = dt * 0.004 + dm.phase;
        dm.node.alpha = (dp < 0.2 ? dp / 0.2 : Math.pow(1 - (dp - 0.2) / 0.8, 1.35)) * 0.88;
      }

      // ผีเสื้อหลากสี 24 ตัวบินทะยานพุ่งโค้งขึ้นฟ้า
      for (const b of soaringButterflies) {
        const lt = mt - b.delay;
        if (lt < 0 || lt > b.life) {
          b.node.alpha = 0;
          continue;
        }
        const p = lt / b.life;
        const distP = easeOutCubic(p);
        const curAng = b.launchAng + distP * b.curveSpin;
        const curR = 10 + distP * b.maxDist;
        const flutterY = Math.sin(lt * 0.012 + b.phase) * 10;

        const bx = fxCenter.x + Math.cos(curAng) * curR;
        const by = fxCenter.y + Math.sin(curAng) * curR * 0.82 - easeOutCubic(p) * b.soarUp + flutterY;

        const nextP = Math.min(1, p + 0.02);
        const nextDistP = easeOutCubic(nextP);
        const nextAng = b.launchAng + nextDistP * b.curveSpin;
        const nextR = 10 + nextDistP * b.maxDist;
        const nbx = fxCenter.x + Math.cos(nextAng) * nextR;
        const nby = fxCenter.y + Math.sin(nextAng) * nextR * 0.82 - easeOutCubic(nextP) * b.soarUp;

        b.node.position.set(bx, by);
        b.node.rotation = Math.atan2(nby - by, nbx - bx) + Math.PI / 2;

        const grow = 0.45 + easeOutExpo(Math.min(1, p / 0.24)) * 0.68;
        const wingFlap = 0.32 + Math.abs(Math.sin(lt * b.flapRate + b.phase)) * 0.72;
        b.node.width = b.baseW * grow * wingFlap;
        b.node.height = b.baseH * grow;
        b.node.alpha = p < 0.12 ? p / 0.12 : Math.pow(1 - (p - 0.12) / 0.88, 1.16);
      }
    });

    // จังหวะระเบิดแสงสุดอลังการ (1480ms) หลังดอกไม้หุบรวมพลัง
    fx.addPillar(fxCenter.x, fxCenter.y + 18, MAGENTA, 94, 330, climaxAt, 760);
    fx.addPillar(fxCenter.x, fxCenter.y + 18, GOLD, 46, 330, climaxAt + 35, 660);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, PEARL, 46, areaR * 2.55, climaxAt, 560, 0.94);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, SAKURA, 40, areaR * 2.7, climaxAt + 35, 780, 0.7);
    fx.addShockwave(fxCenter.x, fxCenter.y, PEARL, 24, areaR * 1.24, climaxAt, 940, 0.95);
    fx.addShockwave(fxCenter.x, fxCenter.y, SAKURA, 18, areaR * 1.36, climaxAt + 95, 920, 0.86);
    fx.addShockwave(fxCenter.x, fxCenter.y, AMETHYST, 16, areaR * 1.46, climaxAt + 190, 900, 0.8);
    fx.addShockwave(fxCenter.x, fxCenter.y, EMERALD, 14, areaR * 1.56, climaxAt + 285, 860, 0.72);

    // กลีบดอกไม้เล็กๆ โปรยปรายกระจายออกจำนวนมาก + ละอองแสงฟุ้งตอนระเบิด
    fx.spawnParticles(fxCenter.x, fxCenter.y, 72, SPRING_PALETTE, {
      kind: 'petal',
      delayBase: climaxAt,
      speedMin: 68,
      speedMax: 310,
      upDraft: 62,
      spread: areaR * 0.34,
      lifeMin: 950,
      lifeMax: 1850,
      sizeMin: 11,
      sizeMax: 23,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 44, TREE_PALETTE, {
      kind: 'star',
      delayBase: climaxAt,
      speedMin: 48,
      speedMax: 260,
      upDraft: 72,
      spread: areaR * 0.42,
      lifeMin: 820,
      lifeMax: 1620,
      sizeMin: 10,
      sizeMax: 22,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 32, [GOLD, PEARL, SAKURA, EMERALD, CYAN], {
      kind: 'glow',
      delayBase: climaxAt + 40,
      speedMin: 24,
      speedMax: 165,
      upDraft: 88,
      spread: areaR * 0.56,
      lifeMin: 900,
      lifeMax: 1680,
      sizeMin: 12,
      sizeMax: 26,
    });
  },
};