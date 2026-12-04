import { Container, Graphics, Sprite } from 'pixi.js';
import {
  drawLayeredBolt,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  getGlowTexture,
  getSparkTexture,
  getStarTexture,
  getTaperedCutTexture,
  hexToInt,
  rand,
  sampleJaggedPath,
} from './pixiPrimitives.js';
import {
  ELRANDO_COLORS,
  STORM_PALETTE,
  getElectricFlareTexture,
  getLightningSpearTexture,
  getLightningSphereTexture,
  getStormBackdropTexture,
  getStormHorizonRingTexture,
  getThunderCraterTexture,
} from './pixiElrandoTextures.js';

export const PIXI_PILOT_STYLES = new Set([
  'luminous_bolt',
  'forked_lightning',
  'lightning_shackles',
  'wrath_of_lightning',
  'cataclysmic_horizon',
]);

const { STORM_DEEP, GOLD, GOLD_CORE, CYAN, ICE, VIOLET, LAVENDER, WHITE } = ELRANDO_COLORS;

// ==================== ตัวช่วยกลาง ====================
function addWaveStack(fx, x, y, specs) {
  for (const [hex, r0, r1, delay, dur, peak] of specs) {
    fx.addShockwave(x, y, hex, r0, r1, delay, dur, peak);
  }
}

function addStormBackdrop(fx, x, y, maxDiameter, { delay = 0, dur = 1800, peak = 0.88, variant = 'tempest', rotSpeed = 0.2 } = {}) {
  const sp = new Sprite(getStormBackdropTexture(variant));
  sp.anchor.set(0.5);
  sp.position.set(x, y);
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
    const sz = maxDiameter * (0.28 + easeOutExpo(Math.min(1, p / 0.2)) * 0.72);
    sp.width = sp.height = sz;
    sp.rotation = (lt / 1000) * rotSpeed;
    sp.alpha = (p < 0.14 ? p / 0.14 : p < 0.76 ? 1 : Math.max(0, 1 - (p - 0.76) / 0.24)) * peak;
  });
}

function addThunderCrater(fx, x, y, diameter, { delay = 0, dur = 1500, accentHex = GOLD } = {}) {
  const sp = new Sprite(getThunderCraterTexture(accentHex));
  sp.anchor.set(0.5);
  sp.position.set(x, y);
  sp.rotation = rand(0, Math.PI * 2);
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
    const sc = 0.38 + easeOutExpo(Math.min(1, p / 0.12)) * 0.62;
    sp.width = sp.height = diameter * sc;
    sp.alpha = p < 0.08 ? p / 0.08 : p < 0.62 ? 0.92 : Math.max(0, (1 - (p - 0.62) / 0.38) * 0.92);
  });
}

function drawCageOverlayRings(g, radius, tMs, alpha = 1) {
  if (alpha <= 0.01) return;
  const sec = tMs / 1000;
  const axes = [
    { angle: sec * 2.6, tilt: Math.abs(Math.sin(sec * 3.1)) * 0.56 + 0.28, hex: GOLD },
    { angle: -sec * 2.2 + Math.PI / 3, tilt: Math.abs(Math.cos(sec * 2.6)) * 0.56 + 0.28, hex: ICE },
    { angle: sec * 3.0 + (Math.PI * 2) / 3, tilt: Math.abs(Math.sin(sec * 3.6 + 1)) * 0.56 + 0.28, hex: CYAN },
  ];

  for (const ax of axes) {
    const cosA = Math.cos(ax.angle);
    const sinA = Math.sin(ax.angle);
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const lx = Math.cos(a) * radius;
      const ly = Math.sin(a) * radius * ax.tilt;
      const rx = lx * cosA - ly * sinA;
      const ry = lx * sinA + ly * cosA;
      if (i === 0) g.moveTo(rx, ry);
      else g.lineTo(rx, ry);
    }
    g.closePath().stroke({ width: 2.2, color: hexToInt(ax.hex), alpha: 0.88 * alpha });
  }

  if (Math.random() < 0.72) {
    const a1 = rand(0, Math.PI * 2);
    const a2 = a1 + rand(1.1, 2.2);
    const pts = sampleJaggedPath(
      { x: Math.cos(a1) * radius * 1.04, y: Math.sin(a1) * radius * 1.04 },
      { x: Math.cos(a2) * radius * 1.04, y: Math.sin(a2) * radius * 1.04 },
      4,
      radius * 0.24
    );
    drawLayeredBolt(g, pts, { colorHex: GOLD, coreHex: WHITE, width: 2.8, alpha: 0.9 * alpha });
  }
}

