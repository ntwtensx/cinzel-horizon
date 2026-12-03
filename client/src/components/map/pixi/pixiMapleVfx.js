import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import {
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  getGlowTexture,
  getShardTexture,
  getStarTexture,
  hexToInt,
  hexToRgba,
  rand,
} from './pixiPrimitives.js';

const VOID_BLACK = '#03050C';
const OBSIDIAN = '#0B1024';
const SLATE_DARK = '#1E293B';
const SILVER = '#F8FAFC';
const ICE_PALE = '#CFF0FE';
const ICE_BLUE = '#38BDF8';
const INDIGO = '#818CF8';
const VIOLET = '#A78BFA';
const DEEP_INDIGO = '#312E81';

const COLD_PALETTE = [SILVER, ICE_PALE, ICE_BLUE, INDIGO, VIOLET];

const MAPLE_TEX_CACHE = new Map();

function getLocalTexture(key, w, h, drawFn) {
  if (typeof document === 'undefined') return Texture.WHITE;
  if (MAPLE_TEX_CACHE.has(key)) return MAPLE_TEX_CACHE.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) drawFn(ctx, w, h);
  const tex = Texture.from(canvas);
  MAPLE_TEX_CACHE.set(key, tex);
  return tex;
}

// ==================== Texture 1: ม่านเงาน้ำแข็ง-ครามรองหลัง (normal blend ขับคมมีดสีเงิน-ฟ้าให้คมกริบ) ====================
function getColdEclipseBackdropTexture() {
  return getLocalTexture('maple:cold_eclipse_backdrop_v2', 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = w * 0.48;

    const base = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    base.addColorStop(0, 'rgba(3, 5, 14, 0.94)');
    base.addColorStop(0.54, 'rgba(11, 16, 36, 0.82)');
    base.addColorStop(0.84, 'rgba(30, 41, 59, 0.44)');
    base.addColorStop(1, 'rgba(3, 5, 14, 0)');
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    const wisps = [
      [cx - 34, cy - 24, 68, INDIGO, 0.24],
      [cx + 36, cy - 18, 66, ICE_BLUE, 0.22],
      [cx + 22, cy + 34, 64, VIOLET, 0.2],
      [cx - 28, cy + 30, 60, ICE_PALE, 0.14],
    ];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [nx, ny, nr, hex, alpha] of wisps) {
      const ng = ctx.createRadialGradient(nx, ny, 2, nx, ny, nr);
      ng.addColorStop(0, hexToRgba(hex, alpha));
      ng.addColorStop(0.55, hexToRgba(hex, alpha * 0.3));
      ng.addColorStop(1, hexToRgba(hex, 0));
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(nx, ny, nr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
}

// ==================== Texture 2: คมมีดเสี้ยวจันทร์แกนดำทมิฬ (Void-Core Crescent — normal blend ไม่ฟุ้งขาว) ====================
function getInkCrescentTexture(edgeHex = ICE_BLUE, rimHex = SILVER, sweepDeg = 175) {
  return getLocalTexture(`maple:ink_crescent_v2:${edgeHex}:${rimHex}:${sweepDeg}`, 224, 224, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const radius = w * 0.37;
    const thickness = w * 0.145;
    const sweepRad = (sweepDeg * Math.PI) / 180;
    const half = sweepRad / 2;
    const steps = 32;

    const traceArc = (outScale, inScale) => {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const a = -half + sweepRad * t;
        const profile = Math.pow(Math.sin(t * Math.PI), 0.68);
        const rOut = radius + thickness * 0.46 * outScale * profile;
        const px = cx + Math.cos(a) * rOut;
        const py = cy + Math.sin(a) * rOut;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let i = steps; i >= 0; i--) {
        const t = i / steps;
        const a = -half + sweepRad * t;
        const profile = Math.pow(Math.sin(t * Math.PI), 1.05);
        const rIn = Math.max(6, radius - thickness * 0.74 * inScale * profile);
        ctx.lineTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      }
      ctx.closePath();
    };

    ctx.save();
    // 1. ออร่าคมมีดชั้นนอกสีฟ้าไอซ์/คราม
    ctx.shadowColor = hexToRgba(edgeHex, 0.9);
    ctx.shadowBlur = 14;
    traceArc(1.24, 1.18);
    ctx.fillStyle = hexToRgba(edgeHex, 0.42);
    ctx.fill();

    // 2. ตัวใบมีดแสงคมกริบสีฟ้าไอซ์-เงิน
    ctx.shadowBlur = 6;
    traceArc(0.98, 0.92);
    ctx.fillStyle = hexToRgba(edgeHex, 0.92);
    ctx.fill();

    // 3. แกนรอยตัดมิติสีดำออบซิเดียนลึกด้านใน (ทำให้คมมีดดูเฉียบและตัดฉากสว่างชัด 100%)
    ctx.shadowBlur = 0;
    traceArc(0.46, 0.56);
    ctx.fillStyle = 'rgba(4, 6, 14, 0.94)';
    ctx.fill();

    // 4. สันคมมีดสีเงินขาวเฉียบคมพาดตามขอบนอกสุด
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

// ==================== Texture 3: รอยฟันกรีดมิติแกนดำ (Void-Core Razor Slash — normal blend) ====================
function getInkSlashTexture(edgeHex = ICE_BLUE, rimHex = SILVER) {
  return getLocalTexture(`maple:ink_slash_v2:${edgeHex}:${rimHex}`, 256, 64, (ctx, w, h) => {
    const cy = h / 2;

    const traceBlade = (hScale, padX = 4) => {
      const halfH = h * 0.42 * hScale;
      ctx.beginPath();
      ctx.moveTo(padX, cy);
      ctx.quadraticCurveTo(w / 2, cy - halfH, w - padX, cy);
      ctx.quadraticCurveTo(w / 2, cy + halfH, padX, cy);
      ctx.closePath();
    };

    ctx.save();
    // 1. แสงเฉือนขอบนอกสีฟ้าไอซ์/ม่วงคราม
    ctx.shadowColor = hexToRgba(edgeHex, 0.92);
    ctx.shadowBlur = 12;
    traceBlade(1.0, 4);
    ctx.fillStyle = hexToRgba(edgeHex, 0.55);
    ctx.fill();

    // 2. ขอบคมสีเงิน-ไอซ์
    ctx.shadowBlur = 4;
    traceBlade(0.76, 8);
    ctx.fillStyle = hexToRgba(rimHex, 0.95);
    ctx.fill();

    // 3. แผลกรีดมิติสีดำสนิทตรงกลาง
    ctx.shadowBlur = 0;
    traceBlade(0.42, 16);
    ctx.fillStyle = 'rgba(3, 5, 12, 0.96)';
    ctx.fill();

    // 4. เส้นเงินคมกริบพาดขอบแผลทั้งสองด้าน + ประกายแวบจุดตัดตรงกลาง
    traceBlade(0.42, 16);
    ctx.strokeStyle = hexToRgba(edgeHex, 0.95);
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(w / 2, cy - 14);
    ctx.quadraticCurveTo(w / 2 + 2.5, cy - 2.5, w / 2 + 18, cy);
    ctx.quadraticCurveTo(w / 2 + 2.5, cy + 2.5, w / 2, cy + 14);
    ctx.quadraticCurveTo(w / 2 - 2.5, cy + 2.5, w / 2 - 18, cy);
    ctx.quadraticCurveTo(w / 2 - 2.5, cy - 2.5, w / 2, cy - 14);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  });
}

// ==================== Texture 4: รอยแยกมิติแนวตั้งสีดำขอบฟ้าไอซ์-คราม (สำหรับ Blink Step) ====================
function getVerticalVoidTearTexture(edgeHex = ICE_BLUE, rimHex = INDIGO) {
  return getLocalTexture(`maple:void_tear_v2:${edgeHex}:${rimHex}`, 112, 192, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    const traceTear = (wScale, hScale) => {
      const rx = 24 * wScale;
      const ry = 82 * hScale;
      ctx.beginPath();
      ctx.moveTo(cx, cy - ry);
      ctx.bezierCurveTo(cx + rx * 0.35, cy - ry * 0.42, cx + rx, cy - ry * 0.16, cx + rx * 0.88, cy);
      ctx.bezierCurveTo(cx + rx, cy + ry * 0.16, cx + rx * 0.35, cy + ry * 0.42, cx, cy + ry);
      ctx.bezierCurveTo(cx - rx * 0.35, cy + ry * 0.42, cx - rx, cy + ry * 0.16, cx - rx * 0.88, cy);
      ctx.bezierCurveTo(cx - rx, cy - ry * 0.16, cx - rx * 0.35, cy - ry * 0.42, cx, cy - ry);
      ctx.closePath();
    };

    ctx.save();
    // 1. ออร่าคราม-ไอซ์รอบรอยกรีด
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 52);
    glow.addColorStop(0, hexToRgba(edgeHex, 0.65));
    glow.addColorStop(0.55, hexToRgba(rimHex, 0.34));
    glow.addColorStop(1, hexToRgba(rimHex, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // 2. ขอบรอยแยกสีฟ้าไอซ์เรืองแสง
    ctx.shadowColor = edgeHex;
    ctx.shadowBlur = 12;
    traceTear(1.06, 1.0);
    ctx.fillStyle = hexToRgba(edgeHex, 0.88);
    ctx.fill();

    // 3. ห้วงมิติสีดำสนิทด้านใน
    ctx.shadowBlur = 0;
    traceTear(0.76, 0.88);
    ctx.fillStyle = '#03050C';
    ctx.fill();

    // 4. แสงขอบคมสีเงิน-ขาว
    traceTear(0.78, 0.9);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  });
}

// ==================== Texture 5: ดวงจันทร์คราสโคโรนาเย็นเยือก (ดำ-เงิน-ฟ้าไอซ์-ม่วงคราม) ====================
function getEclipseCoronaTexture() {
  return getLocalTexture('maple:eclipse_corona_v2', 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const moonR = 64;

    ctx.save();
    // 1. โคโรนาจันทรุปราคาสีม่วงคราม-ฟ้าไอซ์แผ่รอบวง
    const corona = ctx.createRadialGradient(cx, cy, moonR - 2, cx, cy, 122);
    corona.addColorStop(0, '#FFFFFF');
    corona.addColorStop(0.14, hexToRgba(ICE_PALE, 0.96));
    corona.addColorStop(0.32, hexToRgba(ICE_BLUE, 0.62));
    corona.addColorStop(0.62, hexToRgba(INDIGO, 0.32));
    corona.addColorStop(1, hexToRgba(DEEP_INDIGO, 0));
    ctx.fillStyle = corona;
    ctx.beginPath();
    ctx.arc(cx, cy, 122, 0, Math.PI * 2);
    ctx.fill();

    // 2. ริ้วแสงโคโรนา 12 ทิศคมบางรอบดวงจันทร์คราส
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const len = i % 2 === 0 ? 116 : 92;
      const g = ctx.createLinearGradient(
        cx + Math.cos(a) * moonR,
        cy + Math.sin(a) * moonR,
        cx + Math.cos(a) * len,
        cy + Math.sin(a) * len
      );
      g.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.85)' : hexToRgba(ICE_BLUE, 0.72));
      g.addColorStop(1, 'rgba(129, 140, 248, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = i % 2 === 0 ? 2.6 : 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (moonR - 2), cy + Math.sin(a) * (moonR - 2));
      ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
      ctx.stroke();
    }

    // 3. วงดวงจันทร์คราสมืดสนิทตรงกลาง
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#03050C';
    ctx.beginPath();
    ctx.arc(cx, cy, moonR, 0, Math.PI * 2);
    ctx.fill();

    // เงาเสี้ยวครามจางๆ ด้านในดวงจันทร์ให้มีมิติทรงกลม
    const innerRim = ctx.createRadialGradient(cx - 18, cy - 16, 12, cx, cy, moonR);
    innerRim.addColorStop(0, 'rgba(15, 23, 42, 0)');
    innerRim.addColorStop(0.8, 'rgba(49, 46, 129, 0.16)');
    innerRim.addColorStop(1, 'rgba(207, 240, 254, 0.65)');
    ctx.fillStyle = innerRim;
    ctx.beginPath();
    ctx.arc(cx, cy, moonR, 0, Math.PI * 2);
    ctx.fill();

    // 4. ขอบแหวนเพชร (Diamond Ring Flare) สว่างคมสีเงิน-ขาว
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, moonR, 0, Math.PI * 2);
    ctx.stroke();

    // จุดวาบขอบคราสด้านซ้ายบน
    const flareX = cx - moonR * 0.72;
    const flareY = cy - moonR * 0.68;
    const dg = ctx.createRadialGradient(flareX, flareY, 1, flareX, flareY, 24);
    dg.addColorStop(0, '#FFFFFF');
    dg.addColorStop(0.35, hexToRgba(ICE_PALE, 0.9));
    dg.addColorStop(1, hexToRgba(ICE_BLUE, 0));
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(flareX, flareY, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

// ==================== ตัวสร้างเงาร่างนักลอบเร้นโน้มตัวพุ่ง + Chromatic Split ====================
function createDashPhantomNode(
  edgeHex = ICE_BLUE,
  splitHex = INDIGO,
  scaleBase = 1,
  facingLeft = false
) {
  const wrap = new Container();
  wrap.scale.set(facingLeft ? -scaleBase : scaleBase, scaleBase);

  const glow = new Sprite(getGlowTexture(edgeHex));
  glow.anchor.set(0.5);
  glow.width = 74;
  glow.height = 56;
  glow.alpha = 0.42;
  glow.blendMode = 'add';
  wrap.addChild(glow);

  // เงาแยกเฉด (Chromatic Split) เยื้องด้านหลังให้รู้สึกถึงความเร็วระดับเสียง
  const splitG = new Graphics();
  splitG.blendMode = 'add';
  splitG.x = -7;
  splitG
    .moveTo(-22, 18)
    .quadraticCurveTo(-10, -4, 8, -12)
    .lineTo(18, -6)
    .quadraticCurveTo(8, 6, 12, 16)
    .lineTo(-2, 10)
    .lineTo(-14, 20)
    .closePath();
  splitG.fill({ color: hexToInt(splitHex), alpha: 0.34 });
  wrap.addChild(splitG);

  // ตัวร่างหลักโน้มตัวไปข้างหน้า + ฮู้ดแหลม + ชายผ้าคลุมสะบัดแหลมไปด้านหลัง
  const bodyG = new Graphics();
  bodyG.blendMode = 'normal';

  // หัวคลุมฮู้ดโน้มไปข้างหน้า
  bodyG
    .moveTo(2, -16)
    .quadraticCurveTo(13, -18, 17, -9)
    .quadraticCurveTo(13, -2, 3, -5)
    .lineTo(-4, -11)
    .closePath();
  bodyG.fill({ color: hexToInt(OBSIDIAN), alpha: 0.94 });
  bodyG.stroke({ width: 1.6, color: hexToInt(edgeHex), alpha: 0.95 });

  // ผ้าคลุมไหล่และชายผ้าสะบัดแหลมตามแรงลม
  bodyG
    .moveTo(-26, 14)
    .quadraticCurveTo(-12, -4, 6, -7)
    .lineTo(19, 2)
    .lineTo(10, 14)
    .lineTo(1, 8)
    .lineTo(-10, 19)
    .lineTo(-12, 10)
    .closePath();
  bodyG.fill({ color: hexToInt(OBSIDIAN), alpha: 0.92 });
  bodyG.stroke({ width: 1.8, color: hexToInt(edgeHex), alpha: 0.92 });

  // คมมีดสั้นสีเงินยื่นเฉียงไปด้านหน้า
  bodyG.moveTo(12, 2).lineTo(29, -4).stroke({ width: 2.6, color: hexToInt(SILVER), alpha: 0.96, cap: 'round' });
  bodyG.moveTo(12, 2).lineTo(29, -4).stroke({ width: 5.0, color: hexToInt(edgeHex), alpha: 0.38, cap: 'round' });

  // แววตานักฆ่าสีเงิน-ฟ้าไอซ์พร้อมหางแสงลากย้อนหลัง
  bodyG.moveTo(-14, -11).lineTo(13, -10).stroke({ width: 2.2, color: hexToInt(ICE_PALE), alpha: 0.72, cap: 'round' });
  bodyG.moveTo(8, -11).lineTo(14, -10).stroke({ width: 2.0, color: 0xffffff, alpha: 1, cap: 'round' });

  wrap.addChild(bodyG);
  return wrap;
}

// สร้างแผ่นกระจกเงาสีดำ-ครามขอบเงิน (สำหรับกระจกแตกจริงใน Shadow Evasion และ Phantom Eclipse)
function createMirrorShardGraphic(polyPts, fillHex = OBSIDIAN, rimHex = ICE_PALE, tintHex = INDIGO) {
  const g = new Graphics();
  g.blendMode = 'normal';
  g.poly(polyPts).fill({ color: hexToInt(fillHex), alpha: 0.88 });
  g.poly(polyPts).stroke({ width: 1.8, color: hexToInt(rimHex), alpha: 0.95 });

  // เส้นสะท้อนแสงทแยงบนผิวกระจก
  if (polyPts.length >= 6) {
    g.moveTo(polyPts[0] * 0.7, polyPts[1] * 0.7).lineTo(polyPts[4] * 0.65, polyPts[5] * 0.65);
    g.stroke({ width: 1.4, color: hexToInt(tintHex), alpha: 0.72 });
  }
  return g;
}

export const PIXI_MAPLE_HANDLERS = {
  // ==================== 1. ★ พุ่งคมมีดสายลม (Razor Dash) — เงาร่างโน้มตัวพุ่งฉับไว + รอยตัดแกนดำ 2 จังหวะ ====================
  razor_dash(fx, { fxOrigin, fxDest, fxCenter, hitPoints }) {
    fx.setDuration(1720);
    const p1 = fxOrigin;
    const pDest = fxDest;
    const hitPt = hitPoints[0] || fxCenter;
    const dx = pDest.x - p1.x;
    const dy = pDest.y - p1.y;
    const distDash = Math.hypot(dx, dy);
    const rad = Math.atan2(hitPt.y - p1.y, hitPt.x - p1.x);
    const facingLeft = Math.cos(rad) < 0;

    const dashDur = 250;
    const slash1At = 310;
    const slash2At = 450; // ตรง impactMs = 450ms

    // เงาร่างโน้มตัวพุ่ง 3 ร่าง (ฉับไวคมกริบ จางหายเร็วไม่ค้างอืด)
    const ghostThemes = [
      { edge: INDIGO, split: VIOLET },
      { edge: ICE_BLUE, split: INDIGO },
      { edge: ICE_PALE, split: ICE_BLUE },
    ];
    const ghostRatios = [0.16, 0.48, 0.82];
    const afterimages = ghostRatios.map((ratio, idx) => {
      const gx = distDash > 8 ? p1.x + dx * ratio : p1.x - Math.cos(rad) * (28 - idx * 12);
      const gy = distDash > 8 ? p1.y + dy * ratio : p1.y - Math.sin(rad) * (28 - idx * 12);
      const appearAt = idx * 65;
      const node = createDashPhantomNode(
        ghostThemes[idx].edge,
        ghostThemes[idx].split,
        0.94 + idx * 0.06,
        facingLeft
      );
      node.position.set(gx, gy);
      node.alpha = 0;
      fx.addChild(node);

      fx.addGlowBurst(gx, gy, ghostThemes[idx].edge, 48, 12, appearAt, 340, 0.62);
      return { node, appearAt, shiftX: Math.cos(rad) * 14, shiftY: Math.sin(rad) * 14, gx, gy };
    });

    // เส้นตัดลม 3 ชั้น (แกนดำขอบเงิน-ไอซ์-คราม)
    const trailG = new Graphics();
    trailG.blendMode = 'normal';
    const trailGlowG = new Graphics();
    trailGlowG.blendMode = 'add';
    fx.addChild(trailG, trailGlowG);

    fx.addUpdater((mt) => {
      for (const g of afterimages) {
        const lt = mt - g.appearAt;
        if (lt < 0 || lt > 460) {
          g.node.alpha = 0;
          continue;
        }
        const p = lt / 460;
        const slide = easeOutCubic(p);
        g.node.position.set(g.gx + g.shiftX * slide, g.gy + g.shiftY * slide);
        g.node.alpha = lt < 55 ? lt / 55 : Math.pow(1 - (lt - 55) / 405, 1.35) * 0.9;
      }

      trailG.clear();
      trailGlowG.clear();
      if (distDash <= 8 || mt > 620) return;
      const nx = -dy / distDash;
      const ny = dx / distDash;
      const reach = easeOutExpo(Math.min(1, mt / dashDur));
      const a = mt < 280 ? 0.96 : Math.max(0, 0.96 * (1 - (mt - 280) / 340));

      // แถบเงาดำบางๆ ใต้เส้นตัดลม
      trailG.moveTo(p1.x, p1.y).lineTo(p1.x + dx * reach, p1.y + dy * reach);
      trailG.stroke({ width: 16 * a, color: hexToInt(VOID_BLACK), alpha: a * 0.62, cap: 'round' });

      const lanes = [
        { off: -10, hex: ICE_BLUE, w: 2.6 },
        { off: 0, hex: SILVER, w: 4.8 },
        { off: 10, hex: INDIGO, w: 2.6 },
      ];
      for (const tr of lanes) {
        const sx = p1.x + nx * tr.off;
        const sy = p1.y + ny * tr.off;
        trailGlowG.moveTo(sx, sy).lineTo(sx + dx * reach, sy + dy * reach);
        trailGlowG.stroke({ width: tr.w, color: hexToInt(tr.hex), alpha: a, cap: 'round' });
      }
    });

    // จังหวะ Iaijutsu คมที่ 1 (310ms): จันทร์เสี้ยวแกนดำขอบฟ้าไอซ์-เงินตวัดเฉือน
    const arc1 = new Sprite(getInkCrescentTexture(ICE_BLUE, SILVER, 178));
    arc1.anchor.set(0.5);
    arc1.position.set(hitPt.x, hitPt.y);
    arc1.width = 148;
    arc1.height = 148;
    arc1.rotation = rad - 1.12;
    arc1.blendMode = 'normal';
    fx.addSlash(arc1, slash1At, 480, 2.8);

    fx.addGlowBurst(hitPt.x, hitPt.y, ICE_BLUE, 18, 118, slash1At, 360, 0.78);
    fx.addShockwave(hitPt.x, hitPt.y, ICE_PALE, 10, 58, slash1At, 400, 0.84);
    fx.spawnParticles(hitPt.x, hitPt.y, 14, [SILVER, ICE_PALE, ICE_BLUE], {
      kind: 'spark',
      delayBase: slash1At,
      speedMin: 115,
      speedMax: 275,
    });

    // จังหวะ Iaijutsu คมที่ 2 (450ms — Impact): จันทร์เสี้ยวครามแกนดำตวัดสวน + รอยกรีดมิติปิดฉาก
    const arc2 = new Sprite(getInkCrescentTexture(INDIGO, ICE_PALE, 172));
    arc2.anchor.set(0.5);
    arc2.position.set(hitPt.x, hitPt.y);
    arc2.width = 136;
    arc2.height = 136;
    arc2.rotation = rad + 0.96;
    arc2.blendMode = 'normal';
    fx.addSlash(arc2, slash2At, 520, -2.9);

    const cutFinish = new Sprite(getInkSlashTexture(ICE_BLUE, SILVER));
    cutFinish.anchor.set(0.5);
    cutFinish.position.set(hitPt.x, hitPt.y);
    cutFinish.width = 162;
    cutFinish.height = 32;
    cutFinish.rotation = rad + 0.16;
    cutFinish.blendMode = 'normal';
    fx.addSlash(cutFinish, slash2At + 25, 480);

    fx.addGlowBurst(hitPt.x, hitPt.y, ICE_PALE, 24, 152, slash2At, 460, 0.88);
    fx.addShockwave(hitPt.x, hitPt.y, INDIGO, 12, 78, slash2At, 500, 0.9);
    fx.spawnParticles(hitPt.x, hitPt.y, 22, COLD_PALETTE, {
      kind: 'shard',
      speedMin: 95,
      speedMax: 265,
      delayBase: slash2At,
      sizeMin: 12,
      sizeMax: 24,
    });
    fx.spawnParticles(hitPt.x, hitPt.y, 24, [SILVER, ICE_PALE, ICE_BLUE, INDIGO], {
      kind: 'spark',
      speedMin: 130,
      speedMax: 325,
      delayBase: slash2At,
    });
  },

  // ==================== 2. ★ คมมีดเร้นเงา (Vanish Strike) — เป้าข้าวหลามตัด -> ร่างเงาตัดหลัง -> เก็บดาบ -> แผลมิติ 3 เส้น ====================
  vanish_strike(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(2120);
    const hitPt = hitPoints[0] || fxCenter;
    const dx = hitPt.x - fxOrigin.x;
    const dy = hitPt.y - fxOrigin.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const facingLeft = ux < 0;

    const lockStart = 200;
    const passStartAt = 420;
    const passEndAt = 660;
    const glintAt = 740;
    const burstAt = 800; // ตรง impactMs = 800ms

    // 0-240ms: สลายร่างเป็นหมอกครามดำตรงจุดเริ่มต้น
    fx.spawnParticles(fxOrigin.x, fxOrigin.y, 16, [VOID_BLACK, OBSIDIAN, DEEP_INDIGO], {
      kind: 'smoke',
      speedMin: 16,
      speedMax: 64,
      sizeMin: 44,
      sizeMax: 84,
      lifeMin: 560,
      lifeMax: 980,
    });
    fx.addShockwave(fxOrigin.x, fxOrigin.y, INDIGO, 46, 5, 0, 340, 0.88);

    // 420-660ms: ร่างเงาพุ่งตัดหลังแล้วหยุดยืนเก็บดาบที่ปลายทาง
    const startPass = { x: hitPt.x - ux * 74, y: hitPt.y - uy * 74 };
    const endPass = { x: hitPt.x + ux * 78, y: hitPt.y + uy * 78 };
    const phantom = createDashPhantomNode(ICE_PALE, INDIGO, 1.1, facingLeft);
    phantom.alpha = 0;

    // ประกายคลิกเก็บดาบคมกริบ (740ms)
    const sheathStar = new Sprite(getStarTexture(SILVER));
    sheathStar.anchor.set(0.5);
    sheathStar.position.set(endPass.x, endPass.y - 6);
    sheathStar.width = 68;
    sheathStar.height = 68;
    sheathStar.alpha = 0;
    sheathStar.blendMode = 'add';

    const voidLayerG = new Graphics();
    voidLayerG.blendMode = 'normal';
    const dynamicG = new Graphics();
    dynamicG.blendMode = 'add';
    fx.addChild(voidLayerG, dynamicG, phantom, sheathStar);

    const wireAngles = [0.68, -0.68, 0.04];

    fx.addUpdater((mt) => {
      voidLayerG.clear();
      dynamicG.clear();

      // 200-800ms: เป้าเล็งข้าวหลามตัดสีเงิน-ฟ้าไอซ์บีบล็อกกลางเป้าหมาย (สะอาด ไม่รกตา)
      if (mt >= lockStart && mt < burstAt) {
        const lp = Math.min(1, (mt - lockStart) / 240);
        const r = 56 - easeOutExpo(lp) * 24;
        const rot = (mt - lockStart) * 0.002;
        const alpha = Math.min(0.95, lp * 1.4);

        const pts = [];
        for (let i = 0; i < 4; i++) {
          const a = rot + (i * Math.PI) / 2;
          pts.push(hitPt.x + Math.cos(a) * r, hitPt.y + Math.sin(a) * r);
        }
        dynamicG.poly(pts).stroke({ width: 2.0, color: hexToInt(ICE_BLUE), alpha: alpha * 0.9 });

        // เข็มเล็ง 4 มุมบีบเข้าเป้า
        for (let i = 0; i < 4; i++) {
          const a = rot + (i * Math.PI) / 2;
          dynamicG
            .moveTo(hitPt.x + Math.cos(a) * (r + 12), hitPt.y + Math.sin(a) * (r + 12))
            .lineTo(hitPt.x + Math.cos(a) * (r - 5), hitPt.y + Math.sin(a) * (r - 5));
          dynamicG.stroke({ width: 2.2, color: 0xffffff, alpha });
        }
      }

      // 420-660ms: ร่างเงาพุ่งตัดผ่าน แล้วหยุดนิ่งรอคลิกเก็บดาบ
      if (mt >= passStartAt && mt <= burstAt + 220) {
        const moveP = easeOutExpo(Math.min(1, (mt - passStartAt) / (passEndAt - passStartAt)));
        const px = startPass.x + (endPass.x - startPass.x) * moveP;
        const py = startPass.y + (endPass.y - startPass.y) * moveP;
        phantom.position.set(px, py);
        phantom.alpha =
          mt < passStartAt + 55
            ? (mt - passStartAt) / 55
            : mt < burstAt + 40
              ? 0.96
              : Math.max(0, 0.96 * (1 - (mt - (burstAt + 40)) / 180));

        if (mt <= passEndAt + 120) {
          const tailFade = mt <= passEndAt ? 1 : Math.max(0, 1 - (mt - passEndAt) / 120);
          const tailP = Math.max(0, moveP - 0.72);
          const tx = startPass.x + (endPass.x - startPass.x) * tailP;
          const ty = startPass.y + (endPass.y - startPass.y) * tailP;
          voidLayerG.moveTo(tx, ty).lineTo(px, py);
          voidLayerG.stroke({ width: 18, color: hexToInt(VOID_BLACK), alpha: 0.72 * tailFade, cap: 'round' });
          dynamicG.moveTo(tx, ty).lineTo(px, py);
          dynamicG.stroke({ width: 10, color: hexToInt(INDIGO), alpha: 0.45 * tailFade, cap: 'round' });
          dynamicG.moveTo(tx, ty).lineTo(px, py);
          dynamicG.stroke({ width: 3.4, color: hexToInt(SILVER), alpha: 0.96 * tailFade, cap: 'round' });
        }
      } else {
        phantom.alpha = 0;
      }

      // 560-800ms: เส้นรอยคมมีดบางเฉียบ 3 เส้นขึงตึง + ม่านเงา Micro-Impact Frame กดฉากก่อนระเบิด
      if (mt >= 560 && mt < burstAt) {
        const tension = (mt - 560) / (burstAt - 560);
        if (mt >= 720) {
          const dimP = (mt - 720) / 80;
          voidLayerG.circle(hitPt.x, hitPt.y, 118).fill({ color: hexToInt(VOID_BLACK), alpha: dimP * 0.45 });
        }

        const halfL = 56 + tension * 22;
        for (let i = 0; i < wireAngles.length; i++) {
          const a = wireAngles[i];
          dynamicG
            .moveTo(hitPt.x - Math.cos(a) * halfL, hitPt.y - Math.sin(a) * halfL)
            .lineTo(hitPt.x + Math.cos(a) * halfL, hitPt.y + Math.sin(a) * halfL);
          dynamicG.stroke({
            width: 1.4 + tension * 1.8,
            color: i === 2 ? 0xffffff : hexToInt(ICE_PALE),
            alpha: 0.5 + tension * 0.5,
            cap: 'round',
          });
        }
      }

      // 740-870ms: แสงแวบคลิกเก็บดาบสีเงินคมกริบ
      if (mt >= glintAt && mt <= glintAt + 130) {
        const gp = (mt - glintAt) / 130;
        const flare = Math.sin(gp * Math.PI);
        sheathStar.alpha = flare;
        sheathStar.scale.set(0.4 + flare * 1.05);
        sheathStar.rotation = gp * 2.0;
      } else {
        sheathStar.alpha = 0;
      }
    });

    // 800ms (ระเบิดพร้อมกัน!): แผลมิติแกนดำ 3 เส้นขอบฟ้าไอซ์-เงิน-ครามฉีกแยกออก
    const cutSpecs = [
      { ang: 0.68, w: 168, h: 38, edge: ICE_BLUE, rim: SILVER, delay: burstAt },
      { ang: -0.68, w: 168, h: 38, edge: INDIGO, rim: ICE_PALE, delay: burstAt + 18 },
      { ang: 0.04, w: 186, h: 32, edge: VIOLET, rim: SILVER, delay: burstAt + 34 },
    ];
    for (const cs of cutSpecs) {
      const sp = new Sprite(getInkSlashTexture(cs.edge, cs.rim));
      sp.anchor.set(0.5);
      sp.position.set(hitPt.x, hitPt.y);
      sp.width = cs.w;
      sp.height = cs.h;
      sp.rotation = cs.ang;
      sp.blendMode = 'normal';
      fx.addSlash(sp, cs.delay, 620);
    }

    fx.addGlowBurst(hitPt.x, hitPt.y, ICE_PALE, 28, 178, burstAt, 520, 0.92);
    fx.addGlowBurst(hitPt.x, hitPt.y, INDIGO, 22, 154, burstAt + 25, 540, 0.82);
    fx.addShockwave(hitPt.x, hitPt.y, SILVER, 12, 92, burstAt, 580, 0.94);
    fx.addShockwave(hitPt.x, hitPt.y, ICE_BLUE, 10, 72, burstAt + 55, 540, 0.86);
    fx.spawnParticles(hitPt.x, hitPt.y, 28, COLD_PALETTE, {
      kind: 'shard',
      delayBase: burstAt,
      speedMin: 95,
      speedMax: 280,
      sizeMin: 14,
      sizeMax: 26,
    });
    fx.spawnParticles(hitPt.x, hitPt.y, 26, [SILVER, ICE_PALE, ICE_BLUE, INDIGO], {
      kind: 'spark',
      delayBase: burstAt,
      speedMin: 130,
      speedMax: 330,
    });
  },

  // ==================== 3. ★ เงาเลือนหลบหลีก (Shadow Evasion) — กระจกหกเหลี่ยมแตกออกเป็น 6 แผ่นจริง ====================
  shadow_evasion(fx, { fxOrigin, fxDest }) {
    fx.setDuration(1860);
    const shatterAt = 240; // ตรง impactMs = 260ms
    const facingLeft = fxDest.x < fxOrigin.x;

    const decoyWrap = new Container();
    decoyWrap.position.set(fxOrigin.x, fxOrigin.y);
    const decoySilhouette = createDashPhantomNode(ICE_PALE, INDIGO, 1.0, facingLeft);

    // สร้างกระจกหกเหลี่ยมจากชิ้นสามเหลี่ยม 6 แผ่นที่ประกบกัน -> พอถึง 240ms ดีดแตกหมุนปลิวแยกออกจากกันจริง!
    const hexR = 44;
    const mirrorWedges = [];
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const a1 = ((i + 1) / 6) * Math.PI * 2 - Math.PI / 6;
      const aMid = (a0 + a1) / 2;
      const pts = [
        0, 0,
        Math.cos(a0) * hexR, Math.sin(a0) * hexR,
        Math.cos(a1) * hexR, Math.sin(a1) * hexR,
      ];
      const wedge = createMirrorShardGraphic(
        pts,
        i % 2 === 0 ? OBSIDIAN : SLATE_DARK,
        ICE_PALE,
        i % 2 === 0 ? ICE_BLUE : INDIGO
      );
      decoyWrap.addChild(wedge);
      mirrorWedges.push({
        node: wedge,
        dirX: Math.cos(aMid),
        dirY: Math.sin(aMid),
        speed: rand(76, 128),
        spin: (i % 2 === 0 ? 1 : -1) * rand(3.2, 5.8),
        driftY: rand(-18, 22),
      });
    }

    const crackG = new Graphics();
    crackG.blendMode = 'add';
    decoyWrap.addChild(decoySilhouette, crackG);

    const dashVoidG = new Graphics();
    dashVoidG.blendMode = 'normal';
    const dashGlowG = new Graphics();
    dashGlowG.blendMode = 'add';
    fx.addChild(dashVoidG, dashGlowG, decoyWrap);

    const destSigil = fx.addSigil(
      'maple',
      fxDest.x,
      fxDest.y,
      42,
      { primaryHex: ICE_PALE, secondaryHex: INDIGO, tertiaryHex: ICE_BLUE, outerSpeed: 1.15, midSpeed: -1.55 },
      1680
    );
    destSigil.container.visible = false;

    fx.addUpdater((mt) => {
      crackG.clear();
      dashVoidG.clear();
      dashGlowG.clear();

      if (mt < shatterAt) {
        // 0-240ms: 6 แผ่นประกบกันเป็นหกเหลี่ยม รับแรงกระแทกและรอยร้าวสีขาวลามจากกลางออก 6 แฉก
        const p = mt / shatterAt;
        const vib = p > 0.3 ? (Math.random() - 0.5) * 4.8 * p : 0;
        decoyWrap.alpha = Math.min(1, mt / 50);
        decoyWrap.position.set(fxOrigin.x + vib, fxOrigin.y + vib * 0.7);
        decoyWrap.scale.set(0.88 + easeOutExpo(Math.min(1, p / 0.4)) * 0.14);
        decoySilhouette.alpha = 0.85;

        for (const w of mirrorWedges) {
          w.node.position.set(0, 0);
          w.node.rotation = 0;
          w.node.alpha = 0.86;
        }

        const crackLen = hexR * easeOutCubic(p);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
          const midR = crackLen * 0.52;
          const mx = Math.cos(a + 0.1) * midR;
          const my = Math.sin(a + 0.1) * midR;
          const ex = Math.cos(a) * crackLen;
          const ey = Math.sin(a) * crackLen;
          crackG.moveTo(0, 0).lineTo(mx, my).lineTo(ex, ey);
          crackG.stroke({ width: 1.8 + p * 1.4, color: 0xffffff, alpha: 0.96 });
        }
      } else {
        // 240-1100ms: แผ่นกระจกทั้ง 6 ชิ้นดีดแตกหมุนปลิวแยกออกจากกันจริง!
        const st = mt - shatterAt;
        const shatterDur = 860;
        decoyWrap.position.set(fxOrigin.x, fxOrigin.y);
        decoyWrap.scale.set(1);
        decoySilhouette.alpha = Math.max(0, 0.75 * (1 - st / 140));

        if (st <= shatterDur) {
          const sp = st / shatterDur;
          const travel = easeOutCubic(sp);
          const fade = Math.pow(1 - sp, 1.35);
          for (const w of mirrorWedges) {
            w.node.position.set(
              w.dirX * w.speed * travel,
              w.dirY * w.speed * travel + w.driftY * sp
            );
            w.node.rotation = (st / 1000) * w.spin;
            w.node.scale.set(1 - sp * 0.35);
            w.node.alpha = fade * 0.92;
          }
        } else {
          for (const w of mirrorWedges) w.node.alpha = 0;
        }
      }

      // 240-720ms: เส้นเงาออบซิเดียน-ไอซ์ดีดตัวถอยหลังไปที่ fxDest
      if (mt >= shatterAt && mt <= shatterAt + 500) {
        const lt = mt - shatterAt;
        const reach = easeOutExpo(Math.min(1, lt / 180));
        const fade = lt < 200 ? 0.94 : Math.max(0, 0.94 * (1 - (lt - 200) / 300));
        if (Math.hypot(fxDest.x - fxOrigin.x, fxDest.y - fxOrigin.y) > 6 && fade > 0.01) {
          const curX = fxOrigin.x + (fxDest.x - fxOrigin.x) * reach;
          const curY = fxOrigin.y + (fxDest.y - fxOrigin.y) * reach;
          dashVoidG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(curX, curY);
          dashVoidG.stroke({ width: 15, color: hexToInt(VOID_BLACK), alpha: fade * 0.65, cap: 'round' });
          dashGlowG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(curX, curY);
          dashGlowG.stroke({ width: 8, color: hexToInt(INDIGO), alpha: fade * 0.55, cap: 'round' });
          dashGlowG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(curX, curY);
          dashGlowG.stroke({ width: 3.0, color: hexToInt(SILVER), alpha: fade, cap: 'round' });
        }
      }

      if (mt >= shatterAt + 120) {
        destSigil.container.visible = true;
      }
    });

    fx.addGlowBurst(fxOrigin.x, fxOrigin.y, ICE_PALE, 20, 128, shatterAt, 420, 0.85);
    fx.addShockwave(fxOrigin.x, fxOrigin.y, SILVER, 10, 74, shatterAt, 520, 0.9);
    fx.spawnParticles(fxOrigin.x, fxOrigin.y, 26, COLD_PALETTE, {
      kind: 'shard',
      speedMin: 55,
      speedMax: 205,
      drag: 0.955,
      delayBase: shatterAt,
      lifeMin: 680,
      lifeMax: 1250,
      sizeMin: 12,
      sizeMax: 24,
    });
    fx.spawnParticles(fxOrigin.x, fxOrigin.y, 10, [OBSIDIAN, DEEP_INDIGO], {
      kind: 'smoke',
      delayBase: shatterAt,
      speedMin: 18,
      speedMax: 68,
      sizeMin: 40,
      sizeMax: 78,
    });

    fx.addShockwave(fxDest.x, fxDest.y, ICE_PALE, 10, 62, shatterAt + 140, 580, 0.88);
    fx.spawnParticles(fxDest.x, fxDest.y, 18, [SILVER, ICE_PALE, INDIGO], {
      kind: 'star',
      delayBase: shatterAt + 140,
    });
  },

  // ==================== 4. ★ ย่างก้าวพริบตา (Blink Step) — รอยกรีดมิติแนวตั้งสีดำฉีกเปิด & ดีดปิดฉับไว ====================
  blink_step(fx, { fxOrigin, fxDest }) {
    fx.setDuration(1860);
    const arriveAt = 340; // ตรง impactMs = 360ms

    fx.addSigil(
      'maple',
      fxOrigin.x,
      fxOrigin.y,
      40,
      { primaryHex: INDIGO, secondaryHex: ICE_BLUE, tertiaryHex: ICE_PALE, outerSpeed: 1.6, midSpeed: -2.2 },
      860
    );

    const destSigil = fx.addSigil(
      'maple',
      fxDest.x,
      fxDest.y,
      46,
      { primaryHex: ICE_PALE, secondaryHex: ICE_BLUE, tertiaryHex: INDIGO, outerSpeed: -1.8, midSpeed: 2.4 },
      1660
    );
    destSigil.container.visible = false;

    // รอยกรีดมิติแนวตั้งสีดำสนิทขอบฟ้าไอซ์ (ต้นทาง & ปลายทาง)
    const originTear = new Sprite(getVerticalVoidTearTexture(INDIGO, ICE_BLUE));
    originTear.anchor.set(0.5);
    originTear.position.set(fxOrigin.x, fxOrigin.y);
    originTear.width = 1;
    originTear.height = 1;
    originTear.alpha = 0;
    originTear.blendMode = 'normal';

    const destTear = new Sprite(getVerticalVoidTearTexture(ICE_BLUE, INDIGO));
    destTear.anchor.set(0.5);
    destTear.position.set(fxDest.x, fxDest.y);
    destTear.width = 1;
    destTear.height = 1;
    destTear.alpha = 0;
    destTear.blendMode = 'normal';

    const pullShards = Array.from({ length: 12 }).map((_, i) => {
      const sp = new Sprite(getShardTexture(COLD_PALETTE[i % COLD_PALETTE.length], SILVER));
      sp.anchor.set(0.5);
      const sz = rand(11, 20);
      sp.width = sz * 1.15;
      sp.height = sz * 0.7;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return {
        node: sp,
        ang: (i / 12) * Math.PI * 2 + rand(-0.2, 0.2),
        dist0: rand(44, 72),
      };
    });

    const flashVoidG = new Graphics();
    flashVoidG.blendMode = 'normal';
    const flashGlowG = new Graphics();
    flashGlowG.blendMode = 'add';
    fx.addChild(flashVoidG, flashGlowG, originTear, destTear);

    fx.addUpdater((mt) => {
      flashVoidG.clear();
      flashGlowG.clear();

      // รอยกรีดต้นทาง: ฉีกเปิดเร็ว (0-120ms) -> ค้างดูดร่าง -> ดีดปิดคมกริบ (260-480ms)
      if (mt <= 500) {
        let sx = 1;
        let sy = 1;
        let a = 1;
        if (mt < 120) {
          const p = easeOutExpo(mt / 120);
          sx = 0.12 + p * 0.88;
          sy = 0.25 + p * 0.75;
        } else if (mt > 260) {
          const cp = (mt - 260) / 240;
          sx = Math.max(0.02, 1 - easeInOutCubic(cp) * 0.98);
          sy = 1 + cp * 0.14;
          a = 1 - cp;
        }
        originTear.width = 74 * sx;
        originTear.height = 132 * sy;
        originTear.alpha = a;
      } else {
        originTear.alpha = 0;
      }

      // ดูดเศษกระจกเข้ารอยกรีดต้นทาง (0-240ms)
      for (const ps of pullShards) {
        if (mt < 250) {
          const p = easeInOutCubic(mt / 250);
          const r = ps.dist0 * (1 - p);
          ps.node.position.set(
            fxOrigin.x + Math.cos(ps.ang + p * 1.8) * r,
            fxOrigin.y + Math.sin(ps.ang + p * 1.8) * r
          );
          ps.node.rotation = ps.ang + p * 4.5;
          ps.node.alpha = Math.sin(p * Math.PI) * 0.95;
        } else {
          ps.node.alpha = 0;
        }
      }

      // แฟลชกรีดมิติ 3 ชั้นพุ่งเชื่อมจากต้นทาง -> ปลายทาง (210-600ms)
      if (mt >= 210 && mt <= 600) {
        const lt = mt - 210;
        const reach = easeOutExpo(Math.min(1, lt / 120));
        const a = lt < 160 ? 1 : Math.max(0, 1 - (lt - 160) / 230);
        const curX = fxOrigin.x + (fxDest.x - fxOrigin.x) * reach;
        const curY = fxOrigin.y + (fxDest.y - fxOrigin.y) * reach;

        flashVoidG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(curX, curY);
        flashVoidG.stroke({ width: 18, color: hexToInt(VOID_BLACK), alpha: a * 0.68, cap: 'round' });
        flashGlowG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(curX, curY);
        flashGlowG.stroke({ width: 11, color: hexToInt(INDIGO), alpha: a * 0.6, cap: 'round' });
        flashGlowG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(curX, curY);
        flashGlowG.stroke({ width: 4.5, color: hexToInt(ICE_PALE), alpha: a * 0.94, cap: 'round' });
        flashGlowG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(curX, curY);
        flashGlowG.stroke({ width: 1.8, color: 0xffffff, alpha: a, cap: 'round' });
      }

      // รอยกรีดปลายทาง: ฉีกเปิดที่ 340ms -> ดีดปิดฉับไวที่ 760-1140ms
      if (mt >= arriveAt && mt <= 1160) {
        destSigil.container.visible = true;
        const lt = mt - arriveAt;
        let sx = 1;
        let sy = 1;
        let a = 1;
        if (lt < 110) {
          const p = easeOutExpo(lt / 110);
          sx = 0.15 + p * 0.95;
          sy = 0.25 + p * 0.85;
        } else if (lt > 420) {
          const cp = (lt - 420) / 400;
          sx = Math.max(0.02, 1.1 * (1 - easeInOutCubic(cp) * 0.98));
          sy = 1.1 + cp * 0.14;
          a = 1 - cp;
        } else {
          sx = 1.1;
          sy = 1.1;
        }
        destTear.width = 86 * sx;
        destTear.height = 152 * sy;
        destTear.alpha = a;
      } else {
        destTear.alpha = 0;
      }
    });

    fx.addShockwave(fxOrigin.x, fxOrigin.y, INDIGO, 48, 6, 20, 340, 0.88);
    fx.addGlowBurst(fxDest.x, fxDest.y, ICE_PALE, 24, 148, arriveAt, 480, 0.9);
    fx.addShockwave(fxDest.x, fxDest.y, SILVER, 10, 86, arriveAt, 660, 0.94);
    fx.addShockwave(fxDest.x, fxDest.y, ICE_BLUE, 6, 66, arriveAt + 70, 580, 0.86);
    fx.spawnParticles(fxDest.x, fxDest.y, 28, COLD_PALETTE, {
      kind: 'shard',
      delayBase: arriveAt,
      speedMin: 72,
      speedMax: 240,
      sizeMin: 12,
      sizeMax: 24,
    });
    fx.spawnParticles(fxDest.x, fxDest.y, 18, [SILVER, ICE_PALE, ICE_BLUE], {
      kind: 'star',
      delayBase: arriveAt + 20,
      sizeMin: 12,
      sizeMax: 24,
    });
  },

  // ==================== 5. ★ BURST 3 องก์: คราสเงาสะบั้นชีพ (Phantom Eclipse — ดำ · เงิน · ฟ้าไอซ์ · ม่วงคราม) ====================
  // องก์ 1 (0-550ms): ม่านคราสราตรี + ดวงจันทร์คราสโคโรนาเงิน-ฟ้ากางคลุม 5×5 + ร่างเงา 4 มุม
  // องก์ 2 (550-1350ms): ร่างเงา 4 มุมวาร์ปเฉือนสลับทิศ 6 จังหวะ ทิ้งเส้นคมมีดสีเงิน-ฟ้าไอซ์ขึงเต็มวง
  // Impact Frame (1380-1550ms): ม่านเงากดมืดลงชั่วขณะ รอยร้าวขาวลามทั่วคราส + เส้นคมมีดวาบเงินจัด + แสงคลิกเก็บดาบ (1470ms)
  // องก์ 3 (1550-3050ms): จันทร์เสี้ยวแกนดำยักษ์คู่ + รอยผ่ามิติเต็มวง 5×5 -> ดวงจันทร์คราสแตกออกเป็นกระจกเงาสีดำ-คราม 18 แผ่นจริง!
  phantom_eclipse(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(3050);
    const climaxAt = 1550; // ตรง impactMs = 1560ms

    // องก์ 1: ม่านคราสอวกาศมืดลึก (normal blend) รองพื้น 5×5 ให้สีเงิน-ฟ้าไอซ์คมกริบ
    const eclipseBackdrop = new Sprite(getColdEclipseBackdropTexture());
    eclipseBackdrop.anchor.set(0.5);
    eclipseBackdrop.position.set(fxCenter.x, fxCenter.y);
    eclipseBackdrop.width = areaR * 2.7;
    eclipseBackdrop.height = areaR * 2.7;
    eclipseBackdrop.alpha = 0;
    eclipseBackdrop.blendMode = 'normal';
    fx.addChild(eclipseBackdrop);

    fx.addSigil(
      'maple',
      fxCenter.x,
      fxCenter.y,
      areaR * 1.06,
      {
        primaryHex: ICE_BLUE,
        secondaryHex: INDIGO,
        tertiaryHex: ICE_PALE,
        intense: true,
        outerSpeed: 0.52,
        midSpeed: -0.88,
      },
      2880
    );

    // ดวงจันทร์คราสโคโรนาเย็นเยือก (ขยายในองก์ 1 -> ร้าวเกร็งใน Impact Frame -> แตกเป็นกระจก 18 แผ่นที่ 1550ms)
    const eclipseWrap = new Container();
    eclipseWrap.position.set(fxCenter.x, fxCenter.y);
    const moonSprite = new Sprite(getEclipseCoronaTexture());
    moonSprite.anchor.set(0.5);
    moonSprite.width = areaR * 1.9;
    moonSprite.height = areaR * 1.9;
    moonSprite.blendMode = 'normal';

    const eclipseCrackG = new Graphics();
    eclipseCrackG.blendMode = 'add';
    eclipseWrap.addChild(moonSprite, eclipseCrackG);
    fx.addChild(eclipseWrap);

    // แผ่นกระจกคราส 18 แผ่นที่จะแตกหมุนปลิวออกจริงตอน 1550ms
    const eclipseGlassPlates = Array.from({ length: 18 }).map((_, i) => {
      const a = (i / 18) * Math.PI * 2 + rand(-0.12, 0.12);
      const r0 = rand(14, areaR * 0.56);
      const sz = rand(18, 34);
      const pts = [
        -sz * 0.6, -sz * 0.35,
        sz * 0.55, -sz * 0.45,
        sz * 0.65, sz * 0.25,
        -sz * 0.2, sz * 0.55,
      ];
      const plate = createMirrorShardGraphic(
        pts,
        i % 3 === 0 ? VOID_BLACK : OBSIDIAN,
        i % 2 === 0 ? SILVER : ICE_PALE,
        i % 2 === 0 ? ICE_BLUE : INDIGO
      );
      plate.position.set(fxCenter.x + Math.cos(a) * r0, fxCenter.y + Math.sin(a) * r0);
      plate.alpha = 0;
      fx.addChild(plate);

      return {
        node: plate,
        x0: fxCenter.x + Math.cos(a) * r0,
        y0: fxCenter.y + Math.sin(a) * r0,
        dirX: Math.cos(a),
        dirY: Math.sin(a),
        dist: rand(areaR * 0.55, areaR * 1.38),
        rot0: rand(0, Math.PI * 2),
        spin: (i % 2 === 0 ? 1 : -1) * rand(2.8, 6.2),
        life: rand(880, 1340),
      };
    });

    // ร่างเงา 4 มุมล้อมกรอบ 5×5 โผล่ขึ้นในองก์ 1 แล้วพุ่งวาร์ปเฉือนในองก์ 2
    const cornerRadius = areaR * 0.9;
    const cornerPhantoms = [
      { ang: -Math.PI * 0.75, appearAt: 130, dashAt: 550 },
      { ang: -Math.PI * 0.25, appearAt: 200, dashAt: 680 },
      { ang: Math.PI * 0.25, appearAt: 270, dashAt: 810 },
      { ang: Math.PI * 0.75, appearAt: 340, dashAt: 940 },
    ].map((c, idx) => {
      const px = fxCenter.x + Math.cos(c.ang) * cornerRadius;
      const py = fxCenter.y + Math.sin(c.ang) * cornerRadius;
      const node = createDashPhantomNode(
        idx % 2 === 0 ? ICE_BLUE : INDIGO,
        VIOLET,
        1.02,
        Math.cos(c.ang) > 0
      );
      node.position.set(px, py);
      node.alpha = 0;
      fx.addChild(node);
      fx.addShockwave(px, py, ICE_BLUE, 6, 36, c.appearAt, 340, 0.78);
      return { node, appearAt: c.appearAt, dashAt: c.dashAt };
    });

    // องก์ 2: คอมโบวาร์ปเฉือนสลับมุม 6 จังหวะ (550 / 680 / 810 / 940 / 1070 / 1200ms)
    const chordSpecs = [
      { a1: -Math.PI * 0.82, a2: Math.PI * 0.14, startAt: 550, hex: ICE_BLUE },
      { a1: Math.PI * 0.14, a2: -Math.PI * 0.22, startAt: 680, hex: ICE_PALE },
      { a1: -Math.PI * 0.22, a2: Math.PI * 0.76, startAt: 810, hex: INDIGO },
      { a1: Math.PI * 0.76, a2: -Math.PI * 0.56, startAt: 940, hex: ICE_BLUE },
      { a1: -Math.PI * 0.56, a2: Math.PI * 0.44, startAt: 1070, hex: VIOLET },
      { a1: Math.PI * 0.44, a2: -Math.PI * 0.94, startAt: 1200, hex: SILVER },
    ].map((ch) => {
      const rEdge = areaR * 1.02;
      const pStart = { x: fxCenter.x + Math.cos(ch.a1) * rEdge, y: fxCenter.y + Math.sin(ch.a1) * rEdge };
      const pEnd = { x: fxCenter.x + Math.cos(ch.a2) * rEdge, y: fxCenter.y + Math.sin(ch.a2) * rEdge };
      const mid = { x: (pStart.x + pEnd.x) / 2, y: (pStart.y + pEnd.y) / 2 };
      const rad = Math.atan2(pEnd.y - pStart.y, pEnd.x - pStart.x);

      const miniCut = new Sprite(getInkSlashTexture(ch.hex, SILVER));
      miniCut.anchor.set(0.5);
      miniCut.position.set(mid.x, mid.y);
      miniCut.rotation = rad;
      miniCut.width = areaR * 1.98;
      miniCut.height = 24;
      miniCut.blendMode = 'normal';
      fx.addSlash(miniCut, ch.startAt + 30, 340);

      fx.spawnParticles(mid.x, mid.y, 8, [ch.hex, SILVER], {
        kind: 'spark',
        delayBase: ch.startAt + 30,
        speedMin: 95,
        speedMax: 235,
        sizeMin: 11,
        sizeMax: 20,
      });

      return { ...ch, pStart, pEnd, glideDur: 110, facingLeft: pEnd.x < pStart.x };
    });

    const dashPhantom = createDashPhantomNode(SILVER, ICE_BLUE, 1.14, false);
    dashPhantom.alpha = 0;

    // ม่านกดความมืดเฉพาะเสี้ยววินาที Impact Frame (1440-1550ms)
    const impactVeilG = new Graphics();
    impactVeilG.blendMode = 'normal';

    const slashWireG = new Graphics();
    slashWireG.blendMode = 'add';

    // ประกายเก็บดาบกลางวงตอนจังหวะ Impact Frame (1470ms)
    const centerGlint = new Sprite(getStarTexture(SILVER));
    centerGlint.anchor.set(0.5);
    centerGlint.position.set(fxCenter.x, fxCenter.y);
    centerGlint.width = 112;
    centerGlint.height = 112;
    centerGlint.alpha = 0;
    centerGlint.blendMode = 'add';

    fx.addChild(impactVeilG, slashWireG, dashPhantom, centerGlint);

    fx.addUpdater((mt) => {
      eclipseCrackG.clear();
      impactVeilG.clear();
      slashWireG.clear();

      // 1. ม่านคราสราตรีรองหลัง
      const bgFade = mt < 220 ? mt / 220 : mt < 2450 ? 1 : Math.max(0, 1 - (mt - 2450) / 560);
      eclipseBackdrop.alpha = bgFade * 0.88;
      eclipseBackdrop.rotation = (mt / 1000) * 0.14;

      // 2. ดวงจันทร์คราสโคโรนา + รอยร้าวช่วงเกร็งพลังก่อนแตก (1350-1550ms)
      if (mt < climaxAt + 90) {
        const openP = easeOutExpo(Math.min(1, mt / 500));
        const tenseP = mt >= 1350 && mt < climaxAt ? (mt - 1350) / (climaxAt - 1350) : 0;
        const shatterFade = mt >= climaxAt ? Math.max(0, 1 - (mt - climaxAt) / 90) : 1;
        const sc = (0.16 + openP * 0.84) * (1 - tenseP * 0.08) * (1 + (1 - shatterFade) * 0.18);
        eclipseWrap.scale.set(sc);
        eclipseWrap.rotation = -(mt / 1000) * 0.28;
        moonSprite.alpha = shatterFade * 0.96;

        if (tenseP > 0.12) {
          const rCrack = areaR * 0.86 * tenseP;
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + 0.25;
            const midR = rCrack * 0.52;
            eclipseCrackG
              .moveTo(0, 0)
              .lineTo(Math.cos(a + 0.14) * midR, Math.sin(a + 0.14) * midR)
              .lineTo(Math.cos(a) * rCrack, Math.sin(a) * rCrack);
            eclipseCrackG.stroke({ width: 2.2 + tenseP * 1.4, color: 0xffffff, alpha: tenseP * shatterFade });
          }
        }
      } else {
        moonSprite.alpha = 0;
      }

      // 3. ร่างเงา 4 มุม (โผล่ในองก์ 1 -> หายวาร์ปไปร่วมเฉือนเมื่อถึงจังหวะ dashAt ของตัวเอง)
      for (const cp of cornerPhantoms) {
        if (mt < cp.appearAt || mt > cp.dashAt + 90) {
          cp.node.alpha = 0;
        } else if (mt < cp.dashAt) {
          cp.node.alpha = Math.min(0.88, ((mt - cp.appearAt) / 110) * 0.88);
        } else {
          cp.node.alpha = Math.max(0, 0.88 * (1 - (mt - cp.dashAt) / 90));
        }
      }

      // 4. Impact Frame (1420-1550ms): กดฉากมืดลงชั่วขณะเพื่อให้เส้นฟันสีเงินและแสงเก็บดาบวาบคมที่สุด
      if (mt >= 1420 && mt < climaxAt) {
        const ip = (mt - 1420) / (climaxAt - 1420);
        impactVeilG.circle(fxCenter.x, fxCenter.y, areaR * 1.25).fill({
          color: hexToInt(VOID_BLACK),
          alpha: Math.sin(ip * Math.PI * 0.85) * 0.56,
        });
      }

      // 5. องก์ 2: คอมโบวาร์ปเฉือน 6 จังหวะ + เส้นคมมีดค้างกลางอากาศจนถึงวินาทีระเบิด
      let activeGlide = false;
      for (const ch of chordSpecs) {
        if (mt < ch.startAt) continue;

        const lt = mt - ch.startAt;
        if (lt <= ch.glideDur) {
          activeGlide = true;
          const u = easeOutExpo(lt / ch.glideDur);
          const curX = ch.pStart.x + (ch.pEnd.x - ch.pStart.x) * u;
          const curY = ch.pStart.y + (ch.pEnd.y - ch.pStart.y) * u;
          dashPhantom.alpha = 0.96;
          dashPhantom.scale.x = ch.facingLeft ? -1.14 : 1.14;
          dashPhantom.position.set(curX, curY);

          slashWireG.moveTo(ch.pStart.x, ch.pStart.y).lineTo(curX, curY);
          slashWireG.stroke({ width: 9, color: hexToInt(ch.hex), alpha: 0.56, cap: 'round' });
          slashWireG.moveTo(ch.pStart.x, ch.pStart.y).lineTo(curX, curY);
          slashWireG.stroke({ width: 3.0, color: 0xffffff, alpha: 0.98, cap: 'round' });
        } else if (mt < climaxAt + 220) {
          const isPause = mt >= 1350 && mt < climaxAt;
          const postFade = mt >= climaxAt ? Math.max(0, 1 - (mt - climaxAt) / 220) : 1;
          const glowW = isPause ? 5.6 : 2.4;
          const alpha = (isPause ? 0.96 : 0.64) * postFade;

          slashWireG.moveTo(ch.pStart.x, ch.pStart.y).lineTo(ch.pEnd.x, ch.pEnd.y);
          slashWireG.stroke({ width: glowW * 1.9, color: hexToInt(ch.hex), alpha: alpha * 0.45, cap: 'round' });
          slashWireG.moveTo(ch.pStart.x, ch.pStart.y).lineTo(ch.pEnd.x, ch.pEnd.y);
          slashWireG.stroke({ width: glowW * 0.72, color: 0xffffff, alpha, cap: 'round' });
        }
      }
      if (!activeGlide) {
        dashPhantom.alpha = 0;
      }

      // 6. แสงแวบคลิกเก็บดาบกลางวง (1465-1610ms)
      if (mt >= 1465 && mt <= 1610) {
        const gp = (mt - 1465) / 145;
        const flare = Math.sin(gp * Math.PI);
        centerGlint.alpha = flare;
        centerGlint.scale.set(0.45 + flare * 1.45);
        centerGlint.rotation = gp * 2.4;
      } else {
        centerGlint.alpha = 0;
      }

      // 7. องก์ 3 (1550ms+): แผ่นกระจกคราส 18 แผ่นแตกหมุนปลิวกระจายออกนอกวง
      if (mt >= climaxAt) {
        const st = mt - climaxAt;
        for (const pl of eclipseGlassPlates) {
          if (st > pl.life) {
            pl.node.alpha = 0;
            continue;
          }
          const p = st / pl.life;
          const travel = easeOutCubic(p);
          pl.node.position.set(
            pl.x0 + pl.dirX * pl.dist * travel,
            pl.y0 + pl.dirY * pl.dist * travel
          );
          pl.node.rotation = pl.rot0 + (st / 1000) * pl.spin;
          pl.node.scale.set(1 - p * 0.4);
          pl.node.alpha = Math.pow(1 - p, 1.25) * 0.94;
        }
      }
    });

    // องก์ 3 (1550ms ไคลแมกซ์): จันทร์เสี้ยวแกนดำยักษ์คู่ + รอยผ่ามิติสีดำ-เงินเต็มพื้นที่ 5×5
    const giantCrescent1 = new Sprite(getInkCrescentTexture(ICE_BLUE, SILVER, 220));
    giantCrescent1.anchor.set(0.5);
    giantCrescent1.position.set(fxCenter.x, fxCenter.y);
    giantCrescent1.width = areaR * 2.65;
    giantCrescent1.height = areaR * 2.65;
    giantCrescent1.rotation = -0.95;
    giantCrescent1.blendMode = 'normal';
    fx.addSlash(giantCrescent1, climaxAt, 820, 3.0);

    const giantCrescent2 = new Sprite(getInkCrescentTexture(INDIGO, ICE_PALE, 200));
    giantCrescent2.anchor.set(0.5);
    giantCrescent2.position.set(fxCenter.x, fxCenter.y);
    giantCrescent2.width = areaR * 2.35;
    giantCrescent2.height = areaR * 2.35;
    giantCrescent2.rotation = 2.15;
    giantCrescent2.blendMode = 'normal';
    fx.addSlash(giantCrescent2, climaxAt + 30, 780, -2.7);

    const finalCleave = new Sprite(getInkSlashTexture(ICE_BLUE, SILVER));
    finalCleave.anchor.set(0.5);
    finalCleave.position.set(fxCenter.x, fxCenter.y);
    finalCleave.width = areaR * 2.95;
    finalCleave.height = 62;
    finalCleave.rotation = -0.3;
    finalCleave.blendMode = 'normal';
    fx.addSlash(finalCleave, climaxAt + 12, 760);

    // รอยเฉือนเสริมบนเป้าหมายทุกตัวในวง
    for (const pt of hitPoints) {
      if (Math.hypot(pt.x - fxCenter.x, pt.y - fxCenter.y) < 12) continue;
      const hitCut = new Sprite(getInkSlashTexture(INDIGO, SILVER));
      hitCut.anchor.set(0.5);
      hitCut.position.set(pt.x, pt.y);
      hitCut.width = 112;
      hitCut.height = 24;
      hitCut.rotation = rand(-0.9, 0.9);
      hitCut.blendMode = 'normal';
      fx.addSlash(hitCut, climaxAt + 25, 480);

      fx.addGlowBurst(pt.x, pt.y, ICE_BLUE, 20, 118, climaxAt + 25, 460, 0.85);
      fx.addShockwave(pt.x, pt.y, ICE_PALE, 8, 56, climaxAt + 25, 480, 0.84);
    }

    fx.addGlowBurst(fxCenter.x, fxCenter.y, SILVER, 48, areaR * 2.35, climaxAt, 660, 0.9);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, INDIGO, 40, areaR * 2.25, climaxAt + 35, 820, 0.78);
    fx.addShockwave(fxCenter.x, fxCenter.y, SILVER, 22, areaR * 1.24, climaxAt, 1020, 0.95);
    fx.addShockwave(fxCenter.x, fxCenter.y, ICE_BLUE, 18, areaR * 1.36, climaxAt + 100, 1000, 0.9);
    fx.addShockwave(fxCenter.x, fxCenter.y, INDIGO, 14, areaR * 1.48, climaxAt + 200, 960, 0.84);

    // เศษกระจกน้ำแข็ง-คราม-เงินกระจายเต็ม 5×5
    fx.spawnParticles(fxCenter.x, fxCenter.y, 46, COLD_PALETTE, {
      kind: 'shard',
      speedMin: 95,
      speedMax: 330,
      drag: 0.955,
      delayBase: climaxAt,
      lifeMin: 820,
      lifeMax: 1420,
      spread: areaR * 0.42,
      sizeMin: 14,
      sizeMax: 30,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 40, [SILVER, ICE_PALE, ICE_BLUE, INDIGO], {
      kind: 'spark',
      speedMin: 130,
      speedMax: 355,
      delayBase: climaxAt,
      sizeMin: 14,
      sizeMax: 28,
    });
  },
};