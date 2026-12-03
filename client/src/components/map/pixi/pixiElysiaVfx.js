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
const CYAN = '#38BDF8';
const VIOLET = '#A855F7';
const ROSE = '#F472B6';
const MINT = '#A7F3D0';
const STAR_WHITE = '#FFFBEB';

const MULTICOLOR_STARS = [EMERALD, GOLD, CYAN, VIOLET, ROSE, MINT, '#FDE047', STAR_WHITE];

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

// ==================== Texture 1: ม่านท้องฟ้ากลางคืนเนบิวลาหลากสี (โหมด normal) ====================
function getCosmicNightSkyTexture(variant = 'galaxy') {
  return getLocalTexture(`elysia:nightsky_v2:${variant}`, 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = w * 0.48;

    const base = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    base.addColorStop(0, 'rgba(3, 5, 18, 0.98)');
    base.addColorStop(0.52, 'rgba(9, 16, 40, 0.92)');
    base.addColorStop(0.8, 'rgba(22, 34, 60, 0.62)');
    base.addColorStop(1, 'rgba(4, 7, 22, 0)');
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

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
            [cx - 36, cy - 22, 70, VIOLET, 0.46],
            [cx + 34, cy - 26, 66, EMERALD, 0.5],
            [cx + 26, cy + 34, 68, CYAN, 0.46],
            [cx - 28, cy + 30, 62, ROSE, 0.42],
            [cx, cy - 4, 54, GOLD, 0.34],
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
        ctx.strokeStyle = hexToRgba(hex, 0.96);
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
        ctx.fillStyle = hexToRgba(hex, 0.9);
        ctx.beginPath();
        ctx.arc(sx, sy, 1.0 + (i % 3) * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  });
}

// ==================== Texture 2: วงแหวนดาราจักร 12 แฉกเส้นเพรียวไล่สี (ไร้เส้นประ) ====================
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
    ringGrad.addColorStop(1, GOLD);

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

    const polyColors = [EMERALD, GOLD, CYAN];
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

// ==================== Texture 3: หัวมังกรดาราอลังการ ====================
function getAstralDragonHeadTexture() {
  return getLocalTexture('elysia:dragon_head_v1', 256, 160, (ctx, w, h) => {
    const cy = h / 2;
    ctx.save();

    const aura = ctx.createRadialGradient(132, cy, 10, 128, cy, 118);
    aura.addColorStop(0, 'rgba(255, 251, 235, 0.85)');
    aura.addColorStop(0.28, hexToRgba(EMERALD, 0.65));
    aura.addColorStop(0.58, hexToRgba(VIOLET, 0.42));
    aura.addColorStop(0.82, hexToRgba(CYAN, 0.24));
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);

    const maneColors = [VIOLET, ROSE, CYAN, EMERALD];
    for (let i = 0; i < 4; i++) {
      const dir = i % 2 === 0 ? -1 : 1;
      const spread = 24 + Math.floor(i / 2) * 18;
      ctx.beginPath();
      ctx.moveTo(138, cy + dir * 10);
      ctx.quadraticCurveTo(78, cy + dir * (spread + 18), 14, cy + dir * (spread + 6));
      ctx.quadraticCurveTo(68, cy + dir * (spread - 2), 124, cy + dir * 4);
      ctx.closePath();
      ctx.fillStyle = hexToRgba(maneColors[i], 0.78);
      ctx.fill();
    }

    for (const dir of [-1, 1]) {
      const hornGrad = ctx.createLinearGradient(34, cy + dir * 56, 152, cy + dir * 16);
      hornGrad.addColorStop(0, GOLD);
      hornGrad.addColorStop(0.55, '#FFFBEB');
      hornGrad.addColorStop(1, EMERALD);

      ctx.beginPath();
      ctx.moveTo(148, cy + dir * 16);
      ctx.bezierCurveTo(116, cy + dir * 48, 72, cy + dir * 64, 24, cy + dir * 52);
      ctx.bezierCurveTo(68, cy + dir * 48, 102, cy + dir * 34, 130, cy + dir * 12);
      ctx.closePath();
      ctx.fillStyle = hornGrad;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    const headGrad = ctx.createLinearGradient(88, cy, 242, cy);
    headGrad.addColorStop(0, '#0B1330');
    headGrad.addColorStop(0.45, '#1D2A43');
    headGrad.addColorStop(0.78, EMERALD);
    headGrad.addColorStop(1, '#FFFBEB');

    ctx.beginPath();
    ctx.moveTo(92, cy - 28);
    ctx.lineTo(156, cy - 34);
    ctx.lineTo(208, cy - 18);
    ctx.lineTo(244, cy - 4);
    ctx.lineTo(212, cy + 4);
    ctx.lineTo(234, cy + 16);
    ctx.lineTo(188, cy + 28);
    ctx.lineTo(142, cy + 32);
    ctx.lineTo(92, cy + 24);
    ctx.quadraticCurveTo(114, cy, 92, cy - 28);
    ctx.closePath();
    ctx.fillStyle = headGrad;
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(156, cy - 14);
    ctx.lineTo(184, cy - 8);
    ctx.lineTo(164, cy - 3);
    ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(136, cy - 10);
    ctx.lineTo(140, cy - 2);
    ctx.lineTo(148, cy);
    ctx.lineTo(140, cy + 2);
    ctx.lineTo(136, cy + 10);
    ctx.lineTo(132, cy + 2);
    ctx.lineTo(124, cy);
    ctx.lineTo(132, cy - 2);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  });
}

