import { Texture } from 'pixi.js';
import { hexToRgba } from './pixiPrimitives.js';

export const DEMIAN_COLORS = {
  STAGE_BLACK: '#09040D',
  VELVET_PLUM: '#2A0B2E',
  WINE_DEEP: '#581126',
  WINE_RED: '#9F1239',
  ROSE_CRIMSON: '#F43F5E',
  ROSE_PINK: '#EC4899',
  GOLD: '#ECC35A',
  GOLD_BRIGHT: '#FDE68A',
  AMBER: '#F59E0B',
  EMERALD: '#34D399',
  MINT: '#6EE7B7',
  VIOLET: '#A855F7',
  CYAN: '#38BDF8',
  IVORY: '#FFFBEB',
};

const {
  STAGE_BLACK,
  VELVET_PLUM,
  WINE_DEEP,
  WINE_RED,
  ROSE_CRIMSON,
  ROSE_PINK,
  GOLD,
  GOLD_BRIGHT,
  AMBER,
  EMERALD,
  MINT,
  VIOLET,
  CYAN,
  IVORY,
} = DEMIAN_COLORS;

export const OPERA_PALETTE = [GOLD, ROSE_CRIMSON, MINT, VIOLET, CYAN, IVORY];
export const GLASS_JEWEL_PALETTE = ['#9F1239', '#D97706', '#6D28D9', '#0284C7', '#BE185D', '#059669'];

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

// 1. พื้นหลังกำมะหยี่โอเปร่า (normal blend ขับสีทอง-แดงไวน์-มรกตให้หรูและตัดฉากชัด)
export function getOperaStageBackdropTexture(variant = 'finale') {
  return getCached(`demian:stage_bg:${variant}`, 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = w * 0.48;

    const base = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    if (variant === 'emerald') {
      base.addColorStop(0, 'rgba(7, 26, 24, 0.88)');
      base.addColorStop(0.56, 'rgba(14, 42, 38, 0.76)');
      base.addColorStop(0.84, 'rgba(32, 46, 52, 0.36)');
      base.addColorStop(1, 'rgba(7, 26, 24, 0)');
    } else if (variant === 'valor') {
      base.addColorStop(0, 'rgba(38, 12, 18, 0.88)');
      base.addColorStop(0.56, 'rgba(56, 22, 24, 0.74)');
      base.addColorStop(0.84, 'rgba(72, 36, 24, 0.36)');
      base.addColorStop(1, 'rgba(38, 12, 18, 0)');
    } else if (variant === 'mesmerism') {
      base.addColorStop(0, 'rgba(28, 6, 36, 0.92)');
      base.addColorStop(0.56, 'rgba(54, 14, 52, 0.82)');
      base.addColorStop(0.84, 'rgba(76, 22, 58, 0.4)');
      base.addColorStop(1, 'rgba(28, 6, 36, 0)');
    } else {
      // finale & cathedral: พื้นกำมะหยี่แดงไวน์-ม่วงเข้มหรูหรา
      base.addColorStop(0, 'rgba(34, 6, 22, 0.94)');
      base.addColorStop(0.54, 'rgba(52, 10, 34, 0.84)');
      base.addColorStop(0.82, 'rgba(32, 12, 46, 0.46)');
      base.addColorStop(1, 'rgba(12, 4, 18, 0)');
    }
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // กลุ่มแสงเวทีกำมะหยี่
    const clouds =
      variant === 'emerald'
        ? [[-34, -24, 66, EMERALD, 0.34], [36, -18, 64, GOLD, 0.32], [20, 34, 62, CYAN, 0.26], [-26, 30, 58, MINT, 0.28]]
        : variant === 'valor'
          ? [[-34, -24, 68, AMBER, 0.38], [34, -20, 66, GOLD, 0.38], [22, 34, 64, ROSE_CRIMSON, 0.32], [-28, 28, 60, GOLD_BRIGHT, 0.26]]
          : variant === 'mesmerism'
            ? [[-34, -26, 68, ROSE_PINK, 0.36], [36, -18, 66, VIOLET, 0.38], [22, 34, 64, WINE_RED, 0.36], [-26, 30, 60, GOLD, 0.22]]
            : [[-38, -26, 72, WINE_RED, 0.44], [38, -22, 70, GOLD, 0.36], [24, 36, 68, VIOLET, 0.34], [-28, 32, 64, ROSE_CRIMSON, 0.34]];

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [ox, oy, nr, hex, a] of clouds) {
      const ng = ctx.createRadialGradient(cx + ox, cy + oy, 2, cx + ox, cy + oy, nr);
      ng.addColorStop(0, hexToRgba(hex, a));
      ng.addColorStop(0.55, hexToRgba(hex, a * 0.32));
      ng.addColorStop(1, hexToRgba(hex, 0));
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, nr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // ขอบเวทีโอเปร่าสีทองคู่บางๆ (เฉพาะ finale)
    if (variant === 'finale') {
      ctx.save();
      ctx.strokeStyle = hexToRgba(GOLD, 0.72);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(GOLD_BRIGHT, 0.45);
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        drawFourStar(ctx, cx + Math.cos(a) * r * 0.89, cy + Math.sin(a) * r * 0.89, i % 2 === 0 ? 5.5 : 3.5, GOLD_BRIGHT);
      }
      ctx.restore();
    }
  });
}

