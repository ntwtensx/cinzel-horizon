import { Container, Graphics, Sprite } from 'pixi.js';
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
  rand,
  sampleFlowingVinePoints,
  sampleSineWavePath,
  sampleSpiralPath,
} from './pixiPrimitives.js';
import {
  MEADOW_PALETTES,
  MULTICOLOR_BUTTERFLIES,
  NADIA_COLORS,
  SPRING_PALETTE,
  TREE_PALETTE,
  getBloomFlareTexture,
  getCrispButterflyTexture,
  getEnchantedGroveBackdropTexture,
  getGrandMagicCircleTexture,
  getInnerSakuraPetalTexture,
  getMagicalBlossomCoreTexture,
  getRoseTierPetalTexture,
  getSylvanMandalaTexture,
  getTranslucentMeadowFlowerTexture,
} from './pixiNadiaTextures.js';

const { DEEP_FOREST, EMERALD, SAGE, GOLD, SAKURA, BLUSH, AMETHYST, MAGENTA, CYAN, PEARL } = NADIA_COLORS;

// ==================== ตัวช่วยกลางลดโค้ดซ้ำและคุม GC ====================
function popOvershoot(p, peak = 1.15) {
  if (p >= 1) return 1;
  return p < 0.7 ? easeOutExpo(p / 0.7) * peak : peak - ((p - 0.7) / 0.3) * (peak - 1);
}

function addWaveStack(fx, x, y, specs) {
  for (const [hex, r0, r1, delay, dur, peak] of specs) {
    fx.addShockwave(x, y, hex, r0, r1, delay, dur, peak);
  }
}

function addGroveBackdrop(fx, x, y, maxDiameter, { delay = 0, dur = 1800, peak = 0.8, variant = 'emerald', rotSpeed = 0.18 } = {}) {
  const sp = new Sprite(getEnchantedGroveBackdropTexture(variant));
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
    sp.width = sz;
    sp.height = sz;
    sp.rotation = (lt / 1000) * rotSpeed;
    sp.alpha = (p < 0.14 ? p / 0.14 : p < 0.78 ? 1 : Math.max(0, 1 - (p - 0.78) / 0.22)) * peak;
  });
}

function addOrbitButterflies(
  fx,
  cx,
  cy,
  count,
  {
    rStart = 18,
    rGrow = 70,
    climbMin = 48,
    climbMax = 110,
    delayBase = 80,
    delayStep = 45,
    lifeMin = 1450,
    lifeMax = 1950,
    crisp = false,
    sizeMin = 28,
    sizeMax = 44,
    speedMin = 1.05,
    speedMax = 1.75,
  } = {}
) {
  const items = Array.from({ length: count }).map((_, i) => {
    let node;
    let baseW = 1;
    let baseH = 1;
    if (crisp) {
      const pal = MULTICOLOR_BUTTERFLIES[i % MULTICOLOR_BUTTERFLIES.length];
      node = new Sprite(getCrispButterflyTexture(pal.outer, pal.inner, pal.rim));
      node.anchor.set(0.5);
      node.blendMode = 'normal';
      baseW = rand(sizeMin, sizeMax);
      baseH = baseW * 0.88;
      fx.addChild(node);
    } else {
      const sc = rand(0.95, 1.35);
      node = fx.addChild(createPixiButterfly(SPRING_PALETTE[i % SPRING_PALETTE.length], PEARL, sc));
      baseW = sc;
      baseH = sc;
    }
    node.alpha = 0;
    return {
      node,
      crisp,
      baseW,
      baseH,
      ang0: (i / count) * Math.PI * 2 + rand(-0.18, 0.18),
      r0: typeof rStart === 'function' ? rStart(i) : rand(rStart * 0.65, rStart * 1.25),
      rSpan: typeof rGrow === 'function' ? rGrow(i) : rand(rGrow * 0.75, rGrow * 1.15),
      speed: (i % 2 === 0 ? 1 : -1) * rand(speedMin, speedMax),
      climb: rand(climbMin, climbMax),
      phase: rand(0, Math.PI * 2),
      flapRate: rand(0.022, 0.032),
      delay: delayBase + i * delayStep,
      life: rand(lifeMin, lifeMax),
    };
  });

  fx.addUpdater((mt) => {
    for (const b of items) {
      const lt = mt - b.delay;
      if (lt < 0 || lt > b.life) {
        b.node.alpha = 0;
        continue;
      }
      const p = lt / b.life;
      const distP = easeOutCubic(p);
      const a = b.ang0 + (lt / 1000) * b.speed;
      const r = b.r0 + distP * b.rSpan;
      const bob = Math.sin(lt * 0.008 + b.phase) * 8;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * 0.84 - distP * b.climb + bob;

      b.node.position.set(x, y);
      b.node.rotation = a + (b.speed > 0 ? Math.PI / 2 : -Math.PI / 2);

      const flap = 0.34 + Math.abs(Math.sin(lt * b.flapRate + b.phase)) * 0.74;
      if (b.crisp) {
        const grow = 0.45 + easeOutExpo(Math.min(1, p / 0.24)) * 0.68;
        b.node.width = b.baseW * grow * flap;
        b.node.height = b.baseH * grow;
      } else {
        b.node.scale.set(b.baseW * flap, b.baseH);
      }
      b.node.alpha = p < 0.13 ? p / 0.13 : Math.pow(1 - (p - 0.13) / 0.87, 1.2);
    }
  });
}

function drawTaperedVine(g, pts, { maxWidth = 8.4, vineHex = EMERALD, glowHex = SAGE, coreHex = PEARL, leafHex = '#A7F3D0', alpha = 1, leafEvery = 4, leafScale = 1, withTendrils = true } = {}) {
  const n = pts.length;
  if (n < 3 || alpha <= 0.01) return;

  const ribbon = new Array(n * 4);
  const auraRibbon = new Array(n * 4);
  const tangentsX = new Array(n);
  const tangentsY = new Array(n);

  for (let i = 0; i < n; i++) {
    const prev = pts[i > 0 ? i - 1 : 0];
    const next = pts[i < n - 1 ? i + 1 : n - 1];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    const ux = tx / len;
    const uy = ty / len;
    const nx = -uy;
    const ny = ux;
    tangentsX[i] = ux;
    tangentsY[i] = uy;

    const t = i / (n - 1);
    const hw = maxWidth * 0.5 * Math.min(1, 0.45 + t * 5.5) * Math.pow(Math.max(0, 1 - t), 0.88);
    const aw = hw * 2.0 + 1.2 * (1 - t);
    const p = pts[i];
    const ri = (n * 2 - 1 - i) * 2;

    ribbon[i * 2] = p.x + nx * hw;
    ribbon[i * 2 + 1] = p.y + ny * hw;
    ribbon[ri] = p.x - nx * hw;
    ribbon[ri + 1] = p.y - ny * hw;

    auraRibbon[i * 2] = p.x + nx * aw;
    auraRibbon[i * 2 + 1] = p.y + ny * aw;
    auraRibbon[ri] = p.x - nx * aw;
    auraRibbon[ri + 1] = p.y - ny * aw;
  }

  g.poly(auraRibbon).fill({ color: hexToInt(glowHex), alpha: 0.25 * alpha });
  g.poly(ribbon).fill({ color: hexToInt(vineHex), alpha: 0.94 * alpha });

  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < n; i++) g.lineTo(pts[i].x, pts[i].y);
  g.stroke({ width: Math.max(1.1, maxWidth * 0.22), color: hexToInt(coreHex), alpha: 0.76 * alpha, cap: 'round', join: 'round' });

  const leafCol = hexToInt(leafHex);
  const rimCol = hexToInt(PEARL);
  const tendrilCol = hexToInt(GOLD);

  for (let i = 2; i < n - 2; i += leafEvery) {
    const t = i / (n - 1);
    const cur = pts[i];
    const ux = tangentsX[i];
    const uy = tangentsY[i];
    const nx = -uy;
    const ny = ux;
    const side = Math.floor(i / leafEvery) % 2 === 0 ? 1 : -1;
    const sf = (0.55 + Math.sin(t * Math.PI) * 0.65) * leafScale;

    const lLen = 15 * sf;
    const lWid = 6 * sf;
    const dx = ux * 0.62 + nx * side * 0.78;
    const dy = uy * 0.62 + ny * side * 0.78;
    const px = -dy * side;
    const py = dx * side;

    g.moveTo(cur.x, cur.y)
      .quadraticCurveTo(cur.x + dx * lLen * 0.45 + px * lWid, cur.y + dy * lLen * 0.45 + py * lWid, cur.x + dx * lLen, cur.y + dy * lLen)
      .quadraticCurveTo(cur.x + dx * lLen * 0.55 - px * lWid * 0.52, cur.y + dy * lLen * 0.55 - py * lWid * 0.52, cur.x, cur.y)
      .closePath();
    g.fill({ color: leafCol, alpha: 0.86 * alpha });
    g.stroke({ width: 0.85, color: rimCol, alpha: 0.65 * alpha });

    if (withTendrils && Math.floor(i / leafEvery) % 2 === 0 && t < 0.85) {
      const opp = -side;
      const tLen = 12.5 * sf;
      const mx = cur.x + (ux * 0.45 + nx * opp * 0.88) * tLen * 0.75;
      const my = cur.y + (uy * 0.45 + ny * opp * 0.88) * tLen * 0.75;
      g.moveTo(cur.x, cur.y).quadraticCurveTo(mx, my, mx + (ux * 0.72 - nx * opp * 0.35) * tLen * 0.55, my + (uy * 0.72 - ny * opp * 0.35) * tLen * 0.55);
      g.stroke({ width: 1.3, color: tendrilCol, alpha: 0.72 * alpha, cap: 'round' });
    }
  }
}

