import { Texture } from 'pixi.js';

const TEXTURE_CACHE = new Map();

export function hexToInt(hex, fallback = 0xffd758) {
  if (typeof hex === 'number') return hex;
  const clean = String(hex || '').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, 'F').slice(0, 6);
  const parsed = parseInt(full, 16);
  return Number.isNaN(parsed) ? fallback : parsed;
}

export function hexToRgba(hex, alpha = 1) {
  const num = hexToInt(hex);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getCachedTexture(key, w, h, drawFn) {
  if (typeof document === 'undefined') return Texture.WHITE;
  if (TEXTURE_CACHE.has(key)) return TEXTURE_CACHE.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) drawFn(ctx, w, h);

  const tex = Texture.from(canvas);
  TEXTURE_CACHE.set(key, tex);
  return tex;
}

// แสงฟุ้ง Soft Glow
export function getGlowTexture(hex = '#FFD758') {
  return getCachedTexture(`glow:${hex}`, 128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, cx);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.2, hexToRgba(hex, 0.86));
    g.addColorStop(0.55, hexToRgba(hex, 0.25));
    g.addColorStop(1, hexToRgba(hex, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

// ลูกแก้วพลังงาน 2 สี (สำหรับบอลสายฟ้า / พลังทมิฬ)
export function getOrbTexture(outerHex = '#38BDF8', coreHex = '#FFD758') {
  return getCachedTexture(`orb:${outerHex}:${coreHex}`, 128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, cx);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.25, hexToRgba(coreHex, 0.96));
    g.addColorStop(0.52, hexToRgba(outerHex, 0.72));
    g.addColorStop(0.8, hexToRgba(outerHex, 0.18));
    g.addColorStop(1, hexToRgba(outerHex, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

// คลื่นพลัง 3 ชั้นแบบ GPU (แสงฟุ้งนอก + วงคลื่นสีหลัก + เส้นแกนขาวคมกริบ)
export function getShockwaveTexture(hex = '#FFD758') {
  return getCachedTexture(`shock:${hex}`, 192, 192, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = w * 0.42;

    const halo = ctx.createRadialGradient(cx, cy, r - 18, cx, cy, r + 14);
    halo.addColorStop(0, hexToRgba(hex, 0));
    halo.addColorStop(0.55, hexToRgba(hex, 0.46));
    halo.addColorStop(0.75, hexToRgba(hex, 0.22));
    halo.addColorStop(1, hexToRgba(hex, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = hexToRgba(hex, 0.94);
    ctx.lineWidth = 6.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r + 1.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  });
}

// ประกายเส้นแหลม (Spark)
export function getSparkTexture(hex = '#FFD758') {
  return getCachedTexture(`spark:${hex}`, 96, 32, (ctx, w, h) => {
    const cy = h / 2;
    const grad = ctx.createLinearGradient(0, cy, w, cy);
    grad.addColorStop(0, hexToRgba(hex, 0));
    grad.addColorStop(0.32, hexToRgba(hex, 0.8));
    grad.addColorStop(0.78, '#FFFFFF');
    grad.addColorStop(1, hexToRgba(hex, 0));

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(2, cy);
    ctx.quadraticCurveTo(w * 0.65, 2, w - 2, cy);
    ctx.quadraticCurveTo(w * 0.65, h - 2, 2, cy);
    ctx.closePath();
    ctx.fill();
  });
}

// ดาวประกาย 4 แฉก (Star)
export function getStarTexture(hex = '#FFD758') {
  return getCachedTexture(`star:${hex}`, 96, 96, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, cx);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.28, hexToRgba(hex, 0.9));
    g.addColorStop(1, hexToRgba(hex, 0));

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, 3);
    ctx.quadraticCurveTo(cx + 4, cy - 4, w - 3, cy);
    ctx.quadraticCurveTo(cx + 4, cy + 4, cx, h - 3);
    ctx.quadraticCurveTo(cx - 4, cy + 4, 3, cy);
    ctx.quadraticCurveTo(cx - 4, cy - 4, cx, 3);
    ctx.closePath();
    ctx.fill();
  });
}

// หมอกควันฟุ้ง (Smoke)
export function getSmokeTexture(hex = '#1E293B') {
  return getCachedTexture(`smoke:${hex}`, 128, 128, (ctx, w, h) => {
    const puffs = [
      [64, 64, 48, 0.44],
      [48, 56, 36, 0.34],
      [78, 60, 34, 0.32],
      [60, 78, 36, 0.3],
      [66, 46, 32, 0.28],
    ];
    for (const [x, y, r, a] of puffs) {
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, hexToRgba(hex, a));
      g.addColorStop(0.55, hexToRgba(hex, a * 0.45));
      g.addColorStop(1, hexToRgba(hex, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// เสาแสงไล่เฉด (Beam Pillar)
export function getBeamPillarTexture(hex = '#FFD758') {
  return getCachedTexture(`pillar:${hex}`, 64, 256, (ctx, w, h) => {
    const hGrad = ctx.createLinearGradient(0, 0, w, 0);
    hGrad.addColorStop(0, hexToRgba(hex, 0));
    hGrad.addColorStop(0.28, hexToRgba(hex, 0.65));
    hGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.96)');
    hGrad.addColorStop(0.72, hexToRgba(hex, 0.65));
    hGrad.addColorStop(1, hexToRgba(hex, 0));
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.globalCompositeOperation = 'destination-in';
    const vGrad = ctx.createLinearGradient(0, 0, 0, h);
    vGrad.addColorStop(0, 'rgba(0,0,0,0)');
    vGrad.addColorStop(0.32, 'rgba(0,0,0,1)');
    vGrad.addColorStop(0.88, 'rgba(0,0,0,1)');
    vGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, w, h);
  });
}

// กลีบดอกไม้ (นาเดีย)
export function getPetalTexture(hex = '#F472B6', tipHex = '#FFFBEB') {
  return getCachedTexture(`petal:${hex}:${tipHex}`, 80, 48, (ctx, w, h) => {
    const cy = h / 2;
    const grad = ctx.createLinearGradient(6, cy, w - 6, cy);
    grad.addColorStop(0, hexToRgba(tipHex, 0.94));
    grad.addColorStop(0.45, hexToRgba(hex, 0.9));
    grad.addColorStop(1, hexToRgba(hex, 0.36));

    ctx.beginPath();
    ctx.moveTo(6, cy);
    ctx.bezierCurveTo(22, 4, 58, 5, w - 6, cy);
    ctx.bezierCurveTo(58, h - 5, 22, h - 4, 6, cy);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(12, cy);
    ctx.quadraticCurveTo(40, cy - 2.5, w - 14, cy);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  });
}

// เศษกระจกมิติ/คริสตัล (เมเปิ้ล + ปราการพฤกษา)
export function getShardTexture(hex = '#CFF0FE', coreHex = '#FFFFFF') {
  return getCachedTexture(`shard:${hex}:${coreHex}`, 64, 38, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, hexToRgba(coreHex, 0.96));
    grad.addColorStop(0.52, hexToRgba(hex, 0.88));
    grad.addColorStop(1, hexToRgba(hex, 0.25));

    ctx.beginPath();
    ctx.moveTo(2, h * 0.56);
    ctx.lineTo(w * 0.38, 3);
    ctx.lineTo(w - 2, h * 0.42);
    ctx.lineTo(w * 0.54, h - 3);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  });
}

// คมมีดฟันเส้นเรียว (Tapered Cut สำหรับเมเปิ้ล/นาเดีย/มอนสเตอร์)
export function getTaperedCutTexture(outerHex = '#38BDF8', coreHex = '#FFFFFF') {
  return getCachedTexture(`cut:${outerHex}:${coreHex}`, 192, 44, (ctx, w, h) => {
    const cy = h / 2;
    const drawBlade = (wScale, style) => {
      const halfH = (h * 0.38) * wScale;
      ctx.beginPath();
      ctx.moveTo(4, cy);
      ctx.quadraticCurveTo(w / 2, cy - halfH, w - 4, cy);
      ctx.quadraticCurveTo(w / 2, cy + halfH, 4, cy);
      ctx.closePath();
      ctx.fillStyle = style;
      ctx.fill();
    };
    drawBlade(1.25, hexToRgba(outerHex, 0.34));
    drawBlade(0.84, hexToRgba(outerHex, 0.88));
    drawBlade(0.32, coreHex);
  });
}

// คมดาบเสี้ยวจันทร์ (Tapered Crescent สำหรับเมเปิ้ล/เดเมียน)
export function getCrescentTexture(outerHex = '#38BDF8', coreHex = '#FFFFFF', sweepDeg = 165) {
  return getCachedTexture(`crescent:${outerHex}:${coreHex}:${sweepDeg}`, 192, 192, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const radius = w * 0.36;
    const thickness = w * 0.14;
    const sweepRad = (sweepDeg * Math.PI) / 180;
    const half = sweepRad / 2;
    const steps = 28;

    const drawArc = (scale, fill) => {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = -half + sweepRad * t;
        const profile = Math.pow(Math.sin(t * Math.PI), 0.72);
        const rOut = radius + thickness * 0.45 * scale * profile;
        const px = cx + Math.cos(a) * rOut;
        const py = cy + Math.sin(a) * rOut;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let i = steps; i >= 0; i--) {
        const t = i / steps;
        const a = -half + sweepRad * t;
        const profile = Math.pow(Math.sin(t * Math.PI), 1.05);
        const rIn = Math.max(4, radius - thickness * 0.72 * scale * profile);
        ctx.lineTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    };

    drawArc(1.38, hexToRgba(outerHex, 0.34));
    drawArc(0.95, hexToRgba(outerHex, 0.88));
    drawArc(0.4, coreHex);
  });
}

// รอยกรงเล็บโค้ง 3 แถบ (มอนสเตอร์ระยะประชิด)
export function getCurvedClawTexture(colorHex = '#E11D48', coreHex = '#FEF08A') {
  return getCachedTexture(`claw:${colorHex}:${coreHex}`, 160, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const lanes = [
      { oy: -26, len: 108, bend: -16, thick: 11 },
      { oy: 0, len: 136, bend: -22, thick: 14 },
      { oy: 26, len: 104, bend: -14, thick: 10 },
    ];
    for (const l of lanes) {
      const half = l.len / 2;
      const drawLane = (wScale, style) => {
        const tw = l.thick * wScale;
        ctx.beginPath();
        ctx.moveTo(cx - half, cy + l.oy);
        ctx.quadraticCurveTo(cx, cy + l.oy + l.bend - tw, cx + half, cy + l.oy + 6);
        ctx.quadraticCurveTo(cx, cy + l.oy + l.bend + tw * 0.55, cx - half, cy + l.oy);
        ctx.closePath();
        ctx.fillStyle = style;
        ctx.fill();
      };
      drawLane(1.45, hexToRgba(colorHex, 0.4));
      drawLane(0.92, hexToRgba(colorHex, 0.92));
      drawLane(0.34, coreHex);
    }
  });
}