import { Container, Graphics, Sprite } from 'pixi.js';
import {
  createStormAstrolabe,
  drawLayeredBolt,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  getGlowTexture,
  getSparkTexture,
  getStarTexture,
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
  g.closePath().stroke(strokeOpts);
}

// วาดลูกศรสายฟ้าปลายแหลมคม (ชี้ไปทางแกน +X)
function buildLightningArrowGraphics(colorHex, coreHex) {
  const g = new Graphics();
  g.blendMode = 'add';
  const mainCol = hexToInt(colorHex);
  const coreCol = hexToInt(coreHex);

  // ออร่าลำลูกศรบางคม
  g.moveTo(-34, 0).lineTo(32, 0).stroke({ width: 7.5, color: mainCol, alpha: 0.34, cap: 'round' });
  // ก้านลูกศรแกนสว่าง
  g.moveTo(-32, 0).lineTo(30, 0).stroke({ width: 3.0, color: coreCol, alpha: 0.92, cap: 'round' });
  g.moveTo(-30, 0).lineTo(35, 0).stroke({ width: 1.5, color: 0xffffff, alpha: 1, cap: 'round' });

  // หัวลูกศรปลายแหลมทรงเพชรลู่ลม
  g.moveTo(40, 0)
    .lineTo(12, -10.5)
    .lineTo(18, 0)
    .lineTo(12, 10.5)
    .closePath()
    .fill({ color: mainCol, alpha: 0.88 })
    .stroke({ width: 1.6, color: 0xffffff, alpha: 0.98, join: 'round' });

  // แกนในหัวลูกศรสีขาวจ้า
  g.moveTo(35, 0)
    .lineTo(18, -4.5)
    .lineTo(22, 0)
    .lineTo(18, 4.5)
    .closePath()
    .fill({ color: 0xffffff, alpha: 0.96 });

  // ปีกหางลูกศรพลังงาน 2 คู่
  g.moveTo(-18, 0).lineTo(-34, -8.5).lineTo(-27, 0).lineTo(-34, 8.5).closePath()
    .fill({ color: coreCol, alpha: 0.72 })
    .stroke({ width: 1.1, color: 0xffffff, alpha: 0.82, join: 'round' });

  return g;
}

function addStormBackdrop(fx, x, y, maxDiameter, { delay = 0, dur = 1800, peak = 0.84, variant = 'tempest', rotSpeed = 0.2 } = {}) {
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
    sp.alpha = p < 0.08 ? p / 0.08 : p < 0.62 ? 0.9 : Math.max(0, (1 - (p - 0.62) / 0.38) * 0.9);
  });
}

function drawCageOverlayRings(g, radius, tMs, alpha = 1) {
  if (alpha <= 0.01) return;
  const sec = tMs / 1000;
  const axes = [
    { angle: sec * 2.6, tilt: Math.abs(Math.sin(sec * 3.1)) * 0.52 + 0.28, hex: GOLD },
    { angle: -sec * 2.2 + Math.PI / 3, tilt: Math.abs(Math.cos(sec * 2.6)) * 0.52 + 0.28, hex: ICE },
    { angle: sec * 3.0 + (Math.PI * 2) / 3, tilt: Math.abs(Math.sin(sec * 3.6 + 1)) * 0.52 + 0.28, hex: CYAN },
  ];

  for (const ax of axes) {
    drawRotatedEllipse(g, 0, 0, radius, radius * ax.tilt, ax.angle, {
      width: 1.9,
      color: hexToInt(ax.hex),
      alpha: 0.88 * alpha,
    }, 24);
  }
}

// วาดจานบินสายฟ้าหมุนแนวนอน 3 มิติ (สำหรับท่าอัสนีจองจำ)
function drawUfoSaucer(backG, frontG, rx, ry, spinRad, alpha = 1) {
  if (alpha <= 0.01) return;
  const tilt = -0.14;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);

  const toLocal = (ang, rScale = 1) => {
    const lx = Math.cos(ang) * rx * rScale;
    const ly = Math.sin(ang) * ry * rScale;
    return {
      x: lx * cosT - ly * sinT,
      y: lx * sinT + ly * cosT,
      inFront: Math.sin(ang) >= 0,
    };
  };

  // แผ่นจานพลังงานหลัก 2 ชั้น (วาดด้านหลังก่อนเพื่อมิติโอบรอบลูกบอล)
  drawRotatedEllipse(backG, 0, 0, rx * 1.06, ry * 1.06, tilt, {
    width: 4.5,
    color: hexToInt(CYAN),
    alpha: 0.26 * alpha,
  }, 32);
  drawRotatedEllipse(backG, 0, 0, rx, ry, tilt, {
    width: 2.0,
    color: hexToInt(GOLD),
    alpha: 0.94 * alpha,
  }, 32);
  drawRotatedEllipse(backG, 0, 0, rx * 0.78, ry * 0.78, tilt, {
    width: 1.25,
    color: hexToInt(ICE),
    alpha: 0.84 * alpha,
  }, 28);

  // แถบพลังงานหมุนบนขอบจาน 3 ช่วง + หมุดดาว 6 ดวงหมุนวนรอบจานบิน
  for (let i = 0; i < 6; i++) {
    const a = spinRad + (i / 6) * Math.PI * 2;
    const pt = toLocal(a, 1.0);
    const targetG = pt.inFront ? frontG : backG;
    const depthAlpha = pt.inFront ? alpha : alpha * 0.48;
    const dotR = pt.inFront ? 3.4 : 2.3;
    const col = i % 2 === 0 ? hexToInt(GOLD) : hexToInt(CYAN);

    targetG.circle(pt.x, pt.y, dotR * 1.8).fill({ color: col, alpha: 0.34 * depthAlpha });
    targetG.circle(pt.x, pt.y, dotR).fill({ color: 0xffffff, alpha: 0.96 * depthAlpha });

    // เส้นโค้งสั้นตามแรงเหวี่ยงของจานหมุน
    const pTail = toLocal(a - 0.36, 1.0);
    targetG.moveTo(pTail.x, pTail.y).lineTo(pt.x, pt.y).stroke({
      width: pt.inFront ? 2.1 : 1.3,
      color: col,
      alpha: 0.86 * depthAlpha,
      cap: 'round',
    });
  }

  // ครึ่งหน้าจานบินวาดซ้ำทับด้านหน้าลูกบอลเพื่อให้เห็นชัดว่าลูกบอลลอยอยู่กลางจาน
  const frontSteps = 18;
  for (let i = 0; i <= frontSteps; i++) {
    const a = (i / frontSteps) * Math.PI;
    const pt = toLocal(a, 1.0);
    if (i === 0) frontG.moveTo(pt.x, pt.y);
    else frontG.lineTo(pt.x, pt.y);
  }
  frontG.stroke({ width: 2.3, color: hexToInt(GOLD), alpha: 0.96 * alpha, cap: 'round' });

  for (let i = 0; i <= frontSteps; i++) {
    const a = (i / frontSteps) * Math.PI;
    const pt = toLocal(a, 0.8);
    if (i === 0) frontG.moveTo(pt.x, pt.y);
    else frontG.lineTo(pt.x, pt.y);
  }
  frontG.stroke({ width: 1.2, color: 0xffffff, alpha: 0.85 * alpha, cap: 'round' });
}

