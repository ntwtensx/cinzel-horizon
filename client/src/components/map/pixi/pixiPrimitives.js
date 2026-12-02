import { Container, Graphics, Sprite, Text } from 'pixi.js';
import {
  getBeamPillarTexture,
  getCrescentTexture,
  getCurvedClawTexture,
  getGlowTexture,
  getOrbTexture,
  getPetalTexture,
  getShardTexture,
  getShockwaveTexture,
  getSmokeTexture,
  getSparkTexture,
  getStarTexture,
  getTaperedCutTexture,
  hexToInt,
  hexToRgba,
} from './pixiTextures.js';
import {
  createBotanicalFiligreeSigil,
  createCrescentBladeSigil,
  createDemonSealSigil,
  createHarmonicRoseSigil,
  createPixiCharacterSigil,
  createPredatoryTelegraph,
  createStormAstrolabe,
  resolveSigilVariant,
} from './pixiSigils.js';

export {
  getBeamPillarTexture,
  getCrescentTexture,
  getCurvedClawTexture,
  getGlowTexture,
  getOrbTexture,
  getPetalTexture,
  getShardTexture,
  getShockwaveTexture,
  getSmokeTexture,
  getSparkTexture,
  getStarTexture,
  getTaperedCutTexture,
  hexToInt,
  hexToRgba,
  createBotanicalFiligreeSigil,
  createCrescentBladeSigil,
  createDemonSealSigil,
  createHarmonicRoseSigil,
  createPixiCharacterSigil,
  createPredatoryTelegraph,
  createStormAstrolabe,
  resolveSigilVariant,
};

export function rand(min, max) {
  return min + Math.random() * (max - min);
}

export function easeOutExpo(x) {
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function easeOutCubic(x) {
  const c = Math.min(1, Math.max(0, x));
  return 1 - Math.pow(1 - c, 3);
}

export function easeInOutCubic(x) {
  const c = Math.min(1, Math.max(0, x));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function deflectPoint(origin, target, offsetPx = 46, side = 1) {
  if (!origin || !target) return target;
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const len = Math.hypot(dx, dy);
  if (len < 10) return { x: target.x + offsetPx * side, y: target.y - offsetPx * 0.35 };
  const nx = (-dy / len) * side;
  const ny = (dx / len) * side;
  return {
    x: target.x + nx * offsetPx + (dx / len) * 20,
    y: target.y + ny * offsetPx + (dy / len) * 20,
  };
}

// ==================== ตัวช่วยสร้างเส้นหยัก, คลื่นไซน์, เกลียว และเถาวัลย์ติดหนาม ====================
export function sampleJaggedPath(p1, p2, segments = 8, jitter = 18) {
  const pts = [{ x: p1.x, y: p1.y }];
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const taper = Math.sin(t * Math.PI);
    const offset = (Math.random() - 0.5) * 2 * jitter * (0.35 + taper * 0.85);
    pts.push({
      x: p1.x + dx * t + nx * offset,
      y: p1.y + dy * t + ny * offset,
    });
  }
  pts.push({ x: p2.x, y: p2.y });
  return pts;
}

export function sampleSineWavePath(p1, p2, cycles = 3, amp = 14, phase = 0, steps = 28) {
  const pts = [];
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const env = Math.sin(t * Math.PI);
    const wave = Math.sin(t * Math.PI * 2 * cycles + phase) * amp * env;
    pts.push({ x: p1.x + dx * t + nx * wave, y: p1.y + dy * t + ny * wave });
  }
  return pts;
}

export function sampleSpiralPath(cx, cy, startR, endR, turns = 2.6, offsetAng = 0, steps = 36) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = offsetAng + t * Math.PI * 2 * turns;
    const r = startR + (endR - startR) * t;
    pts.push({ x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r });
  }
  return pts;
}