// ==================== Texture 4: ประกายดาว 8 แฉกขนาดใหญ่คมชัดสำหรับแนวลำแสง Burst ====================
function getBigBeamStarTexture(hex = '#EAB37B') {
  return getLocalTexture(`elysia:big_beam_star:${hex}`, 128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    // 1. วงแสงฟุ้งสีสดรองหลังให้ตัดขอบชัดบนแนวลำแสง
    const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 56);
    halo.addColorStop(0, '#FFFFFF');
    halo.addColorStop(0.22, hexToRgba(hex, 0.92));
    halo.addColorStop(0.54, hexToRgba(hex, 0.34));
    halo.addColorStop(1, hexToRgba(hex, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();

    // 2. แฉกเฉียง 4 แฉกสีหลัก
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
    // 3. แฉกตั้ง-นอน 4 แฉกยาวคมกริบสีหลัก + แกนขาวเจิดจ้า
    draw4Ray(62, 6.2, hexToRgba(hex, 0.96), 0);
    draw4Ray(48, 3.2, '#FFFFFF', 0);
    draw4Ray(26, 2.2, '#FFFFFF', Math.PI / 4);

    // 4. จุดศูนย์กลางสว่างจ้า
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

function addCosmicNightBackdrop(fx, x, y, maxDiameter, { delay = 0, dur = 1600, peak = 0.9, variant = 'galaxy', rotSpeed = 0.28 } = {}) {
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
      peak: 0.86,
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

    const cometPalette = [EMERALD, GOLD, CYAN, ROSE, VIOLET, MINT, '#FDE047'];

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
      fx.spawnParticles(pt.x, pt.y, 12, [mainHex, GOLD, STAR_WHITE, CYAN], {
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
    fx.addShockwave(center.x, center.y, GOLD, 16, areaR * 1.15, 520, 680, 0.95);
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

  // ==================== 2. ม่านดารากาลพิทักษ์ (Celestial Aegis Dome) ====================
  celestial_aegis_dome(fx, { fxOrigin, areaR }) {
    fx.setDuration(2200);
    const expandAt = 480;

    addCosmicNightBackdrop(fx, fxOrigin.x, fxOrigin.y, areaR * 2.5, {
      delay: 120,
      dur: 1950,
      peak: 0.94,
      rotSpeed: 0.2,
    });

    const mandalaOuter = new Sprite(getCelestialMandalaTexture());
    mandalaOuter.anchor.set(0.5);
    mandalaOuter.position.set(fxOrigin.x, fxOrigin.y);
    mandalaOuter.width = areaR * 1.85;
    mandalaOuter.height = areaR * 1.85;
    mandalaOuter.blendMode = 'add';
    fx.addSpinner(mandalaOuter, 0.55, 1, 2000);

    fx.addPillar(fxOrigin.x, fxOrigin.y + 20, EMERALD, 78, 280, 0, 620);
    fx.addPillar(fxOrigin.x, fxOrigin.y + 20, VIOLET, 44, 280, 70, 560);

    fx.addGlowBurst(fxOrigin.x, fxOrigin.y, STAR_WHITE, 42, areaR * 2.35, expandAt, 760, 0.94);
    fx.addShockwave(fxOrigin.x, fxOrigin.y, EMERALD, 20, areaR * 1.12, expandAt, 820, 0.98);
    fx.addShockwave(fxOrigin.x, fxOrigin.y, GOLD, 16, areaR * 1.06, expandAt + 85, 800, 0.92);
    fx.addShockwave(fxOrigin.x, fxOrigin.y, CYAN, 12, areaR * 1.18, expandAt + 170, 780, 0.88);
    fx.addShockwave(fxOrigin.x, fxOrigin.y, VIOLET, 10, areaR * 1.24, expandAt + 250, 760, 0.82);

    fx.spawnParticles(fxOrigin.x, fxOrigin.y, 52, MULTICOLOR_STARS, {
      kind: 'star',
      delayBase: expandAt,
      spread: areaR * 0.45,
      speedMin: 55,
      speedMax: 245,
      upDraft: 34,
      sizeMin: 14,
      sizeMax: 32,
    });
  },

  // ==================== 3. มหานวดาราปะทุ (Supernova Detonation) ====================
  supernova_detonation(fx, { fxCenter, areaR }) {
    fx.setDuration(2450);
    const boomAt = 640;

    addCosmicNightBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.65, {
      variant: 'supernova',
      dur: 2250,
      peak: 0.96,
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
        vortexG.circle(fxCenter.x, fxCenter.y, r * 0.5).stroke({ width: 2.8, color: hexToInt(GOLD), alpha: 0.5 + p * 0.5 });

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
    fx.addShockwave(fxCenter.x, fxCenter.y, GOLD, 22, areaR * 1.18, boomAt, 880, 0.98);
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

    addCosmicNightBackdrop(fx, pt.x, pt.y, 142, { dur: 1450, peak: 0.82, rotSpeed: 0.35 });

    fx.addPillar(pt.x, pt.y + 20, EMERALD, 52, 225, 0, 820);
    fx.addPillar(pt.x, pt.y + 20, GOLD, 26, 225, 80, 740);
    fx.addGlowBurst(pt.x, pt.y, EMERALD, 22, 152, 90, 680, 0.92);
    fx.addShockwave(pt.x, pt.y, MINT, 8, 70, 140, 580, 0.92);
    fx.addShockwave(pt.x, pt.y, GOLD, 6, 58, 250, 560, 0.88);
    fx.addShockwave(pt.x, pt.y, CYAN, 6, 48, 360, 520, 0.82);

    fx.spawnParticles(pt.x, pt.y, 32, [MINT, EMERALD, GOLD, CYAN, ROSE, STAR_WHITE], {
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

    addCosmicNightBackdrop(fx, pt.x, pt.y, 178, { dur: 1800, peak: 0.94, rotSpeed: -0.35 });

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

      clockG.circle(pt.x, pt.y, r).stroke({ width: 3.4, color: hexToInt(GOLD), alpha: 0.95 * fade });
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

    fx.addGlowBurst(pt.x, pt.y, GOLD, 24, 168, lockAt, 560, 0.96);
    fx.addShockwave(pt.x, pt.y, GOLD, 12, 86, lockAt, 660, 0.96);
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

  // ==================== 6. ★ BURST 3 องก์: ลมหายใจมังกรดารา + ประกายดาวขนาดใหญ่ระเบิดพร้อมแนวลำแสง ====================
  astral_dragons_breath(fx, { fxOrigin, fxDest, fxCenter, hitPoints, ts }) {
    fx.setDuration(3350);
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
    const beamWidthPx = ts * 2.95;

    // องก์ 1: ม่านท้องฟ้ากลางคืนมืดสนิทใต้เท้าเอลิเซีย
    addCosmicNightBackdrop(fx, p1.x, p1.y, ts * 5.2, {
      dur: 3150,
      peak: 0.96,
      rotSpeed: 0.22,
    });

    // ม่านพื้นหลังอวกาศมืดตามแนวลำแสง (normal blend)
    const darkBeamG = new Graphics();
    darkBeamG.blendMode = 'normal';
    fx.addChild(darkBeamG);

    const mandalaOuter = new Sprite(getCelestialMandalaTexture());
    mandalaOuter.anchor.set(0.5);
    mandalaOuter.position.set(p1.x, p1.y);
    mandalaOuter.width = ts * 4.5;
    mandalaOuter.height = ts * 4.5;
    mandalaOuter.blendMode = 'add';
    fx.addSpinner(mandalaOuter, 0.72, 1, 3100);

    const mandalaInner = new Sprite(getCelestialMandalaTexture());
    mandalaInner.anchor.set(0.5);
    mandalaInner.position.set(p1.x, p1.y);
    mandalaInner.width = ts * 2.85;
    mandalaInner.height = ts * 2.85;
    mandalaInner.blendMode = 'add';
    fx.addSpinner(mandalaInner, -1.25, 1, 3050);

    fx.addAstrolabe(
      p1.x,
      p1.y,
      ts * 1.7,
      {
        primaryHex: EMERALD,
        secondaryHex: GOLD,
        tertiaryHex: CYAN,
        intense: true,
        outerSpeed: 1.15,
        midSpeed: -1.75,
        arcInterval: 60,
      },
      3050
    );

    fx.spawnParticles(p1.x, p1.y, 54, MULTICOLOR_STARS, {
      kind: 'star',
      delayBase: 30,
      spread: ts * 1.9,
      speedMin: 20,
      speedMax: 95,
      upDraft: 36,
      sizeMin: 14,
      sizeMax: 34,
      lifeMin: 1000,
      lifeMax: 1850,
    });

    const beamG = new Graphics();
    beamG.blendMode = 'add';
    fx.addChild(beamG);

    const coreGlow = new Sprite(getGlowTexture(EMERALD));
    coreGlow.anchor.set(0.5);
    coreGlow.position.set(p1.x, p1.y);
    coreGlow.alpha = 0;
    coreGlow.blendMode = 'add';
    fx.addChild(coreGlow);

    const dragonHead = new Sprite(getAstralDragonHeadTexture());
    dragonHead.anchor.set(0.55, 0.5);
    dragonHead.position.set(p1.x, p1.y);
    dragonHead.rotation = ang;
    dragonHead.alpha = 0;
    dragonHead.blendMode = 'add';
    fx.addChild(dragonHead);

    // กลุ่มดวงดาว + ประกายแสงพุ่งฟุ้งตามแนวลำแสง
    const beamStreamers = [];
    for (let i = 0; i < 80; i++) {
      const isStar = i < 46;
      const hex = MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      const sp = new Sprite(isStar ? getStarTexture(hex) : getSparkTexture(hex));
      sp.anchor.set(0.5);
      const baseSz = isStar ? rand(18, 38) : rand(24, 46);
      const baseW = isStar ? baseSz : baseSz * 1.9;
      const baseH = isStar ? baseSz : baseSz * 0.42;
      sp.width = baseW;
      sp.height = baseH;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);

      const perp0 = rand(-beamWidthPx * 0.44, beamWidthPx * 0.44);
      const perpSpread = Math.sign(perp0 || (i % 2 === 0 ? 1 : -1)) * rand(22, 82) + rand(-24, 24);
      const startDist = rand(0, beamLen * 0.34);
      const travelDist = rand(beamLen * 0.46, beamLen * 0.96);

      beamStreamers.push({
        node: sp,
        isStar,
        baseW,
        baseH,
        delay: rand(0, 1220),
        life: isStar ? rand(440, 860) : rand(320, 640),
        startDist,
        travelDist,
        perp0,
        perpSpread,
        waveAmp: isStar ? rand(6, 18) : rand(2, 8),
        phase: rand(0, Math.PI * 2),
        rot0: rand(0, Math.PI * 2),
        rotSpd: rand(-0.014, 0.014),
        streakAng: ang + Math.atan2(perpSpread, travelDist),
      });
    }

    // ★★★ ประกายดาว 8 แฉกขนาดใหญ่คมชัด (68–118px) เรียงตรงแนวแกนลำแสง เกิดพร้อมเส้นทันทีที่ลำแสงพุ่งผ่าน ★★★
    const spineStarCount = Math.max(8, Math.min(16, Math.round(beamLen / (ts * 0.9))));
    const spineStars = Array.from({ length: spineStarCount }).map((_, i) => {
      const frac = (i + 0.55) / spineStarCount;
      const dist = Math.min(beamLen * 0.97, frac * beamLen + rand(-ts * 0.14, ts * 0.14));
      const isMega = i % 2 === 0;
      const hex = MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      const baseSz = isMega ? rand(94, 118) : rand(68, 88);

      const sp = new Sprite(getBigBeamStarTexture(hex));
      sp.anchor.set(0.5);
      sp.width = baseSz;
      sp.height = baseSz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);

      // แฉกซ้อนหมุนสวนทางสำหรับดาวใหญ่พิเศษเพื่อความระยิบระยับชัดเจนบนลำแสง
      let innerSp = null;
      if (isMega) {
        innerSp = new Sprite(getBigBeamStarTexture(STAR_WHITE));
        innerSp.anchor.set(0.5);
        innerSp.width = baseSz * 0.54;
        innerSp.height = baseSz * 0.54;
        innerSp.alpha = 0;
        innerSp.blendMode = 'add';
        fx.addChild(innerSp);
      }

      return {
        node: sp,
        innerNode: innerSp,
        dist,
        // เกาะติดแนวเส้นลำแสง (เบี่ยงข้างแค่นิดเดียวให้เห็นเป็นประกายดาวใหญ่บนลำแสงชัดเจน)
        perp: (i % 2 === 0 ? 1 : -1) * rand(0, beamWidthPx * 0.16),
        driftAlong: rand(14, 42),
        baseSz,
        // เกิดพร้อมปลายลำแสงทันทีที่เส้นพุ่งผ่านตำแหน่งนี้
        spawnAt: null,
        phase: rand(0, Math.PI * 2),
        rot0: rand(0, Math.PI * 2),
        rotSpd: (i % 2 === 0 ? 1 : -1) * rand(0.0022, 0.0044),
      };
    });

    // ละอองดาวระยิบระยับค้างเรืองแสงตามแนวลำแสง (28 ดวง)
    const wakeStars = Array.from({ length: 28 }).map((_, i) => {
      const hex = MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      const sp = new Sprite(getStarTexture(hex));
      sp.anchor.set(0.5);
      const sz = rand(18, 34);
      sp.width = sz;
      sp.height = sz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return {
        node: sp,
        baseSz: sz,
        dist: rand(ts * 0.6, beamLen * 0.96),
        perp: rand(-beamWidthPx * 0.58, beamWidthPx * 0.58),
        driftPerp: rand(-26, 26),
        phase: rand(0, Math.PI * 2),
      };
    });

    // ระเบิดแสงปริซึมที่ปากกระบอกตอนปลดปล่อย
    fx.addGlowBurst(p1.x, p1.y, STAR_WHITE, 54, 310, fireAt, 760, 1.0);
    fx.addGlowBurst(p1.x, p1.y, VIOLET, 44, 280, fireAt + 60, 820, 0.9);
    fx.addShockwave(p1.x, p1.y, GOLD, 24, ts * 2.5, fireAt, 880, 0.98);
    fx.addShockwave(p1.x, p1.y, EMERALD, 18, ts * 2.8, fireAt + 95, 880, 0.94);
    fx.addShockwave(p1.x, p1.y, CYAN, 14, ts * 3.0, fireAt + 190, 860, 0.9);
    fx.addShockwave(p1.x, p1.y, ROSE, 12, ts * 3.2, fireAt + 285, 840, 0.85);

    const stepCount = Math.max(5, Math.min(12, Math.round(beamLen / (ts * 1.9))));
    for (let i = 1; i <= stepCount; i++) {
      const frac = i / stepCount;
      const sx = p1.x + ux * beamLen * frac;
      const sy = p1.y + uy * beamLen * frac;
      const d = fireAt + i * 32;
      const waveHex = MULTICOLOR_STARS[i % MULTICOLOR_STARS.length];
      fx.addShockwave(sx, sy, waveHex, 12, ts * 1.35, d, 620, 0.82);
      fx.spawnParticles(sx, sy, 12, MULTICOLOR_STARS, {
        kind: 'star',
        delayBase: d,
        spread: ts * 0.95,
        speedMin: 55,
        speedMax: 215,
        sizeMin: 14,
        sizeMax: 32,
      });
    }

    hitPoints.forEach((pt, idx) => {
      const d = fireAt + 40 + idx * 35;
      fx.addGlowBurst(pt.x, pt.y, GOLD, 36, 210, d, 660, 0.98);
      fx.addShockwave(pt.x, pt.y, ROSE, 14, 104, d, 700, 0.95);
      fx.addShockwave(pt.x, pt.y, CYAN, 10, 88, d + 70, 660, 0.9);
      fx.spawnParticles(pt.x, pt.y, 24, MULTICOLOR_STARS, {
        kind: 'spark',
        delayBase: d,
        speedMin: 120,
        speedMax: 325,
        sizeMin: 14,
        sizeMax: 30,
      });
    });

    const chargeStars = Array.from({ length: 24 }).map((_, i) => {
      const sp = new Sprite(getStarTexture(MULTICOLOR_STARS[i % MULTICOLOR_STARS.length]));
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

    fx.addUpdater((mt) => {
      darkBeamG.clear();
      beamG.clear();

      if (mt < fireAt) {
        const p = easeInOutCubic(mt / fireAt);
        const sz = 44 + p * 210 + Math.sin(mt * 0.045) * 12;
        coreGlow.width = sz;
        coreGlow.height = sz;
        coreGlow.alpha = 0.25 + p * 0.75;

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
            width: beamWidthPx * (0.18 + aimP * 0.55),
            color: hexToInt(COSMOS_DEEP),
            alpha: aimP * 0.62,
            cap: 'round',
          });
          beamG.moveTo(p1.x, p1.y).lineTo(p2.x, p2.y);
          beamG.stroke({ width: 5 + aimP * 18, color: hexToInt(VIOLET), alpha: aimP * 0.38, cap: 'round' });
          beamG.moveTo(p1.x, p1.y).lineTo(p2.x, p2.y);
          beamG.stroke({ width: 2 + aimP * 6, color: hexToInt(GOLD), alpha: aimP * 0.8, cap: 'round' });

          dragonHead.alpha = Math.min(0.95, aimP * 1.15);
          dragonHead.position.set(
            p1.x + ux * (ts * 0.55 * aimP),
            p1.y + uy * (ts * 0.55 * aimP)
          );
          const dScale = 0.5 + easeOutExpo(aimP) * 0.65;
          dragonHead.width = 230 * dScale;
          dragonHead.height = 148 * dScale;
        }

        beamG.circle(p1.x, p1.y, 10 + p * 30).fill({ color: 0xffffff, alpha: 0.45 + p * 0.55 });
        beamG.circle(p1.x, p1.y, 16 + p * 40).stroke({ width: 4, color: hexToInt(GOLD), alpha: 0.55 + p * 0.45 });
        return;
      }

      for (const cs of chargeStars) cs.node.alpha = 0;

      // องก์ 3: ลำแสงมังกรดารา + ประกายดาวขนาดใหญ่เกิดพร้อมแนวเส้น
      const bt = mt - fireAt;
      const beamDur = 1950;
      if (bt > beamDur) {
        coreGlow.alpha = 0;
        dragonHead.alpha = 0;
        for (const s of beamStreamers) s.node.alpha = 0;
        for (const st of spineStars) {
          st.node.alpha = 0;
          if (st.innerNode) st.innerNode.alpha = 0;
        }
        for (const ws of wakeStars) ws.node.alpha = 0;
        return;
      }

      const bp = bt / beamDur;
      const extendP = easeOutExpo(Math.min(1, bt / 165));
      const curBeamLen = beamLen * extendP;
      const fade = bp < 0.58 ? 1 : Math.max(0, 1 - (bp - 0.58) / 0.42);
      const pulse = 0.92 + Math.sin(bt * 0.042) * 0.1;
      const widthScale = 0.42 + fade * 0.58;

      const curEnd = {
        x: p1.x + ux * curBeamLen,
        y: p1.y + uy * curBeamLen,
      };

      coreGlow.width = 250 * pulse;
      coreGlow.height = 250 * pulse;
      coreGlow.alpha = fade * 0.95;

      // 1. ชั้นพื้นอวกาศมืดลึกตามแนวลำแสง
      darkBeamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
      darkBeamG.stroke({
        width: beamWidthPx * 1.16 * pulse * widthScale,
        color: hexToInt(COSMOS_DEEP),
        alpha: 0.88 * fade,
        cap: 'round',
      });
      darkBeamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
      darkBeamG.stroke({
        width: beamWidthPx * 1.02 * pulse * widthScale,
        color: hexToInt(COSMOS_NAVY),
        alpha: 0.68 * fade,
        cap: 'round',
      });

      // 2. ชั้นออร่าเนบิวลาหลากสี
      beamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
      beamG.stroke({
        width: beamWidthPx * 0.96 * pulse * widthScale,
        color: hexToInt(VIOLET),
        alpha: 0.44 * fade,
        cap: 'round',
      });
      beamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
      beamG.stroke({
        width: beamWidthPx * 0.74 * pulse * widthScale,
        color: hexToInt(EMERALD),
        alpha: 0.6 * fade,
        cap: 'round',
      });
      beamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
      beamG.stroke({
        width: beamWidthPx * 0.5 * pulse * widthScale,
        color: hexToInt(CYAN),
        alpha: 0.66 * fade,
        cap: 'round',
      });
      beamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
      beamG.stroke({
        width: beamWidthPx * 0.34 * pulse * widthScale,
        color: hexToInt(GOLD),
        alpha: 0.8 * fade,
        cap: 'round',
      });
      beamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
      beamG.stroke({
        width: beamWidthPx * 0.16 * pulse * widthScale,
        color: 0xffffff,
        alpha: 0.98 * fade,
        cap: 'round',
      });

      // 3. เกลียวคลื่นพลังมังกร 3 สีพันรอบลำแสง
      const wave1 = sampleSineWavePath(p1, curEnd, 4.8, beamWidthPx * 0.42, -bt * 0.02, 40);
      const wave2 = sampleSineWavePath(p1, curEnd, 4.8, beamWidthPx * 0.42, -bt * 0.02 + (Math.PI * 2) / 3, 40);
      const wave3 = sampleSineWavePath(p1, curEnd, 4.8, beamWidthPx * 0.42, -bt * 0.02 + (Math.PI * 4) / 3, 40);
      drawStrokePath(beamG, wave1, { colorHex: ROSE, width: 7.5 * fade, alpha: 0.88 * fade });
      drawStrokePath(beamG, wave2, { colorHex: CYAN, width: 7.5 * fade, alpha: 0.88 * fade });
      drawStrokePath(beamG, wave3, { colorHex: GOLD, width: 7.5 * fade, alpha: 0.92 * fade });

      // 4. กระแสดวงดาวและเส้นประกายแสงหลากสียิงพุ่งฟุ้งตามแนวลำแสง
      for (const s of beamStreamers) {
        const lt = bt - s.delay;
        if (lt < 0 || lt > s.life) {
          s.node.alpha = 0;
          continue;
        }
        const sp = lt / s.life;
        const distAlong = s.startDist + easeOutCubic(sp) * s.travelDist;
        if (distAlong > curBeamLen + 24) {
          s.node.alpha = 0;
          continue;
        }

        const perp =
          s.perp0 +
          sp * s.perpSpread +
          Math.sin(sp * Math.PI * 2 + s.phase) * s.waveAmp;

        s.node.position.set(
          p1.x + ux * distAlong + nx * perp,
          p1.y + uy * distAlong + ny * perp
        );

        const twinkle = 0.72 + Math.sin(lt * 0.024 + s.phase) * 0.28;
        const lifeAlpha = sp < 0.12 ? sp / 0.12 : Math.pow(1 - (sp - 0.12) / 0.88, 1.25);
        s.node.alpha = Math.min(1, lifeAlpha * twinkle * Math.max(0.25, fade));

        if (s.isStar) {
          const sc = (0.7 + Math.sin(sp * Math.PI) * 0.55) * (0.85 + twinkle * 0.25);
          s.node.width = s.baseW * sc;
          s.node.height = s.baseH * sc;
          s.node.rotation = s.rot0 + lt * s.rotSpd;
        } else {
          const stretch = 0.75 + Math.sin(sp * Math.PI) * 0.55;
          s.node.width = s.baseW * stretch;
          s.node.height = s.baseH * (0.7 + (1 - sp) * 0.45);
          s.node.rotation = s.streakAng;
        }
      }

      // 5. ประกายดาว 8 แฉกขนาดใหญ่คมชัดตามแนวแกนเส้น — เกิดพร้อมเส้นทันทีที่ปลายลำแสงพุ่งผ่าน!
      for (const st of spineStars) {
        if (curBeamLen < st.dist) {
          st.node.alpha = 0;
          if (st.innerNode) st.innerNode.alpha = 0;
          continue;
        }
        if (st.spawnAt === null) {
          st.spawnAt = bt;
        }
        const age = bt - st.spawnAt;
        // เด้งขยายพุ่งถึง 1.32× ใน 110ms แรก แล้วกะพริบใหญ่ชัดเจนตลอดอายุเส้น
        const popScale =
          age < 110
            ? 0.35 + easeOutExpo(age / 110) * 0.97
            : 1.32 - Math.min(0.24, ((age - 110) / 260) * 0.24);
        const twinkle = 0.86 + Math.sin(age * 0.022 + st.phase) * 0.22;
        const finalScale = popScale * twinkle * (0.55 + fade * 0.45);

        const curDist = st.dist + bp * st.driftAlong;
        const sx = p1.x + ux * curDist + nx * st.perp;
        const sy = p1.y + uy * curDist + ny * st.perp;

        st.node.position.set(sx, sy);
        st.node.width = st.baseSz * finalScale;
        st.node.height = st.baseSz * finalScale;
        st.node.rotation = st.rot0 + age * st.rotSpd;
        st.node.alpha = Math.min(1, fade * 1.12);

        if (st.innerNode) {
          const innerScale = finalScale * (0.56 + Math.cos(age * 0.028 + st.phase) * 0.14);
          st.innerNode.position.set(sx, sy);
          st.innerNode.width = st.baseSz * innerScale;
          st.innerNode.height = st.baseSz * innerScale;
          st.innerNode.rotation = -st.rot0 - age * st.rotSpd * 1.6 + Math.PI / 4;
          st.innerNode.alpha = Math.min(1, fade * 1.15);
        }
      }

      // 6. ละอองดาวหลากสีระยิบระยับค้างเรืองแสงตามแนวลำแสงตอนจาง
      for (const ws of wakeStars) {
        if (ws.dist > curBeamLen) {
          ws.node.alpha = 0;
          continue;
        }
        const perp = ws.perp + bp * ws.driftPerp;
        ws.node.position.set(p1.x + ux * ws.dist + nx * perp, p1.y + uy * ws.dist + ny * perp);
        const tw = 0.55 + (Math.sin(bt * 0.015 + ws.phase) + 1) * 0.25;
        const sz = ws.baseSz * (0.75 + tw * 0.45);
        ws.node.width = sz;
        ws.node.height = sz;
        ws.node.rotation = bt * 0.004 + ws.phase;
        ws.node.alpha = tw * (bp < 0.1 ? bp / 0.1 : Math.pow(1 - bp, 0.85));
      }

      // 7. หัวมังกรดาราพุ่งคำรามทะลวงไปตามลำแสง
      const surgeP = easeOutCubic(Math.min(1, bt / 520));
      dragonHead.position.set(
        p1.x + ux * beamLen * Math.min(0.95, surgeP * 0.98),
        p1.y + uy * beamLen * Math.min(0.95, surgeP * 0.98)
      );
      const headScale = (1.18 + Math.sin(bt * 0.03) * 0.08) * (0.8 + fade * 0.35);
      dragonHead.width = 256 * headScale;
      dragonHead.height = 166 * headScale;
      dragonHead.alpha = Math.min(1, fade * 1.15);
    });
  },
};