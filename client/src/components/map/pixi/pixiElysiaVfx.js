import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import {
  drawStrokePath,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  getGlowTexture,
  getSparkTexture,
  getStarTexture,
  getTaperedCutTexture,
  hexToInt,
  hexToRgba,
  rand,
  sampleSineWavePath,
} from './pixiPrimitives.js';

const COSMOS_DEEP = '#040716';
const EMERALD = '#3BAD82';
const GOLD = '#EAB37B';
const BRIGHT_YELLOW = '#FDE047';
const WARM_YELLOW = '#FACC15';
const SOFT_YELLOW = '#FEF08A';
const CYAN = '#38BDF8';
const VIOLET = '#A855F7';
const ROSE = '#F472B6';
const MINT = '#A7F3D0';
const STAR_WHITE = '#FFFBEB';

const MULTICOLOR_STARS = [EMERALD, GOLD, BRIGHT_YELLOW, CYAN, VIOLET, ROSE, MINT, STAR_WHITE];
const YELLOW_ACCENT_STARS = [BRIGHT_YELLOW, WARM_YELLOW, SOFT_YELLOW, GOLD, STAR_WHITE, CYAN, EMERALD];

const ELYSIA_TEX_CACHE = new Map();

function getLocalTexture(key, w, h, drawFn) {
  if (typeof document === 'undefined') return Texture.WHITE;
  if (ELYSIA_TEX_CACHE.has(key)) return ELYSIA_TEX_CACHE.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) drawFn(ctx, w, h);
  const tex = Texture.from(canvas);
  ELYSIA_TEX_CACHE.set(key, tex);
  return tex;
}

// ==================== ตัวช่วยวาดเรขาคณิตเส้นคม (วงรีเอียง 3 มิติ & รูปหลายเหลี่ยม) ====================
function drawRotatedEllipse(g, cx, cy, rx, ry, rotRad, strokeOpts, steps = 36) {
  if (rx <= 0.5 || ry <= 0.5 || (strokeOpts.alpha ?? 1) <= 0.01) return;
  const cos = Math.cos(rotRad);
  const sin = Math.sin(rotRad);
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const lx = Math.cos(a) * rx;
    const ly = Math.sin(a) * ry;
    const x = cx + lx * cos - ly * sin;
    const y = cy + lx * sin + ly * cos;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.stroke(strokeOpts);
}