// 2. โครงพิณทองคำโอเปร่า (normal blend — หันโค้งหน้าไปทาง +X เพื่อให้ตรงกับทิศยิง rad)
export function getOperaHarpTexture() {
  return getCached('demian:opera_harp_v1', 160, 192, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    ctx.save();
    ctx.translate(cx, cy);

    // ออร่าทองอบอุ่นหลังพิณ
    const halo = ctx.createRadialGradient(4, 0, 6, 4, 0, 74);
    halo.addColorStop(0, hexToRgba(GOLD, 0.45));
    halo.addColorStop(0.55, hexToRgba(WINE_RED, 0.22));
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(4, 0, 74, 0, Math.PI * 2);
    ctx.fill();

    const goldGrad = ctx.createLinearGradient(-34, -68, 46, 68);
    goldGrad.addColorStop(0, '#92400E');
    goldGrad.addColorStop(0.28, GOLD);
    goldGrad.addColorStop(0.55, IVORY);
    goldGrad.addColorStop(0.82, AMBER);
    goldGrad.addColorStop(1, '#78350F');

    ctx.shadowColor = hexToRgba(GOLD, 0.72);
    ctx.shadowBlur = 8;

    // เสาพิณด้านหลัง (x = -26)
    ctx.fillStyle = goldGrad;
    ctx.strokeStyle = STAGE_BLACK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-30, -64);
    ctx.lineTo(-21, -64);
    ctx.lineTo(-21, 64);
    ctx.lineTo(-30, 64);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // โค้งกล่องเสียงพิณหรูหราด้านหน้า (ยื่นไปทาง +X)
    ctx.beginPath();
    ctx.moveTo(-26, -64);
    ctx.bezierCurveTo(22, -66, 46, -28, 48, 0);
    ctx.bezierCurveTo(46, 28, 22, 66, -26, 64);
    ctx.lineTo(-24, 54);
    ctx.bezierCurveTo(14, 54, 34, 22, 36, 0);
    ctx.bezierCurveTo(34, -22, 14, -54, -24, -54);
    ctx.closePath();
    ctx.fillStyle = goldGrad;
    ctx.fill();
    ctx.stroke();

    // อัญมณีแดงไวน์ประดับหัว-ท้าย-กลางโค้งพิณ
    ctx.shadowBlur = 0;
    for (const [gx, gy, gr] of [[-25, -60, 6], [-25, 60, 6], [42, 0, 7]]) {
      ctx.fillStyle = ROSE_CRIMSON;
      ctx.strokeStyle = IVORY;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  });
}

// 3. คลื่นเสียงจันทร์เสี้ยวแกนสีไวน์-กำมะหยี่ขอบทองคมชัด (normal blend ไม่ขาวโพลน)
export function getVelvetCrescentTexture(edgeHex = GOLD, coreHex = WINE_DEEP, rimHex = IVORY, sweepDeg = 172) {
  return getCached(`demian:velvet_crescent:${edgeHex}:${coreHex}:${rimHex}:${sweepDeg}`, 224, 224, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const radius = w * 0.36;
    const thickness = w * 0.145;
    const sweepRad = (sweepDeg * Math.PI) / 180;
    const half = sweepRad / 2;
    const steps = 30;

    const traceArc = (outScale, inScale) => {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = -half + sweepRad * t;
        const profile = Math.pow(Math.sin(t * Math.PI), 0.7);
        const rOut = radius + thickness * 0.45 * outScale * profile;
        const px = cx + Math.cos(a) * rOut;
        const py = cy + Math.sin(a) * rOut;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let i = steps; i >= 0; i--) {
        const t = i / steps;
        const a = -half + sweepRad * t;
        const profile = Math.pow(Math.sin(t * Math.PI), 1.05);
        const rIn = Math.max(6, radius - thickness * 0.72 * inScale * profile);
        ctx.lineTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      }
      ctx.closePath();
    };

    ctx.save();
    // 1. แสงขอบนอก
    ctx.shadowColor = hexToRgba(edgeHex, 0.9);
    ctx.shadowBlur = 13;
    traceArc(1.22, 1.15);
    ctx.fillStyle = hexToRgba(edgeHex, 0.45);
    ctx.fill();

    // 2. เนื้อคลื่นเสียงหลัก
    ctx.shadowBlur = 5;
    traceArc(0.96, 0.9);
    ctx.fillStyle = hexToRgba(edgeHex, 0.92);
    ctx.fill();

    // 3. แกนในสีไวน์แดงกำมะหยี่เข้ม (ตัดฉากสว่างชัด)
    ctx.shadowBlur = 0;
    traceArc(0.46, 0.56);
    ctx.fillStyle = hexToRgba(coreHex, 0.92);
    ctx.fill();

    // 4. สันขอบสีทอง-งาช้างคมกริบ
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = -half + sweepRad * t;
      const profile = Math.pow(Math.sin(t * Math.PI), 0.72);
      const rEdge = radius + thickness * 0.42 * profile;
      const px = cx + Math.cos(a) * rEdge;
      const py = cy + Math.sin(a) * rEdge;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = rimHex;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  });
}