export function sampleFlowingVinePoints(
  p1,
  p2,
  { bend = 34, waveAmp = 10, waveCycles = 1.8, phase = 0, steps = 24, progress = 1 } = {}
) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  const maxStep = Math.max(2, Math.round(steps * Math.min(1, Math.max(0.05, progress))));
  const out = [];
  for (let i = 0; i <= maxStep; i++) {
    const t = i / steps;
    const arch = Math.sin(t * Math.PI) * bend;
    const ripple = Math.sin(t * Math.PI * 2 * waveCycles + phase) * waveAmp * Math.sin(t * Math.PI);
    const off = arch + ripple;
    out.push({
      x: p1.x + dx * t + nx * off,
      y: p1.y + dy * t + ny * off,
    });
  }
  return out;
}

export function drawLayeredBolt(
  g,
  pts,
  { colorHex = '#FFD758', coreHex = '#FFF7AE', width = 10, alpha = 1 } = {}
) {
  if (!pts || pts.length < 2 || alpha <= 0.01) return;

  const trace = () => {
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  };

  trace();
  g.stroke({ width: width * 1.55, color: hexToInt(colorHex), alpha: alpha * 0.42, cap: 'round', join: 'round' });
  trace();
  g.stroke({ width: width * 0.62, color: hexToInt(coreHex), alpha: alpha * 0.9, cap: 'round', join: 'round' });
  trace();
  g.stroke({ width: Math.max(1.8, width * 0.24), color: 0xffffff, alpha, cap: 'round', join: 'round' });
}

export function drawStrokePath(g, pts, { colorHex = '#FFFFFF', width = 4, alpha = 1 } = {}) {
  if (!pts || pts.length < 2 || alpha <= 0.01) return;
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  g.stroke({ width, color: hexToInt(colorHex), alpha, cap: 'round', join: 'round' });
}

// วาดเถาวัลย์โค้งพริ้วพร้อมหนามกุหลาบแหลมจริงและใบอ่อนบน PixiJS Graphics
export function drawThornyVinePixi(
  g,
  points,
  {
    width = 6.5,
    vineHex = '#34D399',
    glowHex = '#A4D0C1',
    thornHex = '#F472B6',
    coreHex = '#F4DDA7',
    thornEvery = 3,
    thornLen = 11,
    alpha = 1,
    leafTips = true,
  } = {}
) {
  if (!points || points.length < 2 || alpha <= 0.01) return;

  const traceStem = () => {
    g.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++) {
      const mx = (points[i].x + points[i + 1].x) / 2;
      const my = (points[i].y + points[i + 1].y) / 2;
      g.quadraticCurveTo(points[i].x, points[i].y, mx, my);
    }
    const last = points[points.length - 1];
    g.lineTo(last.x, last.y);
  };

  traceStem();
  g.stroke({ width: width * 2.1, color: hexToInt(glowHex), alpha: 0.34 * alpha, cap: 'round', join: 'round' });
  traceStem();
  g.stroke({ width, color: hexToInt(vineHex), alpha: 0.92 * alpha, cap: 'round', join: 'round' });
  traceStem();
  g.stroke({ width: Math.max(1.4, width * 0.3), color: hexToInt(coreHex), alpha: 0.78 * alpha, cap: 'round', join: 'round' });

  const thornColor = hexToInt(thornHex);
  const glowColor = hexToInt(glowHex);

  for (let i = 2; i < points.length - 1; i += thornEvery) {
    const prev = points[i - 1];
    const cur = points[i];
    const next = points[i + 1];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const tLen = Math.hypot(tx, ty) || 1;
    const ux = tx / tLen;
    const uy = ty / tLen;
    const side = Math.floor(i / thornEvery) % 2 === 0 ? 1 : -1;
    const nx = -uy * side;
    const ny = ux * side;

    const taper = 0.65 + Math.sin((i / points.length) * Math.PI) * 0.45;
    const len = thornLen * taper;
    const baseHalf = Math.max(2.2, width * 0.42);

    const b1x = cur.x - ux * baseHalf;
    const b1y = cur.y - uy * baseHalf;
    const b2x = cur.x + ux * baseHalf;
    const b2y = cur.y + uy * baseHalf;
    const tipX = cur.x + nx * len - ux * (len * 0.22);
    const tipY = cur.y + ny * len - uy * (len * 0.22);
    const ctrlX = cur.x + nx * (len * 0.55) + ux * (len * 0.16);
    const ctrlY = cur.y + ny * (len * 0.55) + uy * (len * 0.16);

    g.moveTo(b1x, b1y).quadraticCurveTo(ctrlX, ctrlY, tipX, tipY).lineTo(b2x, b2y).closePath();
    g.fill({ color: thornColor, alpha: 0.94 * alpha });
    g.stroke({ width: 0.9, color: 0xfffbeb, alpha: 0.62 * alpha });

    if (leafTips && i % (thornEvery * 2) === 0) {
      const lnx = -nx;
      const lny = -ny;
      const lTipX = cur.x + lnx * (len * 0.85) + ux * (len * 0.35);
      const lTipY = cur.y + lny * (len * 0.85) + uy * (len * 0.35);
      g.moveTo(cur.x, cur.y)
        .quadraticCurveTo(cur.x + lnx * (len * 0.6) - ux * 2, cur.y + lny * (len * 0.6) - uy * 2, lTipX, lTipY)
        .quadraticCurveTo(cur.x + lnx * (len * 0.25) + ux * (len * 0.45), cur.y + lny * (len * 0.25) + uy * (len * 0.45), cur.x, cur.y)
        .closePath();
      g.fill({ color: glowColor, alpha: 0.72 * alpha });
    }
  }
}

