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
const COSMOS_NAVY = '#1D2A43';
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

// ==================== Texture 1: ม่านท้องฟ้ากลางคืนเนบิวลาหลากสี ====================
function getCosmicNightSkyTexture(variant = 'galaxy') {
  return getLocalTexture(`elysia:nightsky_v3:${variant}`, 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = w * 0.48;
    const isShield = variant === 'shield';

    const base = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    base.addColorStop(0, isShield ? 'rgba(4, 8, 22, 0.62)' : 'rgba(3, 5, 18, 0.94)');
    base.addColorStop(0.52, isShield ? 'rgba(10, 18, 42, 0.48)' : 'rgba(9, 16, 40, 0.86)');
    base.addColorStop(0.8, isShield ? 'rgba(22, 34, 60, 0.24)' : 'rgba(22, 34, 60, 0.54)');
    base.addColorStop(1, 'rgba(4, 7, 22, 0)');
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    const cloudScale = isShield ? 0.65 : 1;
    const clouds =
      variant === 'supernova'
        ? [
            [cx - 34, cy - 26, 68, ROSE, 0.48],
            [cx + 38, cy - 18, 64, GOLD, 0.5],
            [cx + 16, cy + 36, 70, VIOLET, 0.5],
            [cx - 32, cy + 28, 62, CYAN, 0.44],
            [cx, cy, 58, EMERALD, 0.4],
          ]
        : [
            [cx - 36, cy - 22, 70, VIOLET, 0.44 * cloudScale],
            [cx + 34, cy - 26, 66, EMERALD, 0.48 * cloudScale],
            [cx + 26, cy + 34, 68, CYAN, 0.44 * cloudScale],
            [cx - 28, cy + 30, 62, ROSE, 0.4 * cloudScale],
            [cx, cy - 4, 54, BRIGHT_YELLOW, 0.3 * cloudScale],
          ];

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [nx, ny, nr, hex, alpha] of clouds) {
      const ng = ctx.createRadialGradient(nx, ny, 2, nx, ny, nr);
      ng.addColorStop(0, hexToRgba(hex, alpha));
      ng.addColorStop(0.55, hexToRgba(hex, alpha * 0.36));
      ng.addColorStop(1, hexToRgba(hex, 0));
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(nx, ny, nr, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 68; i++) {
      const a = i * 2.39996;
      const dist = Math.sqrt((i + 1) / 68) * (r * 0.87);
      const sx = cx + Math.cos(a) * dist;
      const sy = cy + Math.sin(a) * dist;
      const hex = MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      const isBright = i % 4 === 0;

      if (isBright) {
        const len = 6 + (i % 4) * 1.6;
        ctx.strokeStyle = hexToRgba(hex, 0.94);
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(sx - len, sy);
        ctx.lineTo(sx + len, sy);
        ctx.moveTo(sx, sy - len);
        ctx.lineTo(sx, sy + len);
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.0, 0, Math.PI * 2);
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

// ==================== Texture 2: วงแหวนดาราจักร 12 แฉกเส้นเพรียวไล่สี ====================
function getCelestialMandalaTexture() {
  return getLocalTexture('elysia:mandala_v3', 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = 108;

    ctx.save();
    const ringGrad = ctx.createLinearGradient(16, 16, w - 16, h - 16);
    ringGrad.addColorStop(0, EMERALD);
    ringGrad.addColorStop(0.25, CYAN);
    ringGrad.addColorStop(0.5, VIOLET);
    ringGrad.addColorStop(0.75, ROSE);
    ringGrad.addColorStop(1, BRIGHT_YELLOW);

    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = ringGrad;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    const polyColors = [EMERALD, BRIGHT_YELLOW, CYAN];
    for (let p = 0; p < 3; p++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((p * Math.PI) / 6);
      ctx.strokeStyle = hexToRgba(polyColors[p], 0.85);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const px = Math.cos(a) * (r * 0.86);
        const py = Math.sin(a) * (r * 0.86);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const sx = cx + Math.cos(a) * (r * 0.95);
      const sy = cy + Math.sin(a) * (r * 0.95);
      const hex = MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      const starR = i % 3 === 0 ? 8.5 : 5.5;

      ctx.fillStyle = hex;
      ctx.beginPath();
      ctx.moveTo(sx, sy - starR);
      ctx.quadraticCurveTo(sx + 1.6, sy - 1.6, sx + starR, sy);
      ctx.quadraticCurveTo(sx + 1.6, sy + 1.6, sx, sy + starR);
      ctx.quadraticCurveTo(sx - 1.6, sy + 1.6, sx - starR, sy);
      ctx.quadraticCurveTo(sx - 1.6, sy - 1.6, sx, sy - starR);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = hexToRgba(STAR_WHITE, 0.82);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });
}

// ==================== Texture 3: ดวงดาว 4 แฉกเจิดจ้าพร้อมประกายสีเหลือง (หัวนำลำแสงท่าไม้ตาย แทนทรงหัวจรวด) ====================
function getLeadingFourPointStarTexture() {
  return getLocalTexture('elysia:leading_4star_yellow_v1', 224, 224, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    ctx.save();
    // 1. วงออร่าสีเหลืองทอง-มรกต-มุกนุ่มฟุ้ง
    const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, 102);
    halo.addColorStop(0, '#FFFFFF');
    halo.addColorStop(0.2, hexToRgba(BRIGHT_YELLOW, 0.95));
    halo.addColorStop(0.45, hexToRgba(WARM_YELLOW, 0.56));
    halo.addColorStop(0.72, hexToRgba(EMERALD, 0.24));
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 102, 0, Math.PI * 2);
    ctx.fill();

    // ตัวช่วยวาดดาว 4 แฉกปลายแหลมโค้งเว้า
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

    // 2. แฉกเฉียงขนาดย่อมสีเหลืองอ่อนเสริมมิติประกาย
    drawFourPointStar(44, 6.5, hexToRgba(SOFT_YELLOW, 0.65), Math.PI / 4);

    // 3. ดวงดาว 4 แฉกหลักสีเหลืองทองเจิดจ้า + แกนในสีขาวสว่าง
    const starGrad = ctx.createRadialGradient(cx, cy, 6, cx, cy, 102);
    starGrad.addColorStop(0, '#FFFFFF');
    starGrad.addColorStop(0.32, BRIGHT_YELLOW);
    starGrad.addColorStop(0.72, WARM_YELLOW);
    starGrad.addColorStop(1, hexToRgba(GOLD, 0.35));
    drawFourPointStar(104, 15, starGrad, 0);
    drawFourPointStar(84, 8.5, '#FFFFFF', 0);

    // 4. วงแหวนแสงบางๆ และประกายดาวสีเหลือง 6 ดวงลอยรอบดวงดาว 4 แฉก
    ctx.strokeStyle = hexToRgba(SOFT_YELLOW, 0.78);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.stroke();

    const miniSparks = [
      [cx - 48, cy - 42, 11],
      [cx + 50, cy - 38, 13],
      [cx + 44, cy + 46, 10],
      [cx - 46, cy + 44, 12],
      [cx - 66, cy + 6, 8],
      [cx + 68, cy - 8, 9],
    ];
    for (const [sx, sy, sr] of miniSparks) {
      ctx.fillStyle = BRIGHT_YELLOW;
      ctx.beginPath();
      ctx.moveTo(sx, sy - sr);
      ctx.quadraticCurveTo(sx + sr * 0.22, sy - sr * 0.22, sx + sr, sy);
      ctx.quadraticCurveTo(sx + sr * 0.22, sy + sr * 0.22, sx, sy + sr);
      ctx.quadraticCurveTo(sx - sr * 0.22, sy + sr * 0.22, sx - sr, sy);
      ctx.quadraticCurveTo(sx - sr * 0.22, sy - sr * 0.22, sx, sy - sr);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx, sy, sr * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. แกนกลางสว่างจ้า
    const core = ctx.createRadialGradient(cx, cy, 1, cx, cy, 24);
    core.addColorStop(0, '#FFFFFF');
    core.addColorStop(0.55, hexToRgba(SOFT_YELLOW, 0.92));
    core.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  });
}

// ==================== Texture 4: ประกายดาว 8 แฉกขนาดใหญ่คมชัดสำหรับแนวลำแสง Burst ====================
function getBigBeamStarTexture(hex = BRIGHT_YELLOW) {
  return getLocalTexture(`elysia:big_beam_star:${hex}`, 128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 56);
    halo.addColorStop(0, '#FFFFFF');
    halo.addColorStop(0.22, hexToRgba(hex, 0.92));
    halo.addColorStop(0.54, hexToRgba(hex, 0.34));
    halo.addColorStop(1, hexToRgba(hex, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();

    const draw4Ray = (outerR, innerR, fillStyle, rotRad = 0) => {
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

    draw4Ray(42, 4.8, hexToRgba(hex, 0.82), Math.PI / 4);
    draw4Ray(62, 6.2, hexToRgba(hex, 0.96), 0);
    draw4Ray(48, 3.2, '#FFFFFF', 0);
    draw4Ray(26, 2.2, '#FFFFFF', Math.PI / 4);

    const core = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, 13);
    core.addColorStop(0, '#FFFFFF');
    core.addColorStop(0.55, 'rgba(255, 255, 255, 0.88)');
    core.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
  });
}

function addCosmicNightBackdrop(fx, x, y, maxDiameter, { delay = 0, dur = 1600, peak = 0.88, variant = 'galaxy', rotSpeed = 0.28 } = {}) {
  const sp = new Sprite(getCosmicNightSkyTexture(variant));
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

export const PIXI_ELYSIA_HANDLERS = {
  // ==================== 1. ศรดาราโปรยปราย (Starfall Bolts) ====================
  starfall_bolts(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2050);
    const center = fxCenter;

    addCosmicNightBackdrop(fx, center.x, center.y, areaR * 2.55, {
      dur: 1750,
      peak: 0.84,
      rotSpeed: 0.24,
    });

    const mandala = new Sprite(getCelestialMandalaTexture());
    mandala.anchor.set(0.5);
    mandala.position.set(center.x, center.y);
    mandala.width = areaR * 1.95;
    mandala.height = areaR * 1.95;
    mandala.blendMode = 'add';
    fx.addSpinner(mandala, 0.7, 1, 1650);

    const impactPts = [
      hitPoints[0] || center,
      { x: center.x - areaR * 0.56, y: center.y - areaR * 0.38 },
      { x: center.x + areaR * 0.54, y: center.y - areaR * 0.34 },
      { x: center.x - areaR * 0.48, y: center.y + areaR * 0.44 },
      { x: center.x + areaR * 0.52, y: center.y + areaR * 0.38 },
      { x: center.x, y: center.y - areaR * 0.54 },
      { x: center.x + areaR * 0.12, y: center.y + areaR * 0.5 },
    ];

    const cometPalette = [EMERALD, BRIGHT_YELLOW, CYAN, ROSE, VIOLET, MINT, GOLD];

    const trailG = new Graphics();
    trailG.blendMode = 'add';
    fx.addChild(trailG);

    const meteors = impactPts.map((pt, idx) => {
      const startAt = idx * 62;
      const flightDur = 215;
      const hitAt = startAt + flightDur;
      const skyPt = { x: pt.x - 145 + rand(-24, 24), y: pt.y - 290 + rand(-24, 24) };
      const mainHex = cometPalette[idx % cometPalette.length];

      const node = new Container();
      node.alpha = 0;

      const head = new Sprite(getTaperedCutTexture(mainHex, '#FFFFFF'));
      head.anchor.set(0.5);
      head.width = 86;
      head.height = 24;
      head.blendMode = 'add';

      const star = new Sprite(getStarTexture(STAR_WHITE));
      star.anchor.set(0.5);
      star.x = 24;
      star.width = 34;
      star.height = 34;
      star.blendMode = 'add';

      node.addChild(head, star);
      fx.addChild(node);

      fx.addGlowBurst(pt.x, pt.y, mainHex, 22, 154, hitAt, 480, 0.96);
      fx.addShockwave(pt.x, pt.y, mainHex, 8, 72, hitAt, 560, 0.92);
      fx.spawnParticles(pt.x, pt.y, 12, [mainHex, BRIGHT_YELLOW, STAR_WHITE, CYAN], {
        kind: 'star',
        delayBase: hitAt,
        speedMin: 65,
        speedMax: 215,
        sizeMin: 12,
        sizeMax: 26,
      });

      return { skyPt, pt, startAt, flightDur, hitAt, mainHex, node, star };
    });

    fx.addGlowBurst(center.x, center.y, STAR_WHITE, 34, areaR * 2.1, 520, 620, 0.94);
    fx.addShockwave(center.x, center.y, BRIGHT_YELLOW, 16, areaR * 1.15, 520, 680, 0.95);
    fx.addShockwave(center.x, center.y, VIOLET, 12, areaR * 1.24, 590, 660, 0.88);
    fx.spawnParticles(center.x, center.y, 28, MULTICOLOR_STARS, {
      kind: 'spark',
      delayBase: 515,
      speedMin: 95,
      speedMax: 275,
      sizeMin: 12,
      sizeMax: 26,
    });

    fx.addUpdater((mt) => {
      trailG.clear();

      const landed = meteors.filter((m) => mt >= m.hitAt && mt < 1450);
      if (landed.length >= 2) {
        const lineFade = mt < 1050 ? 0.72 : Math.max(0, 1 - (mt - 1050) / 400) * 0.72;
        for (let i = 0; i < landed.length - 1; i++) {
          const a = landed[i];
          const b = landed[i + 1];
          trailG.moveTo(a.pt.x, a.pt.y).lineTo(b.pt.x, b.pt.y);
          trailG.stroke({ width: 2.2, color: hexToInt(a.mainHex), alpha: lineFade, cap: 'round' });
          trailG.moveTo(a.pt.x, a.pt.y).lineTo(b.pt.x, b.pt.y);
          trailG.stroke({ width: 1, color: 0xffffff, alpha: lineFade * 0.9 });
        }
      }

      for (const m of meteors) {
        const lt = mt - m.startAt;
        if (lt < 0 || lt > m.flightDur) {
          m.node.alpha = 0;
          continue;
        }
        const p = easeOutCubic(lt / m.flightDur);
        const curX = m.skyPt.x + (m.pt.x - m.skyPt.x) * p;
        const curY = m.skyPt.y + (m.pt.y - m.skyPt.y) * p;
        const ang = Math.atan2(m.pt.y - m.skyPt.y, m.pt.x - m.skyPt.x);

        m.node.alpha = 1;
        m.node.position.set(curX, curY);
        m.node.rotation = ang;
        m.star.rotation = mt * 0.03;

        const tailP = Math.max(0, p - 0.56);
        const tailX = m.skyPt.x + (m.pt.x - m.skyPt.x) * tailP;
        const tailY = m.skyPt.y + (m.pt.y - m.skyPt.y) * tailP;
        trailG.moveTo(tailX, tailY).lineTo(curX, curY);
        trailG.stroke({ width: 10, color: hexToInt(m.mainHex), alpha: 0.45, cap: 'round' });
        trailG.moveTo(tailX, tailY).lineTo(curX, curY);
        trailG.stroke({ width: 4.2, color: hexToInt(m.mainHex), alpha: 0.85, cap: 'round' });
        trailG.moveTo(tailX, tailY).lineTo(curX, curY);
        trailG.stroke({ width: 1.8, color: 0xffffff, alpha: 0.98, cap: 'round' });
      }
    });
  },

  // ==================== 2. ม่านดารากาลพิทักษ์ (Celestial Aegis Dome) — พื้นหลังโปร่งบางขึ้น ไม่ทึบ ====================
  celestial_aegis_dome(fx, { fxOrigin, areaR }) {
    fx.setDuration(2200);
    const expandAt = 480;

    addCosmicNightBackdrop(fx, fxOrigin.x, fxOrigin.y, areaR * 2.45, {
      delay: 120,
      dur: 1950,
      peak: 0.54,
      variant: 'shield',
      rotSpeed: 0.2,
    });

    const mandalaOuter = new Sprite(getCelestialMandalaTexture());
    mandalaOuter.anchor.set(0.5);
    mandalaOuter.position.set(fxOrigin.x, fxOrigin.y);
    mandalaOuter.width = areaR * 1.82;
    mandalaOuter.height = areaR * 1.82;
    mandalaOuter.blendMode = 'add';
    fx.addSpinner(mandalaOuter, 0.55, 1, 2000);

    fx.addPillar(fxOrigin.x, fxOrigin.y + 20, EMERALD, 72, 265, 0, 600);
    fx.addPillar(fxOrigin.x, fxOrigin.y + 20, VIOLET, 40, 265, 70, 540);

    fx.addGlowBurst(fxOrigin.x, fxOrigin.y, STAR_WHITE, 40, areaR * 2.2, expandAt, 720, 0.82);
    fx.addShockwave(fxOrigin.x, fxOrigin.y, EMERALD, 20, areaR * 1.12, expandAt, 820, 0.94);
    fx.addShockwave(fxOrigin.x, fxOrigin.y, BRIGHT_YELLOW, 16, areaR * 1.06, expandAt + 85, 800, 0.88);
    fx.addShockwave(fxOrigin.x, fxOrigin.y, CYAN, 12, areaR * 1.18, expandAt + 170, 780, 0.84);
    fx.addShockwave(fxOrigin.x, fxOrigin.y, VIOLET, 10, areaR * 1.24, expandAt + 250, 760, 0.78);

    fx.spawnParticles(fxOrigin.x, fxOrigin.y, 46, MULTICOLOR_STARS, {
      kind: 'star',
      delayBase: expandAt,
      spread: areaR * 0.45,
      speedMin: 55,
      speedMax: 240,
      upDraft: 34,
      sizeMin: 14,
      sizeMax: 30,
    });
  },

  // ==================== 3. มหานวดาราปะทุ (Supernova Detonation) ====================
  supernova_detonation(fx, { fxCenter, areaR }) {
    fx.setDuration(2450);
    const boomAt = 640;

    addCosmicNightBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.65, {
      variant: 'supernova',
      dur: 2250,
      peak: 0.92,
      rotSpeed: -0.45,
    });

    const mandala = new Sprite(getCelestialMandalaTexture());
    mandala.anchor.set(0.5);
    mandala.position.set(fxCenter.x, fxCenter.y);
    mandala.width = areaR * 2.05;
    mandala.height = areaR * 2.05;
    mandala.blendMode = 'add';
    fx.addSpinner(mandala, -1.1, 1, 2100);

    const vortexG = new Graphics();
    vortexG.blendMode = 'add';
    fx.addChild(vortexG);

    const pullStars = Array.from({ length: 18 }).map((_, i) => {
      const hex = MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      const sp = new Sprite(getStarTexture(hex));
      sp.anchor.set(0.5);
      const sz = rand(14, 26);
      sp.width = sz;
      sp.height = sz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return {
        node: sp,
        ang0: (i / 18) * Math.PI * 2,
        r0: rand(areaR * 0.72, areaR * 1.15),
      };
    });

    fx.addUpdater((mt) => {
      vortexG.clear();
      if (mt < boomAt) {
        const p = easeInOutCubic(mt / boomAt);
        const r = Math.max(6, areaR * 0.88 * (1 - p * 0.88));
        vortexG.circle(fxCenter.x, fxCenter.y, r).stroke({ width: 4.5, color: hexToInt(ROSE), alpha: 0.4 + p * 0.58 });
        vortexG.circle(fxCenter.x, fxCenter.y, r * 0.75).stroke({ width: 3.2, color: hexToInt(CYAN), alpha: 0.4 + p * 0.55 });
        vortexG.circle(fxCenter.x, fxCenter.y, r * 0.5).stroke({ width: 2.8, color: hexToInt(BRIGHT_YELLOW), alpha: 0.5 + p * 0.5 });

        vortexG.circle(fxCenter.x, fxCenter.y, 10 + p * 26).fill({ color: hexToInt(COSMOS_DEEP), alpha: 0.95 });
        vortexG.circle(fxCenter.x, fxCenter.y, 8 + p * 22).stroke({ width: 4, color: 0xffffff, alpha: 0.65 + p * 0.35 });

        for (const ps of pullStars) {
          const dist = ps.r0 * (1 - Math.pow(p, 1.3));
          const a = ps.ang0 + p * 4.4;
          ps.node.position.set(fxCenter.x + Math.cos(a) * dist, fxCenter.y + Math.sin(a) * dist);
          ps.node.rotation = mt * 0.01;
          ps.node.alpha = Math.sin(p * Math.PI) * 0.96;
        }
      } else {
        for (const ps of pullStars) ps.node.alpha = 0;

        const bt = mt - boomAt;
        if (bt < 680) {
          const bp = bt / 680;
          const rayLen = areaR * (0.35 + easeOutExpo(bp) * 1.05);
          const fade = Math.pow(1 - bp, 1.4);
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2 + bp * 0.25;
            const hex = MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
            vortexG
              .moveTo(fxCenter.x, fxCenter.y)
              .lineTo(fxCenter.x + Math.cos(a) * rayLen, fxCenter.y + Math.sin(a) * rayLen);
            vortexG.stroke({ width: (i % 2 === 0 ? 7 : 4) * fade, color: hexToInt(hex), alpha: 0.85 * fade, cap: 'round' });
          }
        }
      }
    });

    fx.addGlowBurst(fxCenter.x, fxCenter.y, STAR_WHITE, 46, areaR * 2.65, boomAt, 760, 1.0);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, VIOLET, 34, areaR * 2.4, boomAt + 55, 880, 0.9);
    fx.addShockwave(fxCenter.x, fxCenter.y, BRIGHT_YELLOW, 22, areaR * 1.18, boomAt, 880, 0.98);
    fx.addShockwave(fxCenter.x, fxCenter.y, ROSE, 18, areaR * 1.26, boomAt + 80, 860, 0.94);
    fx.addShockwave(fxCenter.x, fxCenter.y, CYAN, 14, areaR * 1.34, boomAt + 160, 840, 0.9);
    fx.addShockwave(fxCenter.x, fxCenter.y, EMERALD, 10, areaR * 1.42, boomAt + 240, 820, 0.85);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 52, MULTICOLOR_STARS, {
      kind: 'star',
      delayBase: boomAt,
      speedMin: 85,
      speedMax: 340,
      sizeMin: 14,
      sizeMax: 34,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 40, MULTICOLOR_STARS, {
      kind: 'spark',
      delayBase: boomAt,
      speedMin: 120,
      speedMax: 365,
      sizeMin: 14,
      sizeMax: 30,
    });
  },

  // ==================== 4. หยาดแสงดารา (Starlight Mend) ====================
  starlight_mend(fx, { fxCenter, hitPoints }) {
    fx.setDuration(1600);
    const pt = hitPoints[0] || fxCenter;

    addCosmicNightBackdrop(fx, pt.x, pt.y, 142, { dur: 1450, peak: 0.78, rotSpeed: 0.35 });

    fx.addPillar(pt.x, pt.y + 20, EMERALD, 52, 225, 0, 820);
    fx.addPillar(pt.x, pt.y + 20, BRIGHT_YELLOW, 26, 225, 80, 740);
    fx.addGlowBurst(pt.x, pt.y, EMERALD, 22, 152, 90, 680, 0.92);
    fx.addShockwave(pt.x, pt.y, MINT, 8, 70, 140, 580, 0.92);
    fx.addShockwave(pt.x, pt.y, BRIGHT_YELLOW, 6, 58, 250, 560, 0.88);
    fx.addShockwave(pt.x, pt.y, CYAN, 6, 48, 360, 520, 0.82);

    fx.spawnParticles(pt.x, pt.y, 32, [MINT, EMERALD, BRIGHT_YELLOW, CYAN, ROSE, STAR_WHITE], {
      kind: 'star',
      delayBase: 30,
      speedMin: 28,
      speedMax: 135,
      upDraft: 78,
      sizeMin: 12,
      sizeMax: 26,
    });
  },

  // ==================== 5. ตราตรึงห้วงดารา (Astral Stasis) ====================
  astral_stasis(fx, { fxCenter, hitPoints }) {
    fx.setDuration(1950);
    const pt = hitPoints[0] || fxCenter;
    const lockAt = 420;

    addCosmicNightBackdrop(fx, pt.x, pt.y, 178, { dur: 1800, peak: 0.88, rotSpeed: -0.35 });

    const mandala = new Sprite(getCelestialMandalaTexture());
    mandala.anchor.set(0.5);
    mandala.position.set(pt.x, pt.y);
    mandala.width = 148;
    mandala.height = 148;
    mandala.blendMode = 'add';
    fx.addSpinner(mandala, 1.35, 1, 1750);

    const clockG = new Graphics();
    clockG.blendMode = 'add';
    fx.addChild(clockG);

    fx.addUpdater((mt) => {
      clockG.clear();
      if (mt > 1580) return;
      const p = Math.min(1, mt / lockAt);
      const fade = mt < 1150 ? 1 : Math.max(0, 1 - (mt - 1150) / 430);
      const r = 82 - easeOutExpo(p) * 36;

      clockG.circle(pt.x, pt.y, r).stroke({ width: 3.4, color: hexToInt(BRIGHT_YELLOW), alpha: 0.95 * fade });
      clockG.circle(pt.x, pt.y, r * 0.78).stroke({ width: 2.2, color: hexToInt(CYAN), alpha: 0.9 * fade });
      clockG.circle(pt.x, pt.y, r * 0.56).stroke({ width: 2, color: hexToInt(VIOLET), alpha: 0.85 * fade });

      const handAng = (1 - easeOutExpo(p)) * Math.PI * 2.2 - Math.PI / 2;
      clockG
        .moveTo(pt.x, pt.y)
        .lineTo(pt.x + Math.cos(handAng) * (r * 0.76), pt.y + Math.sin(handAng) * (r * 0.76));
      clockG.stroke({ width: 3.2, color: 0xffffff, alpha: fade });

      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + (1 - p) * 1.1;
        const hex = MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
        clockG
          .moveTo(pt.x + Math.cos(a) * (r - 12), pt.y + Math.sin(a) * (r - 12))
          .lineTo(pt.x + Math.cos(a) * (r + 18), pt.y + Math.sin(a) * (r + 18));
        clockG.stroke({ width: 3.2, color: hexToInt(hex), alpha: fade });
      }
    });

    fx.addGlowBurst(pt.x, pt.y, BRIGHT_YELLOW, 24, 168, lockAt, 560, 0.96);
    fx.addShockwave(pt.x, pt.y, BRIGHT_YELLOW, 12, 86, lockAt, 660, 0.96);
    fx.addShockwave(pt.x, pt.y, CYAN, 10, 74, lockAt + 80, 620, 0.9);
    fx.addShockwave(pt.x, pt.y, VIOLET, 8, 62, lockAt + 150, 580, 0.85);
    fx.spawnParticles(pt.x, pt.y, 32, MULTICOLOR_STARS, {
      kind: 'star',
      delayBase: lockAt,
      speedMin: 45,
      speedMax: 195,
      sizeMin: 12,
      sizeMax: 26,
    });
  },

  // ==================== 6. ★ BURST: ลมหายใจมังกรดารา — ยิงจากต้นไปปลายชัดเจน + หัวดาว 4 แฉกสีเหลือง + เกลียวสีเหลือง + ประกายดาวลอยตามหายช้ากว่าลำแสง ====================
  astral_dragons_breath(fx, { fxOrigin, fxDest, fxCenter, hitPoints, ts }) {
    fx.setDuration(3480); // จบพอดีกรอบ cleanupMs = 3550ms ใน vfxTimeline.js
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

    const fireAt = 1300;
    const shootDur = 400;  // 400ms ยิงพุ่งจากต้นไปปลายชัดเจน (หัวดาว 4 แฉกนำหน้าลำแสง)
    const beamDur = 1520;  // ลำแสงจางหายสมบูรณ์ที่ fireAt + 1520ms (2820ms)
    const beamWidthPx = ts * 2.9;

    // องก์ 1: ม่านท้องฟ้ากลางคืนใต้เท้าเอลิเซีย
    addCosmicNightBackdrop(fx, p1.x, p1.y, ts * 5.0, {
      dur: 3000,
      peak: 0.9,
      rotSpeed: 0.22,
    });

    const darkBeamG = new Graphics();
    darkBeamG.blendMode = 'normal';
    fx.addChild(darkBeamG);

    const mandalaOuter = new Sprite(getCelestialMandalaTexture());
    mandalaOuter.anchor.set(0.5);
    mandalaOuter.position.set(p1.x, p1.y);
    mandalaOuter.width = ts * 4.4;
    mandalaOuter.height = ts * 4.4;
    mandalaOuter.blendMode = 'add';
    fx.addSpinner(mandalaOuter, 0.72, 1, 2900);

    const mandalaInner = new Sprite(getCelestialMandalaTexture());
    mandalaInner.anchor.set(0.5);
    mandalaInner.position.set(p1.x, p1.y);
    mandalaInner.width = ts * 2.8;
    mandalaInner.height = ts * 2.8;
    mandalaInner.blendMode = 'add';
    fx.addSpinner(mandalaInner, -1.25, 1, 2850);

    fx.addAstrolabe(
      p1.x,
      p1.y,
      ts * 1.68,
      {
        primaryHex: EMERALD,
        secondaryHex: BRIGHT_YELLOW,
        tertiaryHex: CYAN,
        intense: true,
        outerSpeed: 1.15,
        midSpeed: -1.75,
        arcInterval: 60,
      },
      2850
    );

    fx.spawnParticles(p1.x, p1.y, 48, YELLOW_ACCENT_STARS, {
      kind: 'star',
      delayBase: 30,
      spread: ts * 1.85,
      speedMin: 20,
      speedMax: 95,
      upDraft: 34,
      sizeMin: 14,
      sizeMax: 32,
      lifeMin: 950,
      lifeMax: 1750,
    });

    const beamG = new Graphics();
    beamG.blendMode = 'add';
    fx.addChild(beamG);

    const coreGlow = new Sprite(getGlowTexture(BRIGHT_YELLOW));
    coreGlow.anchor.set(0.5);
    coreGlow.position.set(p1.x, p1.y);
    coreGlow.alpha = 0;
    coreGlow.blendMode = 'add';
    fx.addChild(coreGlow);

    // ★★★ หัวลำแสงดวงดาว 4 แฉกสีเหลืองเจิดจ้า (แทนทรงหัวจรวดเดิม) + วงประกายสีเหลืองหมุนซ้อน ★★★
    const leadingStarGroup = new Container();
    leadingStarGroup.position.set(p1.x, p1.y);
    leadingStarGroup.alpha = 0;

    const leadingStar = new Sprite(getLeadingFourPointStarTexture());
    leadingStar.anchor.set(0.5);
    leadingStar.blendMode = 'add';

    const leadingInnerSpark = new Sprite(getBigBeamStarTexture(BRIGHT_YELLOW));
    leadingInnerSpark.anchor.set(0.5);
    leadingInnerSpark.blendMode = 'add';

    leadingStarGroup.addChild(leadingStar, leadingInnerSpark);
    fx.addChild(leadingStarGroup);

    // กลุ่มเส้นประกายแสงพุ่งตามแนวลำแสง
    const beamStreamers = [];
    for (let i = 0; i < 42; i++) {
      const hex = YELLOW_ACCENT_STARS[i % YELLOW_ACCENT_STARS.length];
      const sp = new Sprite(getSparkTexture(hex));
      sp.anchor.set(0.5);
      const baseSz = rand(22, 42);
      const baseW = baseSz * 1.85;
      const baseH = baseSz * 0.4;
      sp.width = baseW;
      sp.height = baseH;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);

      const perp0 = rand(-beamWidthPx * 0.42, beamWidthPx * 0.42);
      const perpSpread = Math.sign(perp0 || (i % 2 === 0 ? 1 : -1)) * rand(18, 68) + rand(-18, 18);
      const startDist = rand(0, beamLen * 0.25);
      const travelDist = rand(beamLen * 0.5, beamLen * 0.94);

      beamStreamers.push({
        node: sp,
        baseW,
        baseH,
        delay: rand(0, 920),
        life: rand(340, 620),
        startDist,
        travelDist,
        perp0,
        perpSpread,
        waveAmp: rand(3, 9),
        phase: rand(0, Math.PI * 2),
        streakAng: ang + Math.atan2(perpSpread, travelDist),
      });
    }

    // ประกายดาว 8 แฉกขนาดใหญ่คมชัดเรียงตามแนวเส้น เกิดพร้อมปลายลำแสงพุ่งผ่าน
    const spineStarCount = Math.max(8, Math.min(15, Math.round(beamLen / (ts * 0.95))));
    const spineStars = Array.from({ length: spineStarCount }).map((_, i) => {
      const frac = (i + 0.5) / spineStarCount;
      const dist = Math.min(beamLen * 0.96, frac * beamLen + rand(-ts * 0.12, ts * 0.12));
      const isMega = i % 2 === 0;
      const hex = isMega ? BRIGHT_YELLOW : MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      const baseSz = isMega ? rand(86, 110) : rand(62, 82);

      const sp = new Sprite(getBigBeamStarTexture(hex));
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
        driftAlong: rand(18, 42),
        baseSz,
        spawnAt: null,
        phase: rand(0, Math.PI * 2),
        rot0: rand(0, Math.PI * 2),
        rotSpd: (i % 2 === 0 ? 1 : -1) * rand(0.0022, 0.0044),
      };
    });

    // ★★★ ประกายดาวรอบๆ ลำแสง 46 ดวง: ขยับลอยตามทิศลำแสงอย่างเบาๆ และหายช้ากว่าลำแสงหลัก (~600ms) ★★★
    const driftingBeamStars = Array.from({ length: 46 }).map((_, i) => {
      // เน้นประกายสีเหลือง + ผสมสีดาราหลากสี
      const hex = i % 3 !== 2 ? YELLOW_ACCENT_STARS[i % 4] : MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      const useBig = i % 5 === 0;
      const sp = new Sprite(useBig ? getBigBeamStarTexture(hex) : getStarTexture(hex));
      sp.anchor.set(0.5);
      const baseSz = useBig ? rand(32, 48) : rand(14, 30);
      sp.width = baseSz;
      sp.height = baseSz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);

      const side = i % 2 === 0 ? 1 : -1;
      const band = i % 4 === 0 ? rand(0.08, 0.34) : rand(0.32, 0.72);
      return {
        node: sp,
        baseSz,
        dist0: rand(ts * 0.35, beamLen * 0.96),
        perp0: side * beamWidthPx * band,
        gentleAlongSpeed: rand(26, 68),   // ขยับตามทิศลำแสงอย่างเบาๆ
        gentlePerpDrift: side * rand(8, 28),
        bobAmp: rand(3, 9),
        spawnAt: null,
        lingerLife: rand(1680, 2140),     // อยู่ต่อนานกว่าลำแสงหลัก (beamDur = 1520ms)
        phase: rand(0, Math.PI * 2),
        rot0: rand(0, Math.PI * 2),
        rotSpd: (i % 2 === 0 ? 1 : -1) * rand(0.0018, 0.0042),
      };
    });

    // ระเบิดแสงปากกระบอกตอนยิงออก (1300ms)
    fx.addGlowBurst(p1.x, p1.y, BRIGHT_YELLOW, 50, 290, fireAt, 680, 0.98);
    fx.addGlowBurst(p1.x, p1.y, EMERALD, 40, 260, fireAt + 55, 760, 0.85);
    fx.addShockwave(p1.x, p1.y, BRIGHT_YELLOW, 22, ts * 2.4, fireAt, 820, 0.96);
    fx.addShockwave(p1.x, p1.y, EMERALD, 16, ts * 2.7, fireAt + 95, 820, 0.9);
    fx.addShockwave(p1.x, p1.y, CYAN, 14, ts * 2.9, fireAt + 190, 800, 0.84);

    // โปรยคลื่นและประกายดาวสีเหลืองไล่ตามจังหวะที่หัวลำแสงพุ่งผ่านตลอดความยาว
    const stepCount = Math.max(5, Math.min(11, Math.round(beamLen / (ts * 2.0))));
    for (let i = 1; i <= stepCount; i++) {
      const frac = i / stepCount;
      const sx = p1.x + ux * beamLen * frac;
      const sy = p1.y + uy * beamLen * frac;
      const d = fireAt + Math.round(frac * shootDur);
      const waveHex = i % 2 === 0 ? BRIGHT_YELLOW : MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      fx.addShockwave(sx, sy, waveHex, 10, ts * 1.25, d, 580, 0.78);
      fx.spawnParticles(sx, sy, 10, YELLOW_ACCENT_STARS, {
        kind: 'star',
        delayBase: d,
        spread: ts * 0.85,
        speedMin: 40,
        speedMax: 170,
        lifeMin: 700,
        lifeMax: 1380,
        sizeMin: 13,
        sizeMax: 28,
      });
    }

    hitPoints.forEach((pt, idx) => {
      const ptDist = Math.hypot(pt.x - p1.x, pt.y - p1.y);
      const hitFrac = Math.min(1, ptDist / Math.max(1, beamLen));
      const d = fireAt + Math.round(hitFrac * shootDur) + idx * 20;
      fx.addGlowBurst(pt.x, pt.y, BRIGHT_YELLOW, 34, 200, d, 620, 0.96);
      fx.addShockwave(pt.x, pt.y, WARM_YELLOW, 14, 102, d, 680, 0.94);
      fx.addShockwave(pt.x, pt.y, CYAN, 10, 84, d + 70, 640, 0.88);
      fx.spawnParticles(pt.x, pt.y, 22, YELLOW_ACCENT_STARS, {
        kind: 'spark',
        delayBase: d,
        speedMin: 115,
        speedMax: 300,
        sizeMin: 13,
        sizeMax: 28,
      });
    });

    const chargeStars = Array.from({ length: 24 }).map((_, i) => {
      const sp = new Sprite(getStarTexture(YELLOW_ACCENT_STARS[i % YELLOW_ACCENT_STARS.length]));
      sp.anchor.set(0.5);
      const sz = rand(14, 28);
      sp.width = sz;
      sp.height = sz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return {
        node: sp,
        ang0: (i / 24) * Math.PI * 2,
        r0: rand(ts * 1.4, ts * 2.5),
      };
    });

    const spiralCycles = Math.max(2.2, beamLen / (ts * 3.1));

    fx.addUpdater((mt) => {
      darkBeamG.clear();
      beamG.clear();

      if (mt < fireAt) {
        // องก์ 1-2: ชาร์จรวมพลังเป็นดวงดาว 4 แฉกสีเหลืองสว่างที่ตัวเอลิเซีย
        const p = easeInOutCubic(mt / fireAt);
        const sz = 44 + p * 200 + Math.sin(mt * 0.045) * 12;
        coreGlow.width = sz;
        coreGlow.height = sz;
        coreGlow.alpha = 0.25 + p * 0.72;

        for (const cs of chargeStars) {
          const dist = cs.r0 * (1 - Math.pow(p, 1.35));
          const a = cs.ang0 + p * 5.2;
          cs.node.position.set(p1.x + Math.cos(a) * dist, p1.y + Math.sin(a) * dist);
          cs.node.rotation = mt * 0.012;
          cs.node.alpha = Math.sin(p * Math.PI) * 0.95;
        }

        if (mt > 520) {
          const aimP = (mt - 520) / (fireAt - 520);
          darkBeamG.moveTo(p1.x, p1.y).lineTo(p2.x, p2.y);
          darkBeamG.stroke({
            width: beamWidthPx * (0.16 + aimP * 0.42),
            color: hexToInt(COSMOS_DEEP),
            alpha: aimP * 0.48,
            cap: 'round',
          });
          beamG.moveTo(p1.x, p1.y).lineTo(p2.x, p2.y);
          beamG.stroke({ width: 4 + aimP * 14, color: hexToInt(WARM_YELLOW), alpha: aimP * 0.36, cap: 'round' });
          beamG.moveTo(p1.x, p1.y).lineTo(p2.x, p2.y);
          beamG.stroke({ width: 2 + aimP * 5, color: hexToInt(BRIGHT_YELLOW), alpha: aimP * 0.85, cap: 'round' });

          // ดาว 4 แฉกสีเหลืองค่อยๆ ก่อตัวพร้อมหมุนเร่งความเร็วที่จุดยิง
          const starScale = 0.35 + easeOutExpo(aimP) * 0.82;
          leadingStarGroup.alpha = Math.min(1, aimP * 1.25);
          leadingStarGroup.position.set(p1.x, p1.y);
          leadingStar.width = 188 * starScale;
          leadingStar.height = 188 * starScale;
          leadingStar.rotation = aimP * 2.2;
          leadingInnerSpark.width = 96 * starScale;
          leadingInnerSpark.height = 96 * starScale;
          leadingInnerSpark.rotation = -aimP * 3.2 + Math.PI / 4;
        }

        beamG.circle(p1.x, p1.y, 10 + p * 26).fill({ color: 0xffffff, alpha: 0.45 + p * 0.55 });
        beamG.circle(p1.x, p1.y, 16 + p * 36).stroke({ width: 3.5, color: hexToInt(BRIGHT_YELLOW), alpha: 0.55 + p * 0.45 });
        return;
      }

      for (const cs of chargeStars) cs.node.alpha = 0;

      // องก์ 3: ลำแสงยิงชัดเจนจากต้นไปปลาย (400ms) + เกลียวสีเหลือง + หัวดาว 4 แฉก + ประกายดาวรอบลำแสงลอยตามและจางช้ากว่า
      const bt = mt - fireAt;
      const extendP = easeOutCubic(Math.min(1, bt / shootDur));
      const curBeamLen = beamLen * extendP;
      const curEnd = {
        x: p1.x + ux * curBeamLen,
        y: p1.y + uy * curBeamLen,
      };

      const beamActive = bt <= beamDur;
      const bp = Math.min(1, bt / beamDur);
      const fade = !beamActive ? 0 : bp < 0.56 ? 1 : Math.max(0, 1 - (bp - 0.56) / 0.44);
      const pulse = 0.92 + Math.sin(bt * 0.04) * 0.09;
      const widthScale = 0.38 + fade * 0.62;

      if (beamActive && fade > 0.01) {
        coreGlow.width = 235 * pulse;
        coreGlow.height = 235 * pulse;
        coreGlow.alpha = fade * 0.92;

        // 1. ชั้นพื้นอวกาศมืดบางๆ ตัดขอบลำแสง
        darkBeamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
        darkBeamG.stroke({
          width: beamWidthPx * 1.08 * pulse * widthScale,
          color: hexToInt(COSMOS_DEEP),
          alpha: 0.68 * fade,
          cap: 'round',
        });
        darkBeamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
        darkBeamG.stroke({
          width: beamWidthPx * 0.94 * pulse * widthScale,
          color: hexToInt(COSMOS_NAVY),
          alpha: 0.52 * fade,
          cap: 'round',
        });

        // 2. ลำแสงหลัก (ม่วง-มรกต-ฟ้า-เหลืองทอง-แกนขาว)
        beamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
        beamG.stroke({ width: beamWidthPx * 0.88 * pulse * widthScale, color: hexToInt(VIOLET), alpha: 0.36 * fade, cap: 'round' });
        beamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
        beamG.stroke({ width: beamWidthPx * 0.68 * pulse * widthScale, color: hexToInt(EMERALD), alpha: 0.54 * fade, cap: 'round' });
        beamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
        beamG.stroke({ width: beamWidthPx * 0.48 * pulse * widthScale, color: hexToInt(CYAN), alpha: 0.58 * fade, cap: 'round' });
        beamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
        beamG.stroke({ width: beamWidthPx * 0.34 * pulse * widthScale, color: hexToInt(BRIGHT_YELLOW), alpha: 0.82 * fade, cap: 'round' });
        beamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
        beamG.stroke({ width: beamWidthPx * 0.16 * pulse * widthScale, color: 0xffffff, alpha: 0.98 * fade, cap: 'round' });

        // 3. เส้นสีเหลืองวนเป็นเกลียวคู่ ห่างกันพอดีตา ตลอดความยาวจรดปลายลำแสง
        const curCycles = Math.max(0.45, spiralCycles * extendP);
        const spiralAmp = beamWidthPx * 0.46 * (0.65 + fade * 0.35);
        const phase = -bt * 0.014;
        const yellowHelix1 = sampleSineWavePath(p1, curEnd, curCycles, spiralAmp, phase, 44);
        const yellowHelix2 = sampleSineWavePath(p1, curEnd, curCycles, spiralAmp, phase + Math.PI, 44);

        // เกลียวที่ 1: ออร่าเหลืองทอง + เส้นแกนเหลืองสว่าง
        drawStrokePath(beamG, yellowHelix1, { colorHex: WARM_YELLOW, width: 11 * fade, alpha: 0.42 * fade });
        drawStrokePath(beamG, yellowHelix1, { colorHex: BRIGHT_YELLOW, width: 5.4 * fade, alpha: 0.95 * fade });
        drawStrokePath(beamG, yellowHelix1, { colorHex: '#FFFFFF', width: 1.9 * fade, alpha: 0.92 * fade });

        // เกลียวที่ 2 (เฟสตรงข้าม 180°): ห่างกันชัดเจนจรดปลายลำแสง
        drawStrokePath(beamG, yellowHelix2, { colorHex: GOLD, width: 9.5 * fade, alpha: 0.38 * fade });
        drawStrokePath(beamG, yellowHelix2, { colorHex: SOFT_YELLOW, width: 4.4 * fade, alpha: 0.9 * fade });

        // 4. ดวงดาว 4 แฉกสีเหลืองเจิดจ้าพุ่งนำหน้าอยู่ที่ปลายลำแสง (curEnd)
        const headPulse = (1.14 + Math.sin(bt * 0.036) * 0.1) * (0.72 + fade * 0.34);
        leadingStarGroup.position.set(curEnd.x, curEnd.y);
        leadingStarGroup.alpha = Math.min(1, fade * 1.15);
        leadingStar.width = 216 * headPulse;
        leadingStar.height = 216 * headPulse;
        leadingStar.rotation = bt * 0.0055;
        leadingInnerSpark.width = 112 * headPulse;
        leadingInnerSpark.height = 112 * headPulse;
        leadingInnerSpark.rotation = -bt * 0.0085 + Math.PI / 4;
      } else {
        coreGlow.alpha = 0;
        leadingStarGroup.alpha = 0;
      }

      // 5. เส้นประกายแสงพุ่งตามแนวลำแสง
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
        s.node.position.set(p1.x + ux * distAlong + nx * perp, p1.y + uy * distAlong + ny * perp);
        const lifeAlpha = sp < 0.12 ? sp / 0.12 : Math.pow(1 - (sp - 0.12) / 0.88, 1.25);
        s.node.alpha = Math.min(1, lifeAlpha * fade);
        s.node.width = s.baseW * (0.75 + Math.sin(sp * Math.PI) * 0.55);
        s.node.height = s.baseH * (0.7 + (1 - sp) * 0.45);
        s.node.rotation = s.streakAng;
      }

      // 6. ประกายดาว 8 แฉกขนาดใหญ่ตามแนวเส้น เกิดพร้อมปลายลำแสงพุ่งผ่าน
      for (const st of spineStars) {
        if (curBeamLen < st.dist || fade <= 0.01) {
          st.node.alpha = 0;
          continue;
        }
        if (st.spawnAt === null) st.spawnAt = bt;
        const age = bt - st.spawnAt;
        const popScale = age < 110 ? 0.35 + easeOutExpo(age / 110) * 0.92 : 1.27 - Math.min(0.24, ((age - 110) / 260) * 0.24);
        const twinkle = 0.86 + Math.sin(age * 0.022 + st.phase) * 0.22;
        const finalScale = popScale * twinkle * (0.55 + fade * 0.45);

        const curDist = st.dist + bp * st.driftAlong;
        st.node.position.set(p1.x + ux * curDist + nx * st.perp, p1.y + uy * curDist + ny * st.perp);
        st.node.width = st.baseSz * finalScale;
        st.node.height = st.baseSz * finalScale;
        st.node.rotation = st.rot0 + age * st.rotSpd;
        st.node.alpha = Math.min(1, fade * 1.1);
      }

      // 7. ประกายดาว 46 ดวงรอบๆ ลำแสง: ขยับลอยไปตามทิศทางลำแสงอย่างเบาๆ และหายช้ากว่าลำแสงหลัก (~600ms)
      for (const ds of driftingBeamStars) {
        if (curBeamLen < ds.dist0) {
          ds.node.alpha = 0;
          continue;
        }
        if (ds.spawnAt === null) {
          ds.spawnAt = bt;
        }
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
          p1.x + ux * (ds.dist0 + driftAlong) + nx * perp,
          p1.y + uy * (ds.dist0 + driftAlong) + ny * perp
        );

        const tw = 0.65 + (Math.sin(age * 0.016 + ds.phase) + 1) * 0.22;
        const pop = p < 0.12 ? easeOutExpo(p / 0.12) : 1;
        const fadeOut = p < 0.62 ? 1 : Math.pow(1 - (p - 0.62) / 0.38, 1.35);
        const sz = ds.baseSz * pop * (0.82 + tw * 0.36) * (0.7 + fadeOut * 0.3);

        ds.node.width = Math.max(1, sz);
        ds.node.height = Math.max(1, sz);
        ds.node.rotation = ds.rot0 + age * ds.rotSpd;
        ds.node.alpha = Math.min(1, pop * tw * fadeOut);
      }
    });
  },
};