// 4. ตรากุญแจซอลทองคำเรืองแสงหรูหรา (สำหรับ Symphony of Healing & Grand Finale)
export function getGoldenClefTexture(accentHex = GOLD, secondaryHex = ROSE_CRIMSON) {
  return getCached(`demian:golden_clef:${accentHex}:${secondaryHex}`, 192, 192, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    ctx.save();
    const halo = ctx.createRadialGradient(cx, cy, 8, cx, cy, 88);
    halo.addColorStop(0, hexToRgba(IVORY, 0.92));
    halo.addColorStop(0.28, hexToRgba(accentHex, 0.65));
    halo.addColorStop(0.62, hexToRgba(secondaryHex, 0.25));
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 88, 0, Math.PI * 2);
    ctx.fill();

    // วงแหวนบรรทัดคู่บางๆ ล้อมตรากุญแจซอล
    ctx.strokeStyle = hexToRgba(accentHex, 0.85);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 66, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(IVORY, 0.65);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, 58, 0, Math.PI * 2);
    ctx.stroke();

    // ตัวสัญลักษณ์กุญแจซอลไล่สีทองโลหะขอบคม
    const textGrad = ctx.createLinearGradient(cx, cy - 58, cx, cy + 58);
    textGrad.addColorStop(0, IVORY);
    textGrad.addColorStop(0.35, GOLD_BRIGHT);
    textGrad.addColorStop(0.7, accentHex);
    textGrad.addColorStop(1, '#B45309');

    ctx.shadowColor = hexToRgba(accentHex, 0.9);
    ctx.shadowBlur = 10;
    ctx.font = 'bold 104px Cinzel, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(26, 8, 22, 0.9)';
    ctx.strokeText('𝄞', cx, cy + 5);
    ctx.fillStyle = textGrad;
    ctx.fillText('𝄞', cx, cy + 5);

    ctx.shadowBlur = 0;
    for (const [sx, sy, sr] of [[cx - 46, cy - 36, 8], [cx + 48, cy - 28, 9], [cx + 38, cy + 44, 7], [cx - 42, cy + 42, 6]]) {
      drawFourStar(ctx, sx, sy, sr, IVORY);
    }
    ctx.restore();
  });
}