// ==================== ตัวสร้างโหนดเฉพาะตัว (ดอกไม้, ผีเสื้อ, รอยแยกมิติ) ====================
export function createPixiFlower(x, y, petalHex = '#F472B6', coreHex = '#FFFBEB', scaleBase = 1, petals = 5) {
  const flower = new Container();
  flower.position.set(x, y);
  flower.scale.set(0.01);

  const glow = new Sprite(getGlowTexture(petalHex));
  glow.anchor.set(0.5);
  glow.width = 52 * scaleBase;
  glow.height = 52 * scaleBase;
  glow.alpha = 0.55;
  glow.blendMode = 'add';
  flower.addChild(glow);

  const pTex = getPetalTexture(petalHex, coreHex);
  const pw = 26 * scaleBase;
  const ph = 16 * scaleBase;
  const stepRad = (Math.PI * 2) / petals;
  for (let i = 0; i < petals; i++) {
    const p = new Sprite(pTex);
    p.anchor.set(0.08, 0.5);
    p.width = pw;
    p.height = ph;
    p.rotation = i * stepRad;
    p.alpha = 0.94;
    p.blendMode = 'add';
    flower.addChild(p);
  }

  const core = new Sprite(getGlowTexture(coreHex));
  core.anchor.set(0.5);
  core.width = 20 * scaleBase;
  core.height = 20 * scaleBase;
  core.alpha = 0.96;
  core.blendMode = 'add';
  flower.addChild(core);

  return flower;
}

export function createPixiButterfly(wingHex = '#F472B6', tipHex = '#FFFBEB', scaleBase = 1) {
  const container = new Container();
  container.scale.set(scaleBase);

  const g = new Graphics();
  g.blendMode = 'add';
  const fillCol = hexToInt(wingHex);
  const strokeCol = hexToInt(tipHex);

  const drawWing = (dir) => {
    g.moveTo(0, 0)
      .bezierCurveTo(dir * 12, -13, dir * 18, -3, dir * 10, 3)
      .bezierCurveTo(dir * 14, 9, dir * 6, 13, 0, 4)
      .closePath();
    g.fill({ color: fillCol, alpha: 0.88 });
    g.stroke({ width: 1.1, color: strokeCol, alpha: 0.8 });
  };
  drawWing(-1);
  drawWing(1);

  container.addChild(g);
  return container;
}

