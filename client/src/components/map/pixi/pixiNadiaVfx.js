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

const MEADOW_ROSE_PALETTES = [
  { outer: '#A855F7', inner: '#F5D0FE', core: '#FDE047' }, // กุหลาบอเมทิสต์
  { outer: '#F43F5E', inner: '#FECDD3', core: '#FFFBEB' }, // กุหลาบแดงชมพู
  { outer: '#F472B6', inner: '#FCE7F3', core: '#FEF08A' }, // กุหลาบชมพูอ่อน
  { outer: '#34D399', inner: '#D1FAE5', core: '#FDE047' }, // กุหลาบมรกต
  { outer: '#F59E0B', inner: '#FEF3C7', core: '#FFFFFF' }, // กุหลาบทองอำพัน
  { outer: '#38BDF8', inner: '#E0F2FE', core: '#FEF08A' }, // กุหลาบฟ้าดารา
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

// ==================== Texture 4: กลีบดอกกุหลาบเวทมนตร์โปร่งแสง (โคนแคบ-ปลายแผ่กว้างม้วนขอบพร้อมรอยหยักอ่อนๆ) ====================
function getTranslucentRosePetalTexture(deepHex, mainHex, glowHex, rimHex = GOLD) {
  return getLocalTexture(
    `nadia:sheer_rose_petal_v5:${deepHex}:${mainHex}:${glowHex}:${rimHex}`,
    192,
    192,
    (ctx, w, h) => {
      const cy = h / 2;

      // โครงกลีบกุหลาบแท้: โคนแคบด้านซ้าย -> แผ่โค้งอวบกว้างคล้ายรูปหัวใจมน -> ปลายกลีบหยักนุ่มม้วนขอบด้านขวา
      const traceRosePetal = () => {
        ctx.beginPath();
        ctx.moveTo(18, cy - 9);
        ctx.bezierCurveTo(44, cy - 62, 110, 12, 152, 22);
        ctx.bezierCurveTo(176, 28, 184, 62, 174, cy - 11);
        ctx.quadraticCurveTo(166, cy, 174, cy + 11);
        ctx.bezierCurveTo(184, h - 62, 176, h - 28, 152, h - 22);
        ctx.bezierCurveTo(110, h - 12, 44, cy + 62, 18, cy + 9);
        ctx.quadraticCurveTo(12, cy, 18, cy - 9);
        ctx.closePath();
      };

      ctx.save();
      // 1. เนื้อกลีบกุหลาบโปร่งแสง (alpha 0.24–0.46) มองทะลุเห็นวงแหวนเวทและกลีบซ้อนชั้นด้านล่างชัด
      const sheerGrad = ctx.createRadialGradient(142, cy, 10, 100, cy, 98);
      sheerGrad.addColorStop(0, hexToRgba(glowHex, 0.46));
      sheerGrad.addColorStop(0.46, hexToRgba(mainHex, 0.34));
      sheerGrad.addColorStop(0.84, hexToRgba(deepHex, 0.28));
      sheerGrad.addColorStop(1, hexToRgba(deepHex, 0.38));
      traceRosePetal();
      ctx.fillStyle = sheerGrad;
      ctx.fill();

      // 2. มิติขอบกลีบม้วน (Rolled Rose Lip) + เงาแอ่งกลีบ + ประกายดาวเวทมนตร์ด้านใน
      ctx.save();
      traceRosePetal();
      ctx.clip();

      // แสงสะท้อนโค้งตามแนวขอบม้วนปลายกลีบกุหลาบ
      const lipGrad = ctx.createLinearGradient(122, cy, 182, cy);
      lipGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      lipGrad.addColorStop(0.55, hexToRgba(glowHex, 0.24));
      lipGrad.addColorStop(1, 'rgba(255, 255, 255, 0.44)');
      ctx.fillStyle = lipGrad;
      ctx.fillRect(118, 0, 74, h);

      // แอ่งเงาสีเข้มนุ่มๆ ตรงโคนกลีบเพิ่มความลึกแบบกลีบกุหลาบซ้อน
      const cupGrad = ctx.createRadialGradient(34, cy, 4, 48, cy, 72);
      cupGrad.addColorStop(0, hexToRgba(deepHex, 0.38));
      cupGrad.addColorStop(0.65, hexToRgba(deepHex, 0.1));
      cupGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = cupGrad;
      ctx.fillRect(0, 0, w, h);

      // เส้นโค้งขอบม้วนด้านในกลีบกุหลาบ (สื่อถึงขอบกลีบที่พับโค้งอย่างอ่อนช้อย)
      ctx.beginPath();
      ctx.moveTo(126, 28);
      ctx.bezierCurveTo(156, 44, 158, cy - 16, 154, cy);
      ctx.bezierCurveTo(158, cy + 16, 156, h - 44, 126, h - 28);
      ctx.strokeStyle = hexToRgba(glowHex, 0.42);
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // เส้นโค้งออร่าเวทมนตร์รับรูปหัวใจกลีบ
      ctx.beginPath();
      ctx.moveTo(34, cy);
      ctx.bezierCurveTo(64, cy - 38, 118, 42, 148, 52);
      ctx.moveTo(34, cy);
      ctx.bezierCurveTo(64, cy + 38, 118, h - 42, 148, h - 52);
      ctx.strokeStyle = hexToRgba(rimHex, 0.28);
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // ละอองดาวประกาย 5 ดวงลอยในเนื้อกลีบกุหลาบเวทมนตร์
      const sparkles = [
        [108, cy - 30, 4.4],
        [134, cy + 26, 3.8],
        [148, cy - 12, 5.2],
        [82, cy + 18, 3.2],
        [124, cy, 3.6],
      ];
      for (const [sx, sy, sr] of sparkles) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.beginPath();
        ctx.moveTo(sx, sy - sr);
        ctx.quadraticCurveTo(sx + sr * 0.22, sy - sr * 0.22, sx + sr, sy);
        ctx.quadraticCurveTo(sx + sr * 0.22, sy + sr * 0.22, sx, sy + sr);
        ctx.quadraticCurveTo(sx - sr * 0.22, sy + sr * 0.22, sx - sr, sy);
        ctx.quadraticCurveTo(sx - sr * 0.22, sy - sr * 0.22, sx, sy - sr);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 3. ขอบกลีบกุหลาบเรืองแสง (Fresnel Edge) ทำให้เห็นชั้นกลีบกุหลาบโปร่งแสงซ้อนกันอย่างวิจิตร
      ctx.shadowColor = hexToRgba(mainHex, 0.85);
      ctx.shadowBlur = 10;
      const rimGrad = ctx.createLinearGradient(18, cy, 178, cy);
      rimGrad.addColorStop(0, hexToRgba(mainHex, 0.56));
      rimGrad.addColorStop(0.52, hexToRgba(rimHex, 0.94));
      rimGrad.addColorStop(1, '#FFFFFF');
      traceRosePetal();
      ctx.strokeStyle = rimGrad;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.shadowBlur = 0;
      traceRosePetal();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
      ctx.lineWidth = 0.95;
      ctx.stroke();

      ctx.restore();
    }
  );
}

// ==================== Texture 5: ใจกลางกุหลาบตูมวนเกลียวเวทมนตร์โปร่งแสง ====================
function getMagicalRoseHeartTexture() {
  return getLocalTexture('nadia:magic_rose_heart_v5', 192, 192, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    const aura = ctx.createRadialGradient(cx, cy, 4, cx, cy, 82);
    aura.addColorStop(0, 'rgba(255, 251, 235, 0.92)');
    aura.addColorStop(0.26, hexToRgba(GOLD, 0.64));
    aura.addColorStop(0.56, hexToRgba(SAKURA, 0.34));
    aura.addColorStop(0.84, hexToRgba(AMETHYST, 0.14));
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 82, 0, Math.PI * 2);
    ctx.fill();

    // กลีบกุหลาบชั้นในสุดม้วนซ้อนวนเกลียว 3 วง (สื่อทรงดอกกุหลาบชัดเจนเมื่อมองจากด้านบน)
    const swirlLayers = [
      { r: 54, count: 4, rot: 0.2, hex: SAKURA, width: 2.2 },
      { r: 36, count: 3, rot: 1.1, hex: GOLD, width: 2.0 },
      { r: 21, count: 3, rot: 2.1, hex: '#FFFFFF', width: 1.8 },
    ];

    ctx.save();
    for (const layer of swirlLayers) {
      for (let i = 0; i < layer.count; i++) {
        const a0 = layer.rot + (i / layer.count) * Math.PI * 2;
        const a1 = a0 + Math.PI * 0.72;
        const aMid = (a0 + a1) / 2;

        // เนื้อกลีบม้วนโปร่งแสง
        ctx.beginPath();
        ctx.arc(cx, cy, layer.r, a0, a1);
        ctx.quadraticCurveTo(
          cx + Math.cos(aMid) * (layer.r * 0.42),
          cy + Math.sin(aMid) * (layer.r * 0.42),
          cx + Math.cos(a0) * layer.r,
          cy + Math.sin(a0) * layer.r
        );
        ctx.closePath();
        ctx.fillStyle = hexToRgba(layer.hex, 0.28);
        ctx.fill();

        // เส้นขอบกลีบม้วนสว่างคม
        ctx.beginPath();
        ctx.arc(cx, cy, layer.r, a0, a1);
        ctx.strokeStyle = hexToRgba(layer.hex, 0.94);
        ctx.lineWidth = layer.width;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }

    // ประกายเกสรเวทมนตร์รอบใจกลางกุหลาบ
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const dist = i % 2 === 0 ? 64 : 45;
      const tx = cx + Math.cos(a) * dist;
      const ty = cy + Math.sin(a) * dist;
      ctx.fillStyle = i % 2 === 0 ? '#FDE047' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(tx, ty, i % 2 === 0 ? 3.2 : 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // แกนสว่างใจกลางดอกตูม
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

// ==================== Texture 6: ดอกกุหลาบโปร่งแสงซ้อน 2 ชั้นสำหรับทุ่งดอกไม้ ====================
function getTranslucentMeadowRoseTexture(outerHex, innerHex, coreHex = '#FDE047') {
  return getLocalTexture(`nadia:sheer_meadow_rose_v3:${outerHex}:${innerHex}:${coreHex}`, 96, 96, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 44);
    halo.addColorStop(0, hexToRgba(outerHex, 0.42));
    halo.addColorStop(0.65, hexToRgba(outerHex, 0.14));
    halo.addColorStop(1, hexToRgba(outerHex, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 44, 0, Math.PI * 2);
    ctx.fill();

    const drawRoseRing = (count, radius, rotOffset, fillAlpha, strokeAlpha) => {
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < count; i++) {
        ctx.save();
        ctx.rotate(rotOffset + (i * Math.PI * 2) / count);
        const grad = ctx.createRadialGradient(radius * 0.65, 0, 2, radius * 0.52, 0, radius * 0.65);
        grad.addColorStop(0, `rgba(255, 255, 255, ${fillAlpha * 1.25})`);
        grad.addColorStop(0.45, hexToRgba(innerHex, fillAlpha));
        grad.addColorStop(1, hexToRgba(outerHex, fillAlpha * 1.15));

        // กลีบกุหลาบจิ๋วปลายแผ่กว้างหยักอ่อนๆ
        ctx.beginPath();
        ctx.moveTo(2, -2);
        ctx.bezierCurveTo(radius * 0.25, -radius * 0.56, radius * 0.78, -radius * 0.68, radius * 0.96, -radius * 0.24);
        ctx.quadraticCurveTo(radius * 0.88, 0, radius * 0.96, radius * 0.24);
        ctx.bezierCurveTo(radius * 0.78, radius * 0.68, radius * 0.25, radius * 0.56, 2, 2);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 251, 235, ${strokeAlpha})`;
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    };

    // ชั้นนอก 5 กลีบกุหลาบ + ชั้นใน 4 กลีบซ้อนสับหว่าง
    drawRoseRing(5, 36, 0, 0.42, 0.88);
    drawRoseRing(4, 22, Math.PI / 5, 0.52, 0.95);

    // ก้นหอยกุหลาบตูมตรงกลาง
    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.45;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, 7.5, 0.2, Math.PI * 1.45);
    ctx.stroke();

    ctx.fillStyle = hexToRgba(coreHex, 0.92);
    ctx.beginPath();
    ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
    ctx.fill();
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

  // ==================== 6. ★ BURST 4 ช่วง: วงแหวนเวท 3 ชั้น -> มหากุหลาบเวทมนตร์โปร่งแสง 4 ชั้น -> ระเบิดแสง+ผีเสื้อ 24 ตัว -> ทุ่งกุหลาบ 38 ดอก ====================
  wrath_of_the_ancient_tree(fx, { fxCenter, areaR }) {
    fx.setDuration(4000);
    const climaxAt = 1480;       // ตรงกับ impactMs = 1500ms ใน vfxTimeline.js
    const dissolveStart = 1880;
    const dissolveDur = 500;
    const meadowStart = 1920;

    // 1. พื้นพนาราตรีเข้มนุ่มๆ คุมคอนทราสต์ให้วงแหวนเวทและกลีบกุหลาบโปร่งแสงเด่นชัด
    addGroveBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.75, {
      dur: 3880,
      peak: 0.82,
      variant: 'amethyst',
      rotSpeed: 0.11,
    });

    // 2. ช่วงที่ 1 (0–560ms): วงแหวนเวทมนตร์ 3 ชั้นกางออกหมุนซ้อนกันก่อน
    const circleSpecs = [
      {
        kind: 'inner',
        startMs: 0,
        openDur: 280,
        diameter: areaR * 1.24,
        rotSpeed: 0.82,
        peakAlpha: 0.92,
      },
      {
        kind: 'mid',
        startMs: 110,
        openDur: 320,
        diameter: areaR * 1.88,
        rotSpeed: -0.54,
        peakAlpha: 0.9,
      },
      {
        kind: 'outer',
        startMs: 220,
        openDur: 340,
        diameter: areaR * 2.42,
        rotSpeed: 0.32,
        peakAlpha: 0.95,
      },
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
        r0: rand(areaR * 0.82, areaR * 1.26),
      };
    });

    fx.addShockwave(fxCenter.x, fxCenter.y, GOLD, 16, areaR * 1.15, 450, 560, 0.72);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, AMETHYST, 28, areaR * 1.55, 460, 520, 0.56);

    // 3. ทุ่งดอกกุหลาบโปร่งแสง 38 ดอก (แผ่ออกจากจุดกลางไปจนเต็มวงแหวน 5×5 ตอนช่วง 4)
    const meadowRippleG = new Graphics();
    meadowRippleG.blendMode = 'add';
    fx.addChild(meadowRippleG);

    const meadowContainer = new Container();
    meadowContainer.position.set(fxCenter.x, fxCenter.y);
    fx.addChild(meadowContainer);

    const meadowSpecs = [
      { x: 0, y: 0, size: 64, delay: meadowStart, palIdx: 1 },
    ];
    const meadowRings = [
      { count: 6, rMin: 0.22, rMax: 0.28, delayBase: meadowStart + 90, szMin: 38, szMax: 50 },
      { count: 10, rMin: 0.44, rMax: 0.53, delayBase: meadowStart + 230, szMin: 34, szMax: 48 },
      { count: 11, rMin: 0.66, rMax: 0.75, delayBase: meadowStart + 380, szMin: 32, szMax: 46 },
      { count: 10, rMin: 0.84, rMax: 0.94, delayBase: meadowStart + 520, szMin: 30, szMax: 44 },
    ];
    meadowRings.forEach((ring, rIdx) => {
      for (let i = 0; i < ring.count; i++) {
        const a = (i / ring.count) * Math.PI * 2 + rIdx * 0.37 + rand(-0.14, 0.14);
        const dist = areaR * rand(ring.rMin, ring.rMax);
        meadowSpecs.push({
          x: Math.cos(a) * dist,
          y: Math.sin(a) * dist,
          size: rand(ring.szMin, ring.szMax),
          delay: ring.delayBase + i * 16 + rand(0, 35),
          palIdx: (i + rIdx * 2) % MEADOW_ROSE_PALETTES.length,
        });
      }
    });

    const meadowFlowers = meadowSpecs.map((spec, idx) => {
      const pal = MEADOW_ROSE_PALETTES[spec.palIdx];
      const sp = new Sprite(getTranslucentMeadowRoseTexture(pal.outer, pal.inner, pal.core));
      sp.anchor.set(0.5);
      sp.position.set(spec.x, spec.y);
      sp.width = 1;
      sp.height = 1;
      sp.alpha = 0;
      sp.blendMode = 'normal';
      meadowContainer.addChild(sp);
      return {
        node: sp,
        baseSz: spec.size,
        delay: spec.delay,
        rot0: rand(0, Math.PI * 2),
        rotSpd: (idx % 2 === 0 ? 1 : -1) * rand(0.18, 0.42),
        phase: rand(0, Math.PI * 2),
      };
    });

    // 4. ช่วงที่ 2 (480–1480ms): มหากุหลาบเวทมนตร์โปร่งแสง 4 ชั้นซ้อน (โคนแคบ-ปลายแผ่กว้างม้วนขอบ)
    const blossomRoot = new Container();
    blossomRoot.position.set(fxCenter.x, fxCenter.y);
    fx.addChild(blossomRoot);

    const tierSpecs = [
      // ชั้น 1 (นอกสุด — 9 กลีบกุหลาบกว้างสีม่วงอเมทิสต์ขอบทอง)
      {
        count: 9,
        startMs: 480,
        openDur: 480,
        petalW: areaR * 1.04,
        petalH: areaR * 0.96,
        offsetAngle: 0,
        rotSpeed: 0.14,
        maxAlpha: 0.8,
        tex: getTranslucentRosePetalTexture('#4C1D95', '#A855F7', '#F5D0FE', GOLD),
      },
      // ชั้น 2 (8 กลีบกุหลาบกว้างสีแดงกุหลาบ-ซากุระขอบมุก)
      {
        count: 8,
        startMs: 660,
        openDur: 460,
        petalW: areaR * 0.84,
        petalH: areaR * 0.8,
        offsetAngle: Math.PI / 8,
        rotSpeed: -0.19,
        maxAlpha: 0.83,
        tex: getTranslucentRosePetalTexture('#881337', '#F43F5E', '#FECDD3', PEARL),
      },
      // ชั้น 3 (7 กลีบกุหลาบสีชมพูซากุระ-มรกตเวทมนตร์)
      {
        count: 7,
        startMs: 840,
        openDur: 440,
        petalW: areaR * 0.65,
        petalH: areaR * 0.64,
        offsetAngle: 0.3,
        rotSpeed: 0.24,
        maxAlpha: 0.85,
        tex: getTranslucentRosePetalTexture('#9D174D', SAKURA, '#FCE7F3', GOLD),
      },
      // ชั้น 4 (ในสุด — 5 กลีบกุหลาบโอบใจกลางสีทองพีช-มุก)
      {
        count: 5,
        startMs: 1020,
        openDur: 380,
        petalW: areaR * 0.47,
        petalH: areaR * 0.49,
        offsetAngle: Math.PI / 5,
        rotSpeed: -0.29,
        maxAlpha: 0.88,
        tex: getTranslucentRosePetalTexture('#B45309', GOLD, '#FFFBEB', '#FFFFFF'),
      },
    ];

    const blossomTiers = tierSpecs.map((spec) => {
      const tierGroup = new Container();
      const petals = [];
      for (let i = 0; i < spec.count; i++) {
        const sp = new Sprite(spec.tex);
        sp.anchor.set(0.09, 0.5);
        sp.rotation = spec.offsetAngle + (i / spec.count) * Math.PI * 2;
        sp.width = 1;
        sp.height = 1;
        sp.alpha = 0;
        sp.blendMode = 'normal';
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

    // ใจกลางกุหลาบตูมวนเกลียว
    const magicHeart = new Sprite(getMagicalRoseHeartTexture());
    magicHeart.anchor.set(0.5);
    magicHeart.width = areaR * 0.54;
    magicHeart.height = areaR * 0.54;
    magicHeart.alpha = 0;
    magicHeart.blendMode = 'normal';
    blossomRoot.addChild(magicHeart);

    // 5. ช่วงที่ 3 (1480ms): รัศมีแสงปริซึม 16 แฉก + ประกายบุปผา 6 จุดตามขอบวงแหวน
    const burstRaysG = new Graphics();
    burstRaysG.blendMode = 'add';
    fx.addChild(burstRaysG);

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
      return { node: sp, baseSz: 86, delay: climaxAt + i * 38, phase: rand(0, Math.PI * 2) };
    });

    // 6. ผีเสื้อหลากสีคมชัด 24 ตัว บินทะยานพุ่งโค้งขึ้นฟ้าออกจากใจกลางดอกกุหลาบ
    const soaringButterflies = Array.from({ length: 24 }).map((_, i) => {
      const pal = MULTICOLOR_BUTTERFLIES[i % MULTICOLOR_BUTTERFLIES.length];
      const sp = new Sprite(getCrispButterflyTexture(pal.outer, pal.inner, pal.rim));
      sp.anchor.set(0.5);
      const baseSz = rand(28, 48);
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
        delay: climaxAt - 80 + i * 38,
        life: rand(1650, 2180),
        launchAng,
        curveSpin: (i % 2 === 0 ? 1 : -1) * rand(0.75, 1.5),
        maxDist: rand(areaR * 0.85, areaR * 1.6),
        soarUp: rand(78, 178),
        phase: rand(0, Math.PI * 2),
        flapRate: rand(0.022, 0.033),
      };
    });

    fx.addUpdater((mt) => {
      burstRaysG.clear();
      meadowRippleG.clear();
      const sec = mt / 1000;

      // --- ช่วง 1: วงแหวนเวทมนตร์ 3 ชั้นหมุนซ้อนกัน ---
      const circlesEndFade = mt < 3320 ? 1 : Math.max(0, 1 - (mt - 3320) / 620);
      const climaxRingBoost =
        mt >= climaxAt && mt < climaxAt + 340
          ? 1 + Math.sin(((mt - climaxAt) / 340) * Math.PI) * 0.08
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
          mt < meadowStart ? 1 : 1 - Math.min(0.42, ((mt - meadowStart) / 600) * 0.42);
        mc.node.alpha = Math.min(1, openP * 1.6) * mc.peakAlpha * meadowDim * circlesEndFade;
      }

      for (const rm of ritualMotes) {
        if (mt >= 520) {
          rm.node.alpha = 0;
          continue;
        }
        const p = mt / 520;
        const dist = rm.r0 * (1 - Math.pow(p, 1.35));
        const a = rm.ang0 + p * 4.2;
        rm.node.position.set(fxCenter.x + Math.cos(a) * dist, fxCenter.y + Math.sin(a) * dist);
        rm.node.rotation = mt * 0.012;
        rm.node.alpha = Math.sin(p * Math.PI) * 0.96;
      }

      // --- ช่วง 2: มหากุหลาบเวทมนตร์โปร่งแสง 4 ชั้นผลิบานวนเกลียว -> สลายออกตอน 1880–2380ms ---
      const dissolveP =
        mt < dissolveStart ? 0 : Math.min(1, (mt - dissolveStart) / dissolveDur);
      const blossomAlpha = 1 - easeInOutCubic(dissolveP);
      const dissolveExpand = 1 + easeOutCubic(dissolveP) * 0.26;
      const climaxPulse =
        mt >= climaxAt && mt < dissolveStart
          ? 1 + Math.sin(((mt - climaxAt) / 1000) * 5.2) * 0.05 + Math.max(0, 1 - (mt - climaxAt) / 300) * 0.14
          : 1;

      for (const tier of blossomTiers) {
        tier.group.rotation = sec * tier.rotSpeed + dissolveP * tier.rotSpeed * 1.8;

        for (const p of tier.petals) {
          const lt = mt - (tier.startMs + p.stagger);
          if (lt <= 0 || blossomAlpha <= 0.01) {
            p.node.alpha = 0;
            continue;
          }
          const openP = Math.min(1, lt / tier.openDur);
          const eased = easeOutExpo(openP);
          const lenScale = (0.16 + eased * 0.84) * climaxPulse * dissolveExpand;
          const widScale = (0.28 + easeInOutCubic(openP) * 0.72) * climaxPulse * (1 - dissolveP * 0.1);
          const unfurlTwist = (1 - eased) * 0.45;

          p.node.width = Math.max(1, tier.petalW * lenScale);
          p.node.height = Math.max(1, tier.petalH * widScale);
          p.node.rotation = p.baseAng + unfurlTwist;
          p.node.alpha = Math.min(1, openP * 1.8) * tier.maxAlpha * blossomAlpha;
        }
      }

      if (mt >= 900 && blossomAlpha > 0.01) {
        const hp = easeOutExpo(Math.min(1, (mt - 900) / 520));
        const heartSize = areaR * (0.2 + hp * 0.42) * climaxPulse * (1 + dissolveP * 0.3);
        magicHeart.width = heartSize;
        magicHeart.height = heartSize;
        magicHeart.rotation = sec * 0.48;
        magicHeart.alpha = Math.min(1, hp * 1.4) * 0.92 * blossomAlpha;
      } else {
        magicHeart.alpha = 0;
      }

      // --- ช่วง 3: รัศมีแสงปริซึม 16 แฉก + ประกายบุปผา 6 จุด ---
      if (mt >= climaxAt && mt < climaxAt + 620) {
        const bp = (mt - climaxAt) / 620;
        const rayLen = areaR * (0.3 + easeOutExpo(bp) * 1.24);
        const rayFade = bp < 0.12 ? bp / 0.12 : Math.pow(1 - (bp - 0.12) / 0.88, 1.45);
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2 + bp * 0.28;
          const hex = TREE_PALETTE[i % TREE_PALETTE.length];
          const lenMult = i % 2 === 0 ? 1 : 0.72;
          burstRaysG
            .moveTo(fxCenter.x, fxCenter.y)
            .lineTo(fxCenter.x + Math.cos(a) * rayLen * lenMult, fxCenter.y + Math.sin(a) * rayLen * lenMult);
          burstRaysG.stroke({
            width: (i % 2 === 0 ? 9 : 4.8) * rayFade,
            color: hexToInt(hex),
            alpha: 0.72 * rayFade,
            cap: 'round',
          });
        }
      }

      for (const rf of rimFlares) {
        const lt = mt - rf.delay;
        if (lt < 0 || lt > 980) {
          rf.node.alpha = 0;
          continue;
        }
        const fp = lt / 980;
        const pop = lt < 130 ? 0.25 + easeOutExpo(lt / 130) * 1.05 : 1.3 - ((lt - 130) / 850) * 0.45;
        const sz = rf.baseSz * pop;
        rf.node.width = sz;
        rf.node.height = sz;
        rf.node.rotation = lt * 0.004 + rf.phase;
        rf.node.alpha = (fp < 0.14 ? fp / 0.14 : Math.pow(1 - (fp - 0.14) / 0.86, 1.35)) * 0.92;
      }

      // --- ช่วง 4: คลื่นพฤกษาแผ่ออกจากจุดกลาง + ทุ่งกุหลาบโปร่งแสง 38 ดอก ---
      if (mt >= meadowStart && mt <= 2840) {
        const rp = (mt - meadowStart) / 920;
        const rWave = areaR * (0.06 + easeOutCubic(rp) * 1.02);
        const rAlpha = (rp < 0.15 ? rp / 0.15 : Math.pow(1 - (rp - 0.15) / 0.85, 1.2)) * 0.78;
        meadowRippleG.circle(fxCenter.x, fxCenter.y, rWave).stroke({
          width: 4.8 * (1 - rp * 0.45),
          color: hexToInt(EMERALD),
          alpha: rAlpha,
        });
        meadowRippleG.circle(fxCenter.x, fxCenter.y, rWave * 0.86).stroke({
          width: 2.6 * (1 - rp * 0.45),
          color: hexToInt(GOLD),
          alpha: rAlpha * 0.85,
        });
      }

      const meadowMasterFade = mt < 3420 ? 1 : Math.max(0, 1 - (mt - 3420) / 560);
      for (const mf of meadowFlowers) {
        const lt = mt - mf.delay;
        if (lt <= 0 || meadowMasterFade <= 0.01) {
          mf.node.alpha = 0;
          continue;
        }
        const popP = Math.min(1, lt / 340);
        const overshoot =
          popP < 0.72
            ? easeOutExpo(popP / 0.72) * 1.14
            : 1.14 - ((popP - 0.72) / 0.28) * 0.14;
        const sway = 1 + Math.sin(sec * 3.8 + mf.phase) * 0.05;
        const sz = mf.baseSz * overshoot * sway;

        mf.node.width = Math.max(1, sz);
        mf.node.height = Math.max(1, sz);
        mf.node.rotation = mf.rot0 + (lt / 1000) * mf.rotSpd;
        mf.node.alpha = Math.min(1, popP * 1.8) * 0.88 * meadowMasterFade;
      }

      // --- ผีเสื้อหลากสี 24 ตัวบินทะยานพุ่งโค้งขึ้นฟ้า ---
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

    fx.addPillar(fxCenter.x, fxCenter.y + 18, MAGENTA, 86, 310, climaxAt, 720);
    fx.addPillar(fxCenter.x, fxCenter.y + 18, GOLD, 42, 310, climaxAt + 40, 640);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, PEARL, 46, areaR * 2.35, climaxAt, 540, 0.86);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, MAGENTA, 38, areaR * 2.55, climaxAt + 35, 760, 0.64);
    fx.addShockwave(fxCenter.x, fxCenter.y, GOLD, 24, areaR * 1.25, climaxAt, 960, 0.9);
    fx.addShockwave(fxCenter.x, fxCenter.y, SAKURA, 18, areaR * 1.35, climaxAt + 100, 940, 0.82);
    fx.addShockwave(fxCenter.x, fxCenter.y, AMETHYST, 16, areaR * 1.44, climaxAt + 200, 900, 0.76);
    fx.addShockwave(fxCenter.x, fxCenter.y, EMERALD, 14, areaR * 1.52, climaxAt + 300, 860, 0.68);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 48, SPRING_PALETTE, {
      kind: 'petal',
      delayBase: climaxAt,
      speedMin: 58,
      speedMax: 245,
      upDraft: 54,
      spread: areaR * 0.48,
      lifeMin: 950,
      lifeMax: 1680,
      sizeMin: 15,
      sizeMax: 28,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 38, TREE_PALETTE, {
      kind: 'petal',
      delayBase: dissolveStart,
      speedMin: 36,
      speedMax: 165,
      upDraft: 58,
      spread: areaR * 0.72,
      lifeMin: 880,
      lifeMax: 1550,
      sizeMin: 14,
      sizeMax: 26,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 36, [GOLD, PEARL, SAKURA, EMERALD, CYAN], {
      kind: 'star',
      delayBase: meadowStart + 100,
      speedMin: 16,
      speedMax: 84,
      upDraft: 74,
      spread: areaR * 0.82,
      lifeMin: 920,
      lifeMax: 1620,
      sizeMin: 11,
      sizeMax: 22,
    });
  },
};