function drawRegularPolygon(g, cx, cy, radius, sides, rotRad, strokeOpts) {
  if (radius <= 0.5 || (strokeOpts.alpha ?? 1) <= 0.01) return;
  for (let i = 0; i < sides; i++) {
    const a = rotRad + (i / sides) * Math.PI * 2;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.stroke(strokeOpts);
}

// ==================== Texture 0: พื้นมืดห้วงดาราขอบนุ่ม (สำหรับปูใต้พื้นศัตรูใน Starfall) ====================
function getDarkStarFloorTexture() {
  return getLocalTexture('elysia:dark_star_floor_v1', 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = w * 0.49;

    const grad = ctx.createRadialGradient(cx, cy, r * 0.06, cx, cy, r);
    grad.addColorStop(0, 'rgba(3, 6, 20, 0.88)');
    grad.addColorStop(0.55, 'rgba(7, 12, 34, 0.72)');
    grad.addColorStop(0.82, 'rgba(12, 20, 48, 0.34)');
    grad.addColorStop(1, 'rgba(4, 7, 22, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // แต้มฝุ่นดาวจางๆ ละเอียดในพื้นมืด
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 42; i++) {
      const a = i * 2.39996;
      const dist = Math.sqrt((i + 0.5) / 42) * (r * 0.84);
      const sx = cx + Math.cos(a) * dist;
      const sy = cy + Math.sin(a) * dist;
      const hex = MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      ctx.fillStyle = hexToRgba(hex, i % 3 === 0 ? 0.82 : 0.48);
      ctx.beginPath();
      ctx.arc(sx, sy, i % 4 === 0 ? 1.5 : 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });
}

// ==================== Texture 0B: กาแล็กซี่กังหันหลากสีลอยวน (สำหรับ Supernova Detonation) ====================
function getSwirlingGalaxyTexture() {
  return getLocalTexture('elysia:swirling_galaxy_v1', 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const maxR = w * 0.46;

    // 1. ชั้นอวกาศลึกโปร่งบางให้แขนกาแล็กซี่ลอยเด่น
    const spaceGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, maxR);
    spaceGrad.addColorStop(0, 'rgba(8, 6, 28, 0.72)');
    spaceGrad.addColorStop(0.45, 'rgba(12, 10, 40, 0.48)');
    spaceGrad.addColorStop(0.78, 'rgba(10, 16, 38, 0.18)');
    spaceGrad.addColorStop(1, 'rgba(4, 7, 22, 0)');
    ctx.fillStyle = spaceGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
    ctx.fill();

    // 2. แขนกังหันกาแล็กซี่ 3 แขนไล่สี ม่วง-ฟ้า-ชมพู-ทอง
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const armColors = [VIOLET, CYAN, ROSE];
    const armAccents = [BRIGHT_YELLOW, EMERALD, GOLD];

    for (let arm = 0; arm < 3; arm++) {
      const baseAng = (arm / 3) * Math.PI * 2;
      const mainHex = armColors[arm];
      const accentHex = armAccents[arm];

      // หมอกเนบิวลาเรียงตามโค้งแขนกังหัน
      for (let s = 2; s <= 26; s++) {
        const t = s / 26;
        const spiralAng = baseAng + t * Math.PI * 1.95;
        const dist = t * maxR * 0.9;
        const x = cx + Math.cos(spiralAng) * dist;
        const y = cy + Math.sin(spiralAng) * dist;
        const puffR = 14 + Math.sin(t * Math.PI) * 18;
        const alpha = (1 - t * 0.72) * 0.24;

        const g = ctx.createRadialGradient(x, y, 1, x, y, puffR);
        g.addColorStop(0, hexToRgba(s % 2 === 0 ? mainHex : accentHex, alpha));
        g.addColorStop(0.55, hexToRgba(mainHex, alpha * 0.4));
        g.addColorStop(1, hexToRgba(mainHex, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, puffR, 0, Math.PI * 2);
        ctx.fill();
      }

      // เส้นแสงกังหันบางคม
      ctx.beginPath();
      for (let s = 1; s <= 32; s++) {
        const t = s / 32;
        const spiralAng = baseAng + t * Math.PI * 2.05;
        const dist = t * maxR * 0.92;
        const x = cx + Math.cos(spiralAng) * dist;
        const y = cy + Math.sin(spiralAng) * dist;
        if (s === 1) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = hexToRgba(mainHex, 0.58);
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.strokeStyle = hexToRgba(STAR_WHITE, 0.45);
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    // 3. ละอองดาวเล็กๆ กระจายตามแขนกาแล็กซี่
    for (let i = 0; i < 64; i++) {
      const arm = i % 3;
      const t = ((i * 0.6180339) % 1) * 0.9 + 0.06;
      const jitter = ((i % 7) - 3) * 0.14;
      const spiralAng = (arm / 3) * Math.PI * 2 + t * Math.PI * 2.0 + jitter;
      const dist = t * maxR * 0.92;
      const sx = cx + Math.cos(spiralAng) * dist;
      const sy = cy + Math.sin(spiralAng) * dist;
      const hex = MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      ctx.fillStyle = hexToRgba(hex, 0.85);
      ctx.beginPath();
      ctx.arc(sx, sy, i % 5 === 0 ? 1.8 : 1.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. แกนกาแล็กซี่สว่างละมุนตรงกลาง
    const core = ctx.createRadialGradient(cx, cy, 1, cx, cy, 34);
    core.addColorStop(0, '#FFFFFF');
    core.addColorStop(0.28, hexToRgba(SOFT_YELLOW, 0.78));
    core.addColorStop(0.62, hexToRgba(VIOLET, 0.34));
    core.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  });
}

// ==================== Texture 1: ระเบิดแสง Cross-Flare 4 แฉกคมกริบ ====================
function getCrispCrossFlareTexture(hex = BRIGHT_YELLOW) {
  return getLocalTexture(`elysia:cross_flare_v1:${hex}`, 192, 192, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, 46);
    halo.addColorStop(0, '#FFFFFF');
    halo.addColorStop(0.22, hexToRgba(hex, 0.85));
    halo.addColorStop(0.55, hexToRgba(hex, 0.2));
    halo.addColorStop(1, hexToRgba(hex, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, Math.PI * 2);
    ctx.fill();

    const drawNeedleStar = (outerR, innerR, fillStyle, rotRad = 0) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotRad);
      ctx.beginPath();
      ctx.moveTo(0, -outerR);
      ctx.quadraticCurveTo(innerR, -innerR, outerR, 0);
      ctx.quadraticCurveTo(innerR, innerR, 0, outerR);
      ctx.quadraticCurveTo(-innerR, innerR, -outerR, 0);
      ctx.quadraticCurveTo(-innerR, -innerR, 0, -outerR);
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
      ctx.restore();
    };

    drawNeedleStar(44, 3.2, hexToRgba(hex, 0.72), Math.PI / 4);
    drawNeedleStar(92, 5.2, hexToRgba(hex, 0.94), 0);
    drawNeedleStar(76, 2.4, '#FFFFFF', 0);

    const core = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, 11);
    core.addColorStop(0, '#FFFFFF');
    core.addColorStop(0.6, 'rgba(255, 255, 255, 0.92)');
    core.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fill();
  });
}

// ==================== Texture 2: เส้นแสงสะท้อนแนวนอนคมๆ (Anamorphic Glint) ====================
function getAnamorphicGlintTexture(hex = BRIGHT_YELLOW) {
  return getLocalTexture(`elysia:glint_v1:${hex}`, 224, 48, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    const grad = ctx.createLinearGradient(0, cy, w, cy);
    grad.addColorStop(0, hexToRgba(hex, 0));
    grad.addColorStop(0.28, hexToRgba(hex, 0.42));
    grad.addColorStop(0.5, '#FFFFFF');
    grad.addColorStop(0.72, hexToRgba(hex, 0.42));
    grad.addColorStop(1, hexToRgba(hex, 0));

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.48, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.34, 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

// ==================== Texture 3: ดวงดาว 4 แฉกสีเหลืองคมเรียว (หัวนำลำแสงท่าไม้ตาย) ====================
function getLeadingFourPointStarTexture() {
  return getLocalTexture('elysia:leading_4star_sleek_v2', 192, 192, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    ctx.save();
    const halo = ctx.createRadialGradient(cx, cy, 3, cx, cy, 78);
    halo.addColorStop(0, '#FFFFFF');
    halo.addColorStop(0.22, hexToRgba(BRIGHT_YELLOW, 0.88));
    halo.addColorStop(0.52, hexToRgba(WARM_YELLOW, 0.34));
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.fill();

    const drawFourPointStar = (outerR, innerR, fillStyle, rotRad = 0) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotRad);
      ctx.beginPath();
      ctx.moveTo(0, -outerR);
      ctx.quadraticCurveTo(innerR, -innerR, outerR, 0);
      ctx.quadraticCurveTo(innerR, innerR, 0, outerR);
      ctx.quadraticCurveTo(-innerR, innerR, -outerR, 0);
      ctx.quadraticCurveTo(-innerR, -innerR, 0, -outerR);
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
      ctx.restore();
    };

    drawFourPointStar(38, 4.5, hexToRgba(SOFT_YELLOW, 0.62), Math.PI / 4);
    drawFourPointStar(92, 9.5, BRIGHT_YELLOW, 0);
    drawFourPointStar(76, 5.2, '#FFFFFF', 0);

    ctx.strokeStyle = hexToRgba(SOFT_YELLOW, 0.72);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.stroke();

    const core = ctx.createRadialGradient(cx, cy, 1, cx, cy, 16);
    core.addColorStop(0, '#FFFFFF');
    core.addColorStop(0.6, hexToRgba(SOFT_YELLOW, 0.88));
    core.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

// ==================== ตัวช่วยสร้างระเบิดแสง Cross-Flare คมๆ ณ จุดปะทะ ====================
function addCrispImpactFlare(
  fx,
  x,
  y,
  hex,
  { delay = 0, dur = 460, maxSize = 148, glintWidth = 170, spinRad = 0.55, peak = 0.96 } = {}
) {
  const flare = new Sprite(getCrispCrossFlareTexture(hex));
  flare.anchor.set(0.5);
  flare.position.set(x, y);
  flare.alpha = 0;
  flare.blendMode = 'add';
  fx.addChild(flare);

  const glint = glintWidth > 0 ? new Sprite(getAnamorphicGlintTexture(hex)) : null;
  if (glint) {
    glint.anchor.set(0.5);
    glint.position.set(x, y);
    glint.alpha = 0;
    glint.blendMode = 'add';
    fx.addChild(glint);
  }

  const baseRot = rand(-0.22, 0.22);

  fx.addUpdater((mt) => {
    const lt = mt - delay;
    if (lt < 0 || lt > dur) {
      flare.alpha = 0;
      if (glint) glint.alpha = 0;
      return;
    }
    const p = lt / dur;
    const pop = p < 0.16 ? easeOutExpo(p / 0.16) : 1 - ((p - 0.16) / 0.84) * 0.24;
    const fade = p < 0.14 ? p / 0.14 : Math.pow(1 - (p - 0.14) / 0.86, 1.55);

    const sz = Math.max(8, maxSize * (0.24 + pop * 0.76));
    flare.width = sz;
    flare.height = sz;
    flare.rotation = baseRot + easeOutCubic(p) * spinRad;
    flare.alpha = fade * peak;

    if (glint) {
      const gp = Math.min(1, lt / (dur * 0.62));
      const gFade = gp < 0.15 ? gp / 0.15 : Math.pow(1 - (gp - 0.15) / 0.85, 1.7);
      glint.width = glintWidth * (0.35 + easeOutExpo(gp) * 0.85);
      glint.height = Math.max(2, 24 * (1 - gp * 0.65));
      glint.alpha = gFade * peak * 0.92;
    }
  });
}

export const PIXI_ELYSIA_HANDLERS = {
  // ==================== 1. ศรดาราโปรยปราย (Starfall Bolts) ====================
  // พื้นมืดดาวระยิบใต้ศัตรู + วงแหวนชั้นเดียวสีเหลืองที่เท้ามอน + ดาวตก 11 ลูกหนาจัดเต็ม + ระเบิดแสงบนพื้นสุดเท่
  starfall_bolts(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2050);
    const center = fxCenter;

    const footTargets = [];
    for (const pt of hitPoints || []) {
      if (!footTargets.some((existing) => Math.hypot(existing.x - pt.x, existing.y - pt.y) < 12)) {
        footTargets.push(pt);
      }
    }
    if (footTargets.length === 0) footTargets.push(center);
    const primaryPt = footTargets[0];

    // 1. พื้นมืดห้วงดาราใต้ศัตรูและพื้นที่ตกกระทบ
    const darkFloor = new Sprite(getDarkStarFloorTexture());
    darkFloor.anchor.set(0.5);
    darkFloor.position.set(center.x, center.y);
    darkFloor.width = areaR * 2.55;
    darkFloor.height = areaR * 2.55;
    darkFloor.alpha = 0;
    darkFloor.blendMode = 'normal';
    fx.addChild(darkFloor);

    // 2. จุดดาวระยิบระยับเล็กๆ 36 ดวงกระพริบสดบนพื้นมืดใต้ศัตรู
    const twinkleStars = Array.from({ length: 36 }).map((_, i) => {
      const ang = rand(0, Math.PI * 2);
      const dist = Math.sqrt(Math.random()) * (areaR * 1.06);
      return {
        x: center.x + Math.cos(ang) * dist,
        y: center.y + Math.sin(ang) * dist,
        color: hexToInt(MULTICOLOR_STARS[i % MULTICOLOR_STARS.length]),
        size: i % 4 === 0 ? rand(2.6, 4.2) : rand(1.1, 2.0),
        isCross: i % 4 === 0,
        phase: rand(0, Math.PI * 2),
        speed: rand(0.009, 0.022),
      };
    });

    const floorStarG = new Graphics();
    floorStarG.blendMode = 'add';
    fx.addChild(floorStarG);

    const ringG = new Graphics();
    ringG.blendMode = 'add';
    fx.addChild(ringG);

    const fxG = new Graphics();
    fxG.blendMode = 'add';
    fx.addChild(fxG);

    // 3. ระดมดาวตก 11 ลูก (9 ลูกโปรยถล่มทั่วพื้นที่ + 2 ลูกใหญ่ปิดฉากลงกลางเป้าหมาย)
    const impactPts = [
      { x: center.x - areaR * 0.54, y: center.y - areaR * 0.36, big: false },
      { x: center.x + areaR * 0.48, y: center.y - areaR * 0.4, big: false },
      { x: center.x - areaR * 0.14, y: center.y - areaR * 0.56, big: false },
      { x: center.x - areaR * 0.58, y: center.y + areaR * 0.22, big: false },
      { x: center.x + areaR * 0.56, y: center.y + areaR * 0.18, big: false },
      { x: center.x + areaR * 0.12, y: center.y + areaR * 0.52, big: false },
      { x: center.x - areaR * 0.34, y: center.y + areaR * 0.46, big: false },
      { x: center.x + areaR * 0.32, y: center.y - areaR * 0.12, big: false },
      { x: center.x - areaR * 0.28, y: center.y - areaR * 0.14, big: false },
      { x: (footTargets[1] || center).x + rand(-10, 10), y: (footTargets[1] || center).y + rand(-10, 10), big: true },
      { x: primaryPt.x, y: primaryPt.y, big: true, isFinale: true },
    ];

    const cometPalette = [
      BRIGHT_YELLOW,
      CYAN,
      EMERALD,
      GOLD,
      VIOLET,
      ROSE,
      BRIGHT_YELLOW,
      MINT,
      CYAN,
      WARM_YELLOW,
      BRIGHT_YELLOW,
    ];

    const meteors = impactPts.map((pt, idx) => {
      const isFinale = Boolean(pt.isFinale);
      const isBig = Boolean(pt.big);
      const flightDur = isFinale ? 230 : isBig ? 215 : 195;
      const hitAt = isFinale ? 520 : isBig ? 485 : 145 + idx * 38;
      const startAt = Math.max(0, hitAt - flightDur);
      const skyPt = {
        x: pt.x - (isBig ? 155 : 130) + rand(-22, 22),
        y: pt.y - (isBig ? 310 : 265) + rand(-22, 22),
      };
      const mainHex = cometPalette[idx % cometPalette.length];

      const node = new Container();
      node.alpha = 0;

      // หัวดาวตกหนาและคมชัดกว่าเดิม
      const head = new Sprite(getTaperedCutTexture(mainHex, '#FFFFFF'));
      head.anchor.set(0.5);
      head.width = isFinale ? 104 : isBig ? 90 : 76;
      head.height = isFinale ? 26 : isBig ? 22 : 18;
      head.blendMode = 'add';

      const star = new Sprite(getStarTexture(STAR_WHITE));
      star.anchor.set(0.5);
      star.x = isFinale ? 28 : isBig ? 24 : 20;
      star.width = isFinale ? 38 : isBig ? 32 : 26;
      star.height = isFinale ? 38 : isBig ? 32 : 26;
      star.blendMode = 'add';

      node.addChild(head, star);
      fx.addChild(node);

      // ระเบิดแสงบนพื้น Cross-Flare + Glint + แสงปะทะ + สะเก็ดดาว
      addCrispImpactFlare(fx, pt.x, pt.y, mainHex, {
        delay: hitAt,
        dur: isFinale ? 680 : isBig ? 520 : 380,
        maxSize: isFinale ? 215 : isBig ? 160 : 118,
        glintWidth: isFinale ? 265 : isBig ? 185 : 128,
        spinRad: isFinale ? 0.78 : 0.45,
        peak: isFinale ? 1.0 : 0.9,
      });

      fx.addGlowBurst(
        pt.x,
        pt.y,
        mainHex,
        18,
        isFinale ? 158 : isBig ? 120 : 88,
        hitAt,
        isFinale ? 520 : 360,
        isFinale ? 0.88 : 0.65
      );

      fx.spawnParticles(pt.x, pt.y, isFinale ? 20 : isBig ? 12 : 6, [mainHex, BRIGHT_YELLOW, STAR_WHITE, CYAN], {
        kind: 'spark',
        delayBase: hitAt,
        speedMin: isFinale ? 120 : 85,
        speedMax: isFinale ? 330 : 220,
        drag: 0.92,
        sizeMin: 11,
        sizeMax: isFinale ? 24 : 17,
        lifeMin: 340,
        lifeMax: 720,
      });
      fx.spawnParticles(pt.x, pt.y, isFinale ? 16 : isBig ? 10 : 5, [BRIGHT_YELLOW, STAR_WHITE, mainHex], {
        kind: 'star',
        delayBase: hitAt,
        speedMin: 60,
        speedMax: isFinale ? 230 : 155,
        upDraft: 32,
        sizeMin: 10,
        sizeMax: isFinale ? 24 : 16,
        lifeMin: 440,
        lifeMax: 880,
      });

      return {
        skyPt,
        pt,
        startAt,
        flightDur,
        hitAt,
        mainHex,
        isBig,
        isFinale,
        node,
        star,
        rayAngles: Array.from({ length: isFinale ? 10 : isBig ? 7 : 5 }, (_, k) =>
          (k / (isFinale ? 10 : isBig ? 7 : 5)) * Math.PI * 2 + rand(-0.2, 0.2)
        ),
      };
    });

    fx.addUpdater((mt) => {
      floorStarG.clear();
      ringG.clear();
      fxG.clear();

      // 1. พื้นมืดใต้ศัตรู + ดาวจิ๋วระยิบระยับ
      if (mt < 1850) {
        const floorIn = easeOutExpo(Math.min(1, mt / 220));
        const floorOut = mt < 1220 ? 1 : Math.max(0, 1 - (mt - 1220) / 630);
        const floorAlpha = floorIn * floorOut;
        const sz = areaR * (2.15 + floorIn * 0.45);
        darkFloor.width = sz;
        darkFloor.height = sz;
        darkFloor.rotation = (mt / 1000) * 0.14;
        darkFloor.alpha = floorAlpha * 0.88;

        for (const st of twinkleStars) {
          const tw = 0.25 + (Math.sin(mt * st.speed + st.phase) + 1) * 0.375;
          const a = tw * floorAlpha;
          if (a <= 0.05) continue;

          if (st.isCross) {
            const len = st.size * (0.75 + tw * 0.7);
            floorStarG
              .moveTo(st.x - len, st.y)
              .lineTo(st.x + len, st.y)
              .moveTo(st.x, st.y - len)
              .lineTo(st.x, st.y + len);
            floorStarG.stroke({ width: 1.0, color: st.color, alpha: a * 0.9 });
            floorStarG.circle(st.x, st.y, 1.1).fill({ color: 0xffffff, alpha: a });
          } else {
            floorStarG.circle(st.x, st.y, st.size).fill({ color: st.color, alpha: a });
          }
        }
      } else {
        darkFloor.alpha = 0;
      }

      // 2. วงแหวนชั้นเดียวสีเหลืองเส้นคมที่เท้ามอนสเตอร์
      if (mt < 1520) {
        const ringIn = easeOutExpo(Math.min(1, mt / 200));
        const ringOut = mt < 1020 ? 1 : Math.max(0, 1 - (mt - 1020) / 500);
        const pulse = mt >= 520 && mt < 760 ? 1 + Math.sin(((mt - 520) / 240) * Math.PI) * 0.13 : 1;
        const alpha = ringIn * ringOut;

        for (const ft of footTargets) {
          const r = 36 * (0.62 + ringIn * 0.38) * pulse;
          ringG.circle(ft.x, ft.y, r).stroke({ width: 5.5, color: hexToInt(WARM_YELLOW), alpha: alpha * 0.26 });
          ringG.circle(ft.x, ft.y, r).stroke({ width: 2.1, color: hexToInt(BRIGHT_YELLOW), alpha: alpha * 0.98 });
        }
      }

      // 3. หางดาวตกหนาจัดเต็ม + ระเบิดแสงบนพื้น
      for (const m of meteors) {
        const lt = mt - m.startAt;
        if (lt >= 0 && lt <= m.flightDur) {
          const p = easeOutCubic(lt / m.flightDur);
          const curX = m.skyPt.x + (m.pt.x - m.skyPt.x) * p;
          const curY = m.skyPt.y + (m.pt.y - m.skyPt.y) * p;
          const ang = Math.atan2(m.pt.y - m.skyPt.y, m.pt.x - m.skyPt.x);

          m.node.alpha = 1;
          m.node.position.set(curX, curY);
          m.node.rotation = ang;
          m.star.rotation = mt * 0.036;

          const tailP = Math.max(0, p - 0.62);
          const tailX = m.skyPt.x + (m.pt.x - m.skyPt.x) * tailP;
          const tailY = m.skyPt.y + (m.pt.y - m.skyPt.y) * tailP;
          fxG.moveTo(tailX, tailY).lineTo(curX, curY);
          fxG.stroke({ width: m.isFinale ? 14 : m.isBig ? 11.5 : 9.0, color: hexToInt(m.mainHex), alpha: 0.42, cap: 'round' });
          fxG.moveTo(tailX, tailY).lineTo(curX, curY);
          fxG.stroke({ width: m.isFinale ? 6.2 : m.isBig ? 5.2 : 4.2, color: hexToInt(m.mainHex), alpha: 0.9, cap: 'round' });
          fxG.moveTo(tailX, tailY).lineTo(curX, curY);
          fxG.stroke({ width: m.isFinale ? 2.6 : 1.9, color: 0xffffff, alpha: 0.98, cap: 'round' });
        } else {
          m.node.alpha = 0;
        }

        const bt = mt - m.hitAt;
        const burstDur = m.isFinale ? 640 : m.isBig ? 480 : 360;
        if (bt >= 0 && bt <= burstDur) {
          const bp = bt / burstDur;
          const fade = Math.pow(1 - bp, 1.45);
          const maxR = m.isFinale ? Math.max(76, areaR * 1.02) : m.isBig ? 56 : 42;
          const ringR = 8 + easeOutExpo(bp) * maxR;

          fxG.circle(m.pt.x, m.pt.y, ringR).stroke({
            width: Math.max(0.8, (m.isFinale ? 3.0 : 2.0) * fade),
            color: hexToInt(m.mainHex),
            alpha: 0.94 * fade,
          });
          if (m.isFinale) {
            fxG.circle(m.pt.x, m.pt.y, ringR * 0.74).stroke({
              width: Math.max(0.7, 1.8 * fade),
              color: 0xffffff,
              alpha: 0.82 * fade,
            });
          }

          const rayInner = 6 + easeOutCubic(bp) * (maxR * 0.25);
          const rayOuter = 16 + easeOutExpo(bp) * (maxR * 1.2);
          for (let k = 0; k < m.rayAngles.length; k++) {
            const a = m.rayAngles[k];
            const lenMul = k % 2 === 0 ? 1 : 0.72;
            const x1 = m.pt.x + Math.cos(a) * rayInner;
            const y1 = m.pt.y + Math.sin(a) * rayInner;
            const x2 = m.pt.x + Math.cos(a) * (rayOuter * lenMul);
            const y2 = m.pt.y + Math.sin(a) * (rayOuter * lenMul);
            fxG.moveTo(x1, y1).lineTo(x2, y2);
            fxG.stroke({
              width: Math.max(0.8, (k % 2 === 0 ? 2.5 : 1.4) * fade),
              color: k % 2 === 0 ? 0xffffff : hexToInt(m.mainHex),
              alpha: 0.9 * fade,
              cap: 'round',
            });
          }
        }
      }
    });
  },

  // ==================== 2. ม่านดารากาลพิทักษ์ (Celestial Aegis Dome) ====================
  // ทรงกรอบแปดเหลี่ยมโปร่ง (Octagon Lattice) + เส้นลองจิจูดเอียง 3 มิติสไตล์ลูกโลกดาราศาสตร์
  celestial_aegis_dome(fx, { fxOrigin, areaR }) {
    fx.setDuration(2050);
    const expandAt = 480;

    const domeG = new Graphics();
    domeG.blendMode = 'add';
    fx.addChild(domeG);

    const vertexStars = Array.from({ length: 8 }).map((_, i) => {
      const sp = new Sprite(getStarTexture(i % 2 === 0 ? EMERALD : GOLD));
      sp.anchor.set(0.5);
      sp.width = 18;
      sp.height = 18;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return sp;
    });

    addCrispImpactFlare(fx, fxOrigin.x, fxOrigin.y, EMERALD, {
      delay: expandAt,
      dur: 520,
      maxSize: 160,
      glintWidth: 210,
      peak: 0.88,
    });

    fx.spawnParticles(fxOrigin.x, fxOrigin.y, 26, [EMERALD, MINT, GOLD, BRIGHT_YELLOW, STAR_WHITE], {
      kind: 'star',
      delayBase: expandAt,
      spread: areaR * 0.42,
      speedMin: 40,
      speedMax: 165,
      upDraft: 32,
      sizeMin: 11,
      sizeMax: 22,
    });

    fx.addUpdater((mt) => {
      domeG.clear();
      const totalDur = 1950;
      if (mt > totalDur) {
        for (const vs of vertexStars) vs.alpha = 0;
        return;
      }

      const sec = mt / 1000;
      if (mt < expandAt) {
        const p = easeOutCubic(mt / expandAt);
        const r = 18 + p * 34;
        drawRegularPolygon(domeG, fxOrigin.x, fxOrigin.y, r, 8, sec * 0.7, {
          width: 1.8,
          color: hexToInt(EMERALD),
          alpha: 0.35 + p * 0.55,
        });
        drawRotatedEllipse(domeG, fxOrigin.x, fxOrigin.y, r * 1.15, r * 0.42, 0.55 + sec, {
          width: 1.4,
          color: hexToInt(GOLD),
          alpha: 0.3 + p * 0.55,
        });
        for (const vs of vertexStars) vs.alpha = 0;
        return;
      }

      const et = mt - expandAt;
      const ep = Math.min(1, et / (totalDur - expandAt));
      const grow = easeOutExpo(Math.min(1, et / 420));
      const fade = ep < 0.62 ? 1 : Math.max(0, 1 - (ep - 0.62) / 0.38);
      const r = areaR * (0.28 + grow * 0.78);
      const rot = sec * 0.32;

      drawRegularPolygon(domeG, fxOrigin.x, fxOrigin.y, r, 8, rot, {
        width: 2.2,
        color: hexToInt(EMERALD),
        alpha: 0.9 * fade,
      });
      drawRegularPolygon(domeG, fxOrigin.x, fxOrigin.y, r * 0.88, 8, rot + Math.PI / 8, {
        width: 1.15,
        color: hexToInt(GOLD),
        alpha: 0.68 * fade,
      });

      drawRotatedEllipse(domeG, fxOrigin.x, fxOrigin.y, r * 0.96, r * 0.36, 0.52 + sec * 0.45, {
        width: 1.4,
        color: hexToInt(CYAN),
        alpha: 0.62 * fade,
      });
      drawRotatedEllipse(domeG, fxOrigin.x, fxOrigin.y, r * 0.96, r * 0.36, -0.52 - sec * 0.38, {
        width: 1.4,
        color: hexToInt(SOFT_YELLOW),
        alpha: 0.58 * fade,
      });

      for (let i = 0; i < 8; i++) {
        const a = rot + (i / 8) * Math.PI * 2;
        const vx = fxOrigin.x + Math.cos(a) * r;
        const vy = fxOrigin.y + Math.sin(a) * r;
        vertexStars[i].position.set(vx, vy);
        vertexStars[i].rotation = sec * 2.4 + i;
        vertexStars[i].alpha = (0.65 + Math.sin(sec * 8 + i) * 0.25) * fade;
      }
    });
  },

  // ==================== 3. มหานวดาราปะทุ (Supernova Detonation) ====================
  // รวมแสงสุดอลัง (0-500ms) -> จังหวะ "วูบ-" ยุบสู่หลุมดำจุดเดียว (500-640ms) -> "ตู้ม!" ระเบิดดวงดาว + กาแล็กซี่และหมู่ดาวลอยวนรอบๆ
  supernova_detonation(fx, { fxCenter, areaR }) {
    fx.setDuration(2580); // ตรงกรอบ cleanupMs = 2650ms ใน vfxTimeline.js
    const gatherEnd = 500;
    const boomAt = 640;

    // 1. แขนกังหันกาแล็กซี่หลากสี 2 ชั้น (ลอยหมุนวนช้าๆ หลังระเบิด)
    const galaxyMain = new Sprite(getSwirlingGalaxyTexture());
    galaxyMain.anchor.set(0.5);
    galaxyMain.position.set(fxCenter.x, fxCenter.y);
    galaxyMain.alpha = 0;
    galaxyMain.blendMode = 'normal';
    fx.addChild(galaxyMain);

    const galaxyGlow = new Sprite(getSwirlingGalaxyTexture());
    galaxyGlow.anchor.set(0.5);
    galaxyGlow.position.set(fxCenter.x, fxCenter.y);
    galaxyGlow.alpha = 0;
    galaxyGlow.blendMode = 'add';
    fx.addChild(galaxyGlow);

    const voidG = new Graphics();
    voidG.blendMode = 'normal';
    fx.addChild(voidG);

    const novaG = new Graphics();
    novaG.blendMode = 'add';
    fx.addChild(novaG);

    // แสงรวมแกนกลางตอนชาร์จ (จ้าสุดขีดแล้ววูบดับลงตอน 500-640ms)
    const chargeGlow = new Sprite(getGlowTexture(BRIGHT_YELLOW));
    chargeGlow.anchor.set(0.5);
    chargeGlow.position.set(fxCenter.x, fxCenter.y);
    chargeGlow.alpha = 0;
    chargeGlow.blendMode = 'add';
    fx.addChild(chargeGlow);

    // ดาวรวมแสง 30 ดวงพุ่งวนเกลียวเข้าหาแกนกลาง
    const pullStars = Array.from({ length: 30 }).map((_, i) => {
      const hex = MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      const sp = new Sprite(getStarTexture(hex));
      sp.anchor.set(0.5);
      const sz = rand(12, 26);
      sp.width = sz;
      sp.height = sz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return {
        node: sp,
        baseSz: sz,
        ang0: (i / 30) * Math.PI * 2 + rand(-0.15, 0.15),
        r0: rand(areaR * 0.78, areaR * 1.48),
      };
    });

    // หมู่ดาวกาแล็กซี่ 40 ดวง พุ่งกระจายตอนระเบิดแล้วลอยโคจรวนรอบๆ จุดระเบิดอย่างสวยงาม
    const orbitingStars = Array.from({ length: 40 }).map((_, i) => {
      const hex = MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      const isHeroStar = i % 5 === 0;
      const sp = new Sprite(isHeroStar ? getCrispCrossFlareTexture(hex) : getStarTexture(hex));
      sp.anchor.set(0.5);
      const baseSz = isHeroStar ? rand(24, 38) : rand(10, 22);
      sp.width = baseSz;
      sp.height = baseSz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);

      return {
        node: sp,
        baseSz,
        ang0: (i / 40) * Math.PI * 2 + rand(-0.2, 0.2),
        orbitRx: rand(areaR * 0.28, areaR * 1.28),
        orbitRatio: rand(0.56, 0.94),
        tilt: rand(-0.45, 0.45),
        orbitSpeed: rand(0.7, 1.85), // หมุนวนรอบจุดระเบิด
        rotSpd: (i % 2 === 0 ? 1 : -1) * rand(1.4, 3.8),
        twinklePhase: rand(0, Math.PI * 2),
        twinkleSpeed: rand(0.01, 0.022),
      };
    });

    // จังหวะ "ตู้ม!" — แฟลชขาว-ทอง + Cross-Flare ยักษ์ + Glint + Shockwave หลากสี + สะเก็ดดาว
    addCrispImpactFlare(fx, fxCenter.x, fxCenter.y, BRIGHT_YELLOW, {
      delay: boomAt,
      dur: 840,
      maxSize: areaR * 2.95,
      glintWidth: areaR * 3.35,
      spinRad: 0.62,
      peak: 1.0,
    });
    fx.addGlowBurst(fxCenter.x, fxCenter.y, STAR_WHITE, 52, areaR * 2.85, boomAt, 540, 1.0);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, VIOLET, 38, areaR * 2.65, boomAt + 45, 920, 0.78);
    fx.addShockwave(fxCenter.x, fxCenter.y, BRIGHT_YELLOW, 20, areaR * 1.32, boomAt, 820, 0.98);
    fx.addShockwave(fxCenter.x, fxCenter.y, ROSE, 16, areaR * 1.42, boomAt + 75, 820, 0.9);
    fx.addShockwave(fxCenter.x, fxCenter.y, CYAN, 14, areaR * 1.5, boomAt + 150, 800, 0.84);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 44, MULTICOLOR_STARS, {
      kind: 'star',
      delayBase: boomAt,
      speedMin: 110,
      speedMax: 365,
      sizeMin: 12,
      sizeMax: 28,
      lifeMin: 560,
      lifeMax: 1180,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 38, [BRIGHT_YELLOW, ROSE, CYAN, VIOLET, STAR_WHITE], {
      kind: 'spark',
      delayBase: boomAt,
      speedMin: 145,
      speedMax: 410,
      sizeMin: 12,
      sizeMax: 26,
      lifeMin: 420,
      lifeMax: 860,
    });

    fx.addUpdater((mt) => {
      voidG.clear();
      novaG.clear();

      // ===== องก์ 1 (0 → 500ms): รวมแสงสุดอลัง =====
      if (mt < gatherEnd) {
        const p = easeInOutCubic(mt / gatherEnd);
        const rx = Math.max(14, areaR * 1.18 * (1 - p * 0.72));
        const ry = rx * 0.44;

        // วงโคจร 3 แกนหลากสีหมุนเร่งความเร็วและหดรัดเข้าแกน
        drawRotatedEllipse(novaG, fxCenter.x, fxCenter.y, rx, ry, 0.48 + p * 2.4, {
          width: 2.6,
          color: hexToInt(ROSE),
          alpha: 0.35 + p * 0.62,
        });
        drawRotatedEllipse(novaG, fxCenter.x, fxCenter.y, rx * 0.94, ry * 0.94, -0.52 - p * 2.2, {
          width: 2.4,
          color: hexToInt(CYAN),
          alpha: 0.35 + p * 0.62,
        });
        drawRotatedEllipse(novaG, fxCenter.x, fxCenter.y, rx * 0.82, ry * 0.56, 1.55 + p * 2.8, {
          width: 2.0,
          color: hexToInt(BRIGHT_YELLOW),
          alpha: 0.4 + p * 0.58,
        });

        // ลำแสงเข็ม 16 เส้นพุ่งดูดจากรอบนอกเข้าสู่แกนกลาง
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2 + p * 1.85;
          const rOut = areaR * (1.32 - p * 0.88);
          const rIn = Math.max(10, rOut - (34 + p * 24));
          const hex = MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
          novaG
            .moveTo(fxCenter.x + Math.cos(a) * rOut, fxCenter.y + Math.sin(a) * rOut)
            .lineTo(fxCenter.x + Math.cos(a) * rIn, fxCenter.y + Math.sin(a) * rIn);
          novaG.stroke({
            width: i % 2 === 0 ? 2.4 : 1.4,
            color: hexToInt(hex),
            alpha: 0.42 + p * 0.55,
            cap: 'round',
          });
        }

        // แกนแสงชาร์จสว่างจ้าพองขึ้น
        const glowSz = 42 + p * 165 + Math.sin(mt * 0.05) * 10;
        chargeGlow.width = glowSz;
        chargeGlow.height = glowSz;
        chargeGlow.alpha = 0.25 + p * 0.72;

        novaG.circle(fxCenter.x, fxCenter.y, 10 + p * 22).fill({ color: 0xffffff, alpha: 0.55 + p * 0.45 });
        novaG.circle(fxCenter.x, fxCenter.y, 14 + p * 28).stroke({
          width: 2.8,
          color: hexToInt(BRIGHT_YELLOW),
          alpha: 0.5 + p * 0.5,
        });

        for (const ps of pullStars) {
          const dist = ps.r0 * (1 - Math.pow(p, 1.25) * 0.85);
          const a = ps.ang0 + p * 4.8;
          ps.node.position.set(fxCenter.x + Math.cos(a) * dist, fxCenter.y + Math.sin(a) * dist);
          ps.node.rotation = mt * 0.014;
          const sc = 0.65 + p * 0.55;
          ps.node.width = ps.baseSz * sc;
          ps.node.height = ps.baseSz * sc;
          ps.node.alpha = Math.min(1, p * 1.8) * 0.96;
        }
        return;
      }

      // ===== องก์ 2 (500 → 640ms): จังหวะ "วูบ—" ดูดยุบหายเข้าหลุมดำจุดเดียวก่อนระเบิด =====
      if (mt < boomAt) {
        const cp = (mt - gatherEnd) / (boomAt - gatherEnd); // 0 → 1
        const suck = easeOutExpo(cp);

        // แสงชาร์จหดวูบดับลงทันตา
        const shrinkGlow = Math.max(8, 185 * (1 - suck * 0.92));
        chargeGlow.width = shrinkGlow;
        chargeGlow.height = shrinkGlow;
        chargeGlow.alpha = (1 - suck) * 0.85;

        // หลุมดำซิงกูลาริตี้ดูดห้วงอวกาศ (ตัดมืดวูบกลางจอ)
        const voidR = 30 * (1 - cp * 0.62) + 4;
        voidG.circle(fxCenter.x, fxCenter.y, voidR * 1.45).fill({ color: hexToInt(COSMOS_DEEP), alpha: 0.95 });
        novaG.circle(fxCenter.x, fxCenter.y, voidR).stroke({
          width: 2.8,
          color: 0xffffff,
          alpha: 0.95,
        });
        novaG.circle(fxCenter.x, fxCenter.y, voidR * 1.25).stroke({
          width: 1.6,
          color: hexToInt(VIOLET),
          alpha: 0.85,
        });

        // วงดูดอากาศหดกลับเข้าจุดศูนย์กลางอย่างรวดเร็ว
        const implosionR = Math.max(4, areaR * 0.68 * (1 - suck));
        novaG.circle(fxCenter.x, fxCenter.y, implosionR).stroke({
          width: 1.8,
          color: hexToInt(SOFT_YELLOW),
          alpha: (1 - cp) * 0.9,
        });

        // จุดแกนขาวร้อนจัดจิ๋วตรงกลางพร้อมระเบิด
        novaG.circle(fxCenter.x, fxCenter.y, 2.5 + cp * 3.5).fill({ color: 0xffffff, alpha: 1 });

        for (const ps of pullStars) {
          const dist = Math.max(0, ps.r0 * 0.15 * (1 - suck));
          const a = ps.ang0 + 4.8 + cp * 2.2;
          ps.node.position.set(fxCenter.x + Math.cos(a) * dist, fxCenter.y + Math.sin(a) * dist);
          ps.node.alpha = (1 - cp) * 0.95;
        }
        return;
      }

      // ===== องก์ 3 (640 → 2580ms): "ตู้ม!" ระเบิดดวงดาว + กาแล็กซี่และหมู่ดาวลอยวนรอบๆ =====
      chargeGlow.alpha = 0;
      for (const ps of pullStars) ps.node.alpha = 0;

      const bt = mt - boomAt;
      const postDur = 1940;
      if (bt > postDur) {
        galaxyMain.alpha = 0;
        galaxyGlow.alpha = 0;
        for (const os of orbitingStars) os.node.alpha = 0;
        return;
      }

      const postP = bt / postDur;
      const secAfter = bt / 1000;
      const expandGalaxy = easeOutExpo(Math.min(1, bt / 460));
      const galaxyFade = postP < 0.58 ? 1 : Math.pow(1 - (postP - 0.58) / 0.42, 1.35);

      // 1. แขนกังหันกาแล็กซี่คลี่บานออกและหมุนลอยวนรอบจุดระเบิด
      const galSize = areaR * (0.5 + expandGalaxy * 2.28);
      galaxyMain.width = galSize;
      galaxyMain.height = galSize;
      galaxyMain.rotation = secAfter * 0.62;
      galaxyMain.alpha = galaxyFade * 0.88;

      galaxyGlow.width = galSize * 0.92;
      galaxyGlow.height = galSize * 0.92;
      galaxyGlow.rotation = secAfter * 0.92 + 0.8;
      galaxyGlow.alpha = galaxyFade * 0.72;

      // 2. คลื่นวงรี 3 มิติ + แฉกแสง 16 ทิศตอนจังหวะระเบิดตู้ม
      if (bt < 1050) {
        const bp = bt / 1050;
        const fade = Math.pow(1 - bp, 1.45);
        const exp = easeOutExpo(bp);

        const ringRx = 16 + exp * areaR * 1.42;
        drawRotatedEllipse(novaG, fxCenter.x, fxCenter.y, ringRx, ringRx * 0.44, 0.42 + secAfter * 0.3, {
          width: Math.max(0.9, 3.0 * fade),
          color: hexToInt(BRIGHT_YELLOW),
          alpha: 0.95 * fade,
        });
        drawRotatedEllipse(novaG, fxCenter.x, fxCenter.y, ringRx * 0.92, ringRx * 0.42, -0.46 - secAfter * 0.25, {
          width: Math.max(0.8, 2.4 * fade),
          color: hexToInt(VIOLET),
          alpha: 0.88 * fade,
        });

        if (bt < 680) {
          const rp = bt / 680;
          const rFade = Math.pow(1 - rp, 1.38);
          const rayInner = 8 + easeOutCubic(rp) * (areaR * 0.24);
          const rayOuter = areaR * (0.34 + easeOutExpo(rp) * 1.15);
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2 + rp * 0.16;
            const isMajor = i % 2 === 0;
            const len = rayOuter * (isMajor ? 1 : 0.7);
            const hex = MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
            novaG
              .moveTo(fxCenter.x + Math.cos(a) * rayInner, fxCenter.y + Math.sin(a) * rayInner)
              .lineTo(fxCenter.x + Math.cos(a) * len, fxCenter.y + Math.sin(a) * len);
            novaG.stroke({
              width: Math.max(0.8, (isMajor ? 3.2 : 1.6) * rFade),
              color: hexToInt(hex),
              alpha: 0.92 * rFade,
              cap: 'round',
            });
          }
        }
      }

      // 3. หมู่ดาวกาแล็กซี่ 40 ดวงลอยหมุนวนโคจรรอบๆ จุดระเบิดพร้อมระยิบระยับ
      const orbitSpread = easeOutExpo(Math.min(1, bt / 380));
      for (const os of orbitingStars) {
        const theta = os.ang0 + secAfter * os.orbitSpeed;
        const rx = os.orbitRx * orbitSpread;
        const ry = rx * os.orbitRatio;
        const lx = Math.cos(theta) * rx;
        const ly = Math.sin(theta) * ry;
        const cosT = Math.cos(os.tilt);
        const sinT = Math.sin(os.tilt);

        os.node.position.set(
          fxCenter.x + lx * cosT - ly * sinT,
          fxCenter.y + lx * sinT + ly * cosT
        );

        const twinkle = 0.58 + (Math.sin(bt * os.twinkleSpeed + os.twinklePhase) + 1) * 0.21;
        const sc = (0.4 + orbitSpread * 0.65) * (0.75 + twinkle * 0.4) * (0.55 + galaxyFade * 0.45);
        os.node.width = Math.max(1, os.baseSz * sc);
        os.node.height = Math.max(1, os.baseSz * sc);
        os.node.rotation = secAfter * os.rotSpd;
        os.node.alpha = Math.min(1, twinkle * galaxyFade * 1.15);
      }
    });
  },

  // ==================== 4. หยาดแสงดารา (Starlight Mend) ====================
  // เกลียวแสงคู่แนวตั้ง (Vertical Double Helix) พริ้วลอยขึ้นฟ้า
  starlight_mend(fx, { fxCenter, hitPoints }) {
    fx.setDuration(1550);
    const pt = hitPoints[0] || fxCenter;

    const helixG = new Graphics();
    helixG.blendMode = 'add';
    fx.addChild(helixG);

    addCrispImpactFlare(fx, pt.x, pt.y - 6, EMERALD, {
      delay: 320,
      dur: 480,
      maxSize: 112,
      glintWidth: 132,
      peak: 0.85,
    });

    fx.spawnParticles(pt.x, pt.y, 22, [MINT, EMERALD, SOFT_YELLOW, CYAN, STAR_WHITE], {
      kind: 'star',
      delayBase: 40,
      spread: 18,
      speedMin: 18,
      speedMax: 72,
      upDraft: 95,
      sizeMin: 10,
      sizeMax: 20,
      lifeMin: 520,
      lifeMax: 1050,
    });

    fx.addUpdater((mt) => {
      helixG.clear();
      const dur = 1420;
      if (mt > dur) return;

      const p = mt / dur;
      const grow = easeOutCubic(Math.min(1, p / 0.34));
      const fade = p < 0.14 ? p / 0.14 : p < 0.68 ? 1 : Math.max(0, 1 - (p - 0.68) / 0.32);

      drawRotatedEllipse(helixG, pt.x, pt.y + 14, 28 * grow, 11 * grow, 0, {
        width: 1.5,
        color: hexToInt(MINT),
        alpha: 0.72 * fade,
      });

      const heightPx = 152 * grow;
      const baseY = pt.y + 18;
      const steps = 32;
      const spin = (mt / 1000) * 4.8;

      for (let strand = 0; strand < 2; strand++) {
        const pts = [];
        const phaseOffset = strand * Math.PI;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const env = Math.sin(t * Math.PI);
          const rx = (26 - t * 8) * env;
          const ang = t * Math.PI * 3.4 - spin + phaseOffset;
          pts.push({
            x: pt.x + Math.cos(ang) * rx,
            y: baseY - t * heightPx + Math.sin(ang) * 4,
          });
        }
        const hex = strand === 0 ? EMERALD : SOFT_YELLOW;
        drawStrokePath(helixG, pts, { colorHex: hex, width: 3.4 * fade, alpha: 0.5 * fade });
        drawStrokePath(helixG, pts, { colorHex: '#FFFFFF', width: 1.3 * fade, alpha: 0.9 * fade });
      }
    });
  },

  // ==================== 5. ตราตรึงห้วงดารา (Astral Stasis) ====================
  // กรอบข้าวหลามตัด 4 มุมบีบเข้าล็อก + หน้าปัดนาฬิกา 12 ขีด & เข็มสั้น-ยาวที่หมุนแล้ว "หยุดกึก"
  astral_stasis(fx, { fxCenter, hitPoints }) {
    fx.setDuration(1850);
    const pt = hitPoints[0] || fxCenter;
    const lockAt = 420;

    const clockG = new Graphics();
    clockG.blendMode = 'add';
    fx.addChild(clockG);

    addCrispImpactFlare(fx, pt.x, pt.y, BRIGHT_YELLOW, {
      delay: lockAt,
      dur: 540,
      maxSize: 142,
      glintWidth: 184,
      spinRad: 0.25,
      peak: 0.95,
    });

    fx.spawnParticles(pt.x, pt.y, 20, [BRIGHT_YELLOW, CYAN, VIOLET, STAR_WHITE], {
      kind: 'star',
      delayBase: lockAt,
      speedMin: 40,
      speedMax: 165,
      sizeMin: 10,
      sizeMax: 20,
    });

    fx.addUpdater((mt) => {
      clockG.clear();
      const dur = 1650;
      if (mt > dur) return;

      const fade = mt < 1150 ? 1 : Math.max(0, 1 - (mt - 1150) / 500);
      const locked = mt >= lockAt;
      const p = Math.min(1, mt / lockAt);
      const lockSnap = easeOutExpo(p);

      const diamondR = locked ? 46 : 86 - lockSnap * 40;
      const cornerLen = 13;
      const diagDirs = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ];
      for (let i = 0; i < 4; i++) {
        const [dx, dy] = diagDirs[i];
        const vx = pt.x + dx * diamondR;
        const vy = pt.y + dy * diamondR;
        const pAx = vx + (-dx + dy) * (cornerLen * 0.72);
        const pAy = vy + (-dy - dx) * (cornerLen * 0.72);
        const pBx = vx + (-dx - dy) * (cornerLen * 0.72);
        const pBy = vy + (-dy + dx) * (cornerLen * 0.72);
        clockG.moveTo(pAx, pAy).lineTo(vx, vy).lineTo(pBx, pBy);
        clockG.stroke({
          width: locked ? 2.4 : 1.8,
          color: hexToInt(i % 2 === 0 ? BRIGHT_YELLOW : CYAN),
          alpha: 0.95 * fade,
          cap: 'round',
          join: 'round',
        });
      }

      const faceR = 34;
      clockG.circle(pt.x, pt.y, faceR).stroke({
        width: 1.4,
        color: hexToInt(CYAN),
        alpha: 0.78 * fade,
      });
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        const isQuarter = i % 3 === 0;
        const rIn = faceR - (isQuarter ? 7 : 3.5);
        clockG
          .moveTo(pt.x + Math.cos(a) * rIn, pt.y + Math.sin(a) * rIn)
          .lineTo(pt.x + Math.cos(a) * faceR, pt.y + Math.sin(a) * faceR);
        clockG.stroke({
          width: isQuarter ? 1.9 : 1.0,
          color: hexToInt(isQuarter ? BRIGHT_YELLOW : STAR_WHITE),
          alpha: (isQuarter ? 0.95 : 0.62) * fade,
        });
      }

      const recoil = locked && mt < lockAt + 140
        ? Math.sin(((mt - lockAt) / 140) * Math.PI) * 0.14
        : 0;
      const minAng = locked ? -Math.PI / 2 + recoil : -Math.PI / 2 - (1 - lockSnap) * Math.PI * 4;
      const hrAng = locked ? 0 - recoil * 0.5 : -(1 - lockSnap) * Math.PI * 1.4;

      clockG
        .moveTo(pt.x, pt.y)
        .lineTo(pt.x + Math.cos(minAng) * (faceR * 0.8), pt.y + Math.sin(minAng) * (faceR * 0.8));
      clockG.stroke({ width: 2.0, color: 0xffffff, alpha: fade, cap: 'round' });

      clockG
        .moveTo(pt.x, pt.y)
        .lineTo(pt.x + Math.cos(hrAng) * (faceR * 0.52), pt.y + Math.sin(hrAng) * (faceR * 0.52));
      clockG.stroke({ width: 2.2, color: hexToInt(BRIGHT_YELLOW), alpha: fade, cap: 'round' });

      clockG.circle(pt.x, pt.y, 2.6).fill({ color: 0xffffff, alpha: fade });

      if (locked && mt < lockAt + 560) {
        const bp = (mt - lockAt) / 560;
        const bFade = Math.pow(1 - bp, 1.5);
        drawRegularPolygon(clockG, pt.x, pt.y, 44 + easeOutExpo(bp) * 56, 4, 0, {
          width: Math.max(0.8, 2.2 * bFade),
          color: hexToInt(BRIGHT_YELLOW),
          alpha: 0.92 * bFade,
        });
        drawRegularPolygon(clockG, pt.x, pt.y, 38 + easeOutExpo(bp) * 44, 4, Math.PI / 4, {
          width: Math.max(0.7, 1.5 * bFade),
          color: hexToInt(VIOLET),
          alpha: 0.75 * bFade,
        });
      }
    });
  },

  // ==================== 6. ★ BURST: ลมหายใจมังกรดารา (Astral Dragon's Breath) ====================
  // ประตูวงรีแนวตั้งหน้าเอลิเซีย + ลำแสงคมเพรียวไม่หนาเตอะ + เกลียวทองคู่ + หัวดาว 4 แฉก + ประกายดาวลอยตาม
  astral_dragons_breath(fx, { fxOrigin, fxDest, fxCenter, hitPoints, ts }) {
    fx.setDuration(3480);
    const p1 = fxOrigin;
    const rawP2 = fxDest || fxCenter;
    const dx = rawP2.x - p1.x;
    const dy = rawP2.y - p1.y;
    const rawDist = Math.hypot(dx, dy);
    const ang = rawDist > 4 ? Math.atan2(dy, dx) : 0;
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);
    const nx = -uy;
    const ny = ux;
    const beamLen = Math.max(ts * 9, rawDist + ts * 1.5);
    const p2 = {
      x: p1.x + ux * beamLen,
      y: p1.y + uy * beamLen,
    };

    const gateCenter = { x: p1.x + ux * 26, y: p1.y + uy * 26 };
    const fireAt = 1300;
    const shootDur = 400;
    const beamDur = 1520;
    const beamWidthPx = ts * 2.15;

    const darkBeamG = new Graphics();
    darkBeamG.blendMode = 'normal';
    fx.addChild(darkBeamG);

    const gateG = new Graphics();
    gateG.blendMode = 'add';
    fx.addChild(gateG);

    const beamG = new Graphics();
    beamG.blendMode = 'add';
    fx.addChild(beamG);

    const coreGlow = new Sprite(getGlowTexture(BRIGHT_YELLOW));
    coreGlow.anchor.set(0.5);
    coreGlow.position.set(gateCenter.x, gateCenter.y);
    coreGlow.alpha = 0;
    coreGlow.blendMode = 'add';
    fx.addChild(coreGlow);

    const leadingStarGroup = new Container();
    leadingStarGroup.position.set(gateCenter.x, gateCenter.y);
    leadingStarGroup.alpha = 0;

    const leadingStar = new Sprite(getLeadingFourPointStarTexture());
    leadingStar.anchor.set(0.5);
    leadingStar.blendMode = 'add';

    const leadingInnerSpark = new Sprite(getCrispCrossFlareTexture(BRIGHT_YELLOW));
    leadingInnerSpark.anchor.set(0.5);
    leadingInnerSpark.blendMode = 'add';

    leadingStarGroup.addChild(leadingStar, leadingInnerSpark);
    fx.addChild(leadingStarGroup);

    const beamStreamers = [];
    for (let i = 0; i < 32; i++) {
      const hex = YELLOW_ACCENT_STARS[i % YELLOW_ACCENT_STARS.length];
      const sp = new Sprite(getSparkTexture(hex));
      sp.anchor.set(0.5);
      const baseSz = rand(18, 32);
      const baseW = baseSz * 1.9;
      const baseH = baseSz * 0.3;
      sp.width = baseW;
      sp.height = baseH;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);

      const perp0 = rand(-beamWidthPx * 0.42, beamWidthPx * 0.42);
      const perpSpread = Math.sign(perp0 || (i % 2 === 0 ? 1 : -1)) * rand(14, 52) + rand(-14, 14);
      const startDist = rand(0, beamLen * 0.25);
      const travelDist = rand(beamLen * 0.5, beamLen * 0.94);

      beamStreamers.push({
        node: sp,
        baseW,
        baseH,
        delay: rand(0, 880),
        life: rand(320, 580),
        startDist,
        travelDist,
        perp0,
        perpSpread,
        waveAmp: rand(2, 7),
        phase: rand(0, Math.PI * 2),
        streakAng: ang + Math.atan2(perpSpread, travelDist),
      });
    }

    const spineStarCount = Math.max(7, Math.min(12, Math.round(beamLen / (ts * 1.1))));
    const spineStars = Array.from({ length: spineStarCount }).map((_, i) => {
      const frac = (i + 0.5) / spineStarCount;
      const dist = Math.min(beamLen * 0.96, frac * beamLen + rand(-ts * 0.1, ts * 0.1));
      const isMega = i % 2 === 0;
      const hex = isMega ? BRIGHT_YELLOW : MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      const baseSz = isMega ? rand(66, 86) : rand(48, 64);

      const sp = new Sprite(getCrispCrossFlareTexture(hex));
      sp.anchor.set(0.5);
      sp.width = baseSz;
      sp.height = baseSz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);

      return {
        node: sp,
        dist,
        perp: (i % 2 === 0 ? 1 : -1) * rand(0, beamWidthPx * 0.16),
        driftAlong: rand(16, 36),
        baseSz,
        spawnAt: null,
        phase: rand(0, Math.PI * 2),
        rot0: rand(0, Math.PI * 2),
        rotSpd: (i % 2 === 0 ? 1 : -1) * rand(0.002, 0.004),
      };
    });

    const driftingBeamStars = Array.from({ length: 38 }).map((_, i) => {
      const hex = i % 3 !== 2 ? YELLOW_ACCENT_STARS[i % 4] : MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      const useBig = i % 5 === 0;
      const sp = new Sprite(useBig ? getCrispCrossFlareTexture(hex) : getStarTexture(hex));
      sp.anchor.set(0.5);
      const baseSz = useBig ? rand(28, 42) : rand(12, 24);
      sp.width = baseSz;
      sp.height = baseSz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);

      const side = i % 2 === 0 ? 1 : -1;
      const band = i % 4 === 0 ? rand(0.1, 0.34) : rand(0.32, 0.72);
      return {
        node: sp,
        baseSz,
        dist0: rand(ts * 0.35, beamLen * 0.96),
        perp0: side * beamWidthPx * band,
        gentleAlongSpeed: rand(24, 62),
        gentlePerpDrift: side * rand(8, 24),
        bobAmp: rand(3, 8),
        spawnAt: null,
        lingerLife: rand(1680, 2120),
        phase: rand(0, Math.PI * 2),
        rot0: rand(0, Math.PI * 2),
        rotSpd: (i % 2 === 0 ? 1 : -1) * rand(0.0018, 0.004),
      };
    });

    addCrispImpactFlare(fx, gateCenter.x, gateCenter.y, BRIGHT_YELLOW, {
      delay: fireAt,
      dur: 640,
      maxSize: 220,
      glintWidth: 270,
      peak: 0.98,
    });
    fx.addShockwave(gateCenter.x, gateCenter.y, BRIGHT_YELLOW, 18, ts * 2.0, fireAt, 720, 0.85);
    fx.addShockwave(gateCenter.x, gateCenter.y, EMERALD, 14, ts * 2.3, fireAt + 95, 720, 0.72);

    hitPoints.forEach((pt, idx) => {
      const ptDist = Math.hypot(pt.x - p1.x, pt.y - p1.y);
      const hitFrac = Math.min(1, ptDist / Math.max(1, beamLen));
      const d = fireAt + Math.round(hitFrac * shootDur) + idx * 20;
      addCrispImpactFlare(fx, pt.x, pt.y, BRIGHT_YELLOW, {
        delay: d,
        dur: 560,
        maxSize: 175,
        glintWidth: 220,
        peak: 0.96,
      });
      fx.spawnParticles(pt.x, pt.y, 18, YELLOW_ACCENT_STARS, {
        kind: 'spark',
        delayBase: d,
        speedMin: 110,
        speedMax: 280,
        sizeMin: 11,
        sizeMax: 24,
      });
    });

    const chargeStars = Array.from({ length: 18 }).map((_, i) => {
      const sp = new Sprite(getStarTexture(YELLOW_ACCENT_STARS[i % YELLOW_ACCENT_STARS.length]));
      sp.anchor.set(0.5);
      const sz = rand(12, 22);
      sp.width = sz;
      sp.height = sz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return {
        node: sp,
        ang0: (i / 18) * Math.PI * 2,
        r0: rand(ts * 1.15, ts * 2.1),
      };
    });

    const spiralCycles = Math.max(2.2, beamLen / (ts * 3.1));

    fx.addUpdater((mt) => {
      darkBeamG.clear();
      gateG.clear();
      beamG.clear();

      if (mt < fireAt + beamDur) {
        const gateIn = easeOutExpo(Math.min(1, mt / 420));
        const gateOut = mt < fireAt + beamDur * 0.58
          ? 1
          : Math.max(0, 1 - (mt - (fireAt + beamDur * 0.58)) / (beamDur * 0.42));
        const gateAlpha = gateIn * gateOut;
        const gateH = ts * 1.75 * (0.35 + gateIn * 0.65);
        const gateW = gateH * 0.34;
        const breathe = 1 + Math.sin(mt * 0.018) * 0.05;

        drawRotatedEllipse(gateG, gateCenter.x, gateCenter.y, gateW * breathe, gateH * breathe, ang, {
          width: 2.4,
          color: hexToInt(EMERALD),
          alpha: 0.9 * gateAlpha,
        });
        drawRotatedEllipse(gateG, gateCenter.x, gateCenter.y, gateW * 0.72 * breathe, gateH * 0.76 * breathe, ang, {
          width: 1.8,
          color: hexToInt(BRIGHT_YELLOW),
          alpha: 0.95 * gateAlpha,
        });

        const gate2X = gateCenter.x + ux * 24;
        const gate2Y = gateCenter.y + uy * 24;
        drawRotatedEllipse(gateG, gate2X, gate2Y, gateW * 0.55, gateH * 0.58, ang, {
          width: 1.4,
          color: hexToInt(CYAN),
          alpha: 0.72 * gateAlpha,
        });

        const topX = gateCenter.x + nx * (gateH * 1.18);
        const topY = gateCenter.y + ny * (gateH * 1.18);
        const botX = gateCenter.x - nx * (gateH * 1.18);
        const botY = gateCenter.y - ny * (gateH * 1.18);
        gateG.moveTo(gateCenter.x + nx * (gateH * 0.82), gateCenter.y + ny * (gateH * 0.82)).lineTo(topX, topY);
        gateG.moveTo(gateCenter.x - nx * (gateH * 0.82), gateCenter.y - ny * (gateH * 0.82)).lineTo(botX, botY);
        gateG.stroke({ width: 1.8, color: hexToInt(SOFT_YELLOW), alpha: 0.88 * gateAlpha, cap: 'round' });
      }

      if (mt < fireAt) {
        const p = easeInOutCubic(mt / fireAt);
        const sz = 34 + p * 145 + Math.sin(mt * 0.045) * 8;
        coreGlow.width = sz;
        coreGlow.height = sz;
        coreGlow.alpha = 0.22 + p * 0.65;

        for (const cs of chargeStars) {
          const dist = cs.r0 * (1 - Math.pow(p, 1.35));
          const a = cs.ang0 + p * 5.0;
          cs.node.position.set(gateCenter.x + Math.cos(a) * dist, gateCenter.y + Math.sin(a) * dist);
          cs.node.rotation = mt * 0.012;
          cs.node.alpha = Math.sin(p * Math.PI) * 0.92;
        }

        if (mt > 520) {
          const aimP = (mt - 520) / (fireAt - 520);
          beamG.moveTo(gateCenter.x, gateCenter.y).lineTo(p2.x, p2.y);
          beamG.stroke({ width: 2 + aimP * 5, color: hexToInt(WARM_YELLOW), alpha: aimP * 0.35, cap: 'round' });
          beamG.moveTo(gateCenter.x, gateCenter.y).lineTo(p2.x, p2.y);
          beamG.stroke({ width: 1.2 + aimP * 2.2, color: hexToInt(BRIGHT_YELLOW), alpha: aimP * 0.88, cap: 'round' });

          const starScale = 0.32 + easeOutExpo(aimP) * 0.78;
          leadingStarGroup.alpha = Math.min(1, aimP * 1.25);
          leadingStarGroup.position.set(gateCenter.x, gateCenter.y);
          leadingStar.width = 152 * starScale;
          leadingStar.height = 152 * starScale;
          leadingStar.rotation = aimP * 2.2;
          leadingInnerSpark.width = 84 * starScale;
          leadingInnerSpark.height = 84 * starScale;
          leadingInnerSpark.rotation = -aimP * 3.0 + Math.PI / 4;
        }

        beamG.circle(gateCenter.x, gateCenter.y, 7 + p * 16).fill({ color: 0xffffff, alpha: 0.45 + p * 0.55 });
        beamG.circle(gateCenter.x, gateCenter.y, 12 + p * 22).stroke({ width: 2.2, color: hexToInt(BRIGHT_YELLOW), alpha: 0.55 + p * 0.45 });
        return;
      }

      for (const cs of chargeStars) cs.node.alpha = 0;

      const bt = mt - fireAt;
      const extendP = easeOutCubic(Math.min(1, bt / shootDur));
      const curBeamLen = beamLen * extendP;
      const curEnd = {
        x: gateCenter.x + ux * curBeamLen,
        y: gateCenter.y + uy * curBeamLen,
      };

      const beamActive = bt <= beamDur;
      const bp = Math.min(1, bt / beamDur);
      const fade = !beamActive ? 0 : bp < 0.56 ? 1 : Math.max(0, 1 - (bp - 0.56) / 0.44);
      const pulse = 0.94 + Math.sin(bt * 0.04) * 0.07;
      const widthScale = 0.38 + fade * 0.62;

      if (beamActive && fade > 0.01) {
        coreGlow.width = 165 * pulse;
        coreGlow.height = 165 * pulse;
        coreGlow.alpha = fade * 0.78;

        darkBeamG.moveTo(gateCenter.x, gateCenter.y).lineTo(curEnd.x, curEnd.y);
        darkBeamG.stroke({
          width: beamWidthPx * 0.68 * pulse * widthScale,
          color: hexToInt(COSMOS_DEEP),
          alpha: 0.36 * fade,
          cap: 'round',
        });

        beamG.moveTo(gateCenter.x, gateCenter.y).lineTo(curEnd.x, curEnd.y);
        beamG.stroke({ width: beamWidthPx * 0.58 * pulse * widthScale, color: hexToInt(VIOLET), alpha: 0.28 * fade, cap: 'round' });
        beamG.moveTo(gateCenter.x, gateCenter.y).lineTo(curEnd.x, curEnd.y);
        beamG.stroke({ width: beamWidthPx * 0.42 * pulse * widthScale, color: hexToInt(EMERALD), alpha: 0.46 * fade, cap: 'round' });
        beamG.moveTo(gateCenter.x, gateCenter.y).lineTo(curEnd.x, curEnd.y);
        beamG.stroke({ width: beamWidthPx * 0.26 * pulse * widthScale, color: hexToInt(CYAN), alpha: 0.55 * fade, cap: 'round' });
        beamG.moveTo(gateCenter.x, gateCenter.y).lineTo(curEnd.x, curEnd.y);
        beamG.stroke({ width: beamWidthPx * 0.16 * pulse * widthScale, color: hexToInt(BRIGHT_YELLOW), alpha: 0.85 * fade, cap: 'round' });
        beamG.moveTo(gateCenter.x, gateCenter.y).lineTo(curEnd.x, curEnd.y);
        beamG.stroke({ width: beamWidthPx * 0.075 * pulse * widthScale, color: 0xffffff, alpha: 0.98 * fade, cap: 'round' });

        const curCycles = Math.max(0.45, spiralCycles * extendP);
        const spiralAmp = beamWidthPx * 0.48 * (0.65 + fade * 0.35);
        const phase = -bt * 0.015;
        const yellowHelix1 = sampleSineWavePath(gateCenter, curEnd, curCycles, spiralAmp, phase, 44);
        const yellowHelix2 = sampleSineWavePath(gateCenter, curEnd, curCycles, spiralAmp, phase + Math.PI, 44);

        drawStrokePath(beamG, yellowHelix1, { colorHex: WARM_YELLOW, width: 6.2 * fade, alpha: 0.32 * fade });
        drawStrokePath(beamG, yellowHelix1, { colorHex: BRIGHT_YELLOW, width: 3.0 * fade, alpha: 0.95 * fade });
        drawStrokePath(beamG, yellowHelix1, { colorHex: '#FFFFFF', width: 1.2 * fade, alpha: 0.92 * fade });

        drawStrokePath(beamG, yellowHelix2, { colorHex: GOLD, width: 5.0 * fade, alpha: 0.28 * fade });
        drawStrokePath(beamG, yellowHelix2, { colorHex: SOFT_YELLOW, width: 2.3 * fade, alpha: 0.88 * fade });

        const headPulse = (1.06 + Math.sin(bt * 0.036) * 0.08) * (0.72 + fade * 0.34);
        leadingStarGroup.position.set(curEnd.x, curEnd.y);
        leadingStarGroup.alpha = Math.min(1, fade * 1.15);
        leadingStar.width = 166 * headPulse;
        leadingStar.height = 166 * headPulse;
        leadingStar.rotation = bt * 0.0055;
        leadingInnerSpark.width = 92 * headPulse;
        leadingInnerSpark.height = 92 * headPulse;
        leadingInnerSpark.rotation = -bt * 0.0085 + Math.PI / 4;
      } else {
        coreGlow.alpha = 0;
        leadingStarGroup.alpha = 0;
      }

      for (const s of beamStreamers) {
        const lt = bt - s.delay;
        if (lt < 0 || lt > s.life || !beamActive) {
          s.node.alpha = 0;
          continue;
        }
        const sp = lt / s.life;
        const distAlong = s.startDist + easeOutCubic(sp) * s.travelDist;
        if (distAlong > curBeamLen + 20) {
          s.node.alpha = 0;
          continue;
        }
        const perp = s.perp0 + sp * s.perpSpread + Math.sin(sp * Math.PI * 2 + s.phase) * s.waveAmp;
        s.node.position.set(gateCenter.x + ux * distAlong + nx * perp, gateCenter.y + uy * distAlong + ny * perp);
        const lifeAlpha = sp < 0.12 ? sp / 0.12 : Math.pow(1 - (sp - 0.12) / 0.88, 1.25);
        s.node.alpha = Math.min(1, lifeAlpha * fade);
        s.node.width = s.baseW * (0.75 + Math.sin(sp * Math.PI) * 0.5);
        s.node.height = s.baseH * (0.7 + (1 - sp) * 0.45);
        s.node.rotation = s.streakAng;
      }

      for (const st of spineStars) {
        if (curBeamLen < st.dist || fade <= 0.01) {
          st.node.alpha = 0;
          continue;
        }
        if (st.spawnAt === null) st.spawnAt = bt;
        const age = bt - st.spawnAt;
        const popScale = age < 110 ? 0.35 + easeOutExpo(age / 110) * 0.88 : 1.23 - Math.min(0.24, ((age - 110) / 260) * 0.24);
        const twinkle = 0.86 + Math.sin(age * 0.022 + st.phase) * 0.2;
        const finalScale = popScale * twinkle * (0.55 + fade * 0.45);

        const curDist = st.dist + bp * st.driftAlong;
        st.node.position.set(gateCenter.x + ux * curDist + nx * st.perp, gateCenter.y + uy * curDist + ny * st.perp);
        st.node.width = st.baseSz * finalScale;
        st.node.height = st.baseSz * finalScale;
        st.node.rotation = st.rot0 + age * st.rotSpd;
        st.node.alpha = Math.min(1, fade * 1.05);
      }

      for (const ds of driftingBeamStars) {
        if (curBeamLen < ds.dist0) {
          ds.node.alpha = 0;
          continue;
        }
        if (ds.spawnAt === null) ds.spawnAt = bt;
        const age = bt - ds.spawnAt;
        if (age > ds.lingerLife) {
          ds.node.alpha = 0;
          continue;
        }
        const p = age / ds.lingerLife;
        const secAge = age / 1000;
        const driftAlong = secAge * ds.gentleAlongSpeed;
        const perp =
          ds.perp0 +
          easeOutCubic(p) * ds.gentlePerpDrift +
          Math.sin(secAge * 3.2 + ds.phase) * ds.bobAmp;

        ds.node.position.set(
          gateCenter.x + ux * (ds.dist0 + driftAlong) + nx * perp,
          gateCenter.y + uy * (ds.dist0 + driftAlong) + ny * perp
        );

        const tw = 0.65 + (Math.sin(age * 0.016 + ds.phase) + 1) * 0.22;
        const pop = p < 0.12 ? easeOutExpo(p / 0.12) : 1;
        const fadeOut = p < 0.62 ? 1 : Math.pow(1 - (p - 0.62) / 0.38, 1.35);
        const sz = ds.baseSz * pop * (0.82 + tw * 0.34) * (0.7 + fadeOut * 0.3);

        ds.node.width = Math.max(1, sz);
        ds.node.height = Math.max(1, sz);
        ds.node.rotation = ds.rot0 + age * ds.rotSpd;
        ds.node.alpha = Math.min(1, pop * tw * fadeOut);
      }
    });
  },
};