export function createPixiRift(x, y, outerHex = '#818CF8', coreHex = '#FFFFFF', scaleBase = 1) {
  const container = new Container();
  container.position.set(x, y);
  container.scale.set(0.01);

  const glow = new Sprite(getGlowTexture(outerHex));
  glow.anchor.set(0.5);
  glow.width = 84 * scaleBase;
  glow.height = 84 * scaleBase;
  glow.alpha = 0.64;
  glow.blendMode = 'add';
  container.addChild(glow);

  const g = new Graphics();
  g.blendMode = 'add';
  const h = 44 * scaleBase;
  const w = 19 * scaleBase;
  const drawShape = (s, col, al) => {
    g.moveTo(0, -h * s)
      .quadraticCurveTo(w * 0.18 * s, -h * 0.18 * s, w * s, 0)
      .quadraticCurveTo(w * 0.18 * s, h * 0.18 * s, 0, h * s)
      .quadraticCurveTo(-w * 0.18 * s, h * 0.18 * s, -w * s, 0)
      .quadraticCurveTo(-w * 0.18 * s, -h * 0.18 * s, 0, -h * s)
      .closePath();
    g.fill({ color: hexToInt(col), alpha: al });
  };
  drawShape(1.22, outerHex, 0.56);
  drawShape(0.82, coreHex, 0.94);

  container.addChild(g);
  return container;
}