export const PIXI_ELRANDO_HANDLERS = {
  // ==================== 1. กระสุนแห่งแสง (Luminous Bolt) ====================
  // บอลกลม 3 ลูกเรียงแถว -> หยุดนิ่งเล็งเป้า -> แปลงร่างเป็นลูกศรสายฟ้าปลายแหลมคม -> ปาออกไปทีละดอก 1 → 2 → 3
  luminous_bolt(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(2160);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const baseAng = Math.atan2(p2.y - p1.y, p2.x - p1.x);

    addStormBackdrop(fx, p2.x, p2.y, 172, { delay: 580, dur: 1450, peak: 0.72, variant: 'judgement', rotSpeed: 0.22 });

    // จังหวะชัดเจนทุกขั้นตอน (ซิงค์ลูกที่ 3 กระทบเป้าที่ 980ms ตรง impactMs ใน vfxTimeline.js)
    const settleEnd = 230;   // 0-230ms: บอล 3 ลูกหมุนเข้าประจำจุด
    const hoverEnd = 320;    // 230-320ms: เริ่มหยุดนิ่งกลางอากาศ
    const morphEnd = 450;    // 320-450ms: แปลงร่างจากบอลกลม → ลูกศรปลายแหลมคม

    const specs = [
      {
        slotAng: baseAng - Math.PI * 0.58,
        slotR: 42,
        fireAt: 470,
        flightDur: 170,
        colorHex: GOLD,
        coreHex: GOLD_CORE,
        deepHex: '#451A03',
      },
      {
        slotAng: baseAng + Math.PI * 0.58,
        slotR: 42,
        fireAt: 640,
        flightDur: 170,
        colorHex: CYAN,
        coreHex: ICE,
        deepHex: '#0C244A',
      },
      {
        slotAng: baseAng + Math.PI,
        slotR: 46,
        fireAt: 810,
        flightDur: 170,
        colorHex: VIOLET,
        coreHex: LAVENDER,
        deepHex: '#2E1065',
      },
    ];

    const trailDarkG = new Graphics();
    const trailG = new Graphics();
    trailG.blendMode = 'add';
    fx.addChild(trailDarkG, trailG);

    const units = specs.map((spec, idx) => {
      const slotPos = {
        x: p1.x + Math.cos(spec.slotAng) * spec.slotR,
        y: p1.y + Math.sin(spec.slotAng) * spec.slotR,
      };
      const aimAng = Math.atan2(p2.y - slotPos.y, p2.x - slotPos.x);
      const aimUx = Math.cos(aimAng);
      const aimUy = Math.sin(aimAng);

      // รูปทรงที่ 1: บอลกลมสายฟ้า
      const orbNode = new Container();
      const sphereSp = new Sprite(getLightningSphereTexture(spec.colorHex, spec.coreHex, spec.deepHex));
      sphereSp.anchor.set(0.5);
      sphereSp.width = sphereSp.height = 34;
      const orbStar = new Sprite(getStarTexture(WHITE));
      orbStar.anchor.set(0.5);
      orbStar.width = orbStar.height = 18;
      orbStar.alpha = 0.85;
      orbStar.blendMode = 'add';
      orbNode.addChild(sphereSp, orbStar);

      // รูปทรงที่ 2: ลูกศรสายฟ้าปลายแหลมคม
      const arrowNode = new Container();
      arrowNode.alpha = 0;
      const arrowG = buildLightningArrowGraphics(spec.colorHex, spec.coreHex);
      const tipFlare = new Sprite(getElectricFlareTexture(spec.colorHex));
      tipFlare.anchor.set(0.5);
      tipFlare.x = 38;
      tipFlare.width = tipFlare.height = 28;
      tipFlare.blendMode = 'add';
      arrowNode.addChild(arrowG, tipFlare);

      fx.addChild(orbNode, arrowNode);

      const hitAt = spec.fireAt + spec.flightDur;
      const isLast = idx === 2;
      fx.addGlowBurst(p2.x, p2.y, spec.colorHex, 20, isLast ? 175 : 126, hitAt, 460, 0.94);
      fx.addShockwave(p2.x, p2.y, spec.colorHex, 8, isLast ? 88 : 58, hitAt, 500, 0.92);
      fx.spawnParticles(p2.x, p2.y, isLast ? 24 : 13, [spec.colorHex, spec.coreHex, WHITE], {
        kind: 'spark',
        delayBase: hitAt,
        speedMin: 115,
        speedMax: isLast ? 310 : 250,
        sizeMin: 11,
        sizeMax: isLast ? 24 : 19,
      });

      return {
        ...spec,
        idx,
        slotPos,
        aimAng,
        aimUx,
        aimUy,
        orbNode,
        orbStar,
        arrowNode,
        tipFlare,
        hitAt,
        morphFlashed: false,
        launchFlashed: false,
      };
    });

    // แฟลร์ไฟฟ้า 8 แฉกระเบิดปิดฉากตรงลูกที่ 3 (980ms)
    const finishFlare = new Sprite(getElectricFlareTexture(GOLD));
    finishFlare.anchor.set(0.5);
    finishFlare.position.set(p2.x, p2.y);
    finishFlare.alpha = 0;
    finishFlare.blendMode = 'add';
    fx.addChild(finishFlare);

    addWaveStack(fx, p2.x, p2.y, [
      [WHITE, 14, 102, 980, 580, 0.95],
      [GOLD, 10, 82, 1040, 540, 0.86],
    ]);
    fx.spawnParticles(p2.x, p2.y, 20, STORM_PALETTE, {
      kind: 'star',
      delayBase: 975,
      speedMin: 65,
      speedMax: 225,
      sizeMin: 12,
      sizeMax: 24,
    });

    fx.addUpdater((mt) => {
      trailDarkG.clear();
      trailG.clear();
      const sec = mt / 1000;

      for (const u of units) {
        // ขั้นที่ 1 (0 → 230ms): บอลกลม 3 ลูกหมุนเข้ามาประจำจุดรอบเอลรันโด
        if (mt < settleEnd) {
          const p = easeOutCubic(mt / settleEnd);
          const swirlLeft = (1 - p) * 2.15;
          const r = 10 + p * (u.slotR - 10);
          const ang = u.slotAng - swirlLeft;
          const ox = p1.x + Math.cos(ang) * r;
          const oy = p1.y + Math.sin(ang) * r;

          u.orbNode.alpha = Math.min(1, mt / 75);
          u.orbNode.position.set(ox, oy);
          u.orbNode.rotation = u.aimAng;
          u.orbNode.scale.set(0.35 + p * 0.65);
          u.orbStar.rotation = sec * 5.5;
          u.arrowNode.alpha = 0;

          if (Math.random() < 0.35) {
            drawLayeredBolt(trailG, sampleJaggedPath(p1, { x: ox, y: oy }, 3, 5), {
              colorHex: u.colorHex,
              coreHex: WHITE,
              width: 2.0,
              alpha: 0.55,
            });
          }
          continue;
        }

        // ขั้นที่ 2 (230 → 320ms): บอลกลมหยุดนิ่ง ล็อกเป้า
        if (mt < hoverEnd) {
          const hp = (mt - settleEnd) / (hoverEnd - settleEnd);
          u.orbNode.alpha = 1;
          u.orbNode.position.set(u.slotPos.x, u.slotPos.y);
          u.orbNode.rotation = u.aimAng;
          u.orbNode.scale.set(1 + Math.sin(hp * Math.PI) * 0.08);
          u.orbStar.rotation = sec * 3.0;
          u.arrowNode.alpha = 0;

          // วงเล็งเส้นบางหดรัดรอบบอลตอนหยุดนิ่งเตรียมแปลงร่าง
          const lockR = 26 - easeOutCubic(hp) * 11;
          trailG.circle(u.slotPos.x, u.slotPos.y, lockR).stroke({
            width: 1.4,
            color: hexToInt(u.colorHex),
            alpha: 0.78,
          });
          continue;
        }

        // ขั้นที่ 3 (320 → 450ms): บอลกลมบีบยืดแปลงร่างเป็นลูกศรสายฟ้าปลายแหลมคม
        if (mt < morphEnd) {
          const mp = easeInOutCubic((mt - hoverEnd) / (morphEnd - hoverEnd));

          // บอลกลมบีบตัวตามแนวยาวแล้วจางหาย
          u.orbNode.position.set(u.slotPos.x, u.slotPos.y);
          u.orbNode.rotation = u.aimAng;
          u.orbNode.scale.set(1 + mp * 0.95, Math.max(0.12, 1 - mp * 0.88));
          u.orbNode.alpha = Math.max(0, 1 - mp * 1.15);

          // ลูกศรแหลมคมพุ่งฟอร์มตัวขึ้นมาจากแกน
          u.arrowNode.position.set(u.slotPos.x, u.slotPos.y);
          u.arrowNode.rotation = u.aimAng;
          u.arrowNode.scale.set(0.28 + mp * 0.78, 1.45 - mp * 0.45);
          u.arrowNode.alpha = Math.min(1, mp * 1.35);
          u.tipFlare.rotation = mt * 0.025;
          u.tipFlare.scale.set(0.4 + mp * 0.9);

          // วงแหวนแสงบีบแปลงร่าง
          drawRotatedEllipse(trailG, u.slotPos.x, u.slotPos.y, 12 * (1 - mp * 0.5), 24 * (0.6 + mp * 0.4), u.aimAng, {
            width: 1.5,
            color: hexToInt(u.coreHex),
            alpha: Math.sin(mp * Math.PI) * 0.92,
          }, 24);
          continue;
        }

        if (!u.morphFlashed) {
          u.morphFlashed = true;
          fx.addGlowBurst(u.slotPos.x, u.slotPos.y, u.coreHex, 10, 54, mt, 180, 0.85);
        }

        // ขั้นที่ 4A (รอคิวปาทีละดอก 1 → 2 → 3): ลูกศรลอยเล็งนิ่งและง้างถอยเล็กน้อยก่อนพุ่ง
        if (mt < u.fireAt) {
          u.orbNode.alpha = 0;
          const timeToFire = u.fireAt - mt;
          const pullback = timeToFire < 85 ? easeInOutCubic(1 - timeToFire / 85) * 10 : 0;
          const ax = u.slotPos.x - u.aimUx * pullback;
          const ay = u.slotPos.y - u.aimUy * pullback;

          u.arrowNode.alpha = 1;
          u.arrowNode.position.set(ax, ay);
          u.arrowNode.rotation = u.aimAng;
          u.arrowNode.scale.set(1.04 + (pullback / 10) * 0.1, 1.0);
          u.tipFlare.rotation = mt * 0.028;
          u.tipFlare.scale.set(0.85 + (pullback / 10) * 0.45);

          // วงเล็งตั้งฉากที่ปลายศรช่วงง้างก่อนปา
          if (timeToFire < 95) {
            const pReady = 1 - timeToFire / 95;
            drawRotatedEllipse(
              trailG,
              ax + u.aimUx * 26,
              ay + u.aimUy * 26,
              7,
              18 * (0.5 + pReady * 0.6),
              u.aimAng,
              { width: 1.5, color: hexToInt(u.colorHex), alpha: pReady * 0.9 },
              20
            );
          }
          continue;
        }

        // ขั้นที่ 4B: ปาออกไปทีละดอก 1 → 2 → 3!
        if (!u.launchFlashed) {
          u.launchFlashed = true;
          fx.addGlowBurst(u.slotPos.x, u.slotPos.y, u.colorHex, 14, 72, mt, 220, 0.92);
          fx.addShockwave(u.slotPos.x, u.slotPos.y, u.colorHex, 6, 32, mt, 200, 0.85);
        }

        const flightT = mt - u.fireAt;
        if (flightT <= u.flightDur) {
          u.orbNode.alpha = 0;
          const p = easeOutCubic(flightT / u.flightDur);
          const curX = u.slotPos.x + (p2.x - u.slotPos.x) * p;
          const curY = u.slotPos.y + (p2.y - u.slotPos.y) * p;

          u.arrowNode.alpha = 1;
          u.arrowNode.position.set(curX, curY);
          u.arrowNode.rotation = u.aimAng;
          u.arrowNode.scale.set(1.22, 0.95);
          u.tipFlare.rotation = mt * 0.04;
          u.tipFlare.scale.set(1.1);

          // วงแหวนโซนิกตั้งฉากปากทางยิง
          if (flightT < 130) {
            const sp = flightT / 130;
            drawRotatedEllipse(
              trailG,
              u.slotPos.x + u.aimUx * 14,
              u.slotPos.y + u.aimUy * 14,
              6 + sp * 8,
              18 + sp * 18,
              u.aimAng,
              { width: 1.8 * (1 - sp), color: hexToInt(u.colorHex), alpha: (1 - sp) * 0.9 },
              22
            );
          }

          // หางสายฟ้าพุ่งตามลูกศร
          const tailP = Math.max(0, p - 0.65);
          const tailPt = {
            x: u.slotPos.x + (p2.x - u.slotPos.x) * tailP,
            y: u.slotPos.y + (p2.y - u.slotPos.y) * tailP,
          };
          const arrowTail = { x: curX - u.aimUx * 24, y: curY - u.aimUy * 24 };
          if (Math.hypot(arrowTail.x - tailPt.x, arrowTail.y - tailPt.y) > 6) {
            trailDarkG.moveTo(tailPt.x, tailPt.y).lineTo(arrowTail.x, arrowTail.y).stroke({
              width: 10,
              color: hexToInt(STORM_DEEP),
              alpha: 0.42,
              cap: 'round',
            });
            drawLayeredBolt(trailG, sampleJaggedPath(tailPt, arrowTail, 5, 6), {
              colorHex: u.colorHex,
              coreHex: u.coreHex,
              width: 6.4,
              alpha: 0.95,
            });
          }
        } else {
          u.orbNode.alpha = 0;
          u.arrowNode.alpha = 0;
          const after = flightT - u.flightDur;
          if (after < 200) {
            const fade = 1 - after / 200;
            drawLayeredBolt(trailG, sampleJaggedPath(u.slotPos, p2, 6, 7 * fade), {
              colorHex: u.colorHex,
              coreHex: u.coreHex,
              width: 4.0 * fade,
              alpha: fade * 0.65,
            });
          }
        }
      }

      if (mt >= 980 && mt <= 1520) {
        const fp = (mt - 980) / 540;
        const sz = 44 + easeOutExpo(Math.min(1, fp / 0.22)) * 100;
        finishFlare.width = finishFlare.height = sz;
        finishFlare.rotation = fp * 2.2;
        finishFlare.alpha = fp < 0.14 ? fp / 0.14 : Math.pow(1 - (fp - 0.14) / 0.86, 1.4);
      } else {
        finishFlare.alpha = 0;
      }
    });
  },

  // ==================== 2. ง่ามสายฟ้า (Forked Lightning) ====================
  // หอกสายฟ้าแหลมเดี่ยว -> ซัดเสียบเป้าแรก -> แตกชิ่งแรงสูงทีละทอดพร้อมแฟลร์ไฟฟ้าทุกเป้า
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
    const impactAt = 580; // ตรง impactMs = 580ms
    const impaledEnd = 820;
    const holdPt = { x: p1.x - ux * 16, y: p1.y - uy * 16 };

    addStormBackdrop(fx, primaryPt.x, primaryPt.y, 192, { delay: impactAt - 80, dur: 1560, peak: 0.78, variant: 'judgement', rotSpeed: -0.24 });
    addThunderCrater(fx, primaryPt.x, primaryPt.y, 124, { delay: impactAt, dur: 1460, accentHex: CYAN });

    const wakeDarkG = new Graphics();
    const dynamicG = new Graphics();
    dynamicG.blendMode = 'add';

    const spear = new Container();
    spear.position.set(holdPt.x, holdPt.y);
    spear.rotation = ang;

    const backHalo = new Sprite(getGlowTexture(CYAN));
    backHalo.anchor.set(0.5);
    backHalo.x = 16;
    backHalo.width = 136;
    backHalo.height = 50;
    backHalo.alpha = 0.42;
    backHalo.blendMode = 'add';

    const spearSprite = new Sprite(getLightningSpearTexture());
    spearSprite.anchor.set(0.58, 0.5);
    spearSprite.width = 166;
    spearSprite.height = 54;
    spearSprite.blendMode = 'normal';

    const tipFlare = new Sprite(getElectricFlareTexture(GOLD));
    tipFlare.anchor.set(0.5);
    tipFlare.x = 68;
    tipFlare.width = tipFlare.height = 36;
    tipFlare.blendMode = 'add';

    const spearArcG = new Graphics();
    spearArcG.blendMode = 'add';

    spear.addChild(backHalo, spearSprite, spearArcG, tipFlare);
    fx.addChild(wakeDarkG, dynamicG, spear);

    fx.addShockwave(p1.x, p1.y, CYAN, 8, 52, forgeEnd, 260, 0.9);
    fx.addGlowBurst(p1.x, p1.y, GOLD, 16, 86, forgeEnd, 240, 0.84);

    // แฟลร์ปะทะเป้าหมายแรก
    const primaryFlare = new Sprite(getElectricFlareTexture(GOLD));
    primaryFlare.anchor.set(0.5);
    primaryFlare.position.set(primaryPt.x, primaryPt.y);
    primaryFlare.alpha = 0;
    primaryFlare.blendMode = 'add';
    fx.addChild(primaryFlare);

    fx.addGlowBurst(primaryPt.x, primaryPt.y, WHITE, 30, 188, impactAt, 520, 0.94);
    addWaveStack(fx, primaryPt.x, primaryPt.y, [
      [GOLD, 14, 98, impactAt, 640, 0.94],
      [CYAN, 10, 78, impactAt + 55, 600, 0.9],
      [VIOLET, 8, 62, impactAt + 110, 540, 0.82],
    ]);
    fx.spawnParticles(primaryPt.x, primaryPt.y, 30, STORM_PALETTE, {
      kind: 'spark',
      delayBase: impactAt,
      speedMin: 120,
      speedMax: 315,
      sizeMin: 12,
      sizeMax: 25,
    });

    const chainThemes = [
      { hex: CYAN, sec: VIOLET, core: ICE },
      { hex: VIOLET, sec: GOLD, core: LAVENDER },
      { hex: GOLD, sec: CYAN, core: GOLD_CORE },
    ];

    const chainFlares = [];
    if (secondaryPts.length > 0) {
      let prev = primaryPt;
      secondaryPts.forEach((pt, idx) => {
        const c = chainThemes[idx % chainThemes.length];
        const d = impactAt + 95 + idx * 130;
        fx.addBolt(prev, pt, c.hex, { jitter: 26, width: 11.5, delay: d, dur: 820, branches: 3, coreHex: c.core });
        fx.addBolt(prev, pt, c.sec, { jitter: 32, width: 4.8, delay: d + 24, dur: 700, branches: 1, coreHex: WHITE });
        fx.addGlowBurst(pt.x, pt.y, c.hex, 24, 148, d, 480, 0.92);
        fx.addShockwave(pt.x, pt.y, c.hex, 10, 72, d, 560, 0.92);
        fx.spawnParticles(pt.x, pt.y, 20, [c.hex, c.sec, c.core, WHITE], {
          kind: 'spark',
          delayBase: d,
          speedMin: 105,
          speedMax: 275,
          sizeMin: 12,
          sizeMax: 24,
        });

        const fl = new Sprite(getElectricFlareTexture(c.hex));
        fl.anchor.set(0.5);
        fl.position.set(pt.x, pt.y);
        fl.alpha = 0;
        fl.blendMode = 'add';
        fx.addChild(fl);
        chainFlares.push({ node: fl, pt, delay: d, hex: c.hex });
        prev = pt;
      });
    } else {
      [-0.78, 0, 0.78].forEach((offsetAng, idx) => {
        const forkEnd = {
          x: primaryPt.x + Math.cos(ang + offsetAng) * 92,
          y: primaryPt.y + Math.sin(ang + offsetAng) * 92,
        };
        const c = chainThemes[idx % chainThemes.length];
        fx.addBolt(primaryPt, forkEnd, c.hex, { jitter: 20, width: 8.4, delay: impactAt + 55 + idx * 35, dur: 640, branches: 2, coreHex: c.core });
        fx.addGlowBurst(forkEnd.x, forkEnd.y, c.hex, 12, 66, impactAt + 65 + idx * 35, 360, 0.8);
      });
    }

    fx.addUpdater((mt) => {
      wakeDarkG.clear();
      dynamicG.clear();
      spearArcG.clear();

      if (mt < forgeEnd) {
        const p = easeOutExpo(mt / forgeEnd);
        const pullback = Math.sin(p * Math.PI * 0.5) * 16;
        spear.alpha = Math.min(1, mt / 65);
        spear.position.set(holdPt.x - ux * pullback, holdPt.y - uy * pullback);
        spear.scale.set(0.4 + p * 0.72);
        tipFlare.rotation = mt * 0.025;

        if (Math.random() < 0.78) {
          drawLayeredBolt(spearArcG, sampleJaggedPath({ x: -56, y: rand(-7, 7) }, { x: 64, y: 0 }, 5, 10), {
            colorHex: Math.random() < 0.5 ? CYAN : GOLD,
            coreHex: WHITE,
            width: 2.5,
            alpha: 0.92,
          });
        }
      } else if (mt <= impactAt) {
        const u = easeInOutCubic((mt - forgeEnd) / (impactAt - forgeEnd));
        const curX = holdPt.x + (primaryPt.x - holdPt.x) * u;
        const curY = holdPt.y + (primaryPt.y - holdPt.y) * u;

        spear.alpha = 1;
        spear.position.set(curX, curY);
        spear.scale.set(1.2, 1.02);
        tipFlare.rotation = mt * 0.04;

        // วงแหวนโซนิกตั้งฉากจังหวะปล่อยหอก
        const ft = mt - forgeEnd;
        if (ft < 160) {
          const sp = ft / 160;
          drawRotatedEllipse(dynamicG, p1.x + ux * 18, p1.y + uy * 18, 9 + sp * 10, 26 + sp * 28, ang, {
            width: 2.0 * (1 - sp),
            color: hexToInt(CYAN),
            alpha: (1 - sp) * 0.92,
          }, 26);
        }

        const buttPt = { x: curX - ux * 66, y: curY - uy * 66 };
        const tailU = Math.max(0, u - 0.64);
        const tailPt = { x: holdPt.x + (primaryPt.x - holdPt.x) * tailU, y: holdPt.y + (primaryPt.y - holdPt.y) * tailU };
        if (Math.hypot(buttPt.x - tailPt.x, buttPt.y - tailPt.y) > 8) {
          wakeDarkG.moveTo(tailPt.x, tailPt.y).lineTo(buttPt.x, buttPt.y).stroke({
            width: 11,
            color: hexToInt(STORM_DEEP),
            alpha: 0.4,
            cap: 'round',
          });
          drawLayeredBolt(dynamicG, sampleJaggedPath(tailPt, buttPt, 6, 10), {
            colorHex: CYAN,
            coreHex: GOLD,
            width: 7.4,
            alpha: 0.94,
          });
        }
      } else if (mt <= impaledEnd) {
        const afterP = (mt - impactAt) / (impaledEnd - impactAt);
        const vib = (1 - afterP) * 4.5;
        spear.position.set(
          primaryPt.x - ux * 16 + (Math.random() - 0.5) * vib,
          primaryPt.y - uy * 16 + (Math.random() - 0.5) * vib
        );
        spear.scale.set(1.16);
        spear.alpha = afterP < 0.6 ? 1 : Math.max(0, 1 - (afterP - 0.6) / 0.4);
      } else {
        spear.alpha = 0;
      }

      if (mt >= impactAt && mt <= impactAt + 460) {
        const fp = (mt - impactAt) / 460;
        primaryFlare.width = primaryFlare.height = 46 + easeOutExpo(Math.min(1, fp / 0.22)) * 96;
        primaryFlare.rotation = fp * 2.0;
        primaryFlare.alpha = fp < 0.14 ? fp / 0.14 : Math.pow(1 - (fp - 0.14) / 0.86, 1.45);
      } else {
        primaryFlare.alpha = 0;
      }

      for (const cf of chainFlares) {
        const lt = mt - cf.delay;
        if (lt >= 0 && lt <= 560) {
          const fp = lt / 560;
          cf.node.width = cf.node.height = 38 + easeOutExpo(Math.min(1, fp / 0.22)) * 84;
          cf.node.rotation = fp * 2.4;
          cf.node.alpha = fp < 0.14 ? fp / 0.14 : Math.pow(1 - (fp - 0.14) / 0.86, 1.4);
          drawRotatedEllipse(dynamicG, cf.pt.x, cf.pt.y, 14 + easeOutExpo(fp) * 34, 8 + easeOutExpo(fp) * 20, 0, {
            width: 1.8 * (1 - fp),
            color: hexToInt(cf.hex),
            alpha: (1 - fp) * 0.88,
          }, 24);
        } else {
          cf.node.alpha = 0;
        }
      }
    });
  },

  // ==================== 3. อัสนีจองจำ (Lightning Shackles) ====================
  // ลูกบอลจานบินลอยนิ่งหมุนตัวพุ่งหาศัตรู -> ถึงเป้ากางวงเวทออกจริง -> พุ่งเสาซี่กรงสายฟ้า 6 มุมปิดขัง 3 มิติ
  lightning_shackles(fx, { fxOrigin, fxCenter, hitPoints, ts }) {
    fx.setDuration(2400);
    const p1 = fxOrigin;
    const hitPt = hitPoints[0] || fxCenter;
    const ang = Math.atan2(hitPt.y - p1.y, hitPt.x - p1.x);
    const dist = Math.hypot(hitPt.x - p1.x, hitPt.y - p1.y) || 1;
    const handPt = {
      x: p1.x + Math.cos(ang) * Math.min(28, dist * 0.26),
      y: p1.y + Math.sin(ang) * Math.min(28, dist * 0.26),
    };

    const hoverEnd = 240;     // 0-240ms: จานบินก่อตัวและลอยนิ่งหมุนเตรียมบิน
    const impactAt = 680;     // 240-680ms: ลอยนิ่งหมุนแบบจานบินตรงไปหาศัตรู (ตรง impactMs = 680ms)
    const cageRiseStart = 760;
    const cageRiseEnd = 1000; // 760-1000ms: ซี่กรงสายฟ้า 6 เสาพุ่งขึ้นแล้วปิดวงแหวนล็อกด้านบน
    const cageFadeStart = 2040;
    const cageFadeEnd = 2360;

    addStormBackdrop(fx, hitPt.x, hitPt.y, 196, { delay: impactAt - 40, dur: 1720, peak: 0.78, variant: 'judgement', rotSpeed: -0.2 });

    // 1. วงเวท Storm Astrolabe ที่กางขยายออกใต้เท้าศัตรูจริงๆ ตอนจานบินมาถึง (680ms)
    const groundSigil = createStormAstrolabe(hitPt.x, hitPt.y, 56, {
      primaryHex: GOLD,
      secondaryHex: CYAN,
      tertiaryHex: VIOLET,
      intense: true,
    });
    groundSigil.container.alpha = 0;
    groundSigil.container.scale.set(0.08);
    fx.addChild(groundSigil.container);

    const trailG = new Graphics();
    trailG.blendMode = 'add';
    const prisonBackG = new Graphics();
    prisonBackG.blendMode = 'add';
    const prisonFrontG = new Graphics();
    prisonFrontG.blendMode = 'add';

    // 2. โหนดจานบินสายฟ้า (วงแหวนด้านหลัง -> ลูกบอลกลม -> วงแหวนด้านหน้า)
    const ufoOrb = new Container();
    ufoOrb.position.set(handPt.x, handPt.y);

    const ufoUnderGlow = new Sprite(getGlowTexture(CYAN));
    ufoUnderGlow.anchor.set(0.5);
    ufoUnderGlow.width = 76;
    ufoUnderGlow.height = 36;
    ufoUnderGlow.y = 4;
    ufoUnderGlow.alpha = 0.55;
    ufoUnderGlow.blendMode = 'add';

    const ufoBackG = new Graphics();
    ufoBackG.blendMode = 'add';

    const sphereSize = Math.max(44, Math.round(ts * 0.72));
    const sphereSp = new Sprite(getLightningSphereTexture(CYAN, GOLD, '#091538'));
    sphereSp.anchor.set(0.5);
    sphereSp.width = sphereSp.height = sphereSize;

    const ufoFrontG = new Graphics();
    ufoFrontG.blendMode = 'add';

    ufoOrb.addChild(ufoUnderGlow, ufoBackG, sphereSp, ufoFrontG);
    fx.addChild(trailG, prisonBackG, ufoOrb, prisonFrontG);

    // โครงสร้างกรงขังสายฟ้า 6 ซี่ทรงหกเหลี่ยม 3 มิติ
    const cageRx = 45;
    const cageRy = 27;
    const cageBaseY = hitPt.y + 16;
    const cageHeight = 76;
    const pillars = Array.from({ length: 6 }).map((_, i) => {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      return {
        idx: i,
        x: hitPt.x + Math.cos(a) * cageRx,
        baseY: cageBaseY + Math.sin(a) * cageRy,
        isFront: Math.sin(a) >= 0,
        hex: i % 2 === 0 ? GOLD : CYAN,
        coreHex: i % 2 === 0 ? GOLD_CORE : ICE,
        riseDelay: i * 24,
      };
    });

    // จังหวะกางเวท (680ms) + จังหวะล็อกกรงบน (970ms)
    fx.addGlowBurst(hitPt.x, hitPt.y, WHITE, 24, 172, impactAt, 480, 0.94);
    addWaveStack(fx, hitPt.x, hitPt.y, [
      [GOLD, 12, 92, impactAt, 640, 0.94],
      [CYAN, 10, 74, impactAt + 65, 580, 0.88],
      [GOLD, 14, 78, cageRiseEnd - 30, 520, 0.9],
    ]);
    fx.spawnParticles(hitPt.x, hitPt.y, 28, STORM_PALETTE, {
      kind: 'spark',
      delayBase: impactAt,
      speedMin: 85,
      speedMax: 245,
      sizeMin: 11,
      sizeMax: 22,
    });
    fx.spawnParticles(hitPt.x, hitPt.y - 24, 18, [GOLD, CYAN, WHITE], {
      kind: 'star',
      delayBase: cageRiseEnd - 20,
      spread: 26,
      speedMin: 35,
      speedMax: 135,
      upDraft: 45,
      sizeMin: 10,
      sizeMax: 20,
    });

    let lastFenceArcMs = -999;
    let cachedFenceArcs = [];

    fx.addUpdater((mt) => {
      trailG.clear();
      ufoBackG.clear();
      ufoFrontG.clear();
      prisonBackG.clear();
      prisonFrontG.clear();

      const sec = mt / 1000;
      const saucerRx = sphereSize * 0.88;
      const saucerRy = saucerRx * 0.34;

      // ===== 1. เฟสจานบิน (0 → 680ms) ลอยนิ่งๆ หมุนรอบตัวแล้วบินตรงไปหาศัตรู =====
      if (mt < hoverEnd) {
        const p = easeOutExpo(mt / hoverEnd);
        const hoverBob = Math.sin(mt * 0.012) * 2.5;
        ufoOrb.alpha = Math.min(1, mt / 70);
        ufoOrb.position.set(handPt.x, handPt.y + hoverBob);
        ufoOrb.scale.set(0.32 + p * 0.68);
        sphereSp.rotation = sec * 2.2;
        drawUfoSaucer(ufoBackG, ufoFrontG, saucerRx, saucerRy, sec * 5.8, 1);
      } else if (mt <= impactAt) {
        const u = easeInOutCubic((mt - hoverEnd) / (impactAt - hoverEnd));
        const liftArc = -Math.sin(u * Math.PI) * 12; // ลอยระดับนิ่งโค้งเบาๆ เหมือนจานบิน
        const curX = handPt.x + (hitPt.x - handPt.x) * u;
        const curY = handPt.y + (hitPt.y - handPt.y) * u + liftArc;

        ufoOrb.alpha = 1;
        ufoOrb.position.set(curX, curY);
        ufoOrb.scale.set(1.04);
        sphereSp.rotation = sec * 3.8;
        drawUfoSaucer(ufoBackG, ufoFrontG, saucerRx, saucerRy, sec * 8.4, 1);

        // เส้นลมไฟฟ้าเรียบเพรียวด้านหลังจานบิน
        const tailU = Math.max(0, u - 0.52);
        const tailX = handPt.x + (hitPt.x - handPt.x) * tailU;
        const tailY = handPt.y + (hitPt.y - handPt.y) * tailU - Math.sin(tailU * Math.PI) * 12;
        if (Math.hypot(curX - tailX, curY - tailY) > 10) {
          trailG.moveTo(tailX, tailY).lineTo(curX, curY).stroke({
            width: 6.5,
            color: hexToInt(CYAN),
            alpha: 0.34,
            cap: 'round',
          });
          trailG.moveTo(tailX, tailY).lineTo(curX, curY).stroke({
            width: 2.0,
            color: hexToInt(ICE),
            alpha: 0.85,
            cap: 'round',
          });
          if (Math.random() < 0.65) {
            drawLayeredBolt(trailG, sampleJaggedPath({ x: tailX, y: tailY }, { x: curX, y: curY }, 5, 7), {
              colorHex: GOLD,
              coreHex: WHITE,
              width: 3.4,
              alpha: 0.78,
            });
          }
        }
      } else if (mt < impactAt + 220) {
        // จานบินแผ่ขยายลงพื้นแปลงเป็นวงเวท
        const ep = easeOutExpo((mt - impactAt) / 220);
        ufoOrb.alpha = Math.max(0, 1 - ep);
        ufoOrb.position.set(hitPt.x, hitPt.y + ep * 12);
        ufoOrb.scale.set(1.04 + ep * 1.1, Math.max(0.25, 1.04 - ep * 0.55));
        drawUfoSaucer(ufoBackG, ufoFrontG, saucerRx * (1 + ep * 0.4), saucerRy, sec * 10, 1 - ep);
      } else {
        ufoOrb.alpha = 0;
      }

      // ===== 2. กางวงเวทใต้เท้าศัตรู (680ms+) =====
      if (mt >= impactAt) {
        const gt = mt - impactAt;
        const unfold = easeOutExpo(Math.min(1, gt / 260));
        const fade = mt < cageFadeStart ? 1 : Math.max(0, 1 - (mt - cageFadeStart) / (cageFadeEnd - cageFadeStart));
        groundSigil.container.scale.set(0.1 + unfold * 0.9);
        groundSigil.container.alpha = Math.min(1, unfold * 1.4) * 0.94 * fade;
        groundSigil.update(gt, { outerSpeed: 1.05, midSpeed: -1.55, arcInterval: 75, chargeRatio: 1 });
      }

      // ===== 3. กรงขังสายฟ้า 6 ซี่ 3 มิติพุ่งขึ้นล็อกรอบตัวศัตรู (760ms+) =====
      if (mt >= cageRiseStart && mt <= cageFadeEnd) {
        const fade = mt < cageFadeStart ? 1 : Math.max(0, 1 - (mt - cageFadeStart) / (cageFadeEnd - cageFadeStart));
        const retract = mt < cageFadeStart ? 1 : Math.max(0.15, 1 - (mt - cageFadeStart) / (cageFadeEnd - cageFadeStart));

        // วงแหวนฐานล่างของกรงขัง
        const baseRingIn = easeOutExpo(Math.min(1, (mt - cageRiseStart) / 180));
        drawRotatedEllipse(prisonBackG, hitPt.x, cageBaseY, cageRx * baseRingIn, cageRy * baseRingIn, 0, {
          width: 2.2,
          color: hexToInt(GOLD),
          alpha: 0.9 * fade,
        }, 32);

        // ซี่กรงแนวตั้ง 6 เสาพุ่งขึ้นจาก 6 มุมของวงเวท
        const topPts = [];
        for (const pl of pillars) {
          const lt = mt - (cageRiseStart + pl.riseDelay);
          if (lt <= 0) {
            topPts.push(null);
            continue;
          }
          const riseP = easeOutExpo(Math.min(1, lt / 210));
          const curH = cageHeight * riseP * retract;
          const topY = pl.baseY - curH;
          const targetG = pl.isFront ? prisonFrontG : prisonBackG;
          const depthA = pl.isFront ? fade : fade * 0.62;

          // ซี่กรงหลัก (ออร่า + เส้นแกนขาวคม)
          targetG.moveTo(pl.x, pl.baseY).lineTo(pl.x, topY).stroke({
            width: pl.isFront ? 7.5 : 5.5,
            color: hexToInt(pl.hex),
            alpha: 0.34 * depthA,
            cap: 'round',
          });
          targetG.moveTo(pl.x, pl.baseY).lineTo(pl.x, topY).stroke({
            width: pl.isFront ? 3.2 : 2.2,
            color: hexToInt(pl.coreHex),
            alpha: 0.9 * depthA,
            cap: 'round',
          });
          targetG.moveTo(pl.x, pl.baseY).lineTo(pl.x, topY).stroke({
            width: pl.isFront ? 1.4 : 1.0,
            color: 0xffffff,
            alpha: 0.96 * depthA,
            cap: 'round',
          });

          // หมุดเพชรยึดฐานล่างและยอดเสา
          targetG.circle(pl.x, pl.baseY, pl.isFront ? 3.4 : 2.5).fill({ color: 0xffffff, alpha: 0.95 * depthA });
          targetG.circle(pl.x, topY, pl.isFront ? 3.8 : 2.6).fill({ color: hexToInt(pl.hex), alpha: 0.95 * depthA });
          targetG.circle(pl.x, topY, pl.isFront ? 1.8 : 1.3).fill({ color: 0xffffff, alpha: 0.98 * depthA });

          topPts.push({ x: pl.x, y: topY, baseY: pl.baseY, isFront: pl.isFront, hex: pl.hex });
        }

        // วงแหวนล็อกด้านบนของกรงขัง (ปิดล็อกเมื่อเสาพุ่งขึ้นสุด)
        if (mt >= cageRiseEnd - 60) {
          const lockP = easeOutExpo(Math.min(1, (mt - (cageRiseEnd - 60)) / 180));
          const topCenterY = cageBaseY - cageHeight * retract;
          const lockFlash = mt < cageRiseEnd + 140 ? Math.sin(((mt - (cageRiseEnd - 60)) / 200) * Math.PI) : 0;

          drawRotatedEllipse(prisonFrontG, hitPt.x, topCenterY, cageRx * lockP, cageRy * lockP, 0, {
            width: 2.4 + lockFlash * 2.0,
            color: hexToInt(GOLD),
            alpha: 0.95 * fade,
          }, 32);
          drawRotatedEllipse(prisonFrontG, hitPt.x, topCenterY, cageRx * 0.88 * lockP, cageRy * 0.88 * lockP, 0, {
            width: 1.2,
            color: 0xffffff,
            alpha: 0.82 * fade,
          }, 28);

          // กระแสสายฟ้าแลบเชื่อมซี่กรงรอบข้างและพาดขวาง (รีเฟรชทุก 58ms เพื่อไม่ให้กระพริบรกตา)
          if (mt - lastFenceArcMs >= 58) {
            lastFenceArcMs = mt;
            cachedFenceArcs = [];
            for (let i = 0; i < 6; i++) {
              const a = topPts[i];
              const b = topPts[(i + 1) % 6];
              if (!a || !b) continue;
              const tierFrac = rand(0.32, 0.72);
              const pA = { x: a.x, y: a.baseY - (a.baseY - a.y) * tierFrac };
              const pB = { x: b.x, y: b.baseY - (b.baseY - b.y) * tierFrac };
              cachedFenceArcs.push({
                pts: sampleJaggedPath(pA, pB, 4, 6.5),
                front: a.isFront || b.isFront,
                hex: i % 2 === 0 ? CYAN : GOLD,
                width: 3.4,
              });
            }
            // เส้นสายฟ้าไขว้ล็อกผ่านหน้ากรง
            const pL = topPts[2];
            const pR = topPts[5];
            if (pL && pR) {
              cachedFenceArcs.push({
                pts: sampleJaggedPath({ x: pL.x, y: pL.baseY - 12 }, { x: pR.x, y: pR.y + 10 }, 5, 9),
                front: true,
                hex: GOLD,
                width: 3.8,
              });
            }
          }

          for (const arc of cachedFenceArcs) {
            drawLayeredBolt(arc.front ? prisonFrontG : prisonBackG, arc.pts, {
              colorHex: arc.hex,
              coreHex: WHITE,
              width: arc.width,
              alpha: (arc.front ? 0.86 : 0.48) * fade,
            });
          }
        }
      }
    });
  },

  // ==================== 4. โทสะของสายฟ้า (Wrath of Lightning) ====================
  // เป้าเล็งเพชร + Impact Frame -> ฟ้าผ่าพิพากษา 3 สีคมชัด + คลื่นวงรี 3 มิติ + รอยแตกบนพื้น
  wrath_of_lightning(fx, { fxCenter, hitPoints }) {
    fx.setDuration(2060);
    const hitPt = hitPoints[0] || fxCenter;
    const skyPt = { x: hitPt.x + rand(-14, 14), y: hitPt.y - 340 };
    const strikeAt = 260; // ซิงค์ตรง impactMs = 280ms

    addStormBackdrop(fx, hitPt.x, hitPt.y, 224, { delay: 0, dur: 1920, peak: 0.84, variant: 'judgement', rotSpeed: -0.3 });
    addThunderCrater(fx, hitPt.x, hitPt.y, 162, { delay: strikeAt, dur: 1660, accentHex: GOLD });

    const strikeSigil = createStormAstrolabe(hitPt.x, hitPt.y, 64, {
      primaryHex: GOLD,
      secondaryHex: CYAN,
      tertiaryHex: VIOLET,
      intense: true,
    });
    strikeSigil.container.alpha = 0;
    strikeSigil.container.scale.set(0.15);
    fx.addChild(strikeSigil.container);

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

    fx.addUpdater((mt) => {
      impactVeilG.clear();
      fxG.clear();

      if (mt >= strikeAt) {
        const st = mt - strikeAt;
        const p = Math.min(1, st / 1720);
        const sc = 0.2 + easeOutExpo(Math.min(1, st / 240)) * 0.8;
        const fade = p < 0.68 ? 1 : Math.max(0, 1 - (p - 0.68) / 0.32);
        strikeSigil.container.scale.set(sc);
        strikeSigil.container.alpha = 0.92 * fade;
        strikeSigil.update(st, { outerSpeed: -1.4, midSpeed: 2.0, arcInterval: 58, chargeRatio: 1 });
      }

      if (mt < strikeAt + 70) {
        const p = Math.min(1, mt / strikeAt);
        const alpha = mt < strikeAt ? Math.min(1, mt / 55) : Math.max(0, 1 - (mt - strikeAt) / 70);
        const rOuter = 72 - easeOutCubic(p) * 38;
        fxG.circle(hitPt.x, hitPt.y, rOuter).stroke({ width: 2.2, color: hexToInt(GOLD), alpha: alpha * 0.92 });
        drawRotatedEllipse(fxG, hitPt.x, hitPt.y, rOuter * 0.8, rOuter * 0.42, p * 1.4, {
          width: 1.5,
          color: hexToInt(CYAN),
          alpha: alpha * 0.85,
        }, 28);
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + p * 1.25;
          fxG
            .moveTo(hitPt.x + Math.cos(a) * (rOuter - 8), hitPt.y + Math.sin(a) * (rOuter - 8))
            .lineTo(hitPt.x + Math.cos(a) * (rOuter + 14), hitPt.y + Math.sin(a) * (rOuter + 14));
          fxG.stroke({ width: 2.2, color: 0xffffff, alpha });
        }
        if (Math.random() < 0.78) {
          drawLayeredBolt(fxG, sampleJaggedPath(skyPt, hitPt, 7, 15), {
            colorHex: CYAN,
            coreHex: WHITE,
            width: 3.0,
            alpha: alpha * 0.72,
          });
        }

        if (mt >= 195 && mt < strikeAt) {
          const ip = (mt - 195) / (strikeAt - 195);
          impactVeilG.circle(hitPt.x, hitPt.y, 132).fill({
            color: hexToInt(STORM_DEEP),
            alpha: Math.sin(ip * Math.PI * 0.85) * 0.56,
          });
        }
      }

      if (mt >= strikeAt && mt < strikeAt + 560) {
        const bp = (mt - strikeAt) / 560;
        const rayLen = 32 + easeOutExpo(bp) * 116;
        const fade = bp < 0.12 ? bp / 0.12 : Math.pow(1 - (bp - 0.12) / 0.88, 1.5);

        // คลื่นวงรี 3 มิติระเบิดขนานพื้น
        const eRx = 18 + easeOutExpo(bp) * 118;
        drawRotatedEllipse(fxG, hitPt.x, hitPt.y, eRx, eRx * 0.44, 0, {
          width: Math.max(0.8, 2.8 * fade),
          color: hexToInt(GOLD),
          alpha: 0.94 * fade,
        }, 32);

        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + bp * 0.22;
          fxG
            .moveTo(hitPt.x, hitPt.y)
            .lineTo(hitPt.x + Math.cos(a) * rayLen * (i % 2 === 0 ? 1 : 0.68), hitPt.y + Math.sin(a) * rayLen * (i % 2 === 0 ? 1 : 0.68));
          fxG.stroke({
            width: (i % 2 === 0 ? 4.2 : 2.2) * fade,
            color: hexToInt(STORM_PALETTE[i % STORM_PALETTE.length]),
            alpha: 0.84 * fade,
            cap: 'round',
          });
        }

        strikeFlare.width = strikeFlare.height = 52 + easeOutExpo(Math.min(1, bp / 0.2)) * 124;
        strikeFlare.rotation = bp * 1.8;
        strikeFlare.alpha = fade * 0.96;
      } else {
        strikeFlare.alpha = 0;
      }
    });

    // ลดความกว้างเสาแสงลงเพื่อโชว์เส้นหยักสายฟ้า 3 สีให้คมกริบ
    fx.addPillar(hitPt.x, hitPt.y + 16, CYAN, 54, 360, strikeAt, 520);
    fx.addPillar(hitPt.x, hitPt.y + 16, GOLD, 28, 360, strikeAt, 580);
    fx.addPillar(hitPt.x, hitPt.y + 16, WHITE, 12, 360, strikeAt, 440);

    fx.addBolt(skyPt, hitPt, GOLD, { jitter: 28, width: 18, delay: strikeAt, dur: 860, branches: 5, coreHex: GOLD_CORE });
    fx.addBolt({ x: skyPt.x + 24, y: skyPt.y }, hitPt, CYAN, { jitter: 24, width: 10.5, delay: strikeAt + 24, dur: 780, branches: 3, coreHex: ICE });
    fx.addBolt({ x: skyPt.x - 24, y: skyPt.y }, hitPt, VIOLET, { jitter: 22, width: 8.0, delay: strikeAt + 48, dur: 720, branches: 2, coreHex: LAVENDER });

    fx.addGlowBurst(hitPt.x, hitPt.y, WHITE, 40, 224, strikeAt, 620, 0.96);
    addWaveStack(fx, hitPt.x, hitPt.y, [
      [GOLD, 16, 118, strikeAt, 740, 0.96],
      [CYAN, 12, 94, strikeAt + 80, 680, 0.9],
      [VIOLET, 10, 76, strikeAt + 150, 620, 0.84],
    ]);
    fx.spawnParticles(hitPt.x, hitPt.y, 40, STORM_PALETTE, { kind: 'spark', delayBase: strikeAt, speedMin: 130, speedMax: 345, sizeMin: 12, sizeMax: 26 });
    fx.spawnParticles(hitPt.x, hitPt.y, 18, [GOLD, CYAN, WHITE], { kind: 'star', delayBase: strikeAt, speedMin: 65, speedMax: 215, sizeMin: 12, sizeMax: 26 });
  },

  // ==================== 5. ★ BURST 3 องก์: อัสนีบาตทลายนภา (Cataclysmic Horizon) ====================
  cataclysmic_horizon(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(3100);
    const collapseAt = 1230;
    const climaxAt = 1350; // ตรง impactMs = 1360ms

    const NAVY_DEEP = '#071A36';
    const NAVY_MID = '#0F2D59';
    const ROYAL_BLUE = '#1D4ED8';
    const AZURE = '#2563EB';
    const SKY_BLUE = '#38BDF8';
    const LIGHT_SKY = '#7DD3FC';
    const ICE_WHITE = '#E0F2FE';
    const NAVY_STORM_PALETTE = [NAVY_MID, ROYAL_BLUE, AZURE, SKY_BLUE, LIGHT_SKY, ICE_WHITE];

    addStormBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.6, { delay: 0, dur: 2980, peak: 0.45, variant: 'tempest', rotSpeed: 0.24 });
    addThunderCrater(fx, fxCenter.x, fxCenter.y, areaR * 2.02, { delay: climaxAt, dur: 1700, accentHex: SKY_BLUE });

    // เมฆพายุหมุนสีกรมท่าออกฟ้า-น้ำเงิน (Deep Navy & Sky-Blue Swirling Storm Clouds)
    const navyStormCloudG = new Graphics();
    const navySwirlWindG = new Graphics();
    navySwirlWindG.blendMode = 'add';
    fx.addChild(navyStormCloudG, navySwirlWindG);

    const cloudPuffs = Array.from({ length: 24 }).map((_, i) => {
      const band = i % 3;
      return {
        angle0: (i / 24) * Math.PI * 2 + band * 0.42,
        rFactor: band === 0 ? 0.36 : band === 1 ? 0.68 : 0.96,
        szFactor: band === 0 ? 0.22 : band === 1 ? 0.27 : 0.32,
        speed: band === 0 ? 0.00145 : band === 1 ? 0.00105 : 0.00072,
        color: band === 0 ? 0x123363 : band === 1 ? 0x0c244a : 0x071a36,
        phase: i * 1.13,
      };
    });

    fx.addUpdater((mt) => {
      navyStormCloudG.clear();
      navySwirlWindG.clear();
      if (mt > 3040) return;

      const fadeIn = Math.min(1, mt / 360);
      const fadeOut = mt > 2300 ? Math.max(0, 1 - (mt - 2300) / 740) : 1;
      const env = fadeIn * fadeOut;
      if (env <= 0.01) return;

      const cloudExpand = 0.52 + 0.48 * easeOutExpo(Math.min(1, mt / 540));
      const swirlBoost = mt >= climaxAt ? 1.38 : 1 + Math.min(1, mt / climaxAt) * 0.42;
      navyStormCloudG
        .circle(fxCenter.x, fxCenter.y, areaR * 1.16 * cloudExpand)
        .fill({ color: 0x071a36, alpha: 0.44 * env });
      navyStormCloudG
        .circle(fxCenter.x, fxCenter.y, areaR * 0.88 * cloudExpand)
        .fill({ color: 0x0f2d59, alpha: 0.32 * env });

      for (const cf of cloudPuffs) {
        const a = cf.angle0 + mt * cf.speed * swirlBoost;
        const wobble = 1 + Math.sin(mt * 0.0032 + cf.phase) * 0.08;
        const dist = areaR * cf.rFactor * cloudExpand * wobble;
        const px = fxCenter.x + Math.cos(a) * dist;
        const py = fxCenter.y + Math.sin(a) * dist;
        const rad = areaR * cf.szFactor * (0.88 + Math.sin(mt * 0.004 + cf.phase) * 0.14);
        navyStormCloudG.circle(px, py, rad).fill({ color: cf.color, alpha: 0.3 * env });
      }

      // แขนพายุเกลียวสีน้ำเงินสด-ฟ้าสว่าง
      const armCount = 6;
      const baseSpin = mt * 0.00175 * swirlBoost;
      for (let arm = 0; arm < armCount; arm++) {
        const armOffset = (arm / armCount) * Math.PI * 2 + baseSpin;
        const steps = 16;
        for (let s = 0; s <= steps; s++) {
          const frac = s / steps;
          const r = areaR * (0.14 + frac * 0.98) * cloudExpand;
          const ang = armOffset + frac * 2.15;
          const sx = fxCenter.x + Math.cos(ang) * r;
          const sy = fxCenter.y + Math.sin(ang) * r;
          if (s === 0) navySwirlWindG.moveTo(sx, sy);
          else navySwirlWindG.lineTo(sx, sy);
        }
        navySwirlWindG.stroke({
          width: arm % 2 === 0 ? 4.4 : 2.8,
          color: arm % 2 === 0 ? 0x2563eb : 0x38bdf8,
          alpha: (arm % 2 === 0 ? 0.38 : 0.28) * env,
          cap: 'round',
        });
      }

      // แสงฟ้าแลบสีฟ้า-น้ำเงินวาบในก้อนเมฆ
      const sheetPulse = Math.pow(Math.max(0, Math.sin(mt * 0.019) * Math.cos(mt * 0.011)), 6);
      if (sheetPulse > 0.05) {
        const fxAng = Math.floor(mt / 180) * 2.3;
        const lx = fxCenter.x + Math.cos(fxAng) * areaR * 0.54;
        const ly = fxCenter.y + Math.sin(fxAng) * areaR * 0.54;
        navySwirlWindG.circle(lx, ly, areaR * 0.34).fill({ color: 0x3b82f6, alpha: 0.34 * sheetPulse * env });
        navySwirlWindG.circle(lx, ly, areaR * 0.16).fill({ color: 0xbae6fd, alpha: 0.32 * sheetPulse * env });
      }
    });

    const horizonRing = new Sprite(getStormHorizonRingTexture());
    horizonRing.anchor.set(0.5);
    horizonRing.position.set(fxCenter.x, fxCenter.y);
    horizonRing.width = horizonRing.height = areaR * 2.26;
    horizonRing.tint = 0x7dd3fc;
    horizonRing.blendMode = 'add';
    fx.addSpinner(horizonRing, -0.52, 1, 2960);

    fx.addAstrolabe(
      fxCenter.x,
      fxCenter.y,
      areaR * 0.92,
      { primaryHex: SKY_BLUE, secondaryHex: AZURE, tertiaryHex: LIGHT_SKY, intense: true, outerSpeed: 0.78, midSpeed: -1.25, arcInterval: 55 },
      2940
    );

    const hexPts = Array.from({ length: 6 }).map((_, i) => {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      return { x: fxCenter.x + Math.cos(a) * areaR * 0.86, y: fxCenter.y + Math.sin(a) * areaR * 0.86 };
    });
    const strikeThemes = [
      { hex: SKY_BLUE, core: ICE_WHITE },
      { hex: AZURE, core: LIGHT_SKY },
      { hex: LIGHT_SKY, core: WHITE },
    ];

    hexPts.forEach((pt, idx) => {
      const dropAt = 110 + idx * 38;
      const strikeT = 510 + idx * 116;
      const theme = strikeThemes[idx % strikeThemes.length];

      fx.addPillar(pt.x, pt.y + 10, theme.hex, 15, 86, dropAt, 1180);
      fx.addGlowBurst(pt.x, pt.y, theme.hex, 10, 52, dropAt, 460, 0.82);
      fx.addBolt(pt, hexPts[(idx + 1) % 6], theme.hex, { jitter: 12, width: 5.0, delay: dropAt + 28, dur: collapseAt - dropAt, branches: 1, coreHex: theme.core });

      fx.addPillar(pt.x, pt.y + 12, theme.hex, 26, 290, strikeT, 340);
      fx.addBolt({ x: pt.x + rand(-24, 24), y: pt.y - 310 }, pt, theme.hex, { jitter: 20, width: 12.5, delay: strikeT, dur: 480, branches: 3, coreHex: theme.core });
      fx.addBolt(pt, fxCenter, theme.hex, { jitter: 12, width: 7.5, delay: strikeT + 28, dur: Math.max(180, collapseAt - strikeT), branches: 1, coreHex: WHITE });
      fx.addGlowBurst(pt.x, pt.y, theme.hex, 22, 126, strikeT, 420, 0.92);
      fx.addShockwave(pt.x, pt.y, theme.hex, 10, 64, strikeT, 460, 0.88);
      fx.spawnParticles(pt.x, pt.y, 12, [theme.hex, theme.core, WHITE], { kind: 'spark', delayBase: strikeT, speedMin: 95, speedMax: 245, sizeMin: 11, sizeMax: 22 });
    });

    const impactVeilG = new Graphics();
    const tempestFxG = new Graphics();
    tempestFxG.blendMode = 'add';

    const eyeCore = new Sprite(getLightningSphereTexture(SKY_BLUE, ROYAL_BLUE, NAVY_DEEP));
    eyeCore.anchor.set(0.5);
    eyeCore.position.set(fxCenter.x, fxCenter.y);
    eyeCore.alpha = 0;

    const eyeCageG = new Graphics();
    eyeCageG.position.set(fxCenter.x, fxCenter.y);
    eyeCageG.blendMode = 'add';

    const climaxFlare = new Sprite(getElectricFlareTexture(SKY_BLUE));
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

      if (mt >= 480 && mt < collapseAt) {
        const p = (mt - 480) / (collapseAt - 480);
        const sz = 28 + Math.pow(p, 1.35) * 116 + Math.sin(mt * 0.048) * 8;
        eyeCore.width = eyeCore.height = sz;
        eyeCore.rotation = mt * 0.004;
        eyeCore.alpha = 0.4 + p * 0.6;
        drawCageOverlayRings(eyeCageG, sz * 0.36, mt * 1.5, 0.88);
      } else if (mt >= collapseAt && mt < climaxAt) {
        const cp = (mt - collapseAt) / (climaxAt - collapseAt);
        const suck = easeOutExpo(cp);
        const sz = Math.max(12, 136 * (1 - suck * 0.85));
        eyeCore.width = eyeCore.height = sz;
        eyeCore.alpha = 1 - cp * 0.35;

        impactVeilG.circle(fxCenter.x, fxCenter.y, areaR * 1.38).fill({
          color: hexToInt(NAVY_DEEP),
          alpha: Math.sin(cp * Math.PI * 0.85) * 0.72,
        });
        tempestFxG.circle(fxCenter.x, fxCenter.y, Math.max(6, areaR * 0.72 * (1 - suck))).stroke({
          width: 2.2,
          color: hexToInt(SKY_BLUE),
          alpha: (1 - cp) * 0.92,
        });
        tempestFxG.moveTo(skyMain.x, skyMain.y).lineTo(fxCenter.x, fxCenter.y).stroke({
          width: 2.5 + cp * 8,
          color: 0xe0f2fe,
          alpha: 0.78 + cp * 0.22,
        });
      } else if (mt >= climaxAt) {
        const bt = mt - climaxAt;
        eyeCore.alpha = Math.max(0, 1 - bt / 200);

        if (bt < 720) {
          const bp = bt / 720;
          const rayLen = areaR * (0.28 + easeOutExpo(bp) * 1.32);
          const fade = bp < 0.1 ? bp / 0.1 : Math.pow(1 - (bp - 0.1) / 0.9, 1.45);

          const hRx = 22 + easeOutExpo(bp) * areaR * 1.48;
          drawRotatedEllipse(tempestFxG, fxCenter.x, fxCenter.y, hRx, hRx * 0.42, 0.22, {
            width: Math.max(0.9, 3.0 * fade),
            color: hexToInt(SKY_BLUE),
            alpha: 0.95 * fade,
          }, 36);
          drawRotatedEllipse(tempestFxG, fxCenter.x, fxCenter.y, hRx * 0.92, hRx * 0.4, -0.24, {
            width: Math.max(0.8, 2.2 * fade),
            color: hexToInt(AZURE),
            alpha: 0.9 * fade,
          }, 36);

          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2 + bp * 0.22;
            const lm = i % 2 === 0 ? 1 : 0.7;
            tempestFxG
              .moveTo(fxCenter.x, fxCenter.y)
              .lineTo(fxCenter.x + Math.cos(a) * rayLen * lm, fxCenter.y + Math.sin(a) * rayLen * lm);
            tempestFxG.stroke({
              width: (i % 2 === 0 ? 5.2 : 2.8) * fade,
              color: hexToInt(NAVY_STORM_PALETTE[i % NAVY_STORM_PALETTE.length]),
              alpha: 0.88 * fade,
              cap: 'round',
            });
          }

          climaxFlare.width = climaxFlare.height = areaR * (0.45 + easeOutExpo(Math.min(1, bp / 0.18)) * 1.28);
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

    // องก์ 3 (1350ms): เสามหาอัสนีโทนกรมท่า-น้ำเงิน-ฟ้าสว่าง
    fx.addPillar(fxCenter.x, fxCenter.y + 24, AZURE, 96, 400, climaxAt, 740);
    fx.addPillar(fxCenter.x, fxCenter.y + 24, SKY_BLUE, 54, 400, climaxAt, 840);
    fx.addPillar(fxCenter.x, fxCenter.y + 24, ICE_WHITE, 22, 400, climaxAt, 640);

    fx.addBolt(skyMain, fxCenter, SKY_BLUE, { jitter: 32, width: 24, delay: climaxAt, dur: 1060, branches: 5, coreHex: ICE_WHITE });
    fx.addBolt({ x: skyMain.x - 30, y: skyMain.y }, fxCenter, AZURE, { jitter: 28, width: 14, delay: climaxAt + 24, dur: 980, branches: 4, coreHex: LIGHT_SKY });
    fx.addBolt({ x: skyMain.x + 30, y: skyMain.y }, fxCenter, ROYAL_BLUE, { jitter: 26, width: 11, delay: climaxAt + 48, dur: 920, branches: 3, coreHex: WHITE });

    hitPoints.forEach((pt, idx) => {
      if (Math.hypot(pt.x - fxCenter.x, pt.y - fxCenter.y) < 16) return;
      const theme = strikeThemes[idx % strikeThemes.length];
      fx.addBolt(fxCenter, pt, theme.hex, { jitter: 18, width: 9.8, delay: climaxAt + 35 + idx * 32, dur: 780, branches: 2, coreHex: theme.core });
      fx.addGlowBurst(pt.x, pt.y, theme.hex, 24, 144, climaxAt + 40 + idx * 32, 520, 0.94);
    });

    fx.addGlowBurst(fxCenter.x, fxCenter.y, ICE_WHITE, 52, areaR * 2.55, climaxAt, 780, 0.96);
    addWaveStack(fx, fxCenter.x, fxCenter.y, [
      [ICE_WHITE, 24, areaR * 1.18, climaxAt, 940, 0.96],
      [SKY_BLUE, 20, areaR * 1.32, climaxAt + 95, 1140, 0.95],
      [AZURE, 16, areaR * 1.44, climaxAt + 200, 1120, 0.92],
      [ROYAL_BLUE, 12, areaR * 1.54, climaxAt + 310, 1080, 0.88],
    ]);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 46, NAVY_STORM_PALETTE, { kind: 'spark', delayBase: climaxAt, speedMin: 130, speedMax: 360, sizeMin: 13, sizeMax: 28 });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 38, NAVY_STORM_PALETTE, { kind: 'star', delayBase: climaxAt + 25, speedMin: 75, speedMax: 300, sizeMin: 14, sizeMax: 32 });
  },
};