export const PIXI_ELRANDO_HANDLERS = {
  // ==================== 1. กระสุนแห่งแสง (Luminous Bolt) — บอลพลาสมา 3 สีโคจร -> พุ่งยิงเป็นเข็มสายฟ้า 3 นัด + แฟลร์ไฟฟ้าปิดท้าย ====================
  luminous_bolt(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(2150);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;

    addStormBackdrop(fx, p2.x, p2.y, 178, { delay: 560, dur: 1450, peak: 0.78, variant: 'judgement', rotSpeed: 0.25 });

    const specs = [
      { phase0: -Math.PI * 0.7, fireAt: 460, flightDur: 230, colorHex: GOLD, coreHex: GOLD_CORE, deepHex: '#451A03' },
      { phase0: -Math.PI * 0.7 + (Math.PI * 2) / 3, fireAt: 610, flightDur: 230, colorHex: CYAN, coreHex: ICE, deepHex: '#0C244A' },
      { phase0: -Math.PI * 0.7 + (Math.PI * 4) / 3, fireAt: 760, flightDur: 230, colorHex: VIOLET, coreHex: LAVENDER, deepHex: '#2E1065' },
    ];

    const trailDarkG = new Graphics();
    const trailG = new Graphics();
    trailG.blendMode = 'add';
    fx.addChild(trailDarkG, trailG);

    const units = specs.map((spec, idx) => {
      const orbNode = new Container();
      const sphereSp = new Sprite(getLightningSphereTexture(spec.colorHex, spec.coreHex, spec.deepHex));
      sphereSp.anchor.set(0.5);
      sphereSp.width = sphereSp.height = 32;
      const orbStar = new Sprite(getStarTexture(WHITE));
      orbStar.anchor.set(0.5);
      orbStar.width = orbStar.height = 20;
      orbStar.alpha = 0.8;
      orbStar.blendMode = 'add';
      orbNode.addChild(sphereSp, orbStar);

      const needleNode = new Container();
      needleNode.alpha = 0;
      const bladeOuter = new Sprite(getTaperedCutTexture(spec.colorHex, WHITE));
      bladeOuter.anchor.set(0.5);
      bladeOuter.width = 86;
      bladeOuter.height = 24;
      bladeOuter.blendMode = 'add';
      const bladeSpark = new Sprite(getSparkTexture(spec.coreHex));
      bladeSpark.anchor.set(0.5);
      bladeSpark.x = 6;
      bladeSpark.width = 68;
      bladeSpark.height = 16;
      bladeSpark.blendMode = 'add';
      const tipFlare = new Sprite(getElectricFlareTexture(spec.colorHex));
      tipFlare.anchor.set(0.5);
      tipFlare.x = 26;
      tipFlare.width = tipFlare.height = 34;
      tipFlare.blendMode = 'add';
      needleNode.addChild(bladeOuter, bladeSpark, tipFlare);
      fx.addChild(orbNode, needleNode);

      const hitAt = spec.fireAt + spec.flightDur;
      fx.addGlowBurst(p2.x, p2.y, spec.colorHex, 26, idx === 2 ? 190 : 144, hitAt, 480, 0.96);
      fx.addShockwave(p2.x, p2.y, spec.colorHex, 10, idx === 2 ? 92 : 66, hitAt, 540, 0.94);
      fx.spawnParticles(p2.x, p2.y, idx === 2 ? 24 : 14, [spec.colorHex, spec.coreHex, WHITE], {
        kind: 'spark', delayBase: hitAt, speedMin: 110, speedMax: 295, sizeMin: 13, sizeMax: 26,
      });

      return { ...spec, idx, orbNode, orbStar, needleNode, tipFlare, hitAt, launchPos: null, launchFlashed: false, history: [] };
    });

    // ดาวไฟฟ้า 8 แฉกใหญ่ระเบิดปิดท้ายตรงนัดที่ 3 (990ms)
    const finishFlare = new Sprite(getElectricFlareTexture(GOLD));
    finishFlare.anchor.set(0.5);
    finishFlare.position.set(p2.x, p2.y);
    finishFlare.alpha = 0;
    finishFlare.blendMode = 'add';
    fx.addChild(finishFlare);

    addWaveStack(fx, p2.x, p2.y, [[WHITE, 16, 108, 990, 620, 0.94], [GOLD, 12, 86, 1050, 560, 0.86]]);
    fx.spawnParticles(p2.x, p2.y, 20, STORM_PALETTE, { kind: 'star', delayBase: 985, speedMin: 65, speedMax: 230, sizeMin: 14, sizeMax: 28 });

    fx.addUpdater((mt) => {
      trailDarkG.clear();
      trailG.clear();
      const sec = mt / 1000;

      for (const u of units) {
        if (mt < u.fireAt) {
          const spawnP = easeOutExpo(Math.min(1, mt / 160));
          const orbitR = 14 + spawnP * 32;
          const ang = u.phase0 + sec * 6.5 + sec * sec * 4.8;
          const ox = p1.x + Math.cos(ang) * orbitR;
          const oy = p1.y + Math.sin(ang) * orbitR;

          u.orbNode.alpha = Math.min(1, mt / 85);
          u.orbNode.position.set(ox, oy);
          u.orbNode.scale.set(spawnP * (u.fireAt - mt < 80 ? 1 + (1 - (u.fireAt - mt) / 80) * 0.34 : 1));
          u.orbStar.rotation = sec * 6;
          u.needleNode.alpha = 0;

          u.history.push({ x: ox, y: oy });
          if (u.history.length > 7) u.history.shift();
          if (u.history.length >= 2) drawLayeredBolt(trailG, u.history, { colorHex: u.colorHex, coreHex: u.coreHex, width: 4.4, alpha: 0.72 });
          if (Math.random() < 0.36) drawLayeredBolt(trailG, sampleJaggedPath(p1, { x: ox, y: oy }, 3, 6), { colorHex: u.colorHex, coreHex: WHITE, width: 2.4, alpha: 0.58 });
          continue;
        }

        if (!u.launchPos) u.launchPos = { x: u.orbNode.x, y: u.orbNode.y };
        if (!u.launchFlashed) {
          u.launchFlashed = true;
          fx.addGlowBurst(u.launchPos.x, u.launchPos.y, u.colorHex, 16, 82, mt, 240, 0.92);
          fx.addShockwave(u.launchPos.x, u.launchPos.y, u.colorHex, 6, 36, mt, 220, 0.84);
        }

        const flightT = mt - u.fireAt;
        if (flightT <= u.flightDur) {
          u.orbNode.alpha = 0;
          const p = easeOutCubic(flightT / u.flightDur);
          const curX = u.launchPos.x + (p2.x - u.launchPos.x) * p;
          const curY = u.launchPos.y + (p2.y - u.launchPos.y) * p;
          u.needleNode.alpha = 1;
          u.needleNode.position.set(curX, curY);
          u.needleNode.rotation = Math.atan2(p2.y - u.launchPos.y, p2.x - u.launchPos.x);
          u.needleNode.scale.set(1.16, 0.92 + Math.sin(flightT * 0.06) * 0.12);
          u.tipFlare.rotation = mt * 0.03;

          const tailP = Math.max(0, p - 0.62);
          const tailPt = { x: u.launchPos.x + (p2.x - u.launchPos.x) * tailP, y: u.launchPos.y + (p2.y - u.launchPos.y) * tailP };
          trailDarkG.moveTo(tailPt.x, tailPt.y).lineTo(curX, curY).stroke({ width: 14, color: hexToInt(STORM_DEEP), alpha: 0.56, cap: 'round' });
          drawLayeredBolt(trailG, sampleJaggedPath(tailPt, { x: curX, y: curY }, 5, 7), { colorHex: u.colorHex, coreHex: u.coreHex, width: 8.6, alpha: 0.96 });
        } else {
          u.orbNode.alpha = 0;
          u.needleNode.alpha = 0;
          const after = flightT - u.flightDur;
          if (after < 240) {
            const fade = 1 - after / 240;
            drawLayeredBolt(trailG, sampleJaggedPath(u.launchPos, p2, 6, 8 * fade), { colorHex: u.colorHex, coreHex: u.coreHex, width: 5.2 * fade, alpha: fade * 0.7 });
          }
        }
      }

      if (mt >= 990 && mt <= 1520) {
        const fp = (mt - 990) / 530;
        const sz = 44 + easeOutExpo(Math.min(1, fp / 0.22)) * 92;
        finishFlare.width = finishFlare.height = sz;
        finishFlare.rotation = fp * 2.2;
        finishFlare.alpha = fp < 0.14 ? fp / 0.14 : Math.pow(1 - (fp - 0.14) / 0.86, 1.4);
      } else {
        finishFlare.alpha = 0;
      }
    });
  },

  // ==================== 2. ง่ามสายฟ้า (Forked Lightning) — หอกสายฟ้าแหลมเดี่ยวบริสุทธิ์ -> ปาเสียบเป้าแรก -> แตกชิ่งแรงสูง ====================
  forked_lightning(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(2280);
    const p1 = fxOrigin;
    const primaryPt = hitPoints[0] || fxCenter;
    const secondaryPts = hitPoints.slice(1);
    const dx = primaryPt.x - p1.x;
    const dy = primaryPt.y - p1.y;
    const ang = Math.atan2(dy, dx);
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);

    const forgeEnd = 320;
    const impactAt = 580;   // ตรง impactMs = 580ms
    const impaledEnd = 840;
    const holdPt = { x: p1.x - ux * 16, y: p1.y - uy * 16 };

    addStormBackdrop(fx, primaryPt.x, primaryPt.y, 198, { delay: impactAt - 80, dur: 1580, peak: 0.84, variant: 'judgement', rotSpeed: -0.25 });
    addThunderCrater(fx, primaryPt.x, primaryPt.y, 128, { delay: impactAt, dur: 1480, accentHex: CYAN });

    const wakeDarkG = new Graphics();
    const dynamicG = new Graphics();
    dynamicG.blendMode = 'add';

    // ตัวหอกสายฟ้าแหลมเดี่ยวบริสุทธิ์ (1 ง่ามทรงสายฟ้าแหลม)
    const spear = new Container();
    spear.position.set(holdPt.x, holdPt.y);
    spear.rotation = ang;

    const backHalo = new Sprite(getGlowTexture(CYAN));
    backHalo.anchor.set(0.5);
    backHalo.x = 16;
    backHalo.width = 144;
    backHalo.height = 58;
    backHalo.alpha = 0.48;
    backHalo.blendMode = 'add';

    const spearSprite = new Sprite(getLightningSpearTexture());
    spearSprite.anchor.set(0.58, 0.5);
    spearSprite.width = 168;
    spearSprite.height = 58;
    spearSprite.blendMode = 'normal';

    const tipFlare = new Sprite(getElectricFlareTexture(GOLD));
    tipFlare.anchor.set(0.5);
    tipFlare.x = 68;
    tipFlare.width = tipFlare.height = 38;
    tipFlare.blendMode = 'add';

    const spearArcG = new Graphics();
    spearArcG.blendMode = 'add';

    spear.addChild(backHalo, spearSprite, spearArcG, tipFlare);
    fx.addChild(wakeDarkG, dynamicG, spear);

    // วงแหวนโซนิกสายฟ้า 2 วงจังหวะซัดหอกออก
    fx.addShockwave(p1.x, p1.y, CYAN, 8, 56, forgeEnd, 280, 0.92);
    fx.addShockwave(p1.x + ux * 28, p1.y + uy * 28, GOLD, 6, 42, forgeEnd + 45, 240, 0.86);
    fx.addGlowBurst(p1.x, p1.y, GOLD, 18, 92, forgeEnd, 260, 0.88);

    // เป้าหมายแรก: หอกสายฟ้าแหลมเสียบปะทุ
    fx.addGlowBurst(primaryPt.x, primaryPt.y, WHITE, 36, 206, impactAt, 560, 0.96);
    addWaveStack(fx, primaryPt.x, primaryPt.y, [
      [GOLD, 14, 102, impactAt, 680, 0.96],
      [CYAN, 10, 82, impactAt + 55, 620, 0.92],
      [VIOLET, 8, 66, impactAt + 110, 560, 0.84],
    ]);
    fx.spawnParticles(primaryPt.x, primaryPt.y, 32, STORM_PALETTE, {
      kind: 'spark', delayBase: impactAt, speedMin: 120, speedMax: 320, sizeMin: 14, sizeMax: 28,
    });

    const chainThemes = [
      { hex: CYAN, sec: VIOLET, core: ICE },
      { hex: VIOLET, sec: GOLD, core: LAVENDER },
      { hex: GOLD, sec: CYAN, core: GOLD_CORE },
    ];

    if (secondaryPts.length > 0) {
      let prev = primaryPt;
      secondaryPts.forEach((pt, idx) => {
        const c = chainThemes[idx % chainThemes.length];
        const d = impactAt + 85 + idx * 120;
        fx.addBolt(prev, pt, c.hex, { jitter: 28, width: 13.5, delay: d, dur: 860, branches: 3, coreHex: c.core });
        fx.addBolt(prev, pt, c.sec, { jitter: 34, width: 5.8, delay: d + 28, dur: 720, branches: 1, coreHex: WHITE });
        fx.addAstrolabe(pt.x, pt.y, 38, { primaryHex: c.hex, secondaryHex: c.sec, tertiaryHex: WHITE, outerSpeed: 1.85, midSpeed: -2.45, arcInterval: 78 }, 1120);
        fx.addGlowBurst(pt.x, pt.y, c.hex, 28, 162, d, 520, 0.95);
        fx.addShockwave(pt.x, pt.y, c.hex, 10, 74, d, 580, 0.94);
        fx.spawnParticles(pt.x, pt.y, 22, [c.hex, c.sec, c.core, WHITE], { kind: 'spark', delayBase: d, speedMin: 105, speedMax: 285, sizeMin: 13, sizeMax: 26 });
        prev = pt;
      });
    } else {
      [-0.78, 0, 0.78].forEach((offsetAng, idx) => {
        const forkEnd = { x: primaryPt.x + Math.cos(ang + offsetAng) * 92, y: primaryPt.y + Math.sin(ang + offsetAng) * 92 };
        const c = chainThemes[idx % chainThemes.length];
        fx.addBolt(primaryPt, forkEnd, c.hex, { jitter: 20, width: 9.5, delay: impactAt + 55 + idx * 35, dur: 680, branches: 2, coreHex: c.core });
        fx.addGlowBurst(forkEnd.x, forkEnd.y, c.hex, 14, 72, impactAt + 65 + idx * 35, 380, 0.82);
      });
    }

    fx.addUpdater((mt) => {
      wakeDarkG.clear();
      dynamicG.clear();
      spearArcG.clear();

      if (mt < forgeEnd) {
        // 0-320ms: ควบแน่นหอกสายฟ้าแหลมเดี่ยวแล้วง้างถอยหลังเล็กน้อย
        const p = easeOutExpo(mt / forgeEnd);
        const pullback = Math.sin(p * Math.PI * 0.5) * 16;
        spear.alpha = Math.min(1, mt / 65);
        spear.position.set(holdPt.x - ux * pullback, holdPt.y - uy * pullback);
        spear.scale.set(0.4 + p * 0.72);
        tipFlare.rotation = mt * 0.025;

        // กระแสประจุแลบพันรอบลำสายฟ้าแหลม
        if (Math.random() < 0.8) {
          drawLayeredBolt(spearArcG, sampleJaggedPath({ x: -56, y: rand(-8, 8) }, { x: 64, y: 0 }, 5, 11), {
            colorHex: Math.random() < 0.5 ? CYAN : GOLD, coreHex: WHITE, width: 2.8, alpha: 0.92,
          });
        }
      } else if (mt <= impactAt) {
        // 320-580ms: ซัดหอกสายฟ้าแหลมพุ่งตรงเสียบเป้าหมายแรก
        const u = easeInOutCubic((mt - forgeEnd) / (impactAt - forgeEnd));
        const curX = holdPt.x + (primaryPt.x - holdPt.x) * u;
        const curY = holdPt.y + (primaryPt.y - holdPt.y) * u;

        spear.alpha = 1;
        spear.position.set(curX, curY);
        spear.scale.set(1.22, 1.04);
        tipFlare.rotation = mt * 0.04;

        const buttPt = { x: curX - ux * 68, y: curY - uy * 68 };
        const tailU = Math.max(0, u - 0.64);
        const tailPt = { x: holdPt.x + (primaryPt.x - holdPt.x) * tailU, y: holdPt.y + (primaryPt.y - holdPt.y) * tailU };
        if (Math.hypot(buttPt.x - tailPt.x, buttPt.y - tailPt.y) > 8) {
          wakeDarkG.moveTo(tailPt.x, tailPt.y).lineTo(buttPt.x, buttPt.y).stroke({ width: 16, color: hexToInt(STORM_DEEP), alpha: 0.58, cap: 'round' });
          drawLayeredBolt(dynamicG, sampleJaggedPath(tailPt, buttPt, 6, 12), { colorHex: CYAN, coreHex: GOLD, width: 9.2, alpha: 0.94 });
        }
      } else if (mt <= impaledEnd) {
        // 580-840ms: ปักสั่นประจุแรงสูงคาเป้าหมายก่อนแตกออกเป็นสายฟ้าชิ่ง
        const afterP = (mt - impactAt) / (impaledEnd - impactAt);
        const vib = (1 - afterP) * 5.2;
        spear.position.set(
          primaryPt.x - ux * 16 + (Math.random() - 0.5) * vib,
          primaryPt.y - uy * 16 + (Math.random() - 0.5) * vib
        );
        spear.scale.set(1.18);
        spear.alpha = afterP < 0.6 ? 1 : Math.max(0, 1 - (afterP - 0.6) / 0.4);
      } else {
        spear.alpha = 0;
      }
    });
  },

  // ==================== 3. อัสนีจองจำ (Lightning Shackles) — ลูกบอลกรง 3 มิติ -> คุกเสาเทสลา 4 มุม + โดมไฟฟ้าล็อกเป้า ====================
  lightning_shackles(fx, { fxOrigin, fxCenter, hitPoints, ts }) {
    fx.setDuration(2320);
    const p1 = fxOrigin;
    const hitPt = hitPoints[0] || fxCenter;
    const ang = Math.atan2(hitPt.y - p1.y, hitPt.x - p1.x);
    const dist = Math.hypot(hitPt.x - p1.x, hitPt.y - p1.y) || 1;
    const spriteSize = Math.max(64, Math.round(ts * 1.06));
    const visualSphereR = Math.round(spriteSize * 0.34);
    const handPt = { x: p1.x + Math.cos(ang) * Math.min(30, dist * 0.28), y: p1.y + Math.sin(ang) * Math.min(30, dist * 0.28) };

    const chargeEnd = 360;
    const impactAt = 680; // ตรง impactMs = 680ms

    addStormBackdrop(fx, hitPt.x, hitPt.y, 190, { delay: impactAt - 60, dur: 1640, peak: 0.84, variant: 'judgement', rotSpeed: -0.22 });

    const dynamicG = new Graphics();
    dynamicG.blendMode = 'add';

    const cageOrb = new Container();
    cageOrb.position.set(handPt.x, handPt.y);
    const sphereSp = new Sprite(getLightningSphereTexture(CYAN, GOLD, '#091538'));
    sphereSp.anchor.set(0.5);
    sphereSp.width = sphereSp.height = spriteSize;
    const cageG = new Graphics();
    cageG.blendMode = 'add';
    cageOrb.addChild(sphereSp, cageG);
    fx.addChild(dynamicG, cageOrb);

    fx.addShockwave(handPt.x, handPt.y, CYAN, 12, 56, chargeEnd, 280, 0.9);
    fx.addGlowBurst(hitPt.x, hitPt.y, WHITE, 36, 206, impactAt, 560, 0.96);
    addWaveStack(fx, hitPt.x, hitPt.y, [
      [GOLD, 16, 102, impactAt, 680, 0.96],
      [CYAN, 12, 84, impactAt + 60, 620, 0.92],
      [VIOLET, 10, 68, impactAt + 120, 560, 0.84],
    ]);

    const cageSigil = fx.addAstrolabe(hitPt.x, hitPt.y, 50, { primaryHex: GOLD, secondaryHex: CYAN, tertiaryHex: VIOLET, outerSpeed: 1.2, midSpeed: -1.75, arcInterval: 70 }, 2150);
    cageSigil.container.visible = false;

    const corners = [
      { x: hitPt.x - 36, y: hitPt.y - 34 },
      { x: hitPt.x + 36, y: hitPt.y - 34 },
      { x: hitPt.x + 36, y: hitPt.y + 34 },
      { x: hitPt.x - 36, y: hitPt.y + 34 },
    ];
    corners.forEach((c, idx) => {
      const d = impactAt + idx * 28;
      const hex = idx % 2 === 0 ? GOLD : CYAN;
      fx.addPillar(c.x, c.y + 10, hex, 17, 68, d, 1380);
      fx.addGlowBurst(c.x, c.y, hex, 8, 48, d, 460, 0.88);
      fx.addBolt(c, corners[(idx + 1) % 4], idx % 2 === 0 ? CYAN : GOLD, { jitter: 10, width: 6.8, delay: d + 20, dur: 1300, branches: 1, coreHex: ICE });
    });
    fx.addBolt(corners[0], corners[2], GOLD, { jitter: 12, width: 7.8, delay: impactAt + 85, dur: 1220, branches: 2 });
    fx.addBolt(corners[1], corners[3], CYAN, { jitter: 12, width: 7.8, delay: impactAt + 115, dur: 1220, branches: 2, coreHex: ICE });
    fx.spawnParticles(hitPt.x, hitPt.y, 34, STORM_PALETTE, { kind: 'spark', delayBase: impactAt, speedMin: 95, speedMax: 280, sizeMin: 14, sizeMax: 26 });

    fx.addUpdater((mt) => {
      dynamicG.clear();
      cageG.clear();

      if (mt < chargeEnd) {
        const p = easeOutExpo(mt / chargeEnd);
        const sc = 0.28 + p * 0.78;
        cageOrb.alpha = 1;
        cageOrb.position.set(handPt.x + (Math.random() - 0.5) * 2.5, handPt.y + (Math.random() - 0.5) * 2.5);
        cageOrb.scale.set(sc);
        sphereSp.rotation = mt * 0.0025;
        drawCageOverlayRings(cageG, visualSphereR, mt, 1);

        for (let k = 0; k < 3; k++) {
          const a = rand(0, Math.PI * 2);
          drawLayeredBolt(
            dynamicG,
            sampleJaggedPath({ x: handPt.x + Math.cos(a) * 60, y: handPt.y + Math.sin(a) * 60 }, { x: handPt.x + Math.cos(a) * visualSphereR * sc, y: handPt.y + Math.sin(a) * visualSphereR * sc }, 4, 8),
            { colorHex: k === 0 ? GOLD : CYAN, coreHex: WHITE, width: 3.2, alpha: 0.85 }
          );
        }
      } else if (mt <= impactAt) {
        const u = easeInOutCubic((mt - chargeEnd) / (impactAt - chargeEnd));
        const curX = handPt.x + (hitPt.x - handPt.x) * u;
        const curY = handPt.y + (hitPt.y - handPt.y) * u;

        cageOrb.alpha = 1;
        cageOrb.position.set(curX, curY);
        cageOrb.scale.set(1.08 + Math.sin(mt * 0.05) * 0.06);
        sphereSp.rotation = mt * 0.004;
        drawCageOverlayRings(cageG, visualSphereR, mt * 1.4, 1);

        const backEdgePt = { x: curX - Math.cos(ang) * visualSphereR, y: curY - Math.sin(ang) * visualSphereR };
        const tailU = Math.max(0, u - 0.58);
        const tailPt = { x: handPt.x + (hitPt.x - handPt.x) * tailU, y: handPt.y + (hitPt.y - handPt.y) * tailU };
        if (Math.hypot(backEdgePt.x - tailPt.x, backEdgePt.y - tailPt.y) > 8) {
          drawLayeredBolt(dynamicG, sampleJaggedPath(tailPt, backEdgePt, 6, 10), { colorHex: CYAN, coreHex: GOLD, width: 8.8, alpha: 0.94 });
        }
      } else if (mt < impactAt + 300) {
        const ep = easeOutExpo((mt - impactAt) / 300);
        cageOrb.alpha = Math.max(0, 1 - ep * 0.88);
        cageOrb.position.set(hitPt.x, hitPt.y);
        cageOrb.scale.set(1.12 + ep * 1.45);
        drawCageOverlayRings(cageG, visualSphereR, mt * 1.6, 1 - ep * 0.55);
        cageSigil.container.visible = true;
      } else {
        cageOrb.alpha = 0;
        cageSigil.container.visible = true;
      }
    });
  },

  // ==================== 4. โทสะของสายฟ้า (Wrath of Lightning) — ล็อกเป้าพายุ + Impact Frame -> ฟ้าผ่าพิพากษา 3 สี + พื้นแตกร้าว ====================
  wrath_of_lightning(fx, { fxCenter, hitPoints }) {
    fx.setDuration(2080);
    const hitPt = hitPoints[0] || fxCenter;
    const skyPt = { x: hitPt.x + rand(-14, 14), y: hitPt.y - 340 };
    const strikeAt = 260; // ซิงค์ตรง impactMs = 280ms

    addStormBackdrop(fx, hitPt.x, hitPt.y, 235, { delay: 0, dur: 1940, peak: 0.9, variant: 'judgement', rotSpeed: -0.32 });
    addThunderCrater(fx, hitPt.x, hitPt.y, 168, { delay: strikeAt, dur: 1680, accentHex: GOLD });

    const impactVeilG = new Graphics();
    const fxG = new Graphics();
    fxG.blendMode = 'add';
    fx.addChild(impactVeilG, fxG);

    const strikeFlare = new Sprite(getElectricFlareTexture(GOLD));
    strikeFlare.anchor.set(0.5);
    strikeFlare.position.set(hitPt.x, hitPt.y);
    strikeFlare.alpha = 0;
    strikeFlare.blendMode = 'add';
    fx.addChild(strikeFlare);

    const strikeSigil = fx.addAstrolabe(hitPt.x, hitPt.y, 68, { primaryHex: GOLD, secondaryHex: CYAN, tertiaryHex: VIOLET, intense: true, outerSpeed: -1.45, midSpeed: 2.1, arcInterval: 55 }, 1860);
    strikeSigil.container.visible = false;

    fx.addUpdater((mt) => {
      impactVeilG.clear();
      fxG.clear();

      if (mt >= strikeAt) strikeSigil.container.visible = true;

      // 0-260ms: วงเล็งบีบเป้า + สายฟ้านำร่อง + Impact Frame ช่วง 200-260ms
      if (mt < strikeAt + 70) {
        const p = Math.min(1, mt / strikeAt);
        const alpha = mt < strikeAt ? Math.min(1, mt / 60) : Math.max(0, 1 - (mt - strikeAt) / 70);
        const rOuter = 74 - easeOutCubic(p) * 36;
        fxG.circle(hitPt.x, hitPt.y, rOuter).stroke({ width: 2.8, color: hexToInt(GOLD), alpha: alpha * 0.92 });
        fxG.circle(hitPt.x, hitPt.y, rOuter * 0.62).stroke({ width: 1.8, color: hexToInt(CYAN), alpha: alpha * 0.88 });
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + p * 1.25;
          fxG.moveTo(hitPt.x + Math.cos(a) * (rOuter - 8), hitPt.y + Math.sin(a) * (rOuter - 8)).lineTo(hitPt.x + Math.cos(a) * (rOuter + 14), hitPt.y + Math.sin(a) * (rOuter + 14));
          fxG.stroke({ width: 2.6, color: 0xffffff, alpha });
        }
        if (Math.random() < 0.78) drawLayeredBolt(fxG, sampleJaggedPath(skyPt, hitPt, 7, 16), { colorHex: CYAN, coreHex: WHITE, width: 3.4, alpha: alpha * 0.72 });

        if (mt >= 195 && mt < strikeAt) {
          const ip = (mt - 195) / (strikeAt - 195);
          impactVeilG.circle(hitPt.x, hitPt.y, 138).fill({ color: hexToInt(STORM_DEEP), alpha: Math.sin(ip * Math.PI * 0.85) * 0.54 });
        }
      }

      // 260-760ms: 12 แฉกประจุสายฟ้าระเบิดออก + แฟลร์ไฟฟ้าใหญ่
      if (mt >= strikeAt && mt < strikeAt + 520) {
        const bp = (mt - strikeAt) / 520;
        const rayLen = 36 + easeOutExpo(bp) * 112;
        const fade = bp < 0.12 ? bp / 0.12 : Math.pow(1 - (bp - 0.12) / 0.88, 1.5);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + bp * 0.25;
          fxG.moveTo(hitPt.x, hitPt.y).lineTo(hitPt.x + Math.cos(a) * rayLen * (i % 2 === 0 ? 1 : 0.7), hitPt.y + Math.sin(a) * rayLen * (i % 2 === 0 ? 1 : 0.7));
          fxG.stroke({ width: (i % 2 === 0 ? 7.5 : 4.0) * fade, color: hexToInt(STORM_PALETTE[i % STORM_PALETTE.length]), alpha: 0.78 * fade, cap: 'round' });
        }

        strikeFlare.width = strikeFlare.height = 56 + easeOutExpo(Math.min(1, bp / 0.2)) * 124;
        strikeFlare.rotation = bp * 1.8;
        strikeFlare.alpha = fade * 0.96;
      } else {
        strikeFlare.alpha = 0;
      }
    });

    fx.addPillar(hitPt.x, hitPt.y + 16, CYAN, 92, 360, strikeAt, 560);
    fx.addPillar(hitPt.x, hitPt.y + 16, GOLD, 54, 360, strikeAt, 640);
    fx.addPillar(hitPt.x, hitPt.y + 16, WHITE, 24, 360, strikeAt, 480);

    fx.addBolt(skyPt, hitPt, GOLD, { jitter: 28, width: 21, delay: strikeAt, dur: 880, branches: 5, coreHex: GOLD_CORE });
    fx.addBolt({ x: skyPt.x + 24, y: skyPt.y }, hitPt, CYAN, { jitter: 24, width: 12, delay: strikeAt + 25, dur: 800, branches: 3, coreHex: ICE });
    fx.addBolt({ x: skyPt.x - 24, y: skyPt.y }, hitPt, VIOLET, { jitter: 22, width: 9, delay: strikeAt + 50, dur: 740, branches: 2, coreHex: LAVENDER });

    fx.addGlowBurst(hitPt.x, hitPt.y, WHITE, 48, 250, strikeAt, 660, 0.98);
    addWaveStack(fx, hitPt.x, hitPt.y, [
      [GOLD, 16, 122, strikeAt, 780, 0.98],
      [CYAN, 12, 98, strikeAt + 85, 720, 0.92],
      [VIOLET, 10, 78, strikeAt + 160, 660, 0.86],
    ]);
    fx.spawnParticles(hitPt.x, hitPt.y, 44, STORM_PALETTE, { kind: 'spark', delayBase: strikeAt, speedMin: 130, speedMax: 350, sizeMin: 14, sizeMax: 28 });
    fx.spawnParticles(hitPt.x, hitPt.y, 18, [GOLD, CYAN, WHITE], { kind: 'star', delayBase: strikeAt, speedMin: 65, speedMax: 220, sizeMin: 14, sizeMax: 28 });
  },

  // ==================== 5. ★ BURST 3 องก์: อัสนีบาตทลายนภา (Cataclysmic Horizon) ====================
  cataclysmic_horizon(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(3100);
    const climaxAt = 1350; // ตรง impactMs = 1360ms

    // องก์ 1: ม่านเมฆพายุทมิฬหมุนวนทั่ว 5×5 + วงแหวนขอบฟ้าอัสนี + Astrolabe คู่
    addStormBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.85, { delay: 0, dur: 3000, peak: 0.94, variant: 'tempest', rotSpeed: 0.24 });
    addThunderCrater(fx, fxCenter.x, fxCenter.y, areaR * 2.05, { delay: climaxAt, dur: 1700, accentHex: GOLD });

    const horizonRing = new Sprite(getStormHorizonRingTexture());
    horizonRing.anchor.set(0.5);
    horizonRing.position.set(fxCenter.x, fxCenter.y);
    horizonRing.width = horizonRing.height = areaR * 2.28;
    horizonRing.blendMode = 'add';
    fx.addSpinner(horizonRing, -0.52, 1, 2980);

    fx.addAstrolabe(fxCenter.x, fxCenter.y, areaR * 0.94, { primaryHex: GOLD, secondaryHex: CYAN, tertiaryHex: VIOLET, intense: true, outerSpeed: 0.78, midSpeed: -1.25, arcInterval: 55 }, 2960);

    const hexPts = Array.from({ length: 6 }).map((_, i) => {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      return { x: fxCenter.x + Math.cos(a) * areaR * 0.86, y: fxCenter.y + Math.sin(a) * areaR * 0.86 };
    });
    const strikeThemes = [
      { hex: GOLD, core: GOLD_CORE },
      { hex: CYAN, core: ICE },
      { hex: VIOLET, core: LAVENDER },
    ];

    // เสาเทสลา 6 มุมปักลงพื้นเชื่อมกำแพงไฟฟ้า -> องก์ 2 ฟ้าผ่าไล่ลงทีละเสาส่งพลังเข้าดวงตาพายุ
    hexPts.forEach((pt, idx) => {
      const dropAt = 110 + idx * 40;
      const strikeT = 530 + idx * 122;
      const theme = strikeThemes[idx % strikeThemes.length];

      fx.addPillar(pt.x, pt.y + 10, theme.hex, 20, 92, dropAt, 1260);
      fx.addGlowBurst(pt.x, pt.y, theme.hex, 12, 58, dropAt, 480, 0.84);
      fx.addBolt(pt, hexPts[(idx + 1) % 6], theme.hex, { jitter: 14, width: 5.8, delay: dropAt + 28, dur: climaxAt - dropAt, branches: 1, coreHex: theme.core });

      fx.addPillar(pt.x, pt.y + 12, theme.hex, 38, 300, strikeT, 380);
      fx.addBolt({ x: pt.x + rand(-26, 26), y: pt.y - 310 }, pt, theme.hex, { jitter: 22, width: 14.5, delay: strikeT, dur: 520, branches: 3, coreHex: theme.core });
      fx.addBolt(pt, fxCenter, theme.hex, { jitter: 14, width: 8.8, delay: strikeT + 30, dur: Math.max(220, climaxAt - strikeT), branches: 1, coreHex: WHITE });
      fx.addGlowBurst(pt.x, pt.y, theme.hex, 26, 138, strikeT, 440, 0.94);
      fx.addShockwave(pt.x, pt.y, theme.hex, 10, 68, strikeT, 480, 0.9);
      fx.spawnParticles(pt.x, pt.y, 12, [theme.hex, theme.core, WHITE], { kind: 'spark', delayBase: strikeT, speedMin: 95, speedMax: 255, sizeMin: 12, sizeMax: 24 });
    });

    // ดวงตาพายุ 3 มิติตรงกลางดูดประจุ 6 สาย + Impact Frame + แฉกประจุระเบิด 16 ทิศ
    const impactVeilG = new Graphics();
    const tempestFxG = new Graphics();
    tempestFxG.blendMode = 'add';

    const eyeCore = new Sprite(getLightningSphereTexture(CYAN, GOLD, '#060B24'));
    eyeCore.anchor.set(0.5);
    eyeCore.position.set(fxCenter.x, fxCenter.y);
    eyeCore.alpha = 0;

    const eyeCageG = new Graphics();
    eyeCageG.position.set(fxCenter.x, fxCenter.y);
    eyeCageG.blendMode = 'add';

    const climaxFlare = new Sprite(getElectricFlareTexture(GOLD));
    climaxFlare.anchor.set(0.5);
    climaxFlare.position.set(fxCenter.x, fxCenter.y);
    climaxFlare.alpha = 0;
    climaxFlare.blendMode = 'add';

    fx.addChild(impactVeilG, eyeCore, eyeCageG, tempestFxG, climaxFlare);

    const skyMain = { x: fxCenter.x, y: fxCenter.y - 390 };

    fx.addUpdater((mt) => {
      impactVeilG.clear();
      tempestFxG.clear();
      eyeCageG.clear();

      if (mt >= 500 && mt < climaxAt) {
        const p = (mt - 500) / (climaxAt - 500);
        const sz = 32 + Math.pow(p, 1.35) * 124 + Math.sin(mt * 0.048) * 9;
        eyeCore.width = eyeCore.height = sz;
        eyeCore.rotation = mt * 0.004;
        eyeCore.alpha = 0.4 + p * 0.6;
        drawCageOverlayRings(eyeCageG, sz * 0.36, mt * 1.5, 0.85);

        // Impact Frame กดม่านพายุมืดสนิทพร้อมเส้นนำร่องขาวจ้า (1250-1350ms)
        if (mt >= 1250) {
          const ip = (mt - 1250) / (climaxAt - 1250);
          impactVeilG.circle(fxCenter.x, fxCenter.y, areaR * 1.35).fill({ color: hexToInt(STORM_DEEP), alpha: Math.sin(ip * Math.PI * 0.85) * 0.6 });
          tempestFxG.moveTo(skyMain.x, skyMain.y).lineTo(fxCenter.x, fxCenter.y).stroke({ width: 4 + ip * 10, color: 0xffffff, alpha: 0.75 + ip * 0.25 });
        }
      } else if (mt >= climaxAt) {
        const bt = mt - climaxAt;
        eyeCore.alpha = Math.max(0, 1 - bt / 240);

        if (bt < 680) {
          const bp = bt / 680;
          const rayLen = areaR * (0.3 + easeOutExpo(bp) * 1.28);
          const fade = bp < 0.1 ? bp / 0.1 : Math.pow(1 - (bp - 0.1) / 0.9, 1.45);
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2 + bp * 0.24;
            const lm = i % 2 === 0 ? 1 : 0.72;
            tempestFxG.moveTo(fxCenter.x, fxCenter.y).lineTo(fxCenter.x + Math.cos(a) * rayLen * lm, fxCenter.y + Math.sin(a) * rayLen * lm);
            tempestFxG.stroke({ width: (i % 2 === 0 ? 10 : 5.2) * fade, color: hexToInt(STORM_PALETTE[i % STORM_PALETTE.length]), alpha: 0.82 * fade, cap: 'round' });
          }

          climaxFlare.width = climaxFlare.height = areaR * (0.45 + easeOutExpo(Math.min(1, bp / 0.18)) * 1.25);
          climaxFlare.rotation = bp * 1.6;
          climaxFlare.alpha = fade;
        } else {
          climaxFlare.alpha = 0;
        }
      } else {
        eyeCore.alpha = 0;
        climaxFlare.alpha = 0;
      }
    });

    // องก์ 3 (1350ms): เสามหาอัสนี 3 ชั้น + สายฟ้าทลายนภา 3 สี + สายฟ้าชิ่งลงทุกเป้าในวง
    fx.addPillar(fxCenter.x, fxCenter.y + 24, CYAN, 148, 400, climaxAt, 780);
    fx.addPillar(fxCenter.x, fxCenter.y + 24, GOLD, 92, 400, climaxAt, 900);
    fx.addPillar(fxCenter.x, fxCenter.y + 24, WHITE, 42, 400, climaxAt, 680);

    fx.addBolt(skyMain, fxCenter, GOLD, { jitter: 32, width: 28, delay: climaxAt, dur: 1080, branches: 5, coreHex: GOLD_CORE });
    fx.addBolt({ x: skyMain.x - 30, y: skyMain.y }, fxCenter, CYAN, { jitter: 28, width: 16, delay: climaxAt + 24, dur: 1000, branches: 4, coreHex: ICE });
    fx.addBolt({ x: skyMain.x + 30, y: skyMain.y }, fxCenter, VIOLET, { jitter: 26, width: 12, delay: climaxAt + 48, dur: 940, branches: 3, coreHex: LAVENDER });

    hitPoints.forEach((pt, idx) => {
      if (Math.hypot(pt.x - fxCenter.x, pt.y - fxCenter.y) < 16) return;
      const theme = strikeThemes[idx % strikeThemes.length];
      fx.addBolt(fxCenter, pt, theme.hex, { jitter: 18, width: 11, delay: climaxAt + 35 + idx * 32, dur: 800, branches: 2, coreHex: theme.core });
      fx.addGlowBurst(pt.x, pt.y, theme.hex, 26, 152, climaxAt + 40 + idx * 32, 540, 0.94);
    });

    fx.addGlowBurst(fxCenter.x, fxCenter.y, WHITE, 58, areaR * 2.68, climaxAt, 820, 0.98);
    addWaveStack(fx, fxCenter.x, fxCenter.y, [
      [WHITE, 26, areaR * 1.2, climaxAt, 960, 0.98],
      [GOLD, 22, areaR * 1.32, climaxAt + 95, 1180, 0.96],
      [CYAN, 18, areaR * 1.44, climaxAt + 200, 1160, 0.92],
      [VIOLET, 14, areaR * 1.54, climaxAt + 310, 1120, 0.86],
    ]);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 48, STORM_PALETTE, { kind: 'spark', delayBase: climaxAt, speedMin: 130, speedMax: 360, sizeMin: 15, sizeMax: 30 });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 40, STORM_PALETTE, { kind: 'star', delayBase: climaxAt + 25, speedMin: 75, speedMax: 310, sizeMin: 16, sizeMax: 36 });
  },
};