// ==================== ตัวจัดการเอฟเฟกต์กลาง PixiJS (รองรับครบทุกธาตุ 60fps GPU) ====================
export function createPixiVfxBuilder(rootContainer) {
  const rings = [];
  const glows = [];
  const pillars = [];
  const bolts = [];
  const particles = [];
  const sigils = [];
  const spinners = [];
  const blooms = [];
  const slashes = [];
  const projectiles = [];
  const floatTexts = [];
  const updaters = [];
  let duration = 1600;

  const fx = {
    root: rootContainer,

    setDuration(ms) {
      duration = ms;
    },

    getDuration() {
      return duration;
    },

    addChild(...nodes) {
      if (nodes.length > 0) rootContainer.addChild(...nodes);
      return nodes[0];
    },

    addUpdater(fn) {
      updaters.push(fn);
    },

    addShockwave(x, y, hex, startR = 14, endR = 96, delay = 0, dur = 620, peak = 0.95) {
      const sp = new Sprite(getShockwaveTexture(hex));
      sp.anchor.set(0.5);
      sp.position.set(x, y);
      sp.alpha = 0;
      sp.blendMode = 'add';
      rootContainer.addChild(sp);
      rings.push({ node: sp, startSize: startR * 2.35, endSize: endR * 2.35, delay, dur, peak });
      return sp;
    },

    addGlowBurst(x, y, hex, startSize = 24, endSize = 160, delay = 0, dur = 520, peak = 0.9) {
      const sp = new Sprite(getGlowTexture(hex));
      sp.anchor.set(0.5);
      sp.position.set(x, y);
      sp.alpha = 0;
      sp.blendMode = 'add';
      rootContainer.addChild(sp);
      glows.push({ node: sp, startSize, endSize, delay, dur, peak });
      return sp;
    },

    addPillar(x, y, hex, width = 46, height = 270, delay = 0, dur = 480, rotationDeg = 0) {
      const sp = new Sprite(getBeamPillarTexture(hex));
      sp.anchor.set(0.5, 1);
      sp.position.set(x, y);
      sp.rotation = (rotationDeg * Math.PI) / 180;
      sp.width = width;
      sp.height = height;
      sp.alpha = 0;
      sp.blendMode = 'add';
      rootContainer.addChild(sp);
      pillars.push({ node: sp, baseW: width, delay, dur });
      return sp;
    },

    addBolt(
      p1,
      p2,
      hex = '#FFD758',
      { jitter = 22, width = 11, delay = 0, dur = 680, branches = 3, coreHex = '#FFF7AE' } = {}
    ) {
      const g = new Graphics();
      g.blendMode = 'add';
      rootContainer.addChild(g);
      bolts.push({ g, p1, p2, hex, coreHex, jitter, width, delay, dur, branches, lastTick: -999 });
      return g;
    },

    addAstrolabe(x, y, radius, opts = {}, dur = 1850) {
      const sig = createStormAstrolabe(x, y, radius, opts);
      rootContainer.addChild(sig.container);
      sigils.push({ sig, dur, opts });
      return sig;
    },

    addSigil(variant, x, y, radius, opts = {}, dur = 1600) {
      const sig = createPixiCharacterSigil(variant, x, y, radius, opts);
      rootContainer.addChild(sig.container);
      sigils.push({ sig, dur, opts });
      return sig;
    },

    addSpinner(node, rotSpeedRad = 1.0, targetScale = 1, dur = 1480) {
      node.scale.set(0.15);
      node.alpha = 0;
      rootContainer.addChild(node);
      spinners.push({ node, rotSpeedRad, targetScale, dur });
      return node;
    },

    addBloom(node, delay = 0, maxScale = 1.16, rotSpeedRad = 0.7, dur = 1260) {
      node.scale.set(0.01);
      node.alpha = 0;
      rootContainer.addChild(node);
      blooms.push({ node, delay, maxScale, rotSpeedRad, dur });
      return node;
    },

    addSlash(node, delay = 0, dur = 500, rotSpinRad = 0) {
      node.scale.set(0.22);
      node.alpha = 0;
      rootContainer.addChild(node);
      slashes.push({ node, delay, dur, rotSpinRad });
      return node;
    },

    addProjectile(node, p1, p2, dur = 200, delay = 0) {
      node.position.set(p1.x, p1.y);
      node.alpha = 0;
      rootContainer.addChild(node);
      projectiles.push({ node, p1, p2, dur, delay });
      return node;
    },

    spawnParticles(
      x,
      y,
      count,
      palette,
      {
        kind = 'spark',
        speedMin = 70,
        speedMax = 240,
        upDraft = 0,
        drag = 0.94,
        gravity = 0,
        delayBase = 0,
        lifeMin = 480,
        lifeMax = 1050,
        spread = 8,
        sizeMin = 14,
        sizeMax = 30,
      } = {}
    ) {
      for (let i = 0; i < count; i++) {
        const hex = palette[i % palette.length];
        const ang = rand(0, Math.PI * 2);
        const spd = rand(speedMin, speedMax);
        const sz = rand(sizeMin, sizeMax);

        let tex = getGlowTexture(hex);
        let w = sz;
        let h = sz;
        let blend = 'add';

        if (kind === 'spark') {
          tex = getSparkTexture(hex);
          w = sz * 1.55;
          h = sz * 0.48;
        } else if (kind === 'star') {
          tex = getStarTexture(hex);
        } else if (kind === 'petal') {
          tex = getPetalTexture(hex, '#FFFBEB');
          w = sz * 1.25;
          h = sz * 0.72;
        } else if (kind === 'shard') {
          tex = getShardTexture(hex, '#FFFFFF');
          w = sz * 1.15;
          h = sz * 0.68;
        } else if (kind === 'smoke') {
          tex = getSmokeTexture(hex);
          blend = 'normal';
        }

        const sp = new Sprite(tex);
        sp.anchor.set(0.5);
        sp.position.set(x + rand(-spread, spread), y + rand(-spread, spread));
        sp.width = w;
        sp.height = h;
        sp.alpha = 0;
        sp.blendMode = blend;

        const vx = Math.cos(ang) * spd;
        const vy = Math.sin(ang) * spd - upDraft;
        sp.rotation = kind === 'spark' ? Math.atan2(vy, vx) : rand(0, Math.PI * 2);

        rootContainer.addChild(sp);
        particles.push({
          node: sp,
          kind,
          vx,
          vy,
          drag,
          gravity,
          swayPhase: rand(0, Math.PI * 2),
          rotSpeed: kind === 'spark' ? 0 : rand(-3.5, 3.5),
          delay: delayBase + rand(0, 120),
          maxLife: rand(lifeMin, lifeMax),
          baseW: w,
          baseH: h,
        });
      }
    },

    spawnFloatGlyphs(cx, cy, glyphs, palette, count, spreadR, delayBase = 0) {
      for (let i = 0; i < count; i++) {
        const ang = (i / Math.max(1, count)) * Math.PI * 2 + rand(-0.25, 0.25);
        const rad = rand(spreadR * 0.22, spreadR);
        const gx = cx + Math.cos(ang) * rad;
        const gy = cy + Math.sin(ang) * rad;
        const hex = palette[i % palette.length];
        const node = new Text({
          text: glyphs[i % glyphs.length],
          style: {
            fontFamily: 'Cinzel, Noto Sans Thai, serif',
            fontSize: Math.round(rand(18, 28)),
            fontWeight: 'bold',
            fill: hex,
            stroke: { color: 0x090b12, width: 2.5 },
          },
        });
        node.anchor.set(0.5);
        node.position.set(gx, gy);
        node.alpha = 0;
        node.blendMode = 'add';
        rootContainer.addChild(node);
        floatTexts.push({
          node,
          x0: gx,
          y0: gy,
          vy: rand(-52, -92),
          phase: rand(0, Math.PI * 2),
          delay: delayBase + i * 45,
          dur: 1150,
        });
      }
    },

    update(mt, dtSec) {
      const mp = Math.min(1, mt / duration);

      for (const fn of updaters) fn(mt, dtSec);

      for (const b of bolts) {
        const lt = mt - b.delay;
        if (lt < 0 || lt > b.dur) {
          b.g.clear();
          b.g.alpha = 0;
          continue;
        }
        const bp = lt / b.dur;
        b.g.alpha = bp < 0.55 ? 0.78 + Math.random() * 0.22 : Math.max(0, 1 - (bp - 0.55) / 0.45);
        if (lt - b.lastTick >= 46) {
          b.lastTick = lt;
          b.g.clear();
          const mainPts = sampleJaggedPath(b.p1, b.p2, 8, b.jitter);
          drawLayeredBolt(b.g, mainPts, { colorHex: b.hex, coreHex: b.coreHex, width: b.width, alpha: 1 });
          for (let k = 0; k < b.branches; k++) {
            const pick = mainPts[Math.floor(rand(1, mainPts.length - 1))];
            const endPt = { x: pick.x + rand(-62, 62), y: pick.y + rand(-62, 62) };
            const brPts = sampleJaggedPath(pick, endPt, 3, 12);
            drawLayeredBolt(b.g, brPts, {
              colorHex: k === 0 ? b.coreHex : b.hex,
              coreHex: '#FFFFFF',
              width: Math.max(2.5, b.width * 0.34),
              alpha: 0.75,
            });
          }
        }
      }

      for (const r of rings) {
        const lt = mt - r.delay;
        if (lt < 0 || lt > r.dur) {
          r.node.alpha = 0;
          continue;
        }
        const rp = lt / r.dur;
        const sz = r.startSize + (r.endSize - r.startSize) * easeOutExpo(rp);
        r.node.width = sz;
        r.node.height = sz;
        r.node.alpha = Math.pow(1 - rp, 1.35) * r.peak;
      }

      for (const g of glows) {
        const lt = mt - g.delay;
        if (lt < 0 || lt > g.dur) {
          g.node.alpha = 0;
          continue;
        }
        const gp = lt / g.dur;
        const sz = g.startSize + (g.endSize - g.startSize) * easeOutExpo(gp);
        g.node.width = sz;
        g.node.height = sz;
        const a = gp < 0.14 ? (gp / 0.14) * g.peak : Math.pow(1 - (gp - 0.14) / 0.86, 1.45) * g.peak;
        g.node.alpha = Math.max(0, a);
      }

      for (const pl of pillars) {
        const lt = mt - pl.delay;
        if (lt < 0 || lt > pl.dur) {
          pl.node.alpha = 0;
          continue;
        }
        const pp = lt / pl.dur;
        const a = pp < 0.16 ? pp / 0.16 : Math.pow(1 - (pp - 0.16) / 0.84, 1.4);
        pl.node.width = pl.baseW * (0.55 + Math.sin(pp * Math.PI) * 0.65);
        pl.node.alpha = a * 0.92;
      }

      for (const item of sigils) {
        const ap = Math.min(1, mt / item.dur);
        const sc = 0.22 + easeOutExpo(Math.min(1, ap / 0.22)) * 0.78;
        item.sig.container.scale.set(sc);
        item.sig.update(mt, { ...item.opts, chargeRatio: Math.min(1, ap * 2.5) });
        const a = ap < 0.14 ? ap / 0.14 : ap < 0.68 ? 1 : Math.max(0, 1 - (ap - 0.68) / 0.32);
        item.sig.container.alpha = a * 0.96;
      }

      for (const sp of spinners) {
        const p = Math.min(1, mt / sp.dur);
        const sc = Math.max(0.05, (0.2 + easeOutExpo(Math.min(1, p / 0.22)) * 0.8) * sp.targetScale);
        sp.node.scale.set(sc);
        sp.node.rotation = (mt / 1000) * sp.rotSpeedRad;
        sp.node.alpha = p < 0.66 ? 0.92 : Math.max(0, (1 - (p - 0.66) / 0.34) * 0.92);
      }

      for (const bl of blooms) {
        const lt = mt - bl.delay;
        if (lt < 0) {
          bl.node.alpha = 0;
          continue;
        }
        const bp = Math.min(1, lt / bl.dur);
        const grow = bp < 0.22 ? easeOutExpo(bp / 0.22) * 1.14 : 1.14 - ((bp - 0.22) / 0.78) * 0.18;
        bl.node.scale.set(Math.max(0.01, grow * bl.maxScale));
        bl.node.rotation = (lt / 1000) * bl.rotSpeedRad;
        bl.node.alpha = bp < 0.65 ? 0.96 : Math.max(0, 1 - (bp - 0.65) / 0.35);
      }

      for (const sl of slashes) {
        const lt = mt - sl.delay;
        if (lt < 0 || lt > sl.dur) {
          sl.node.alpha = 0;
          continue;
        }
        const sp = lt / sl.dur;
        const sc = 0.26 + easeOutExpo(Math.min(1, sp / 0.25)) * 0.98;
        sl.node.scale.set(sc);
        if (sl.rotSpinRad) {
          sl.node.rotation += sl.rotSpinRad * dtSec * (1 - sp * 0.7);
        }
        sl.node.alpha = sp < 0.32 ? 1 : Math.pow(1 - (sp - 0.32) / 0.68, 1.4);
      }

      for (const pr of projectiles) {
        const lt = mt - pr.delay;
        if (lt < 0 || lt > pr.dur) {
          pr.node.alpha = 0;
          continue;
        }
        const ep = easeOutCubic(lt / pr.dur);
        pr.node.position.set(
          pr.p1.x + (pr.p2.x - pr.p1.x) * ep,
          pr.p1.y + (pr.p2.y - pr.p1.y) * ep
        );
        pr.node.alpha = 1;
      }

      for (const ft of floatTexts) {
        const lt = mt - ft.delay;
        if (lt < 0 || lt > ft.dur) {
          ft.node.alpha = 0;
          continue;
        }
        const fp = lt / ft.dur;
        const sec = lt / 1000;
        ft.node.position.set(ft.x0 + Math.sin(sec * 5 + ft.phase) * 12, ft.y0 + ft.vy * sec);
        ft.node.alpha = fp < 0.16 ? fp / 0.16 : Math.pow(1 - (fp - 0.16) / 0.84, 1.4);
      }

      for (const pt of particles) {
        const lt = mt - pt.delay;
        if (lt < 0 || lt > pt.maxLife) {
          pt.node.alpha = 0;
          continue;
        }
        const pp = lt / pt.maxLife;
        const sway = pt.kind === 'petal' ? Math.sin(lt * 0.006 + pt.swayPhase) * 28 * dtSec : 0;
        pt.vy += pt.gravity * dtSec;
        pt.node.x += pt.vx * dtSec + sway;
        pt.node.y += pt.vy * dtSec;
        pt.vx *= pt.drag;
        pt.vy *= pt.drag;

        if (pt.kind === 'spark') {
          pt.node.rotation = Math.atan2(pt.vy, pt.vx);
        } else {
          pt.node.rotation += pt.rotSpeed * dtSec;
        }

        const scaleFactor = pt.kind === 'smoke' ? 0.75 + pp * 1.1 : 1 - pp * 0.45;
        pt.node.width = Math.max(1, pt.baseW * scaleFactor);
        pt.node.height = Math.max(1, pt.baseH * scaleFactor);

        const maxAlpha = pt.kind === 'smoke' ? 0.54 : 0.98;
        const fade = pp < 0.12 ? pp / 0.12 : Math.pow(1 - (pp - 0.12) / 0.88, 1.35);
        pt.node.alpha = fade * maxAlpha;
      }

      if (mp > 0.86) {
        rootContainer.alpha = Math.max(0, 1 - (mp - 0.86) / 0.14);
      }

      return mp >= 1;
    },
  };

  return fx;
}