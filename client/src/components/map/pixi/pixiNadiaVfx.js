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
const DEEP_AMETHYST = '#120624';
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

// ==================== Texture 1: ม่านพนาสวรรค์ยามค่ำคืน (normal blend ขับสีกลีบดอกและเถาวัลย์ให้สว่างตัดฉาก) ====================
function getEnchantedGroveBackdropTexture(variant = 'emerald') {
  return getLocalTexture(`nadia:grove_backdrop:${variant}`, 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = w * 0.48;

    const isAmethyst = variant === 'amethyst';
    const isBlossom = variant === 'blossom';

    const base = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    if (isAmethyst) {
      base.addColorStop(0, 'rgba(14, 4, 30, 0.96)');
      base.addColorStop(0.54, 'rgba(32, 10, 58, 0.9)');
      base.addColorStop(0.82, 'rgba(54, 18, 86, 0.56)');
      base.addColorStop(1, 'rgba(14, 4, 30, 0)');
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

    // หมอกวิญญาณพฤกษาหลากสีซ้อนด้านใน
    const clouds = isAmethyst
      ? [
          [cx - 38, cy - 26, 70, '#A855F7', 0.48],
          [cx + 38, cy - 20, 68, MAGENTA, 0.46],
          [cx + 22, cy + 36, 66, GOLD, 0.36],
          [cx - 30, cy + 32, 62, SAKURA, 0.4],
          [cx, cy, 56, '#7E22CE', 0.42],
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

    // ละอองเกสรหิ่งห้อยวิญญาณ 56 จุดฝังในฉากพนาสวรรค์
    const motesPal = isAmethyst ? TREE_PALETTE : SPRING_PALETTE;
    for (let i = 0; i < 56; i++) {
      const a = i * 2.39996;
      const dist = Math.sqrt((i + 1) / 56) * (r * 0.86);
      const sx = cx + Math.cos(a) * dist;
      const sy = cy + Math.sin(a) * dist;
      const hex = motesPal[i % motesPal.length];

      if (i % 5 === 0) {
        const len = 5.5 + (i % 3) * 1.8;
        ctx.strokeStyle = hexToRgba(hex, 0.92);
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
        ctx.fillStyle = hexToRgba(hex, 0.86);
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

    // ขอบวงแหวนคู่ไล่สีเส้นเพรียว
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

    // กลีบบัวเรขาคณิต 6 กลีบโปร่งแสงไล่สี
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

    // ดอกประกาย 12 จุดตามขอบวง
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

// ==================== Texture 3: ประกายบุปผาดารา 6 กลีบขนาดใหญ่คมชัด (สำหรับเกิดพร้อมลำแสงและจุดปะทะ) ====================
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

    // กลีบแสง 6 กลีบคมชัด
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

    // แกนเกสรสีทอง-ขาวสว่างจ้า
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

// ตัวช่วยวางฉากหลังพนาสวรรค์ยามค่ำคืน (normal blend) พร้อมเฟดเข้า-ออกและหมุนนุ่มนวล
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
  // ==================== 1. ★ แส้หนามพฤกษา (Thorn Whip) — เถาวัลย์หนาม 3 ชั้น + ประกายบุปผาไล่ตามแนวแส้ ====================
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
    const yankPeak = 580; // ตรง impactMs = 580ms

    // ฉากเงาพนาสวรรค์ใต้เป้าหมายเพื่อให้หนามและกลีบกุหลาบสว่างตัดฉากชัด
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

    // ประกายบุปผาดาราขนาดใหญ่ 5 จุดผุดขึ้นตามแนวแส้หนามตอนฟาดและกระชาก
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

    // วงเถาวัลย์หนาม 2 ชั้นรัดรอบตัวศัตรู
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

        // วางประกายบุปผาเกาะตามแนวแส้หนาม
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

    // จังหวะคล้อง (280ms)
    fx.addGlowBurst(p2.x, p2.y, EMERALD, 22, 128, latchAt, 400, 0.9);
    fx.addShockwave(p2.x, p2.y, EMERALD, 12, 62, latchAt, 420, 0.9);

    // จังหวะกระชากกลับ (580ms — Impact)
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

  // ==================== 2. ★ พิโรธแห่งพงไพร (Nature's Wrath) — ลำแสงบุปผา 5 ชั้น + ประกายดอกไม้ใหญ่เกิดพร้อมแนวเส้น ====================
  natures_wrath(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(2120);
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

    // ฉากเงาพนาสวรรค์ที่ปากกระบอกและเป้าหมายเพื่อให้ลำแสงและดอกไม้ตัดฉากอลังการ
    addGroveBackdrop(fx, p2.x, p2.y, 215, {
      delay: impactAt - 80,
      dur: 1580,
      peak: 0.9,
      variant: 'emerald',
      rotSpeed: -0.25,
    });

    // ม่านเงาสีมรกตเข้มใต้ลำแสง (normal blend)
    const darkBeamG = new Graphics();
    darkBeamG.blendMode = 'normal';
    fx.addChild(darkBeamG);

    // ปากกระบอกบุปผาไล่สี + 8 กลีบรวบเข้าหากัน
    const muzzleGroup = new Container();
    muzzleGroup.position.set(muzzlePt.x, muzzlePt.y);

    const muzzleMandala = new Sprite(getSylvanMandalaTexture('emerald'));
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
      const hex = i % 3 === 0 ? EMERALD : i % 3 === 1 ? AMETHYST : SAKURA;
      const sp = new Sprite(getPetalTexture(hex, PEARL));
      sp.anchor.set(0.2, 0.5);
      sp.width = 30;
      sp.height = 17;
      sp.alpha = 0;
      sp.blendMode = 'add';
      muzzleGroup.addChild(sp);
      return { node: sp, baseAng: (i / 8) * Math.PI * 2 };
    });

    const beamG = new Graphics();
    beamG.blendMode = 'add';
    fx.addChild(beamG, muzzleGroup);

    // ประกายบุปผาดาราขนาดใหญ่ (56–92px) เกิดตามแนวเส้นลำแสงพร้อมจังหวะที่ปลายลำแสงพุ่งผ่าน
    const spineCount = Math.max(5, Math.min(10, Math.round(beamDist / 58)));
    const spineBlooms = Array.from({ length: spineCount }).map((_, i) => {
      const frac = (i + 0.5) / spineCount;
      const dist = frac * beamDist;
      const hex = SPRING_PALETTE[i % SPRING_PALETTE.length];
      const baseSz = i % 2 === 0 ? rand(74, 92) : rand(56, 70);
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

    // กลีบดอกไม้และประกายแสง 24 ชิ้นพุ่งฟุ้งไปตามแนวลำแสง
    const streamNodes = Array.from({ length: 24 }).map((_, i) => {
      const hex = SPRING_PALETTE[i % SPRING_PALETTE.length];
      const isPetal = i % 2 === 0;
      const sz = rand(16, 28);
      const sp = new Sprite(isPetal ? getPetalTexture(hex, PEARL) : getSparkTexture(hex));
      sp.anchor.set(0.5);
      sp.width = isPetal ? sz * 1.35 : sz * 1.75;
      sp.height = isPetal ? sz * 0.78 : sz * 0.44;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return {
        node: sp,
        isPetal,
        delay: fireAt + i * 22,
        dur: rand(260, 460),
        swirlAmp: rand(12, 28),
        swirlPhase: rand(0, Math.PI * 2),
      };
    });

    // หัวหอกแสงพุ่งนำหน้าลำแสง (240 -> 480ms)
    const lance = new Container();
    lance.rotation = rad;
    const l1 = new Sprite(getTaperedCutTexture(EMERALD, PEARL));
    l1.anchor.set(0.5);
    l1.width = 108;
    l1.height = 38;
    l1.blendMode = 'add';
    const l2 = new Sprite(getTaperedCutTexture(AMETHYST, '#FFFFFF'));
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

          // แถบเงาพนาสวรรค์รองใต้ลำแสง
          darkBeamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(tip.x, tip.y);
          darkBeamG.stroke({ width: 48 * wScale, color: hexToInt(DEEP_FOREST), alpha: fade * 0.78, cap: 'round' });

          // ลำแสงบุปผา 4 ชั้น (มรกต -> อเมทิสต์ -> ทอง -> แกนขาว)
          beamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(tip.x, tip.y);
          beamG.stroke({ width: 38 * wScale, color: hexToInt(EMERALD), alpha: fade * 0.48, cap: 'round' });
          beamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(tip.x, tip.y);
          beamG.stroke({ width: 22 * wScale, color: hexToInt(SAGE), alpha: fade * 0.86, cap: 'round' });
          beamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(tip.x, tip.y);
          beamG.stroke({ width: 12 * wScale, color: hexToInt(GOLD), alpha: fade * 0.9, cap: 'round' });
          beamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(tip.x, tip.y);
          beamG.stroke({ width: 5.8 * fade, color: 0xffffff, alpha: fade, cap: 'round' });

          // เกลียวบุปผา 3 สีพันรอบลำแสง
          const cycles = Math.max(2.6, len / 74);
          const amp = 22 * (0.55 + fade * 0.45);
          const phase = -bt * 0.036;
          drawStrokePath(beamG, sampleSineWavePath(muzzlePt, tip, cycles, amp, phase, 32), {
            colorHex: AMETHYST,
            width: 6.2,
            alpha: fade * 0.92,
          });
          drawStrokePath(beamG, sampleSineWavePath(muzzlePt, tip, cycles, amp * 0.9, phase + (Math.PI * 2) / 3, 32), {
            colorHex: SAKURA,
            width: 5.2,
            alpha: fade * 0.9,
          });
          drawStrokePath(beamG, sampleSineWavePath(muzzlePt, tip, cycles, amp * 0.85, phase + (Math.PI * 4) / 3, 32), {
            colorHex: GOLD,
            width: 4.8,
            alpha: fade * 0.92,
          });
        }

        // ประกายบุปผาขนาดใหญ่จุดระเบิดพร้อมปลายลำแสงทันทีที่พุ่งผ่าน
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
        const off = Math.sin(sp * Math.PI * 3 + st.swirlPhase) * st.swirlAmp * Math.sin(sp * Math.PI);
        st.node.position.set(
          muzzlePt.x + (p2.x - muzzlePt.x) * sp + nx * off,
          muzzlePt.y + (p2.y - muzzlePt.y) * sp + ny * off
        );
        st.node.rotation = st.isPetal ? rad + sp * 4.5 : rad;
        st.node.alpha = Math.sin(sp * Math.PI) * 0.96;
      }
    });

    // จังหวะปะทะ (480ms): ระเบิดบุปผา 3 ชั้น + ช็อกเวฟ 4 สี
    fx.addGlowBurst(p2.x, p2.y, '#FFFFFF', 40, 224, impactAt, 640, 0.98);
    fx.addGlowBurst(p2.x, p2.y, AMETHYST, 30, 198, impactAt + 30, 700, 0.9);
    fx.addShockwave(p2.x, p2.y, EMERALD, 16, 108, impactAt, 740, 0.98);
    fx.addShockwave(p2.x, p2.y, AMETHYST, 14, 92, impactAt + 55, 700, 0.92);
    fx.addShockwave(p2.x, p2.y, SAKURA, 12, 78, impactAt + 110, 660, 0.88);
    fx.addShockwave(p2.x, p2.y, GOLD, 10, 64, impactAt + 165, 620, 0.84);

    fx.addBloom(createPixiFlower(p2.x, p2.y, EMERALD, PEARL, 1.65, 6), impactAt, 1.3, 1.2);
    fx.addBloom(createPixiFlower(p2.x, p2.y, AMETHYST, GOLD, 1.24, 6), impactAt + 35, 1.24, -1.4);
    fx.addBloom(createPixiFlower(p2.x, p2.y, SAKURA, '#FFFFFF', 0.92, 5), impactAt + 70, 1.18, 1.6);

    fx.spawnParticles(p2.x, p2.y, 44, SPRING_PALETTE, {
      kind: 'petal',
      delayBase: impactAt,
      speedMin: 80,
      speedMax: 275,
      sizeMin: 16,
      sizeMax: 30,
    });
    fx.spawnParticles(p2.x, p2.y, 30, [GOLD, SAGE, MAGENTA, '#FFFFFF'], {
      kind: 'star',
      delayBase: impactAt,
      speedMin: 65,
      speedMax: 245,
      sizeMin: 14,
      sizeMax: 28,
    });
  },

  // ==================== 3. ★ เถาวัลย์พันธนาการ (Vine Ensnarement) — พนาทมิฬ 3×3 + เถาวัลย์หนาม 10 สาย + กรงหนามรัด ====================
  vine_ensnarement(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2200);
    const snapAt = 520; // ตรง impactMs = 520ms

    addGroveBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.55, {
      dur: 2050,
      peak: 0.9,
      variant: 'emerald',
      rotSpeed: 0.22,
    });

    const mandala = new Sprite(getSylvanMandalaTexture('emerald'));
    mandala.anchor.set(0.5);
    mandala.position.set(fxCenter.x, fxCenter.y);
    mandala.width = areaR * 2.02;
    mandala.height = areaR * 2.02;
    mandala.blendMode = 'add';
    fx.addSpinner(mandala, 0.48, 1, 2020);

    fx.addShockwave(fxCenter.x, fxCenter.y, EMERALD, 14, areaR * 1.08, 60, 960, 0.94);
    fx.addShockwave(fxCenter.x, fxCenter.y, AMETHYST, 16, areaR * 1.14, snapAt, 860, 0.96);
    fx.addShockwave(fxCenter.x, fxCenter.y, SAKURA, 12, areaR * 1.02, snapAt + 95, 800, 0.88);

    const rootConfigs = Array.from({ length: 10 }).map((_, i) => {
      const ang = (i / 10) * Math.PI * 2 + rand(-0.12, 0.12);
      return {
        endPt: {
          x: fxCenter.x + Math.cos(ang) * areaR * 1.02,
          y: fxCenter.y + Math.sin(ang) * areaR * 1.02,
        },
        delay: i * 24,
        bend: (i % 2 === 0 ? 1 : -1) * rand(18, 36),
        waveAmp: rand(8, 15),
        phase: rand(0, Math.PI * 2),
        vineHex: i % 3 === 0 ? EMERALD : i % 3 === 1 ? SAGE : AMETHYST,
        thornHex: i % 2 === 0 ? SAKURA : GOLD,
      };
    });

    const vineWebG = new Graphics();
    vineWebG.blendMode = 'add';
    fx.addChild(vineWebG);

    const targetCoils = hitPoints.map((pt, idx) => {
      const coil = new Container();
      coil.position.set(pt.x, pt.y);
      coil.alpha = 0;

      const cg = new Graphics();
      cg.blendMode = 'add';
      drawStrokePath(cg, sampleSpiralPath(0, 0, 10, 44, 2.6, 0, 38), {
        colorHex: EMERALD,
        width: 5.8,
        alpha: 0.96,
      });
      drawStrokePath(cg, sampleSpiralPath(0, 0, 10, 40, 2.4, Math.PI, 34), {
        colorHex: AMETHYST,
        width: 4.2,
        alpha: 0.92,
      });
      drawStrokePath(cg, sampleSpiralPath(0, 0, 8, 34, 2.0, Math.PI * 0.5, 30), {
        colorHex: GOLD,
        width: 2.4,
        alpha: 0.86,
      });
      coil.addChild(cg);
      fx.addChild(coil);

      const lockT = snapAt + idx * 70;
      fx.addShockwave(pt.x, pt.y, EMERALD, 60, 10, lockT, 480, 0.94);
      fx.addGlowBurst(pt.x, pt.y, AMETHYST, 22, 134, lockT, 560, 0.92);
      fx.addBloom(createPixiFlower(pt.x, pt.y - 12, AMETHYST, GOLD, 1.24, 6), lockT + 15, 1.2, 0.9);
      fx.spawnParticles(pt.x, pt.y, 24, SPRING_PALETTE, {
        kind: 'petal',
        delayBase: lockT,
        sizeMin: 15,
        sizeMax: 27,
      });
      fx.spawnParticles(pt.x, pt.y, 14, [EMERALD, GOLD, MAGENTA, '#FFFFFF'], {
        kind: 'star',
        delayBase: lockT,
        speedMin: 45,
        speedMax: 165,
        sizeMin: 12,
        sizeMax: 24,
      });
      return { node: coil, delay: lockT - 30 };
    });

    fx.addUpdater((mt) => {
      vineWebG.clear();
      if (mt <= 2020) {
        const yank = mt >= snapAt && mt < snapAt + 280 ? Math.sin(((mt - snapAt) / 280) * Math.PI) : 0;
        const alpha = mt < 1480 ? 0.96 : Math.max(0, 0.96 * (1 - (mt - 1480) / 540));

        for (const rc of rootConfigs) {
          const lt = mt - rc.delay;
          if (lt < 0) continue;
          const growP = easeOutCubic(Math.min(1, lt / 360));
          const pts = sampleFlowingVinePoints(fxCenter, rc.endPt, {
            bend: rc.bend * (1 - yank * 0.48),
            waveAmp: rc.waveAmp * (1 - yank * 0.42) + yank * 4,
            waveCycles: 1.6,
            phase: rc.phase + mt * 0.008,
            steps: 18,
            progress: growP,
          });
          drawThornyVinePixi(vineWebG, pts, {
            width: 5.8,
            vineHex: rc.vineHex,
            glowHex: SAGE,
            thornHex: rc.thornHex,
            coreHex: GOLD,
            thornEvery: 3,
            thornLen: 11.5,
            alpha,
            leafTips: true,
          });
        }
      }

      for (const tc of targetCoils) {
        const lt = mt - tc.delay;
        if (lt < 0 || lt > 1480) {
          tc.node.alpha = 0;
          continue;
        }
        let sc = 1;
        if (lt < 240) {
          sc = 1.52 - easeOutExpo(lt / 240) * 0.66;
        } else if (lt < 440) {
          sc = 0.86 + Math.sin(((lt - 240) / 200) * Math.PI) * 0.12;
        } else {
          sc = 0.92;
        }
        tc.node.scale.set(sc);
        tc.node.rotation = (lt / 1000) * 1.6;
        const p = lt / 1480;
        tc.node.alpha = p < 0.7 ? 0.96 : Math.max(0, (1 - (p - 0.7) / 0.3) * 0.96);
      }
    });
  },

  // ==================== 4. ★ ปราการพฤกษา (Sylvan Shield) — โดมสวนแสงจันทร์ไล่สี + 6 บุปผาพิทักษ์ ====================
  sylvan_shield(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2160);
    const lockAt = 420; // ตรง impactMs = 420ms
    const domeR = areaR * 0.94;

    addGroveBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.45, {
      dur: 2020,
      peak: 0.88,
      variant: 'emerald',
      rotSpeed: 0.18,
    });

    const mandala = new Sprite(getSylvanMandalaTexture('emerald'));
    mandala.anchor.set(0.5);
    mandala.position.set(fxCenter.x, fxCenter.y);
    mandala.width = areaR * 1.88;
    mandala.height = areaR * 1.88;
    mandala.blendMode = 'add';
    fx.addSpinner(mandala, 0.52, 1, 1980);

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

    fx.addUpdater((mt) => {
      weaveG.clear();
      if (mt > 1960) {
        domeGlow.alpha = 0;
        return;
      }

      const masterFade = mt < 1460 ? 1 : Math.max(0, 1 - (mt - 1460) / 500);
      const lockFlash = mt >= lockAt && mt < lockAt + 240 ? Math.sin(((mt - lockAt) / 240) * Math.PI) : 0;
      const openP = easeOutCubic(Math.min(1, mt / lockAt));
      const rCur = domeR * (0.38 + openP * 0.62);

      weaveG.rotation = (mt / 1000) * 0.34;
      domeGlow.alpha = (0.16 + openP * 0.24 + lockFlash * 0.24) * masterFade;

      weaveG.circle(0, 0, rCur).fill({
        color: hexToInt(EMERALD),
        alpha: (0.09 + lockFlash * 0.1) * masterFade,
      });
      weaveG.circle(0, 0, rCur).stroke({
        width: 2.6 + lockFlash * 1.6,
        color: hexToInt(SAGE),
        alpha: 0.94 * masterFade,
      });
      weaveG.circle(0, 0, rCur * 0.78).stroke({
        width: 1.4,
        color: hexToInt(GOLD),
        alpha: 0.8 * openP * masterFade,
      });

      // สานโค้งพฤกษา 6 คู่หลากสี (มรกต-ทอง-ลาเวนเดอร์)
      for (let i = 0; i < 6; i++) {
        const strandAt = i * 52;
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
        const cx = Math.cos(aMid) * (rCur * 0.24) * sp + p0x * (1 - sp);
        const cy = Math.sin(aMid) * (rCur * 0.24) * sp + p0y * (1 - sp);

        weaveG.moveTo(p0x, p0y).quadraticCurveTo(cx, cy, tx, ty);
        weaveG.stroke({
          width: 2.4 + lockFlash * 1.2,
          color: hexToInt(i % 3 === 0 ? EMERALD : i % 3 === 1 ? GOLD : AMETHYST),
          alpha: 0.9 * masterFade,
          cap: 'round',
        });
      }
    });

    // ดอกบัว 6 ดอกผลิบานตามขอบโดมพร้อมกันตอนล็อกเกราะ
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      fx.addBloom(
        createPixiFlower(
          fxCenter.x + Math.cos(a) * domeR * 0.92,
          fxCenter.y + Math.sin(a) * domeR * 0.92,
          SPRING_PALETTE[i % SPRING_PALETTE.length],
          PEARL,
          1.0,
          6
        ),
        lockAt - 40 + i * 32,
        1.14,
        i % 2 === 0 ? 0.55 : -0.55,
        1520
      );
    }

    fx.addShockwave(fxCenter.x, fxCenter.y, EMERALD, 16, domeR * 1.14, lockAt, 860, 0.96);
    fx.addShockwave(fxCenter.x, fxCenter.y, GOLD, 12, domeR * 1.02, lockAt + 100, 800, 0.9);
    fx.addShockwave(fxCenter.x, fxCenter.y, AMETHYST, 10, domeR * 1.18, lockAt + 190, 760, 0.84);

    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, SAGE, GOLD, 1.95, 6), 120, 1.2, 0.62, 1680);
    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, AMETHYST, '#FFFFFF', 1.32, 6), lockAt, 1.16, -0.85, 1520);

    for (const pt of hitPoints) {
      const allyCage = new Sprite(getSylvanMandalaTexture('emerald'));
      allyCage.anchor.set(0.5);
      allyCage.position.set(pt.x, pt.y);
      allyCage.width = 86;
      allyCage.height = 86;
      allyCage.blendMode = 'add';
      allyCage.visible = false;
      fx.addSpinner(allyCage, -0.95, 1, 1860);
      fx.addUpdater((mt) => {
        if (mt >= lockAt) allyCage.visible = true;
      });

      fx.addGlowBurst(pt.x, pt.y, EMERALD, 24, 122, lockAt, 680, 0.9);
      fx.addShockwave(pt.x, pt.y, GOLD, 10, 58, lockAt, 680, 0.92);
    }

    fx.spawnParticles(fxCenter.x, fxCenter.y, 32, SPRING_PALETTE, {
      kind: 'star',
      delayBase: lockAt,
      speedMin: 40,
      speedMax: 165,
      upDraft: 42,
      spread: areaR * 0.5,
      sizeMin: 12,
      sizeMax: 24,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 26, [SAGE, GOLD, EMERALD, SAKURA], {
      kind: 'petal',
      delayBase: lockAt - 40,
      speedMin: 26,
      speedMax: 112,
      upDraft: 54,
      spread: areaR * 0.55,
      sizeMin: 14,
      sizeMax: 26,
    });
  },

  // ==================== 5. ★ บุปผาการุณย์ (Blossom of Benevolence) — สวนราตรีเรืองแสงหลากสี + ผีเสื้อภูตพราย 10 ตัว ====================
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

    // สวนบุปผาหลากสี 12 ดอกผลิบานเป็นระลอก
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

    // ผีเสื้อภูตพราย 10 ตัวโบยบินอ้อยอิ่งพร้อมออร่าแสงทอง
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

  // ==================== 6. ★ BURST 3 องก์สุดอลังการ: มหาพฤกษาพิพากษา (Wrath of the Ancient Tree) ====================
  // องก์ 1 (0–480ms): ม่านพนาอเมทิสต์มืดลึกเปิดทั่ว 5×5 + วงแหวนบุปผาไล่สีคู่หมุนสวนทาง + รอยแยก 8 แฉก + เถาวัลย์หนาม 12 สายเลื้อยแผ่
  // องก์ 2 (480–1200ms): ลำต้นมหาพฤกษาพุ่งสูง + 9 กิ่งก้าน + เรือนยอดออร่าอเมทิสต์เรืองแสง + ม่านเถาวัลย์ห้อยระย้า + ดอกบัวบานไล่ปลายกิ่ง
  // องก์ 3 (1180–3200ms): คลื่นพิพากษา 4 ชั้น + ประกายบุปผาขนาดใหญ่ระเบิดทั่วอาณาเขต + พายุกลีบดอกไม้ + ฝูงผีเสื้อและหิ่งห้อยวิญญาณ!
  wrath_of_the_ancient_tree(fx, { fxCenter, areaR }) {
    fx.setDuration(3200);
    const act2Start = 480;
    const climaxAt = 1180; // ตรง impactMs = 1200ms

    // องก์ 1: ม่านพนาอเมทิสต์มืดลึกขับแสงทั้ง 5×5 (normal blend)
    addGroveBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.8, {
      dur: 3050,
      peak: 0.96,
      variant: 'amethyst',
      rotSpeed: 0.16,
    });

    // วงแหวนบุปผาอเมทิสต์ไล่สี 2 ชั้นหมุนสวนทาง
    const mandalaOuter = new Sprite(getSylvanMandalaTexture('amethyst'));
    mandalaOuter.anchor.set(0.5);
    mandalaOuter.position.set(fxCenter.x, fxCenter.y);
    mandalaOuter.width = areaR * 2.25;
    mandalaOuter.height = areaR * 2.25;
    mandalaOuter.blendMode = 'add';
    fx.addSpinner(mandalaOuter, 0.38, 1, 2980);

    const mandalaInner = new Sprite(getSylvanMandalaTexture('blossom'));
    mandalaInner.anchor.set(0.5);
    mandalaInner.position.set(fxCenter.x, fxCenter.y);
    mandalaInner.width = areaR * 1.42;
    mandalaInner.height = areaR * 1.42;
    mandalaInner.blendMode = 'add';
    fx.addSpinner(mandalaInner, -0.72, 1, 2900);

    // รอยแยกพลังงานสีม่วง-ทอง 8 แฉก
    const fissureAngles = Array.from({ length: 8 }).map(
      (_, i) => (i / 8) * Math.PI * 2 + rand(-0.12, 0.12)
    );

    // เถาวัลย์หนาม 12 สายเลื้อยช้าๆ ในองก์ 1
    const burstRoots = Array.from({ length: 12 }).map((_, i) => {
      const ang = (i / 12) * Math.PI * 2 + rand(-0.08, 0.08);
      return {
        endPt: {
          x: fxCenter.x + Math.cos(ang) * areaR * 1.04,
          y: fxCenter.y + Math.sin(ang) * areaR * 1.04,
        },
        delay: i * 22,
        bend: (i % 2 === 0 ? 1 : -1) * rand(20, 40),
        waveAmp: rand(10, 18),
        phase: rand(0, Math.PI * 2),
        vineHex: i % 3 === 0 ? MAGENTA : i % 3 === 1 ? '#A855F7' : EMERALD,
        thornHex: i % 2 === 0 ? GOLD : SAKURA,
      };
    });

    // องก์ 2: กิ่งก้านมหาพฤกษา 9 แขนงแผ่กว้างพร้อมม่านเถาวัลย์ห้อยระย้า
    const treeHeight = Math.max(182, areaR * 1.32);
    const branchSpecs = [
      { ctrlX: -42, ctrlY: -treeHeight * 0.56, tipX: -108, tipY: -treeHeight * 0.82, w: 7.4, hex: AMETHYST, drapeLen: 60 },
      { ctrlX: 44, ctrlY: -treeHeight * 0.6, tipX: 110, tipY: -treeHeight * 0.84, w: 7.4, hex: AMETHYST, drapeLen: 62 },
      { ctrlX: -24, ctrlY: -treeHeight * 0.74, tipX: -66, tipY: -treeHeight * 1.08, w: 5.8, hex: MAGENTA, drapeLen: 52 },
      { ctrlX: 26, ctrlY: -treeHeight * 0.76, tipX: 68, tipY: -treeHeight * 1.1, w: 5.8, hex: MAGENTA, drapeLen: 54 },
      { ctrlX: -58, ctrlY: -treeHeight * 0.34, tipX: -128, tipY: -treeHeight * 0.5, w: 5.2, hex: '#A855F7', drapeLen: 48 },
      { ctrlX: 58, ctrlY: -treeHeight * 0.36, tipX: 130, tipY: -treeHeight * 0.52, w: 5.2, hex: '#A855F7', drapeLen: 46 },
      { ctrlX: -34, ctrlY: -treeHeight * 0.66, tipX: -88, tipY: -treeHeight * 0.98, w: 4.8, hex: SAKURA, drapeLen: 44 },
      { ctrlX: 34, ctrlY: -treeHeight * 0.68, tipX: 88, tipY: -treeHeight * 1.0, w: 4.8, hex: EMERALD, drapeLen: 44 },
      { ctrlX: 0, ctrlY: -treeHeight * 0.84, tipX: 0, tipY: -treeHeight * 1.22, w: 6.8, hex: GOLD, drapeLen: 40 },
    ];

    // ออร่าเรือนยอดมหาพฤกษา (ขยายสว่างบนยอดไม้ช่วงองก์ 2–3)
    const canopyHalo = new Sprite(getGlowTexture(MAGENTA));
    canopyHalo.anchor.set(0.5);
    canopyHalo.position.set(fxCenter.x, fxCenter.y - treeHeight * 0.88);
    canopyHalo.width = areaR * 2.1;
    canopyHalo.height = areaR * 1.35;
    canopyHalo.alpha = 0;
    canopyHalo.blendMode = 'add';

    const dynamicG = new Graphics();
    dynamicG.blendMode = 'add';
    fx.addChild(canopyHalo, dynamicG);

    // ดอกบัวอเมทิสต์ผลิบานไล่ทีละปลายกิ่งในองก์ 2
    branchSpecs.forEach((b, idx) => {
      const canopyFl = createPixiFlower(
        fxCenter.x + b.tipX,
        fxCenter.y + b.tipY,
        TREE_PALETTE[idx % TREE_PALETTE.length],
        GOLD,
        idx === 8 ? 1.56 : 1.15,
        6
      );
      fx.addBloom(canopyFl, 740 + idx * 50, 1.22, idx % 2 === 0 ? 0.58 : -0.58, 2120);
    });

    // ดอกบัวใหญ่ใจกลาง + ดอกบัว 10 ดอกรอบวง + ประกายบุปผาขนาดใหญ่ 8 จุดตอนไคลแมกซ์ (1180ms)
    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, '#A855F7', GOLD, 2.7, 8), act2Start, 1.26, -0.35, 2400);
    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, MAGENTA, '#FFFFFF', 1.8, 8), climaxAt, 1.22, 0.52, 1820);

    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2;
      const fl = createPixiFlower(
        fxCenter.x + Math.cos(ang) * areaR * 0.86,
        fxCenter.y + Math.sin(ang) * areaR * 0.86,
        TREE_PALETTE[i % TREE_PALETTE.length],
        GOLD,
        1.38,
        6
      );
      fx.addBloom(fl, climaxAt + i * 42, 1.18, 0.68, 1740);
    }

    // ประกายบุปผาดาราขนาดใหญ่ 8 จุดระเบิดพร้อมคลื่นพิพากษาตอนไคลแมกซ์ (1180ms)
    const climaxFlares = Array.from({ length: 8 }).map((_, i) => {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const r = i % 2 === 0 ? areaR * 0.58 : areaR * 0.92;
      const hex = TREE_PALETTE[i % TREE_PALETTE.length];
      const baseSz = i % 2 === 0 ? 104 : 82;
      const sp = new Sprite(getBloomFlareTexture(hex, GOLD));
      sp.anchor.set(0.5);
      sp.position.set(fxCenter.x + Math.cos(a) * r, fxCenter.y + Math.sin(a) * r);
      sp.width = baseSz;
      sp.height = baseSz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return { node: sp, baseSz, delay: climaxAt + i * 35, phase: rand(0, Math.PI * 2) };
    });

    // ผีเสื้อวิญญาณ 10 ตัวโบยบินออกจากเรือนยอดมหาพฤกษาในองก์ 3
    const spiritButterflies = Array.from({ length: 10 }).map((_, i) => {
      const scaleBase = rand(0.96, 1.38);
      const bf = fx.addChild(createPixiButterfly(TREE_PALETTE[i % TREE_PALETTE.length], PEARL, scaleBase));
      bf.alpha = 0;
      return {
        node: bf,
        scaleBase,
        ang0: (i / 10) * Math.PI * 2,
        r0: rand(26, areaR * 0.62),
        speed: rand(1.1, 1.85) * (i % 2 === 0 ? 1 : -1),
        climb: rand(75, 138),
        phase: rand(0, Math.PI * 2),
        delay: climaxAt + i * 48,
        life: 1750,
      };
    });

    fx.addUpdater((mt) => {
      dynamicG.clear();
      if (mt > 3040) {
        canopyHalo.alpha = 0;
        for (const cf of climaxFlares) cf.node.alpha = 0;
        return;
      }

      const masterFade = mt < 2450 ? 0.98 : Math.max(0, 0.98 * (1 - (mt - 2450) / 590));

      // 1. รอยแยกพลังงาน 8 แฉกบนพื้น
      const fisP = easeOutCubic(Math.min(1, mt / 440));
      const fisFade = mt < climaxAt ? 0.96 : Math.max(0, 0.96 * (1 - (mt - climaxAt) / 960));
      if (fisFade > 0.02) {
        for (let i = 0; i < fissureAngles.length; i++) {
          const a = fissureAngles[i];
          const rMax = areaR * 0.9 * fisP;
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

      // 2. เถาวัลย์หนาม 12 สายเลื้อยแผ่เต็ม 5×5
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
          width: 6.2,
          vineHex: br.vineHex,
          glowHex: AMETHYST,
          thornHex: br.thornHex,
          coreHex: PEARL,
          thornEvery: 3,
          thornLen: 12,
          alpha: masterFade,
          leafTips: true,
        });
      }

      // 3. องก์ 2: ลำต้นมหาพฤกษา + กิ่ง 9 แขนง + ออร่าเรือนยอด + ม่านเถาวัลย์ห้อยระย้า
      if (mt >= act2Start) {
        const tt = mt - act2Start;
        const treeP = easeInOutCubic(Math.min(1, tt / 640));
        const trunkTopY = fxCenter.y - treeHeight * 0.58 * treeP;

        canopyHalo.alpha = Math.max(0, (treeP - 0.3) / 0.7) * 0.62 * masterFade;

        dynamicG.moveTo(fxCenter.x, fxCenter.y + 16).lineTo(fxCenter.x, trunkTopY);
        dynamicG.stroke({ width: 34, color: hexToInt(DEEP_AMETHYST), alpha: 0.65 * masterFade, cap: 'round' });
        dynamicG.moveTo(fxCenter.x, fxCenter.y + 14).lineTo(fxCenter.x, trunkTopY);
        dynamicG.stroke({ width: 28, color: hexToInt('#A855F7'), alpha: 0.46 * masterFade, cap: 'round' });
        dynamicG.moveTo(fxCenter.x, fxCenter.y + 14).lineTo(fxCenter.x, trunkTopY);
        dynamicG.stroke({ width: 13.5, color: hexToInt(MAGENTA), alpha: 0.88 * masterFade, cap: 'round' });
        dynamicG.moveTo(fxCenter.x, fxCenter.y + 10).lineTo(fxCenter.x, trunkTopY);
        dynamicG.stroke({ width: 4.6, color: hexToInt(GOLD), alpha: 0.96 * masterFade, cap: 'round' });

        if (treeP > 0.26) {
          const bGrow = easeOutCubic((treeP - 0.26) / 0.74);
          branchSpecs.forEach((b, idx) => {
            const sx = fxCenter.x;
            const sy = fxCenter.y - treeHeight * 0.3 * treeP;
            const cx = fxCenter.x + b.ctrlX * bGrow;
            const cy = fxCenter.y + b.ctrlY * bGrow;
            const tx = fxCenter.x + b.tipX * bGrow;
            const ty = fxCenter.y + b.tipY * bGrow;

            dynamicG.moveTo(sx, sy).quadraticCurveTo(cx, cy, tx, ty);
            dynamicG.stroke({ width: b.w * 2.2, color: hexToInt('#A855F7'), alpha: 0.36 * masterFade, cap: 'round' });
            dynamicG.moveTo(sx, sy).quadraticCurveTo(cx, cy, tx, ty);
            dynamicG.stroke({ width: b.w, color: hexToInt(b.hex), alpha: 0.94 * masterFade, cap: 'round' });
            dynamicG.moveTo(sx, sy).quadraticCurveTo(cx, cy, tx, ty);
            dynamicG.stroke({ width: Math.max(1.6, b.w * 0.34), color: 0xfffbeb, alpha: 0.9 * masterFade, cap: 'round' });

            if (bGrow > 0.58) {
              const drapeP = easeOutCubic((bGrow - 0.58) / 0.42);
              const sway = Math.sin(mt * 0.0046 + idx * 1.3) * 9;
              const dLen = b.drapeLen * drapeP;
              for (const offset of [-0.18, 0]) {
                const bx = fxCenter.x + b.tipX * (1 + offset) * bGrow;
                const by = fxCenter.y + b.tipY * (1 + offset * 0.5) * bGrow;
                const hang = dLen * (offset === 0 ? 1 : 0.72);
                dynamicG
                  .moveTo(bx, by)
                  .quadraticCurveTo(bx + sway * 0.6, by + hang * 0.55, bx + sway, by + hang);
                dynamicG.stroke({
                  width: offset === 0 ? 2.8 : 1.8,
                  color: offset === 0 ? hexToInt(MAGENTA) : hexToInt(GOLD),
                  alpha: 0.84 * drapeP * masterFade,
                  cap: 'round',
                });
              }
            }
          });
        }
      }

      // 4. ประกายบุปผาขนาดใหญ่ตอนไคลแมกซ์ (1180ms+)
      for (const cf of climaxFlares) {
        const lt = mt - cf.delay;
        if (lt < 0 || lt > 1650) {
          cf.node.alpha = 0;
          continue;
        }
        const p = lt / 1650;
        const pop = lt < 140 ? 0.25 + easeOutExpo(lt / 140) * 1.05 : 1.3 - Math.min(0.25, ((lt - 140) / 340) * 0.25);
        const tw = 0.88 + Math.sin(lt * 0.02 + cf.phase) * 0.18;
        const sz = cf.baseSz * pop * tw;
        cf.node.width = sz;
        cf.node.height = sz;
        cf.node.rotation = lt * 0.003 + cf.phase;
        cf.node.alpha = p < 0.62 ? 0.96 : Math.max(0, (1 - (p - 0.62) / 0.38) * 0.96);
      }

      // 5. ผีเสื้อวิญญาณ 10 ตัวโบยบินออกจากเรือนยอด
      for (const b of spiritButterflies) {
        const lt = mt - b.delay;
        if (lt < 0 || lt > b.life) {
          b.node.alpha = 0;
          continue;
        }
        const p = lt / b.life;
        const sec = lt / 1000;
        const a = b.ang0 + sec * b.speed;
        const r = b.r0 + easeOutCubic(p) * (areaR * 0.56);
        const bob = Math.sin(sec * 5 + b.phase) * 9;
        b.node.position.set(
          fxCenter.x + Math.cos(a) * r,
          fxCenter.y + Math.sin(a) * r * 0.82 - p * b.climb + bob
        );
        b.node.rotation = a + Math.PI / 2;
        const flap = (0.34 + Math.abs(Math.sin(lt * 0.022 + b.phase)) * 0.76) * b.scaleBase;
        b.node.scale.set(flap, b.scaleBase);
        b.node.alpha = p < 0.14 ? p / 0.14 : Math.pow(1 - (p - 0.14) / 0.86, 1.25);
      }
    });

    // องก์ 3 (1180ms ไคลแมกซ์): เสาแสงคู่ + ช็อกเวฟ 4 ชั้น + พายุกลีบดอกไม้และหิ่งห้อยวิญญาณ
    fx.addPillar(fxCenter.x, fxCenter.y + 24, AMETHYST, 114, 355, climaxAt, 1450);
    fx.addPillar(fxCenter.x, fxCenter.y + 24, GOLD, 54, 355, climaxAt + 60, 1280);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, PEARL, 60, areaR * 2.75, climaxAt, 1120, 0.96);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, MAGENTA, 54, areaR * 2.6, climaxAt + 60, 1180, 0.92);

    fx.addShockwave(fxCenter.x, fxCenter.y, AMETHYST, 24, areaR * 1.22, climaxAt, 1220, 0.98);
    fx.addShockwave(fxCenter.x, fxCenter.y, GOLD, 18, areaR * 1.32, climaxAt + 120, 1180, 0.94);
    fx.addShockwave(fxCenter.x, fxCenter.y, SAKURA, 14, areaR * 1.4, climaxAt + 240, 1140, 0.9);
    fx.addShockwave(fxCenter.x, fxCenter.y, EMERALD, 12, areaR * 1.48, climaxAt + 360, 1100, 0.84);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 64, TREE_PALETTE, {
      kind: 'petal',
      delayBase: climaxAt,
      speedMin: 60,
      speedMax: 270,
      upDraft: 54,
      spread: areaR * 0.48,
      lifeMin: 1000,
      lifeMax: 1820,
      sizeMin: 18,
      sizeMax: 34,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 44, [GOLD, MAGENTA, AMETHYST, EMERALD, PEARL], {
      kind: 'glow',
      delayBase: climaxAt - 120,
      speedMin: 16,
      speedMax: 78,
      upDraft: 96,
      spread: areaR * 0.82,
      lifeMin: 1100,
      lifeMax: 1880,
      sizeMin: 14,
      sizeMax: 26,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 38, TREE_PALETTE, {
      kind: 'star',
      delayBase: climaxAt + 20,
      speedMin: 34,
      speedMax: 165,
      upDraft: 104,
      spread: areaR * 0.78,
      lifeMin: 1000,
      lifeMax: 1780,
      sizeMin: 14,
      sizeMax: 30,
    });
  },
};