// 5. มงกุฎผู้กล้าทองคำ 3 มิติประดับอัญมณีทับทิม-มุก-มรกต (normal blend)
export function getRoyalCrownTexture() {
  return getCached('demian:royal_crown_v1', 160, 128, (ctx, w, h) => {
    const cx = w / 2;
    const baseY = 92;

    ctx.save();
    // ออร่าทองด้านหลังมงกุฎ
    const halo = ctx.createRadialGradient(cx, 62, 6, cx, 62, 62);
    halo.addColorStop(0, hexToRgba(GOLD_BRIGHT, 0.6));
    halo.addColorStop(0.55, hexToRgba(AMBER, 0.22));
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, 62, 62, 0, Math.PI * 2);
    ctx.fill();

    // หมวกกำมะหยี่สีแดงไวน์ด้านในมงกุฎ (เพิ่มมิติ 3 มิติ)
    ctx.fillStyle = WINE_RED;
    ctx.strokeStyle = STAGE_BLACK;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cx - 42, baseY - 12);
    ctx.quadraticCurveTo(cx, 28, cx + 42, baseY - 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // ตัวเรือนมงกุฎทองคำ 5 แฉกไล่สีโลหะ
    const metalGrad = ctx.createLinearGradient(cx - 48, 30, cx + 48, baseY);
    metalGrad.addColorStop(0, '#B45309');
    metalGrad.addColorStop(0.26, GOLD);
    metalGrad.addColorStop(0.5, IVORY);
    metalGrad.addColorStop(0.76, GOLD);
    metalGrad.addColorStop(1, '#92400E');

    ctx.beginPath();
    ctx.moveTo(cx - 44, baseY);
    ctx.lineTo(cx - 52, 46);
    ctx.lineTo(cx - 24, 62);
    ctx.lineTo(cx, 32);
    ctx.lineTo(cx + 24, 62);
    ctx.lineTo(cx + 52, 46);
    ctx.lineTo(cx + 44, baseY);
    ctx.quadraticCurveTo(cx, baseY + 10, cx - 44, baseY);
    ctx.closePath();
    ctx.fillStyle = metalGrad;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = STAGE_BLACK;
    ctx.stroke();

    // แถบฐานมงกุฎสีทองขอบคม
    ctx.beginPath();
    ctx.moveTo(cx - 45, baseY - 14);
    ctx.quadraticCurveTo(cx, baseY - 6, cx + 45, baseY - 14);
    ctx.strokeStyle = IVORY;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // อัญมณีทับทิมกลางมงกุฎ + มรกตซ้ายขวา + เม็ดมุกยอดแหลม 3 จุด
    const drawGem = (gx, gy, rx, ry, fillHex) => {
      ctx.fillStyle = fillHex;
      ctx.strokeStyle = IVORY;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(gx, gy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(gx - rx * 0.25, gy - ry * 0.25, rx * 0.28, 0, Math.PI * 2);
      ctx.fill();
    };

    drawGem(cx, baseY - 22, 8, 10, ROSE_CRIMSON);
    drawGem(cx - 26, baseY - 17, 5.5, 6.5, EMERALD);
    drawGem(cx + 26, baseY - 17, 5.5, 6.5, EMERALD);

    for (const [px, py, pr] of [[cx, 28, 5.5], [cx - 52, 43, 4.4], [cx + 52, 43, 4.4]]) {
      ctx.fillStyle = IVORY;
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  });
}

// 6. กลีบกุหลาบไวน์แดงกำมะหยี่ขอบทอง (สำหรับ Melody of Mesmerism & Grand Finale)
export function getWinePetalTexture(deepHex = WINE_RED, edgeHex = ROSE_PINK) {
  return getCached(`demian:wine_petal:${deepHex}:${edgeHex}`, 80, 56, (ctx, w, h) => {
    const cy = h / 2;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(8, cy);
    ctx.bezierCurveTo(22, 6, 56, 4, 70, cy - 6);
    ctx.quadraticCurveTo(64, cy, 70, cy + 6);
    ctx.bezierCurveTo(56, h - 4, 22, h - 6, 8, cy);
    ctx.closePath();

    const grad = ctx.createLinearGradient(8, cy, 70, cy);
    grad.addColorStop(0, hexToRgba(deepHex, 0.94));
    grad.addColorStop(0.6, hexToRgba(edgeHex, 0.88));
    grad.addColorStop(1, hexToRgba(GOLD_BRIGHT, 0.92));
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = hexToRgba(GOLD, 0.85);
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  });
}

// 7. ริบบิ้นคอนเฟตติโลหะแวววาว (สำหรับพลุปิดฉาก Grand Finale)
export function getStageConfettiTexture(hex = GOLD) {
  return getCached(`demian:confetti:${hex}`, 48, 24, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(2, 2, w - 2, h - 2);
    grad.addColorStop(0, hex);
    grad.addColorStop(0.5, '#FFFFFF');
    grad.addColorStop(1, hex);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(6, 4);
    ctx.lineTo(w - 2, 2);
    ctx.lineTo(w - 6, h - 4);
    ctx.lineTo(2, h - 2);
    ctx.closePath();
    ctx.fill();
  });
}

// 8. ประกายดาวเวที 8 แฉก
export function getOperaStarFlareTexture(hex = GOLD) {
  return getCached(`demian:star_flare:${hex}`, 128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 56);
    halo.addColorStop(0, '#FFFFFF');
    halo.addColorStop(0.24, hexToRgba(hex, 0.9));
    halo.addColorStop(0.55, hexToRgba(hex, 0.28));
    halo.addColorStop(1, hexToRgba(hex, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();

    const draw4 = (outerR, innerR, fill, rot = 0) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, -outerR);
      ctx.quadraticCurveTo(innerR, -innerR, outerR, 0);
      ctx.quadraticCurveTo(innerR, innerR, 0, outerR);
      ctx.quadraticCurveTo(-innerR, innerR, -outerR, 0);
      ctx.quadraticCurveTo(-innerR, -innerR, 0, -outerR);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.restore();
    };
    draw4(40, 4.2, hexToRgba(hex, 0.8), Math.PI / 4);
    draw4(60, 5.4, hexToRgba(hex, 0.95), 0);
    draw4(44, 2.6, '#FFFFFF', 0);
  });
}