export const PIXI_NADIA_HANDLERS = {
  // ==================== 1. แส้หนามพฤกษา (Thorn Whip) ====================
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

    addGroveBackdrop(fx, p2.x, p2.y, 170, { delay: 140, dur: 1520, peak: 0.76 });

    const whipG = new Graphics();
    whipG.blendMode = 'add';
    fx.addChild(whipG);

    const whipFlares = Array.from({ length: 5 }).map((_, i) => {
      const sp = new Sprite(getBloomFlareTexture(i % 2 === 0 ? BLUSH : i === 1 ? EMERALD : GOLD, PEARL));
      sp.anchor.set(0.5);
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return { node: sp, tFrac: (i + 1) / 5.2, baseSz: i === 4 ? 74 : rand(44, 60), phase: rand(0, Math.PI * 2) };
    });

    const gripCoil = new Container();
    gripCoil.position.set(p2.x, p2.y);
    gripCoil.alpha = 0;
    const coilG = new Graphics();
    coilG.blendMode = 'add';
    drawStrokePath(coilG, sampleSpiralPath(0, 0, 12, 40, 2.4, 0, 32), { colorHex: EMERALD, width: 5.2, alpha: 0.92 });
    drawStrokePath(coilG, sampleSpiralPath(0, 0, 10, 36, 2.2, Math.PI, 28), { colorHex: BLUSH, width: 3.4, alpha: 0.9 });
    drawStrokePath(coilG, sampleSpiralPath(0, 0, 8, 30, 1.8, Math.PI * 0.5, 24), { colorHex: GOLD, width: 2.0, alpha: 0.84 });
    gripCoil.addChild(coilG);
    fx.addChild(gripCoil);

    fx.addUpdater((mt) => {
      whipG.clear();
      if (mt <= 1320) {
        let progress = 1;
        let bend = 0;
        let waveAmp = 0;
        let alpha = 1;
        let endPt = p2;

        if (mt < latchAt) {
          progress = easeOutCubic(mt / latchAt);
          bend = Math.min(80, len * 0.46) * Math.sin(progress * Math.PI * 0.88);
          waveAmp = 16 * (1 - progress * 0.25);
        } else if (mt < yankStart) {
          const p = (mt - latchAt) / (yankStart - latchAt);
          bend = Math.min(36, len * 0.22) * (1 - p);
          waveAmp = 7 * (1 - p * 0.75) + Math.sin(mt * 0.14) * 2.8 * p;
        } else if (mt < 820) {
          const p = (mt - yankStart) / (820 - yankStart);
          const pull = Math.sin(Math.min(1, p * 1.15) * Math.PI) * Math.min(44, len * 0.4);
          endPt = { x: p2.x - ux * pull, y: p2.y - uy * pull };
          bend = Math.sin(mt * 0.1) * 8 * (1 - p);
          waveAmp = Math.sin(mt * 0.13) * 5 * (1 - p);
        } else {
          const p = (mt - 820) / 500;
          bend = -16 * p;
          waveAmp = 7 * p;
          alpha = Math.max(0, 1 - p);
        }

        const phase = mt * 0.022;
        const mainPts = sampleFlowingVinePoints(p1, endPt, { bend, waveAmp, waveCycles: 1.8, phase, steps: 20, progress });
        drawThornyVinePixi(whipG, mainPts, { width: 7, vineHex: EMERALD, glowHex: SAGE, thornHex: BLUSH, coreHex: GOLD, thornEvery: 3, thornLen: 13, alpha, leafTips: true });
        drawThornyVinePixi(whipG, sampleFlowingVinePoints(p1, endPt, { bend: -bend * 0.45, waveAmp: waveAmp * 1.15, waveCycles: 2.4, phase: phase + Math.PI, steps: 18, progress }), {
          width: 3.6, vineHex: AMETHYST, glowHex: EMERALD, thornHex: GOLD, coreHex: PEARL, thornEvery: 4, thornLen: 9, alpha: alpha * 0.88, leafTips: false,
        });

        for (const fl of whipFlares) {
          const pt = mainPts[Math.floor(fl.tFrac * (mainPts.length - 1))];
          if (!pt || progress < fl.tFrac) { fl.node.alpha = 0; continue; }
          const sz = fl.baseSz * (mt >= yankStart && mt < 840 ? 1.28 : 0.88) * (0.8 + Math.sin(mt * 0.02 + fl.phase) * 0.24);
          fl.node.position.set(pt.x, pt.y);
          fl.node.width = sz;
          fl.node.height = sz;
          fl.node.rotation = mt * 0.004 + fl.phase;
          fl.node.alpha = alpha * 0.88;
        }
      } else {
        for (const fl of whipFlares) fl.node.alpha = 0;
      }

      if (mt >= latchAt - 20 && mt < 1080) {
        let sc = 0.82;
        let pullShift = Math.min(36, len * 0.36);
        if (mt < yankStart) {
          sc = 1.42 - easeOutExpo((mt - (latchAt - 20)) / (yankStart - (latchAt - 20))) * 0.45;
          pullShift = 0;
        } else if (mt < 840) {
          sc = 0.96 - Math.sin(((mt - yankStart) / (840 - yankStart)) * Math.PI) * 0.24;
          pullShift = easeOutExpo(Math.min(1, (mt - yankStart) / 220)) * pullShift;
        }
        gripCoil.position.set(p2.x - ux * pullShift, p2.y - uy * pullShift);
        gripCoil.scale.set(sc);
        gripCoil.rotation = ((mt - (latchAt - 20)) / 1000) * 2.4;
        gripCoil.alpha = mt < 780 ? 0.94 : Math.max(0, 0.94 * (1 - (mt - 780) / 300));
      } else {
        gripCoil.alpha = 0;
      }
    });

    fx.addGlowBurst(p2.x, p2.y, EMERALD, 22, 128, latchAt, 400, 0.86);
    fx.addGlowBurst(p2.x, p2.y, BLUSH, 30, 178, yankPeak, 560, 0.9);
    addWaveStack(fx, p2.x, p2.y, [
      [EMERALD, 12, 62, latchAt, 420, 0.86],
      [BLUSH, 68, 10, yankPeak - 30, 440, 0.9],
      [EMERALD, 14, 84, yankPeak, 560, 0.88],
      [GOLD, 10, 68, yankPeak + 55, 520, 0.84],
    ]);
    fx.addBloom(createPixiFlower(p2.x, p2.y, BLUSH, PEARL, 1.32, 6), yankPeak, 1.2, 1.1, 1050);
    fx.spawnParticles(p2.x, p2.y, 30, SPRING_PALETTE, { kind: 'petal', speedMin: 60, speedMax: 235, upDraft: 42, delayBase: yankPeak - 20, sizeMin: 16, sizeMax: 30 });
    fx.spawnParticles(p2.x, p2.y, 20, [BLUSH, GOLD, EMERALD, PEARL], { kind: 'spark', speedMin: 95, speedMax: 270, delayBase: yankPeak });
  },

  // ==================== 2. พิโรธแห่งพงไพร (Nature's Wrath) ====================
  // วงแหวนธรรมดาใต้เท้า + ประตูวงรีบุปผาตั้งฉากหน้าผู้ร่าย + ลำแสงเวทพฤกษาคมเพรียว
  natures_wrath(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(2360);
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
    const muzzlePt = { x: p1.x + ux * Math.min(34, len * 0.3), y: p1.y + uy * Math.min(34, len * 0.3) };
    const beamDist = Math.hypot(p2.x - muzzlePt.x, p2.y - muzzlePt.y) || 1;

    addGroveBackdrop(fx, p2.x, p2.y, 210, { delay: impactAt - 80, dur: 1640, peak: 0.72, variant: 'blossom', rotSpeed: -0.22 });

    // วงแหวนธรรมดาเส้นเรียบใต้เท้าผู้ร่าย
    const footRingG = new Graphics();
    footRingG.blendMode = 'add';
    const darkBeamG = new Graphics();
    const beamG = new Graphics();
    beamG.blendMode = 'add';
    fx.addChild(footRingG, darkBeamG, beamG);

    // ประตูวงแหวนบุปผาเปิดเป็นวงรีตั้งฉากหน้าผู้ร่าย (Perpendicular 3D Floral Gate)
    const muzzleGate = new Container();
    muzzleGate.position.set(muzzlePt.x, muzzlePt.y);
    muzzleGate.rotation = rad;
    muzzleGate.alpha = 0;

    const muzzleSquash = new Container();
    const muzzleMandala = new Sprite(getSylvanMandalaTexture('blossom'));
    muzzleMandala.anchor.set(0.5);
    muzzleMandala.width = muzzleMandala.height = 128;
    muzzleMandala.blendMode = 'add';

    const muzzleInnerCircle = new Sprite(getGrandMagicCircleTexture('inner'));
    muzzleInnerCircle.anchor.set(0.5);
    muzzleInnerCircle.width = muzzleInnerCircle.height = 96;
    muzzleInnerCircle.blendMode = 'add';

    const muzzlePetals = Array.from({ length: 8 }).map((_, i) => {
      const sp = new Sprite(getPetalTexture(SPRING_PALETTE[i % SPRING_PALETTE.length], PEARL));
      sp.anchor.set(0.2, 0.5);
      sp.width = 30;
      sp.height = 17;
      sp.blendMode = 'add';
      muzzleSquash.addChild(sp);
      return { node: sp, baseAng: (i / 8) * Math.PI * 2 };
    });

    muzzleSquash.addChild(muzzleMandala, muzzleInnerCircle);

    const muzzleGlow = new Sprite(getGlowTexture(EMERALD));
    muzzleGlow.anchor.set(0.5);
    muzzleGlow.width = 58;
    muzzleGlow.height = 116;
    muzzleGlow.blendMode = 'add';

    const gateRimG = new Graphics();
    gateRimG.blendMode = 'add';

    muzzleGate.addChild(muzzleGlow, muzzleSquash, gateRimG);
    fx.addChild(muzzleGate);

    // หัวลำแสงบุปผานำปลายลำแสงพุ่งจากต้นไปปลายอย่างชัดเจน
    const tipFlare = new Sprite(getBloomFlareTexture(EMERALD, PEARL));
    tipFlare.anchor.set(0.5);
    tipFlare.alpha = 0;
    tipFlare.blendMode = 'add';
    fx.addChild(tipFlare);

    const spineCount = Math.max(5, Math.min(8, Math.round(beamDist / 68)));
    const spineBlooms = Array.from({ length: spineCount }).map((_, i) => {
      const sp = new Sprite(getBloomFlareTexture(SPRING_PALETTE[i % SPRING_PALETTE.length], GOLD));
      sp.anchor.set(0.5);
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return {
        node: sp,
        dist: ((i + 0.5) / spineCount) * beamDist,
        perp: (i % 2 === 0 ? 1 : -1) * rand(2, 10),
        baseSz: i % 2 === 0 ? rand(56, 70) : rand(42, 54),
        spawnAt: null,
        phase: rand(0, Math.PI * 2),
        rotSpd: (i % 2 === 0 ? 1 : -1) * rand(0.0028, 0.0052),
      };
    });

    const streamNodes = Array.from({ length: 28 }).map((_, i) => {
      const hex = SPRING_PALETTE[i % SPRING_PALETTE.length];
      const isPetal = i % 4 !== 3;
      const sz = isPetal ? rand(15, 25) : rand(13, 22);
      const sp = new Sprite(isPetal ? getPetalTexture(hex, PEARL) : getSparkTexture(hex));
      sp.anchor.set(0.5);
      sp.width = isPetal ? sz * 1.38 : sz * 1.8;
      sp.height = isPetal ? sz * 0.78 : sz * 0.34;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return { node: sp, isPetal, delay: fireAt + i * 19, dur: rand(320, 520), swirlAmp: rand(12, 28), swirlPhase: rand(0, Math.PI * 2), driftEnd: rand(-22, 22) };
    });

    const beamButterflies = Array.from({ length: 6 }).map((_, i) => {
      const sc = rand(0.88, 1.22);
      const bf = fx.addChild(createPixiButterfly(SPRING_PALETTE[i % SPRING_PALETTE.length], PEARL, sc));
      bf.alpha = 0;
      return { node: bf, sc, delay: fireAt + i * 56, life: rand(880, 1160), swirlAmp: rand(16, 32) * (i % 2 === 0 ? 1 : -1), swirlCycles: rand(1.4, 2.2), phase: rand(0, Math.PI * 2), scatterX: rand(-42, 42), scatterY: rand(-62, -20) };
    });

    const scatterButterflies = Array.from({ length: 14 }).map((_, i) => {
      const pal = MULTICOLOR_BUTTERFLIES[i % MULTICOLOR_BUTTERFLIES.length];
      const sp = new Sprite(getCrispButterflyTexture(pal.outer, pal.inner, pal.rim));
      sp.anchor.set(0.5);
      sp.alpha = 0;
      sp.blendMode = 'normal';
      fx.addChild(sp);

      const tFrac = 0.08 + (i / 13) * 0.84 + rand(-0.03, 0.03);
      const side = i % 2 === 0 ? 1 : -1;
      const baseW = rand(15, 22);
      return {
        node: sp,
        baseW,
        baseH: baseW * 0.88,
        sx: muzzlePt.x + (p2.x - muzzlePt.x) * tFrac,
        sy: muzzlePt.y + (p2.y - muzzlePt.y) * tFrac,
        side,
        outDist: rand(52, 124),
        alongDrift: rand(16, 52),
        climb: rand(18, 46),
        delay: fireAt + tFrac * beamTravel + rand(10, 260),
        life: rand(860, 1320),
        phase: rand(0, Math.PI * 2),
        flapRate: rand(0.028, 0.038),
      };
    });

    const lance = new Container();
    lance.rotation = rad;
    for (const [hex, core, w, h] of [[EMERALD, PEARL, 96, 26], [BLUSH, '#FFFFFF', 68, 14]]) {
      const sp = new Sprite(getTaperedCutTexture(hex, core));
      sp.anchor.set(0.5);
      sp.width = w;
      sp.height = h;
      sp.blendMode = 'add';
      lance.addChild(sp);
    }
    fx.addProjectile(lance, muzzlePt, p2, beamTravel, fireAt);

    const impactRayAngles = Array.from({ length: 8 }, (_, k) => (k / 8) * Math.PI * 2 + rad);

    fx.addUpdater((mt) => {
      footRingG.clear();
      gateRimG.clear();
      darkBeamG.clear();
      beamG.clear();

      // 1. วงแหวนธรรมดาเส้นเรียบใต้เท้าผู้ร่าย
      if (mt < 1050) {
        const footFade = mt < 140 ? mt / 140 : mt < 620 ? 1 : Math.max(0, 1 - (mt - 620) / 430);
        const r = 36 + (mt >= fireAt && mt < fireAt + 200 ? Math.sin(((mt - fireAt) / 200) * Math.PI) * 3 : 0);
        footRingG.circle(p1.x, p1.y, r).stroke({ width: 4.0, color: hexToInt(EMERALD), alpha: footFade * 0.2 });
        footRingG.circle(p1.x, p1.y, r).stroke({ width: 1.6, color: hexToInt(EMERALD), alpha: footFade * 0.85 });
        footRingG.circle(p1.x, p1.y, r * 0.84).stroke({ width: 0.95, color: hexToInt(GOLD), alpha: footFade * 0.5 });
      }

      // 2. วงแหวนบุปผาเปิดวงรีตั้งฉากหน้าผู้ร่าย (Perpendicular 3D Floral Gate)
      if (mt < 1040) {
        const charging = mt < fireAt;
        const p = charging ? easeOutCubic(mt / fireAt) : (mt - fireAt) / 800;
        const gateFade = charging ? Math.min(1, p * 1.35) : p < 0.45 ? 1 : Math.max(0, 1 - (p - 0.45) / 0.55);
        const openScale = charging ? 0.25 + p * 0.85 : 1.1 + easeOutExpo(Math.min(1, p * 1.4)) * 0.16;
        const breathe = 1 + Math.sin(mt * 0.025) * 0.04;

        muzzleGate.alpha = 1;
        muzzleSquash.scale.set(0.38 * openScale * breathe, openScale * breathe);

        muzzleMandala.alpha = gateFade * 0.94;
        muzzleMandala.rotation = mt * 0.0068;

        muzzleInnerCircle.alpha = gateFade * 0.88;
        muzzleInnerCircle.rotation = -mt * 0.0095;

        muzzleGlow.alpha = gateFade * (charging ? 0.65 : 0.84);
        muzzleGlow.scale.set(openScale * breathe);

        for (const mp of muzzlePetals) {
          const r = charging ? 56 * (1 - p * 0.52) : 26 + easeOutExpo(p) * 36;
          const a = mp.baseAng + (charging ? p * 2.2 : 2.2 + p * 1.6);
          mp.node.position.set(Math.cos(a) * r, Math.sin(a) * r);
          mp.node.rotation = charging ? a + Math.PI : a;
          mp.node.alpha = Math.min(0.95, gateFade * (charging ? 1.4 : 0.92));
        }

        // เส้นขอบวงรีตั้งฉากคมกริบ + วงรีชั้นที่ 2 ล้ำหน้าสร้างมิติลึก (Perspective Tunnel)
        const gateRy = 64 * openScale * breathe;
        const gateRx = gateRy * 0.38;
        gateRimG.ellipse(0, 0, gateRx, gateRy).stroke({
          width: 2.2,
          color: hexToInt(EMERALD),
          alpha: gateFade * 0.92,
        });
        gateRimG.ellipse(0, 0, gateRx * 0.78, gateRy * 0.82).stroke({
          width: 1.5,
          color: hexToInt(GOLD),
          alpha: gateFade * 0.9,
        });
        gateRimG.ellipse(18 * openScale, 0, gateRx * 0.56, gateRy * 0.58).stroke({
          width: 1.35,
          color: hexToInt(BLUSH),
          alpha: gateFade * 0.8,
        });
        gateRimG.moveTo(0, -gateRy * 0.84).lineTo(0, -gateRy * 1.18);
        gateRimG.moveTo(0, gateRy * 0.84).lineTo(0, gateRy * 1.18);
        gateRimG.stroke({ width: 1.6, color: hexToInt(PEARL), alpha: gateFade * 0.86, cap: 'round' });

        if (charging && mt > fireAt * 0.45) {
          const aimP = (mt - fireAt * 0.45) / (fireAt * 0.55);
          beamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(p2.x, p2.y);
          beamG.stroke({ width: 1.5 + aimP * 2.2, color: hexToInt(GOLD), alpha: aimP * 0.55, cap: 'round' });
        }
      } else {
        muzzleGate.alpha = 0;
      }

      // 3. ลำแสงเวทพฤกษาแบบคมเพรียว + เกลียวคู่ชมพูซากุระ & ทอง
      if (mt >= fireAt) {
        const bt = mt - fireAt;
        const reach = easeOutCubic(Math.min(1, bt / beamTravel));
        const curLen = beamDist * reach;
        const tip = { x: muzzlePt.x + (p2.x - muzzlePt.x) * reach, y: muzzlePt.y + (p2.y - muzzlePt.y) * reach };
        const fade = bt < 540 ? 1 : Math.max(0, 1 - (bt - 540) / 560);

        if (fade > 0.01) {
          const wScale = (1 + Math.sin(bt * 0.042) * 0.09) * (0.42 + fade * 0.58);

          darkBeamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(tip.x, tip.y).stroke({
            width: 34 * wScale,
            color: hexToInt(DEEP_FOREST),
            alpha: fade * 0.34,
            cap: 'round',
          });

          for (const [w, hex, a] of [
            [30 * wScale, AMETHYST, 0.24],
            [22 * wScale, EMERALD, 0.48],
            [13 * wScale, SAGE, 0.78],
            [7.2 * wScale, GOLD, 0.92],
            [3.2 * fade, '#FFFFFF', 0.98],
          ]) {
            beamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(tip.x, tip.y).stroke({
              width: w,
              color: hexToInt(hex),
              alpha: fade * a,
              cap: 'round',
            });
          }

          const edgeOff = 16.5 * wScale;
          for (const side of [-1, 1]) {
            const ox = nx * edgeOff * side;
            const oy = ny * edgeOff * side;
            beamG.moveTo(muzzlePt.x + ox, muzzlePt.y + oy).lineTo(tip.x + ox, tip.y + oy).stroke({
              width: 3.2 * fade,
              color: hexToInt(side > 0 ? BLUSH : EMERALD),
              alpha: fade * 0.36,
              cap: 'round',
            });
            beamG.moveTo(muzzlePt.x + ox, muzzlePt.y + oy).lineTo(tip.x + ox, tip.y + oy).stroke({
              width: 1.15 * fade,
              color: hexToInt(PEARL),
              alpha: fade * 0.88,
              cap: 'round',
            });
          }

          const cycles = Math.max(2.2, curLen / 72);
          const amp = 18.5 * (0.58 + fade * 0.42);
          const phase = -bt * 0.036;
          const helixBlush = sampleSineWavePath(muzzlePt, tip, cycles, amp, phase, 32);
          const helixGold = sampleSineWavePath(muzzlePt, tip, cycles, amp * 0.92, phase + Math.PI, 32);

          drawStrokePath(beamG, helixBlush, { colorHex: BLUSH, width: 5.4 * fade, alpha: fade * 0.34 });
          drawStrokePath(beamG, helixBlush, { colorHex: BLUSH, width: 2.6 * fade, alpha: fade * 0.94 });
          drawStrokePath(beamG, helixBlush, { colorHex: '#FFFFFF', width: 1.0 * fade, alpha: fade * 0.88 });

          drawStrokePath(beamG, helixGold, { colorHex: GOLD, width: 4.4 * fade, alpha: fade * 0.32 });
          drawStrokePath(beamG, helixGold, { colorHex: GOLD, width: 2.1 * fade, alpha: fade * 0.92 });

          const tipSz = (reach < 1 ? 82 : 104) * (0.65 + fade * 0.42);
          tipFlare.position.set(tip.x, tip.y);
          tipFlare.width = tipFlare.height = tipSz;
          tipFlare.rotation = bt * 0.01;
          tipFlare.alpha = Math.min(1, fade * 1.1);
        } else {
          tipFlare.alpha = 0;
        }

        const impT = mt - impactAt;
        if (impT >= 0 && impT <= 520) {
          const ip = impT / 520;
          const iFade = Math.pow(1 - ip, 1.45);
          const rIn = 10 + easeOutCubic(ip) * 24;
          const rOut = 22 + easeOutExpo(ip) * 96;
          for (let k = 0; k < impactRayAngles.length; k++) {
            const a = impactRayAngles[k];
            const mul = k % 2 === 0 ? 1 : 0.72;
            beamG
              .moveTo(p2.x + Math.cos(a) * rIn, p2.y + Math.sin(a) * rIn)
              .lineTo(p2.x + Math.cos(a) * (rOut * mul), p2.y + Math.sin(a) * (rOut * mul));
            beamG.stroke({
              width: Math.max(0.8, (k % 2 === 0 ? 2.4 : 1.4) * iFade),
              color: k % 2 === 0 ? 0xffffff : hexToInt(k % 4 === 1 ? BLUSH : EMERALD),
              alpha: 0.9 * iFade,
              cap: 'round',
            });
          }
        }

        for (const sb of spineBlooms) {
          if (curLen < sb.dist || fade <= 0.01) { sb.node.alpha = 0; continue; }
          if (sb.spawnAt === null) sb.spawnAt = bt;
          const age = bt - sb.spawnAt;
          const pop = age < 110 ? 0.35 + easeOutExpo(age / 110) * 0.9 : 1.25 - Math.min(0.24, ((age - 110) / 260) * 0.24);
          const sz = sb.baseSz * pop * (0.88 + Math.sin(age * 0.022 + sb.phase) * 0.18) * (0.55 + fade * 0.45);
          sb.node.position.set(muzzlePt.x + ux * sb.dist + nx * sb.perp, muzzlePt.y + uy * sb.dist + ny * sb.perp);
          sb.node.width = sb.node.height = sz;
          sb.node.rotation = age * sb.rotSpd + sb.phase;
          sb.node.alpha = Math.min(0.92, fade * 1.0);
        }
      } else {
        tipFlare.alpha = 0;
      }

      for (const st of streamNodes) {
        const lt = mt - st.delay;
        if (lt < 0 || lt > st.dur) { st.node.alpha = 0; continue; }
        const sp = lt / st.dur;
        const off = Math.sin(sp * Math.PI * 3.2 + st.swirlPhase) * st.swirlAmp * Math.sin(sp * Math.PI) + sp * st.driftEnd;
        st.node.position.set(muzzlePt.x + (p2.x - muzzlePt.x) * sp + nx * off, muzzlePt.y + (p2.y - muzzlePt.y) * sp + ny * off);
        st.node.rotation = st.isPetal ? rad + sp * 5.2 + st.swirlPhase : rad;
        st.node.alpha = Math.sin(sp * Math.PI) * 0.94;
      }

      for (const bf of beamButterflies) {
        const lt = mt - bf.delay;
        if (lt < 0 || lt > bf.life) { bf.node.alpha = 0; continue; }
        const p = lt / bf.life;
        const tP = easeOutCubic(Math.min(1, p / 0.58));
        const aP = easeOutCubic(p > 0.58 ? (p - 0.58) / 0.42 : 0);
        const swirl = Math.sin(tP * Math.PI * 2 * bf.swirlCycles + bf.phase) * bf.swirlAmp * (0.45 + Math.sin(tP * Math.PI) * 0.55);
        bf.node.position.set(muzzlePt.x + (p2.x - muzzlePt.x) * tP + nx * swirl + bf.scatterX * aP, muzzlePt.y + (p2.y - muzzlePt.y) * tP + ny * swirl + bf.scatterY * aP);
        bf.node.rotation = rad + Math.PI / 2 + Math.cos(tP * Math.PI * 2 * bf.swirlCycles + bf.phase) * 0.45;
        bf.node.scale.set((0.32 + Math.abs(Math.sin(lt * 0.026 + bf.phase)) * 0.78) * bf.sc, bf.sc);
        bf.node.alpha = p < 0.12 ? p / 0.12 : Math.pow(1 - (p - 0.12) / 0.88, 1.18);
      }

      for (const sb of scatterButterflies) {
        const lt = mt - sb.delay;
        if (lt < 0 || lt > sb.life) { sb.node.alpha = 0; continue; }
        const p = lt / sb.life;
        const e = easeOutCubic(p);
        const flutter = Math.sin(lt * 0.015 + sb.phase) * 8 * (1 - p * 0.35);
        const out = sb.side * (10 + e * sb.outDist) + flutter;
        const along = e * sb.alongDrift;
        const bx = sb.sx + ux * along + nx * out;
        const by = sb.sy + uy * along + ny * out - e * sb.climb;

        const np = Math.min(1, p + 0.03);
        const ne = easeOutCubic(np);
        const nOut = sb.side * (10 + ne * sb.outDist) + flutter;
        const nAlong = ne * sb.alongDrift;
        const nbx = sb.sx + ux * nAlong + nx * nOut;
        const nby = sb.sy + uy * nAlong + ny * nOut - ne * sb.climb;

        sb.node.position.set(bx, by);
        sb.node.rotation = Math.atan2(nby - by, nbx - bx) + Math.PI / 2;

        const grow = 0.4 + easeOutExpo(Math.min(1, p / 0.2)) * 0.7;
        const flap = 0.32 + Math.abs(Math.sin(lt * sb.flapRate + sb.phase)) * 0.74;
        sb.node.width = sb.baseW * grow * flap;
        sb.node.height = sb.baseH * grow;
        sb.node.alpha = p < 0.12 ? p / 0.12 : Math.pow(1 - (p - 0.12) / 0.88, 1.15);
      }
    });

    addOrbitButterflies(fx, p2.x, p2.y, 4, { rStart: 16, rGrow: 70, climbMin: 56, climbMax: 96, delayBase: impactAt, delayStep: 48, lifeMin: 1320, lifeMax: 1420 });
    fx.addGlowBurst(muzzlePt.x, muzzlePt.y, EMERALD, 24, 152, fireAt, 520, 0.9);
    fx.addGlowBurst(p2.x, p2.y, PEARL, 34, 198, impactAt, 580, 0.92);
    fx.addGlowBurst(p2.x, p2.y, BLUSH, 26, 178, impactAt + 30, 660, 0.8);
    fx.addShockwave(muzzlePt.x, muzzlePt.y, GOLD, 10, 74, fireAt, 480, 0.9);
    addWaveStack(fx, p2.x, p2.y, [[EMERALD, 14, 104, impactAt, 700, 0.92], [BLUSH, 12, 88, impactAt + 55, 680, 0.86], [GOLD, 10, 74, impactAt + 110, 640, 0.84]]);
    fx.addBloom(createPixiFlower(p2.x, p2.y, BLUSH, PEARL, 1.55, 6), impactAt, 1.25, 1.15);
    fx.addBloom(createPixiFlower(p2.x, p2.y, EMERALD, GOLD, 1.18, 6), impactAt + 35, 1.2, -1.35);
    fx.addBloom(createPixiFlower(p2.x, p2.y, AMETHYST, '#FFFFFF', 0.88, 5), impactAt + 70, 1.15, 1.55);
    fx.spawnParticles(p2.x, p2.y, 48, SPRING_PALETTE, { kind: 'petal', delayBase: impactAt - 10, speedMin: 75, speedMax: 275, upDraft: 42, lifeMin: 720, lifeMax: 1450, sizeMin: 15, sizeMax: 28 });
    fx.spawnParticles(p2.x, p2.y, 24, [GOLD, SAGE, BLUSH, PEARL], { kind: 'star', delayBase: impactAt, speedMin: 60, speedMax: 230, sizeMin: 13, sizeMax: 24 });
  },

  // ==================== 3. เถาวัลย์พันธนาการ (Vine Ensnarement) ====================
  vine_ensnarement(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2240);
    const wrapLockAt = 520;
    const rimRadius = areaR * 0.96;

    addGroveBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.42, { dur: 2120, peak: 0.74, rotSpeed: 0.14 });
    const areaRing = new Sprite(getSylvanMandalaTexture('emerald'));
    areaRing.anchor.set(0.5);
    areaRing.position.set(fxCenter.x, fxCenter.y);
    areaRing.width = areaRing.height = areaR * 1.94;
    areaRing.blendMode = 'add';
    fx.addSpinner(areaRing, 0.24, 1, 2080);
    addWaveStack(fx, fxCenter.x, fxCenter.y, [[EMERALD, 16, areaR * 1.08, 40, 720, 0.76], [BLUSH, 14, areaR * 1.12, wrapLockAt, 760, 0.72]]);

    const vineGlowG = new Graphics();
    vineGlowG.blendMode = 'add';
    const vineG = new Graphics();
    const flowerLayer = new Container();
    fx.addChild(vineGlowG, vineG, flowerLayer);

    const sampleRimPoint = (v, u, mt) => {
      const a = v.startAng + v.sweepSpan * u;
      const sway = Math.sin(mt * 0.0045 + u * Math.PI * 4 + v.phase) * 2.4;
      const wave = Math.sin(u * Math.PI * 5 + v.phase) * 8.5 * Math.sin(u * Math.PI);
      const curl = u > 0.85 ? Math.pow((u - 0.85) / 0.15, 1.7) * 14 * v.curlDir : 0;
      const r = rimRadius + wave + sway + curl;
      return { x: fxCenter.x + Math.cos(a) * r, y: fxCenter.y + Math.sin(a) * r };
    };

    const rimVines = [
      { startAng: -Math.PI * 0.5, sweepSpan: Math.PI * 1.24, phase: 0, curlDir: 1, startMs: 30, growDur: 490, vineHex: '#6EE7B7', glowHex: EMERALD, leafHex: '#A7F3D0', maxWidth: 8.8 },
      { startAng: Math.PI * 0.5, sweepSpan: Math.PI * 1.24, phase: Math.PI, curlDir: -1, startMs: 65, growDur: 490, vineHex: '#86EFAC', glowHex: SAGE, leafHex: '#BFE9DC', maxWidth: 8.2 },
    ];

    const rimBlossoms = [];
    rimVines.forEach((rv, vIdx) => {
      for (let i = 0; i < 12; i++) {
        const u = 0.06 + (i / 11) * 0.88;
        const pal = MEADOW_PALETTES[(i + vIdx * 3) % MEADOW_PALETTES.length];
        const sp = new Sprite(getTranslucentMeadowFlowerTexture(pal.outer, pal.inner, pal.core, pal.kind));
        sp.anchor.set(0.5);
        sp.alpha = 0;
        flowerLayer.addChild(sp);
        const side = i % 2 === 0 ? 1 : -1;
        rimBlossoms.push({ node: sp, vine: rv, u, sideOffset: side * rand(4, 9.5), baseSz: i % 3 === 0 ? rand(23, 29) : rand(15, 22), bloomAt: rv.startMs + u * rv.growDur + 20, rot0: rand(0, Math.PI * 2), rotSpd: side * rand(0.25, 0.5), phase: rand(0, Math.PI * 2) });
      }
    });

    const targetWraps = (hitPoints.length > 0 ? hitPoints : [fxCenter]).map((pt, idx) => {
      const startAt = 90 + idx * 50;
      const lockAt = wrapLockAt + idx * 50;
      const arms = Array.from({ length: 6 }).map((_, k) => {
        const pal = MEADOW_PALETTES[(k + idx * 2) % MEADOW_PALETTES.length];
        const flSp = new Sprite(getTranslucentMeadowFlowerTexture(pal.outer, pal.inner, pal.core, pal.kind));
        flSp.anchor.set(0.5);
        flSp.alpha = 0;
        flowerLayer.addChild(flSp);
        return { baseAng: (k / 6) * Math.PI * 2 + rand(-0.1, 0.1), spreadR: rand(34, 42), curveDir: k % 2 === 0 ? 1 : -1, width: rand(4.8, 6.2), vineHex: k % 2 === 0 ? '#6EE7B7' : '#86EFAC', leafHex: k % 2 === 0 ? '#A7F3D0' : AMETHYST, flowerNode: flSp, flowerSz: rand(16, 24), flowerRot0: rand(0, Math.PI * 2), flowerDelay: lockAt - 40 + k * 28 };
      });
      fx.addShockwave(pt.x, pt.y, EMERALD, 50, 14, lockAt - 20, 440, 0.84);
      fx.addGlowBurst(pt.x, pt.y, AMETHYST, 18, 118, lockAt, 540, 0.78);
      fx.spawnParticles(pt.x, pt.y, 16, SPRING_PALETTE, { kind: 'petal', delayBase: lockAt, speedMin: 30, speedMax: 145, upDraft: 38, sizeMin: 13, sizeMax: 23 });
      return { pt, startAt, lockAt, arms };
    });

    fx.spawnParticles(fxCenter.x, fxCenter.y, 24, SPRING_PALETTE, { kind: 'petal', delayBase: wrapLockAt - 60, speedMin: 24, speedMax: 115, upDraft: 46, spread: rimRadius * 0.78, lifeMin: 820, lifeMax: 1550, sizeMin: 12, sizeMax: 22 });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 18, [GOLD, PEARL, BLUSH, EMERALD], { kind: 'star', delayBase: wrapLockAt, speedMin: 14, speedMax: 68, upDraft: 56, spread: rimRadius * 0.86, lifeMin: 800, lifeMax: 1480, sizeMin: 10, sizeMax: 18 });

    fx.addUpdater((mt) => {
      vineG.clear();
      vineGlowG.clear();
      const masterFade = mt > 2140 ? 0 : mt < 1580 ? 1 : Math.max(0, 1 - (mt - 1580) / 560);
      if (masterFade <= 0.01) {
        flowerLayer.alpha = 0;
        return;
      }
      flowerLayer.alpha = masterFade;
      const sec = mt / 1000;

      for (const rv of rimVines) {
        const lt = mt - rv.startMs;
        if (lt <= 0) continue;
        const prog = easeOutCubic(Math.min(1, lt / rv.growDur));
        const steps = Math.max(6, Math.round(28 * prog));
        const pts = Array.from({ length: steps + 1 }, (_, i) => sampleRimPoint(rv, (i / steps) * prog, mt));
        drawStrokePath(vineGlowG, pts, { colorHex: rv.glowHex, width: rv.maxWidth * 1.4, alpha: 0.24 * masterFade });
        drawTaperedVine(vineG, pts, { maxWidth: rv.maxWidth, vineHex: rv.vineHex, glowHex: rv.glowHex, coreHex: PEARL, leafHex: rv.leafHex, alpha: masterFade, leafEvery: 3, leafScale: 0.96, withTendrils: true });
      }

      for (const rb of rimBlossoms) {
        const lt = mt - rb.bloomAt;
        if (lt <= 0) { rb.node.alpha = 0; continue; }
        const p = Math.min(1, lt / 280);
        const basePt = sampleRimPoint(rb.vine, rb.u, mt);
        const a = Math.atan2(basePt.y - fxCenter.y, basePt.x - fxCenter.x);
        const sz = Math.max(1, rb.baseSz * popOvershoot(p) * (1 + Math.sin(sec * 3.8 + rb.phase) * 0.06));
        rb.node.position.set(basePt.x + Math.cos(a) * rb.sideOffset, basePt.y + Math.sin(a) * rb.sideOffset);
        rb.node.width = rb.node.height = sz;
        rb.node.rotation = rb.rot0 + (lt / 1000) * rb.rotSpd;
        rb.node.alpha = Math.min(1, p * 1.8) * 0.95;
      }

      for (const tw of targetWraps) {
        const lt = mt - tw.startAt;
        if (lt < 0) continue;
        const spreadP = easeOutCubic(Math.min(1, lt / 220));
        const wrapP = easeInOutCubic(Math.min(1, Math.max(0, (lt - 180) / 280)));
        const flash = mt >= tw.lockAt && mt < tw.lockAt + 220 ? Math.sin(((mt - tw.lockAt) / 220) * Math.PI) : 0;

        for (const arm of tw.arms) {
          const a = arm.baseAng + wrapP * 0.3 * arm.curveDir;
          const rOut = arm.spreadR * spreadP;
          const sx = tw.pt.x + Math.cos(a) * 6;
          const sy = tw.pt.y + Math.sin(a) * 6;
          const outX = tw.pt.x + Math.cos(a) * rOut;
          const outY = tw.pt.y + Math.sin(a) * rOut;
          const claspR = 12 + (1 - wrapP) * (rOut - 12);
          const claspA = a + wrapP * 0.65 * arm.curveDir;
          const endX = outX + (tw.pt.x + Math.cos(claspA) * claspR - outX) * wrapP;
          const endY = outY + (tw.pt.y + Math.sin(claspA) * claspR - wrapP * 14 - outY) * wrapP;
          const ctrlR = rOut * (1.08 + wrapP * 0.14);
          const ctrlA = a + wrapP * 0.25 * arm.curveDir;
          const cx = tw.pt.x + Math.cos(ctrlA) * ctrlR;
          const cy = tw.pt.y + Math.sin(ctrlA) * ctrlR - wrapP * 6;

          const armPts = Array.from({ length: 10 }, (_, s) => {
            const u = s / 9;
            const inv = 1 - u;
            return { x: inv * inv * sx + 2 * inv * u * cx + u * u * endX, y: inv * inv * sy + 2 * inv * u * cy + u * u * endY };
          });
          drawTaperedVine(vineG, armPts, { maxWidth: arm.width + flash * 1.4, vineHex: arm.vineHex, glowHex: SAGE, coreHex: GOLD, leafHex: arm.leafHex, alpha: masterFade, leafEvery: 3, leafScale: 0.68, withTendrils: false });

          const flT = mt - arm.flowerDelay;
          if (flT > 0) {
            const fp = Math.min(1, flT / 260);
            const sz = Math.max(1, arm.flowerSz * popOvershoot(fp));
            arm.flowerNode.position.set(armPts[5].x, armPts[5].y);
            arm.flowerNode.width = arm.flowerNode.height = sz;
            arm.flowerNode.rotation = arm.flowerRot0 + (flT / 1000) * 0.4 * arm.curveDir;
            arm.flowerNode.alpha = Math.min(1, fp * 1.8) * 0.94;
          } else {
            arm.flowerNode.alpha = 0;
          }
        }
      }
    });
  },

  // ==================== 4. ปราการพฤกษา (Sylvan Shield) ====================
  sylvan_shield(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2320);
    const lockAt = 420;
    const domeR = areaR * 0.94;

    addGroveBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.5, { dur: 2180, peak: 0.8, variant: 'blossom' });
    const mandala = new Sprite(getSylvanMandalaTexture('blossom'));
    mandala.anchor.set(0.5);
    mandala.position.set(fxCenter.x, fxCenter.y);
    mandala.width = mandala.height = areaR * 1.88;
    mandala.blendMode = 'add';
    fx.addSpinner(mandala, 0.44, 1, 2120);

    const domeGlow = new Sprite(getGlowTexture(EMERALD));
    domeGlow.anchor.set(0.5);
    domeGlow.position.set(fxCenter.x, fxCenter.y);
    domeGlow.width = domeGlow.height = domeR * 2.35;
    domeGlow.alpha = 0;
    domeGlow.blendMode = 'add';

    const weaveG = new Graphics();
    weaveG.position.set(fxCenter.x, fxCenter.y);
    weaveG.blendMode = 'add';
    fx.addChild(domeGlow, weaveG);

    const orbitingPetals = Array.from({ length: 16 }).map((_, i) => {
      const sp = new Sprite(getPetalTexture(SPRING_PALETTE[i % SPRING_PALETTE.length], PEARL));
      sp.anchor.set(0.5);
      const sz = rand(18, 27);
      sp.width = sz * 1.32;
      sp.height = sz * 0.78;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      const outer = i < 9;
      return { node: sp, ang0: (i / (outer ? 9 : 7)) * Math.PI * 2, rMult: outer ? rand(0.92, 1.06) : rand(0.62, 0.78), speed: outer ? 0.92 : -1.25, bobAmp: rand(4, 9), phase: rand(0, Math.PI * 2) };
    });

    fx.addUpdater((mt) => {
      weaveG.clear();
      if (mt > 2140) { domeGlow.alpha = 0; for (const op of orbitingPetals) op.node.alpha = 0; return; }
      const fade = mt < 1580 ? 1 : Math.max(0, 1 - (mt - 1580) / 560);
      const flash = mt >= lockAt && mt < lockAt + 240 ? Math.sin(((mt - lockAt) / 240) * Math.PI) : 0;
      const openP = easeOutCubic(Math.min(1, mt / lockAt));
      const rCur = domeR * (0.38 + openP * 0.62);
      const sec = mt / 1000;

      weaveG.rotation = sec * 0.28;
      domeGlow.alpha = (0.14 + openP * 0.2 + flash * 0.2) * fade;
      weaveG.circle(0, 0, rCur).fill({ color: hexToInt(EMERALD), alpha: (0.07 + flash * 0.08) * fade });
      weaveG.circle(0, 0, rCur).stroke({ width: 2.2 + flash * 1.4, color: hexToInt(SAGE), alpha: 0.88 * fade });
      weaveG.circle(0, 0, rCur * 0.84).stroke({ width: 1.25, color: hexToInt(GOLD), alpha: 0.74 * openP * fade });
      weaveG.circle(0, 0, rCur * 0.66).stroke({ width: 1.0, color: hexToInt(BLUSH), alpha: 0.54 * openP * fade });

      for (let i = 0; i < 6; i++) {
        if (mt < i * 48) continue;
        const sp = easeOutCubic(Math.min(1, (mt - i * 48) / 180));
        const a0 = (i / 6) * Math.PI * 2;
        const a1 = ((i + 2) / 6) * Math.PI * 2;
        const aMid = (a0 + a1) / 2;
        const p0x = Math.cos(a0) * rCur;
        const p0y = Math.sin(a0) * rCur;
        weaveG.moveTo(p0x, p0y).quadraticCurveTo(Math.cos(aMid) * rCur * 0.26 * sp + p0x * (1 - sp), Math.sin(aMid) * rCur * 0.26 * sp + p0y * (1 - sp), p0x + (Math.cos(a1) * rCur - p0x) * sp, p0y + (Math.sin(a1) * rCur - p0y) * sp);
        weaveG.stroke({ width: 1.8 + flash, color: hexToInt(i % 3 === 0 ? EMERALD : i % 3 === 1 ? GOLD : BLUSH), alpha: 0.78 * fade, cap: 'round' });
      }

      for (const op of orbitingPetals) {
        const a = op.ang0 + sec * op.speed;
        const r = rCur * op.rMult + Math.sin(sec * 3.4 + op.phase) * op.bobAmp;
        op.node.position.set(fxCenter.x + Math.cos(a) * r, fxCenter.y + Math.sin(a) * r);
        op.node.rotation = a + Math.PI * 0.5 + Math.sin(sec * 4 + op.phase) * 0.35;
        op.node.alpha = Math.min(1, openP * 1.25) * 0.9 * fade;
      }
    });

    addOrbitButterflies(fx, fxCenter.x, fxCenter.y, 8, { rStart: (i) => domeR * (i % 2 === 0 ? 0.88 : 0.6), rGrow: 18, climbMin: 24, climbMax: 58, delayBase: 70, delayStep: 52, lifeMin: 1960, lifeMax: 2060 });

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      fx.addBloom(createPixiFlower(fxCenter.x + Math.cos(a) * domeR * 0.92, fxCenter.y + Math.sin(a) * domeR * 0.92, SPRING_PALETTE[i % SPRING_PALETTE.length], PEARL, 1.08, 6), lockAt - 40 + i * 32, 1.16, i % 2 === 0 ? 0.55 : -0.55, 1620);
    }

    addWaveStack(fx, fxCenter.x, fxCenter.y, [[EMERALD, 16, domeR * 1.14, lockAt, 880, 0.9], [BLUSH, 12, domeR * 1.04, lockAt + 95, 820, 0.86], [GOLD, 10, domeR * 1.18, lockAt + 185, 780, 0.82]]);
    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, BLUSH, GOLD, 1.85, 6), 120, 1.2, 0.58, 1780);
    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, SAGE, '#FFFFFF', 1.28, 6), lockAt, 1.16, -0.78, 1620);

    for (const pt of hitPoints) {
      const allyCage = new Sprite(getSylvanMandalaTexture('blossom'));
      allyCage.anchor.set(0.5);
      allyCage.position.set(pt.x, pt.y);
      allyCage.width = allyCage.height = 88;
      allyCage.blendMode = 'add';
      allyCage.visible = false;
      fx.addSpinner(allyCage, -0.9, 1, 1940);
      fx.addUpdater((mt) => { if (mt >= lockAt) allyCage.visible = true; });
      fx.addGlowBurst(pt.x, pt.y, BLUSH, 24, 122, lockAt, 680, 0.84);
      fx.addShockwave(pt.x, pt.y, GOLD, 10, 58, lockAt, 680, 0.88);
    }

    fx.spawnParticles(fxCenter.x, fxCenter.y, 40, SPRING_PALETTE, { kind: 'petal', delayBase: lockAt - 60, speedMin: 28, speedMax: 155, upDraft: 62, spread: areaR * 0.58, lifeMin: 880, lifeMax: 1680, sizeMin: 15, sizeMax: 28 });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 26, SPRING_PALETTE, { kind: 'star', delayBase: lockAt, speedMin: 36, speedMax: 160, upDraft: 54, spread: areaR * 0.52, sizeMin: 12, sizeMax: 24 });
  },

  // ==================== 5. บุปผาการุณย์ (Blossom of Benevolence) ====================
  blossom_of_benevolence(fx, { fxCenter, areaR, ts }) {
    fx.setDuration(2420);
    addGroveBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.55, { dur: 2280, peak: 0.82, variant: 'blossom', rotSpeed: 0.2 });

    const mandala = new Sprite(getSylvanMandalaTexture('blossom'));
    mandala.anchor.set(0.5);
    mandala.position.set(fxCenter.x, fxCenter.y);
    mandala.width = mandala.height = areaR * 2.02;
    mandala.blendMode = 'add';
    fx.addSpinner(mandala, 0.38, 1, 2220);

    fx.addPillar(fxCenter.x, fxCenter.y + 20, BLUSH, 64, 245, 80, 960);
    fx.addPillar(fxCenter.x, fxCenter.y + 20, GOLD, 34, 245, 180, 880);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, BLUSH, 48, areaR * 2.25, 80, 1180, 0.66);
    addWaveStack(fx, fxCenter.x, fxCenter.y, [[BLUSH, 16, areaR * 1.12, 120, 1120, 0.9], [GOLD, 14, areaR * 1.02, 300, 1080, 0.86], [EMERALD, 12, areaR * 1.18, 460, 1040, 0.82]]);
    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, BLUSH, PEARL, 1.92, 6), 60, 1.24, 0.42, 1980);
    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, GOLD, '#FFFFFF', 1.24, 6), 200, 1.18, -0.58, 1780);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rand(-0.18, 0.18);
      const d = rand(ts * 0.5, areaR * 0.92);
      fx.addBloom(createPixiFlower(fxCenter.x + Math.cos(a) * d, fxCenter.y + Math.sin(a) * d, SPRING_PALETTE[i % SPRING_PALETTE.length], PEARL, rand(1.0, 1.56), i % 2 === 0 ? 5 : 6), 90 + i * 52, 1.2, rand(-0.75, 0.75), 1780);
    }

    addOrbitButterflies(fx, fxCenter.x, fxCenter.y, 10, { rStart: areaR * 0.36, rGrow: areaR * 0.52, climbMin: 64, climbMax: 118, delayBase: 90, delayStep: 58, lifeMin: 1920, lifeMax: 2040 });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 44, SPRING_PALETTE, { kind: 'petal', delayBase: 120, speedMin: 34, speedMax: 165, upDraft: 54, spread: areaR * 0.52, lifeMin: 950, lifeMax: 1800, sizeMin: 16, sizeMax: 30 });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 32, [GOLD, BLUSH, EMERALD, AMETHYST, PEARL], { kind: 'star', delayBase: 140, speedMin: 18, speedMax: 78, upDraft: 84, spread: areaR * 0.72, lifeMin: 950, lifeMax: 1750, sizeMin: 14, sizeMax: 28 });
  },

  // ==================== 6. BURST: วงแหวน 3 ชั้น -> กลีบดอกไม้ใหญ่ 3 ชั้น + กลีบดอกไม้ 36 กลีบลอยวนรอบๆ -> หุบระเบิดแสง -> ทุ่งดอกไม้กระเพื่อมน้ำ ====================
  wrath_of_the_ancient_tree(fx, { fxCenter, areaR }) {
    fx.setDuration(4000);
    const closeStart = 1190;
    const closeDur = 270;
    const climaxAt = 1480;
    const meadowStart = 1580;
    const meadowMaxR = areaR * 1.15;

    addGroveBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.8, { dur: 3900, peak: 0.74, variant: 'amethyst', rotSpeed: 0.11 });

    const magicCircles = [
      { kind: 'inner', startMs: 0, openDur: 220, diameter: areaR * 1.24, rotSpeed: 0.85, peakAlpha: 0.86 },
      { kind: 'mid', startMs: 80, openDur: 240, diameter: areaR * 1.88, rotSpeed: -0.56, peakAlpha: 0.84 },
      { kind: 'outer', startMs: 160, openDur: 260, diameter: areaR * 2.42, rotSpeed: 0.34, peakAlpha: 0.88 },
    ].map((spec) => {
      const sp = new Sprite(getGrandMagicCircleTexture(spec.kind));
      sp.anchor.set(0.5);
      sp.position.set(fxCenter.x, fxCenter.y);
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return { ...spec, node: sp };
    });

    const rimSmallFlowers = Array.from({ length: 14 }).map((_, i) => {
      const pal = MEADOW_PALETTES[i % MEADOW_PALETTES.length];
      const sp = new Sprite(getTranslucentMeadowFlowerTexture(pal.outer, pal.inner, pal.core, pal.kind));
      sp.anchor.set(0.5);
      sp.alpha = 0;
      sp.blendMode = 'normal';
      fx.addChild(sp);
      return {
        node: sp,
        ang0: (i / 14) * Math.PI * 2,
        rMult: i % 2 === 0 ? 1.09 : 0.99,
        baseSz: i % 2 === 0 ? rand(24, 32) : rand(16, 23),
        delay: 180 + i * 24,
        rot0: rand(0, Math.PI * 2),
        rotSpd: (i % 2 === 0 ? 1 : -1) * rand(0.35, 0.7),
        phase: rand(0, Math.PI * 2),
      };
    });

    const rimOrbitButterflies = Array.from({ length: 6 }).map((_, i) => {
      const pal = MULTICOLOR_BUTTERFLIES[i % MULTICOLOR_BUTTERFLIES.length];
      const sp = new Sprite(getCrispButterflyTexture(pal.outer, pal.inner, pal.rim));
      sp.anchor.set(0.5);
      sp.alpha = 0;
      sp.blendMode = 'normal';
      fx.addChild(sp);
      const baseW = rand(24, 34);
      return {
        node: sp,
        baseW,
        baseH: baseW * 0.88,
        ang0: (i / 6) * Math.PI * 2,
        rBase: areaR * rand(0.96, 1.14),
        speed: (i % 2 === 0 ? 1 : -1) * rand(0.65, 1.05),
        wobbleAmp: rand(8, 16),
        delay: 160 + i * 45,
        phase: rand(0, Math.PI * 2),
        flapRate: rand(0.022, 0.03),
      };
    });

    const ritualMotes = Array.from({ length: 14 }).map((_, i) => {
      const sp = new Sprite(getStarTexture(TREE_PALETTE[i % TREE_PALETTE.length]));
      sp.anchor.set(0.5);
      sp.width = sp.height = rand(14, 24);
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return { node: sp, ang0: (i / 14) * Math.PI * 2, r0: rand(areaR * 0.82, areaR * 1.24) };
    });

    fx.addShockwave(fxCenter.x, fxCenter.y, GOLD, 16, areaR * 1.12, 260, 500, 0.62);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, AMETHYST, 28, areaR * 1.48, 280, 460, 0.46);

    const waterRippleG = new Graphics();
    waterRippleG.blendMode = 'add';
    const meadowContainer = new Container();
    meadowContainer.position.set(fxCenter.x, fxCenter.y);
    fx.addChild(waterRippleG, meadowContainer);

    const meadowFlowers = [];
    const meadowMist = [];
    const totalMeadow = 52;
    for (let i = 0; i < totalMeadow; i++) {
      const dist = Math.min(meadowMaxR, (i === 0 ? 0.02 : Math.sqrt((i + 0.35) / totalMeadow)) * meadowMaxR + rand(-8, 8));
      const ang = i * 2.39996 + rand(-0.18, 0.18);
      const x = Math.cos(ang) * dist;
      const y = Math.sin(ang) * dist;
      const rRoll = Math.random();
      const baseSz = i === 0 ? 58 : rRoll < 0.42 ? rand(17, 26) : rRoll < 0.8 ? rand(28, 42) : rand(44, 58);

      const pal = MEADOW_PALETTES[i % MEADOW_PALETTES.length];
      const sp = new Sprite(getTranslucentMeadowFlowerTexture(pal.outer, pal.inner, pal.core, pal.kind));
      sp.anchor.set(0.5);
      sp.position.set(x, y);
      sp.alpha = 0;
      meadowContainer.addChild(sp);

      const dissolveStart = 2960 + (dist / meadowMaxR) * 340 + rand(-40, 40);
      meadowFlowers.push({
        node: sp, x0: x, y0: y, ux: Math.cos(ang), uy: Math.sin(ang), dist, baseSz,
        delay: meadowStart + (dist / meadowMaxR) * 680 + rand(-22, 22),
        dissolveStart, dissolveDur: rand(420, 620),
        rot0: rand(0, Math.PI * 2), rotSpd: (i % 2 === 0 ? 1 : -1) * rand(0.16, 0.44),
      });

      if (meadowMist.length < 44) {
        const dustSp = new Sprite(i % 3 === 0 ? getStarTexture(pal.inner) : getGlowTexture(pal.outer));
        dustSp.anchor.set(0.5);
        dustSp.alpha = 0;
        dustSp.blendMode = 'add';
        meadowContainer.addChild(dustSp);
        meadowMist.push({ node: dustSp, x0: x + rand(-6, 6), y0: y + rand(-6, 6), baseSz: i % 3 === 0 ? rand(11, 19) : rand(15, 25), startAt: dissolveStart + rand(30, 140), life: rand(520, 780), driftX: rand(-18, 18), riseY: rand(34, 72), phase: rand(0, Math.PI * 2) });
      }
    }

    const blossomRoot = new Container();
    blossomRoot.position.set(fxCenter.x, fxCenter.y);
    fx.addChild(blossomRoot);

    const blossomTiers = [
      { count: 4, startMs: 220, staggerStep: 85, openDur: 260, petalW: areaR * 1.14, petalH: areaR * 1.12, offsetAngle: 0, rotSpeed: 0.14, maxAlpha: 0.9, tex: getRoseTierPetalTexture('outer') },
      { count: 4, startMs: 550, staggerStep: 75, openDur: 240, petalW: areaR * 0.92, petalH: areaR * 0.88, offsetAngle: Math.PI / 4, rotSpeed: -0.18, maxAlpha: 0.9, tex: getRoseTierPetalTexture('mid') },
      { count: 5, startMs: 830, staggerStep: 56, openDur: 210, petalW: areaR * 0.62, petalH: areaR * 0.56, offsetAngle: -Math.PI / 2, rotSpeed: 0.24, maxAlpha: 0.92, tex: getInnerSakuraPetalTexture() },
    ].map((spec) => {
      const group = new Container();
      const petals = Array.from({ length: spec.count }).map((_, i) => {
        const sp = new Sprite(spec.tex);
        sp.anchor.set(0.08, 0.5);
        sp.alpha = 0;
        group.addChild(sp);

        const glint = new Sprite(getStarTexture(PEARL));
        glint.anchor.set(0.5);
        glint.alpha = 0;
        glint.blendMode = 'add';
        group.addChild(glint);

        return {
          node: sp,
          glint,
          baseAng: spec.offsetAngle + (i / spec.count) * Math.PI * 2,
          spawnMs: spec.startMs + i * spec.staggerStep,
        };
      });
      blossomRoot.addChild(group);
      return { ...spec, group, petals };
    });

    const magicHeart = new Sprite(getMagicalBlossomCoreTexture());
    magicHeart.anchor.set(0.5);
    magicHeart.alpha = 0;
    magicHeart.blendMode = 'add';
    blossomRoot.addChild(magicHeart);

    const swirlPetalPalette = [BLUSH, SAKURA, AMETHYST, GOLD, MAGENTA, EMERALD, PEARL];
    const blossomSwirlPetals = Array.from({ length: 36 }).map((_, i) => {
      const hex = swirlPetalPalette[i % swirlPetalPalette.length];
      const sp = new Sprite(getPetalTexture(hex, PEARL));
      sp.anchor.set(0.5);
      const baseSz = rand(14, 26);
      sp.width = baseSz * 1.38;
      sp.height = baseSz * 0.78;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);

      const isOuterBand = i % 2 === 0;
      return {
        node: sp,
        baseW: baseSz * 1.38,
        baseH: baseSz * 0.78,
        ang0: (i / 36) * Math.PI * 2 + rand(-0.18, 0.18),
        rBase: areaR * (isOuterBand ? rand(0.94, 1.34) : rand(0.58, 0.92)),
        orbitRatio: rand(0.72, 0.96),
        tilt: rand(-0.34, 0.34),
        orbitSpeed: (isOuterBand ? 1 : -1) * rand(1.15, 2.05),
        bobAmp: rand(6, 15),
        delay: 180 + (i % 18) * 34,
        phase: rand(0, Math.PI * 2),
        flutterRate: rand(0.007, 0.014),
        burstOut: areaR * rand(0.85, 1.48),
      };
    });

    const energyFxG = new Graphics();
    energyFxG.blendMode = 'add';
    fx.addChild(energyFxG);

    const rimFlares = Array.from({ length: 6 }).map((_, i) => {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const sp = new Sprite(getBloomFlareTexture(TREE_PALETTE[i % TREE_PALETTE.length], PEARL));
      sp.anchor.set(0.5);
      sp.position.set(fxCenter.x + Math.cos(a) * areaR * 1.06, fxCenter.y + Math.sin(a) * areaR * 1.06);
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return { node: sp, baseSz: 84, delay: climaxAt + i * 35, phase: rand(0, Math.PI * 2) };
    });

    addOrbitButterflies(fx, fxCenter.x, fxCenter.y, 18, {
      rStart: 12, rGrow: areaR * 1.38, climbMin: 78, climbMax: 175,
      delayBase: climaxAt - 40, delayStep: 42, lifeMin: 1620, lifeMax: 2150,
      crisp: true, sizeMin: 28, sizeMax: 46, speedMin: 0.75, speedMax: 1.45,
    });

    const waterWaves = [
      { delay: meadowStart, dur: 980, hex: CYAN, width: 4.0, peak: 0.66 },
      { delay: meadowStart + 220, dur: 980, hex: EMERALD, width: 3.2, peak: 0.6 },
      { delay: meadowStart + 460, dur: 960, hex: GOLD, width: 2.4, peak: 0.54 },
    ];

    fx.addUpdater((mt) => {
      energyFxG.clear();
      waterRippleG.clear();
      const sec = mt / 1000;

      const circlesFade = mt < 3320 ? 1 : Math.max(0, 1 - (mt - 3320) / 620);
      const ringBoost = mt >= climaxAt && mt < climaxAt + 340 ? 1 + Math.sin(((mt - climaxAt) / 340) * Math.PI) * 0.1 : 1;
      const meadowDim = mt < meadowStart ? 1 : 1 - Math.min(0.48, ((mt - meadowStart) / 600) * 0.48);

      for (const mc of magicCircles) {
        const lt = mt - mc.startMs;
        if (lt <= 0 || circlesFade <= 0.01) { mc.node.alpha = 0; continue; }
        const openP = easeOutExpo(Math.min(1, lt / mc.openDur));
        mc.node.width = mc.node.height = mc.diameter * (0.14 + openP * 0.86) * ringBoost;
        mc.node.rotation = (lt / 1000) * mc.rotSpeed;
        mc.node.alpha = Math.min(1, openP * 1.6) * mc.peakAlpha * meadowDim * circlesFade;
      }

      for (const rf of rimSmallFlowers) {
        const lt = mt - rf.delay;
        if (lt <= 0 || circlesFade <= 0.01) { rf.node.alpha = 0; continue; }
        const p = Math.min(1, lt / 280);
        const a = rf.ang0 + sec * 0.24;
        const r = areaR * rf.rMult * ringBoost;
        const tw = 0.8 + (Math.sin(mt * 0.006 + rf.phase) + 1) * 0.18;
        const sz = Math.max(1, rf.baseSz * popOvershoot(p) * tw);
        rf.node.position.set(fxCenter.x + Math.cos(a) * r, fxCenter.y + Math.sin(a) * r);
        rf.node.width = rf.node.height = sz;
        rf.node.rotation = rf.rot0 + sec * rf.rotSpd;
        rf.node.alpha = Math.min(1, p * 1.8) * 0.92 * circlesFade;
      }

      for (const rb of rimOrbitButterflies) {
        const lt = mt - rb.delay;
        if (lt <= 0 || circlesFade <= 0.01) { rb.node.alpha = 0; continue; }
        const enterP = Math.min(1, lt / 240);
        const a = rb.ang0 + sec * rb.speed;
        const r = rb.rBase * ringBoost + Math.sin(sec * 2.6 + rb.phase) * rb.wobbleAmp;
        const bx = fxCenter.x + Math.cos(a) * r;
        const by = fxCenter.y + Math.sin(a) * r;

        const aNext = a + 0.05 * Math.sign(rb.speed);
        const rNext = rb.rBase * ringBoost + Math.sin((sec + 0.05) * 2.6 + rb.phase) * rb.wobbleAmp;
        const nbx = fxCenter.x + Math.cos(aNext) * rNext;
        const nby = fxCenter.y + Math.sin(aNext) * rNext;

        const flap = 0.34 + Math.abs(Math.sin(mt * rb.flapRate + rb.phase)) * 0.72;
        const sc = 0.55 + easeOutExpo(enterP) * 0.45;
        rb.node.position.set(bx, by);
        rb.node.rotation = Math.atan2(nby - by, nbx - bx) + Math.PI / 2;
        rb.node.width = rb.baseW * sc * flap;
        rb.node.height = rb.baseH * sc;
        rb.node.alpha = enterP * 0.94 * circlesFade;
      }

      for (const rm of ritualMotes) {
        if (mt >= 420) { rm.node.alpha = 0; continue; }
        const p = mt / 420;
        const dist = rm.r0 * (1 - Math.pow(p, 1.35));
        const a = rm.ang0 + p * 4.4;
        rm.node.position.set(fxCenter.x + Math.cos(a) * dist, fxCenter.y + Math.sin(a) * dist);
        rm.node.rotation = mt * 0.012;
        rm.node.alpha = Math.sin(p * Math.PI) * 0.92;
      }

      const closeP = mt < closeStart ? 0 : mt < climaxAt ? easeInOutCubic(Math.min(1, (mt - closeStart) / closeDur)) : 1;
      const burstP = mt < climaxAt ? 0 : Math.min(1, (mt - climaxAt) / 190);
      const blossomAlpha = mt < climaxAt ? 1 : Math.pow(1 - burstP, 1.3);

      const swirlBurstDur = 520;
      for (const sp of blossomSwirlPetals) {
        const lt = mt - sp.delay;
        if (lt <= 0 || mt > climaxAt + swirlBurstDur) {
          sp.node.alpha = 0;
          continue;
        }
        const enterP = easeOutCubic(Math.min(1, lt / 240));
        const afterClimax = mt >= climaxAt ? (mt - climaxAt) / swirlBurstDur : 0;

        const ang =
          sp.ang0 +
          (lt / 1000) * sp.orbitSpeed +
          closeP * Math.sign(sp.orbitSpeed) * 1.45 +
          afterClimax * Math.sign(sp.orbitSpeed) * 0.95;

        const baseRadius =
          sp.rBase * (0.68 + enterP * 0.32) +
          Math.sin(sec * 3.2 + sp.phase) * sp.bobAmp;
        const rCur =
          mt < climaxAt
            ? baseRadius * (1 - closeP * 0.68)
            : baseRadius * 0.32 + easeOutExpo(afterClimax) * sp.burstOut;

        const lx = Math.cos(ang) * rCur;
        const ly = Math.sin(ang) * rCur * sp.orbitRatio;
        const cosT = Math.cos(sp.tilt);
        const sinT = Math.sin(sp.tilt);

        sp.node.position.set(
          fxCenter.x + lx * cosT - ly * sinT,
          fxCenter.y + lx * sinT + ly * cosT
        );

        const flutter = 0.68 + Math.abs(Math.sin(mt * sp.flutterRate + sp.phase)) * 0.42;
        const sc = (0.55 + enterP * 0.45) * (1 - afterClimax * 0.3);
        sp.node.width = Math.max(1, sp.baseW * sc);
        sp.node.height = Math.max(1, sp.baseH * sc * flutter);
        sp.node.rotation = ang + Math.PI * 0.5 + Math.sin(mt * sp.flutterRate + sp.phase) * 0.55;

        const fadeOut = afterClimax > 0 ? Math.pow(1 - afterClimax, 1.35) : 1;
        sp.node.alpha = enterP * 0.92 * fadeOut;
      }

      if (blossomAlpha > 0.01) {
        const lenMult = mt < climaxAt ? 1 - closeP * 0.62 : 0.38 + easeOutExpo(burstP) * 1.12;
        const widMult = mt < climaxAt ? 1 - closeP * 0.5 : 0.5 + easeOutExpo(burstP) * 0.65;
        blossomRoot.visible = true;

        for (const tier of blossomTiers) {
          tier.group.rotation = sec * tier.rotSpeed + closeP * tier.rotSpeed * 2.4;
          for (const p of tier.petals) {
            const lt = mt - p.spawnMs;
            if (lt <= 0) {
              p.node.alpha = 0;
              p.glint.alpha = 0;
              continue;
            }
            const openP = Math.min(1, lt / tier.openDur);
            const popL = popOvershoot(openP, 1.08);
            const openW = 0.12 + easeInOutCubic(openP) * 0.88;
            const curAng = p.baseAng + (1 - easeOutExpo(openP)) * 0.32 + closeP * 0.44 - burstP * 0.55;

            p.node.width = Math.max(1, tier.petalW * popL * lenMult);
            p.node.height = Math.max(1, tier.petalH * openW * widMult);
            p.node.rotation = curAng;
            p.node.alpha = Math.min(1, openP * 2.2) * tier.maxAlpha * blossomAlpha;

            if (lt < 180) {
              const gp = lt / 180;
              const gDist = tier.petalW * (0.32 + easeOutExpo(gp) * 0.46) * lenMult;
              const gSz = 16 + Math.sin(gp * Math.PI) * 28;
              p.glint.position.set(Math.cos(curAng) * gDist, Math.sin(curAng) * gDist);
              p.glint.width = p.glint.height = gSz;
              p.glint.rotation = gp * 2.2;
              p.glint.alpha = Math.sin(gp * Math.PI) * 0.92 * blossomAlpha;
            } else {
              p.glint.alpha = 0;
            }
          }
        }

        if (mt >= 860) {
          const hp = easeOutExpo(Math.min(1, (mt - 860) / 340));
          const sz = areaR * (0.18 + hp * 0.34) * (1 + closeP * 0.55 + Math.sin(mt * 0.04) * closeP * 0.12) * (1 + burstP * 1.4);
          magicHeart.width = magicHeart.height = sz;
          magicHeart.rotation = sec * 0.6 + closeP * 2.5;
          magicHeart.alpha = Math.min(1, hp * 1.4) * blossomAlpha;
        }
      } else {
        blossomRoot.visible = false;
      }

      if (mt >= closeStart && mt < climaxAt) {
        const rIn = Math.max(12, areaR * (1.12 - closeP * 0.92));
        energyFxG.circle(fxCenter.x, fxCenter.y, rIn).stroke({ width: 2.4 + closeP * 4.2, color: hexToInt(BLUSH), alpha: Math.sin(closeP * Math.PI) * 0.85 });
        energyFxG.circle(fxCenter.x, fxCenter.y, rIn * 0.72).stroke({ width: 2 + closeP * 3.2, color: hexToInt(GOLD), alpha: closeP * 0.9 });
        energyFxG.circle(fxCenter.x, fxCenter.y, 10 + closeP * 24).fill({ color: 0xfffdf7, alpha: Math.pow(closeP, 1.6) * 0.86 });
      } else if (mt >= climaxAt && mt < climaxAt + 640) {
        const bp = (mt - climaxAt) / 640;
        const rayLen = areaR * (0.28 + easeOutExpo(bp) * 1.24);
        const rayFade = bp < 0.12 ? bp / 0.12 : Math.pow(1 - (bp - 0.12) / 0.88, 1.45);
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2 + bp * 0.3;
          const lm = i % 2 === 0 ? 1 : 0.72;
          energyFxG.moveTo(fxCenter.x, fxCenter.y).lineTo(fxCenter.x + Math.cos(a) * rayLen * lm, fxCenter.y + Math.sin(a) * rayLen * lm);
          energyFxG.stroke({ width: (i % 2 === 0 ? 8.5 : 4.4) * rayFade, color: hexToInt(TREE_PALETTE[i % TREE_PALETTE.length]), alpha: 0.68 * rayFade, cap: 'round' });
        }
      }

      for (const rf of rimFlares) {
        const lt = mt - rf.delay;
        if (lt < 0 || lt > 940) { rf.node.alpha = 0; continue; }
        const fp = lt / 940;
        const sz = rf.baseSz * (lt < 130 ? 0.25 + easeOutExpo(lt / 130) * 1.05 : 1.3 - ((lt - 130) / 810) * 0.45);
        rf.node.width = rf.node.height = sz;
        rf.node.rotation = lt * 0.004 + rf.phase;
        rf.node.alpha = (fp < 0.14 ? fp / 0.14 : Math.pow(1 - (fp - 0.14) / 0.86, 1.35)) * 0.86;
      }

      for (const ww of waterWaves) {
        const wt = mt - ww.delay;
        if (wt < 0 || wt > ww.dur) continue;
        const wp = wt / ww.dur;
        waterRippleG.circle(fxCenter.x, fxCenter.y, areaR * (0.05 + easeOutCubic(wp) * 1.15)).stroke({
          width: ww.width * (1 - wp * 0.45),
          color: hexToInt(ww.hex),
          alpha: (wp < 0.14 ? wp / 0.14 : Math.pow(1 - (wp - 0.14) / 0.86, 1.25)) * ww.peak,
        });
      }

      const waveElapsed = Math.max(0, mt - meadowStart);
      const waveEnergy = Math.max(0, 1 - waveElapsed / 2250);
      for (const mf of meadowFlowers) {
        const lt = mt - mf.delay;
        const dissT = mt - mf.dissolveStart;
        if (lt <= 0 || dissT >= mf.dissolveDur) { mf.node.alpha = 0; continue; }

        const popP = Math.min(1, lt / 300);
        const ripple = Math.sin(waveElapsed * 0.0095 - (mf.dist / meadowMaxR) * 6.8) * waveEnergy;
        const dissP = dissT > 0 ? easeInOutCubic(dissT / mf.dissolveDur) : 0;
        const sz = Math.max(1, mf.baseSz * popOvershoot(popP, 1.16) * (1 + ripple * 0.18) * (1 - dissP * 0.35));
        mf.node.position.set(mf.x0 + mf.ux * ripple * 5.5, mf.y0 + mf.uy * ripple * 5.5 - dissP * 14);
        mf.node.width = mf.node.height = sz;
        mf.node.rotation = mf.rot0 + (lt / 1000) * mf.rotSpd + ripple * 0.14;
        mf.node.alpha = Math.min(1, popP * 1.8) * 0.88 * (1 - dissP);
      }

      for (const dm of meadowMist) {
        const dt = mt - dm.startAt;
        if (dt < 0 || dt > dm.life) { dm.node.alpha = 0; continue; }
        const dp = dt / dm.life;
        dm.node.position.set(dm.x0 + dm.driftX * dp + Math.sin(dt * 0.008 + dm.phase) * 8, dm.y0 - easeOutCubic(dp) * dm.riseY);
        dm.node.width = dm.node.height = dm.baseSz * (0.55 + Math.sin(dp * Math.PI) * 0.7);
        dm.node.rotation = dt * 0.004 + dm.phase;
        dm.node.alpha = (dp < 0.2 ? dp / 0.2 : Math.pow(1 - (dp - 0.2) / 0.8, 1.35)) * 0.82;
      }
    });

    fx.addPillar(fxCenter.x, fxCenter.y + 18, MAGENTA, 86, 315, climaxAt, 740);
    fx.addPillar(fxCenter.x, fxCenter.y + 18, GOLD, 42, 315, climaxAt + 35, 640);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, PEARL, 44, areaR * 2.45, climaxAt, 540, 0.86);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, SAKURA, 38, areaR * 2.6, climaxAt + 35, 760, 0.62);
    addWaveStack(fx, fxCenter.x, fxCenter.y, [
      [PEARL, 24, areaR * 1.24, climaxAt, 940, 0.88],
      [BLUSH, 18, areaR * 1.36, climaxAt + 95, 920, 0.78],
      [AMETHYST, 16, areaR * 1.46, climaxAt + 190, 900, 0.72],
      [EMERALD, 14, areaR * 1.56, climaxAt + 285, 860, 0.66],
    ]);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 48, SPRING_PALETTE, { kind: 'petal', delayBase: climaxAt, speedMin: 68, speedMax: 300, upDraft: 62, spread: areaR * 0.34, lifeMin: 950, lifeMax: 1800, sizeMin: 11, sizeMax: 23 });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 26, TREE_PALETTE, { kind: 'star', delayBase: climaxAt, speedMin: 48, speedMax: 250, upDraft: 72, spread: areaR * 0.42, lifeMin: 820, lifeMax: 1600, sizeMin: 10, sizeMax: 22 });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 18, [GOLD, PEARL, BLUSH, EMERALD, CYAN], { kind: 'glow', delayBase: climaxAt + 40, speedMin: 24, speedMax: 160, upDraft: 88, spread: areaR * 0.56, lifeMin: 900, lifeMax: 1650, sizeMin: 12, sizeMax: 26 });
  },
};