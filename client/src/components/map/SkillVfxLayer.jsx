import { useEffect, useRef } from 'react';
import { Group } from 'react-konva';
import Konva from 'konva';
import { gridToCenterPx } from '@shared/gameRules.js';

// ==================== แคช Texture Offscreen (สร้างครั้งเดียวต่อสี ลื่น 60fps บนมือถือ) ====================
const SPRITE_CACHE = new Map();

const BURST_STYLES = new Set([
  'grand_finale',
  'wrath_of_the_ancient_tree',
  'phantom_eclipse',
  'cataclysmic_horizon',
]);

const INSTANT_STYLES = new Set([
  'monster_strike',
  'blink_step',
  'shadow_evasion',
]);

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function easeOutExpo(x) {
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

function easeOutCubic(x) {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
}

function hexToRgb(hex) {
  const clean = String(hex || '#F2C679').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, 'F').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 242, g: 198, b: 121 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function getCachedCanvas(key, w, h, drawFn) {
  if (typeof document === 'undefined') return null;
  if (SPRITE_CACHE.has(key)) return SPRITE_CACHE.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  drawFn(ctx, w, h);
  SPRITE_CACHE.set(key, canvas);
  return canvas;
}

function getGlowSprite(hex) {
  return getCachedCanvas(`glow:${hex}`, 96, 96, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, cx);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.22, rgba(hex, 0.8));
    g.addColorStop(0.55, rgba(hex, 0.25));
    g.addColorStop(1, rgba(hex, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

function getSmokeSprite(hex) {
  return getCachedCanvas(`smoke:${hex}`, 96, 96, (ctx, w, h) => {
    const puffs = [
      [48, 48, 36, 0.42],
      [38, 44, 28, 0.34],
      [58, 46, 26, 0.32],
      [46, 58, 28, 0.3],
      [50, 36, 24, 0.28],
    ];
    for (const [x, y, r, a] of puffs) {
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, rgba(hex, a));
      g.addColorStop(0.55, rgba(hex, a * 0.45));
      g.addColorStop(1, rgba(hex, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function getSparkSprite(hex) {
  return getCachedCanvas(`spark:${hex}`, 64, 24, (ctx, w, h) => {
    const cy = h / 2;
    const grad = ctx.createLinearGradient(0, cy, w, cy);
    grad.addColorStop(0, rgba(hex, 0));
    grad.addColorStop(0.35, rgba(hex, 0.72));
    grad.addColorStop(0.8, '#FFFFFF');
    grad.addColorStop(1, rgba(hex, 0));

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(2, cy);
    ctx.quadraticCurveTo(w * 0.62, 2, w - 2, cy);
    ctx.quadraticCurveTo(w * 0.62, h - 2, 2, cy);
    ctx.closePath();
    ctx.fill();
  });
}

function getPetalSprite(hex, tipHex = '#FFFBEB') {
  return getCachedCanvas(`petal:${hex}:${tipHex}`, 64, 40, (ctx, w, h) => {
    const cy = h / 2;
    const grad = ctx.createLinearGradient(6, cy, w - 6, cy);
    grad.addColorStop(0, rgba(tipHex, 0.92));
    grad.addColorStop(0.45, rgba(hex, 0.88));
    grad.addColorStop(1, rgba(hex, 0.35));

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(6, cy);
    ctx.bezierCurveTo(18, 4, 46, 5, w - 5, cy);
    ctx.bezierCurveTo(46, h - 5, 18, h - 4, 6, cy);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(10, cy);
    ctx.quadraticCurveTo(32, cy - 2, w - 12, cy);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  });
}

function getScorchSprite(emberHex = '#FFD758') {
  return getCachedCanvas(`scorch:${emberHex}`, 128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    const charGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 58);
    charGrad.addColorStop(0, 'rgba(6, 7, 12, 0.85)');
    charGrad.addColorStop(0.48, 'rgba(15, 16, 26, 0.52)');
    charGrad.addColorStop(0.8, 'rgba(15, 16, 26, 0.14)');
    charGrad.addColorStop(1, 'rgba(6, 7, 12, 0)');
    ctx.fillStyle = charGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.strokeStyle = rgba(emberHex, 0.55);
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.25;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 6, cy + Math.sin(ang) * 6);
      ctx.lineTo(cx + Math.cos(ang + 0.12) * 24, cy + Math.sin(ang + 0.12) * 24);
      ctx.lineTo(cx + Math.cos(ang - 0.08) * 44, cy + Math.sin(ang - 0.08) * 44);
      ctx.stroke();
    }
    ctx.restore();
  });
}

// ==================== ตัวช่วยสร้างเส้นและรูปทรง Organic ====================
function buildJaggedPoints(p1, p2, segments = 7, jitter = 18) {
  const pts = [p1.x, p1.y];
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const taper = Math.sin(t * Math.PI);
    const offset = (Math.random() - 0.5) * 2 * jitter * (0.4 + taper * 0.8);
    pts.push(p1.x + dx * t + nx * offset, p1.y + dy * t + ny * offset);
  }
  pts.push(p2.x, p2.y);
  return pts;
}

function buildSineWavePoints(p1, p2, cycles = 3, amp = 14, phase = 0, steps = 28) {
  const pts = [];
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const envelope = Math.sin(t * Math.PI);
    const wave = Math.sin(t * Math.PI * 2 * cycles + phase) * amp * envelope;
    pts.push(p1.x + dx * t + nx * wave, p1.y + dy * t + ny * wave);
  }
  return pts;
}

function buildSpiralPoints(cx, cy, startR, endR, turns = 2.6, offsetAng = 0, steps = 36) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = offsetAng + t * Math.PI * 2 * turns;
    const r = startR + (endR - startR) * t;
    pts.push(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
  }
  return pts;
}

function createOrganicFlowerNode(x, y, petalHex, coreHex = '#FFFBEB', scaleBase = 1, petals = 5) {
  const flower = new Konva.Group({ x, y, scaleX: 0.01, scaleY: 0.01 });
  const glowCanvas = getGlowSprite(petalHex);
  const petalCanvas = getPetalSprite(petalHex, coreHex);

  if (glowCanvas) {
    const gSize = 46 * scaleBase;
    flower.add(
      new Konva.Image({
        image: glowCanvas,
        x: -gSize / 2,
        y: -gSize / 2,
        width: gSize,
        height: gSize,
        opacity: 0.52,
        globalCompositeOperation: 'lighter',
      })
    );
  }

  if (petalCanvas) {
    const pw = 24 * scaleBase;
    const ph = 15 * scaleBase;
    const stepDeg = 360 / petals;
    for (let i = 0; i < petals; i++) {
      flower.add(
        new Konva.Image({
          image: petalCanvas,
          x: 0,
          y: 0,
          offsetX: 2 * scaleBase,
          offsetY: ph / 2,
          width: pw,
          height: ph,
          rotation: i * stepDeg,
          opacity: 0.92,
          globalCompositeOperation: 'lighter',
        })
      );
    }
  }

  const coreGlow = getGlowSprite(coreHex);
  if (coreGlow) {
    const cs = 18 * scaleBase;
    flower.add(
      new Konva.Image({
        image: coreGlow,
        x: -cs / 2,
        y: -cs / 2,
        width: cs,
        height: cs,
        opacity: 0.95,
        globalCompositeOperation: 'lighter',
      })
    );
  }

  return flower;
}

function createTaperedCrescentNode(radius, sweepRad, thickness, outerHex, coreHex = '#FFFFFF') {
  return new Konva.Shape({
    globalCompositeOperation: 'lighter',
    sceneFunc(ctx) {
      const half = sweepRad / 2;
      const steps = 22;

      const drawCrescent = (thickScale, fillStyle) => {
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const a = -half + sweepRad * t;
          const profile = Math.pow(Math.sin(t * Math.PI), 0.75);
          const rOut = radius + thickness * 0.45 * thickScale * profile;
          const px = Math.cos(a) * rOut;
          const py = Math.sin(a) * rOut;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        for (let i = steps; i >= 0; i--) {
          const t = i / steps;
          const a = -half + sweepRad * t;
          const profile = Math.pow(Math.sin(t * Math.PI), 1.05);
          const rIn = Math.max(2, radius - thickness * 0.72 * thickScale * profile);
          ctx.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
        }
        ctx.closePath();
        ctx.fillStyle = fillStyle;
        ctx.fill();
      };

      drawCrescent(1.35, rgba(outerHex, 0.35));
      drawCrescent(0.95, rgba(outerHex, 0.82));
      drawCrescent(0.42, coreHex);
    },
  });
}

function createTaperedCutNode(length, maxWidth, outerHex, coreHex = '#FFFFFF') {
  return new Konva.Shape({
    globalCompositeOperation: 'lighter',
    sceneFunc(ctx) {
      const half = length / 2;
      const drawBlade = (wScale, style) => {
        const w = maxWidth * wScale;
        ctx.beginPath();
        ctx.moveTo(-half, 0);
        ctx.quadraticCurveTo(0, -w, half, 0);
        ctx.quadraticCurveTo(0, w, -half, 0);
        ctx.closePath();
        ctx.fillStyle = style;
        ctx.fill();
      };
      drawBlade(1.6, rgba(outerHex, 0.32));
      drawBlade(1.0, rgba(outerHex, 0.85));
      drawBlade(0.38, coreHex);
    },
  });
}

function createCurvedClawNode(color = '#E11D48', core = '#FFE4E6') {
  return new Konva.Shape({
    globalCompositeOperation: 'lighter',
    sceneFunc(ctx) {
      const lanes = [
        { oy: -15, len: 52, bend: -10, w: 6.5 },
        { oy: 0, len: 64, bend: -14, w: 8.2 },
        { oy: 15, len: 50, bend: -9, w: 6.2 },
      ];
      for (const l of lanes) {
        const h = l.len / 2;
        const drawCurve = (wScale, fillStyle) => {
          const w = l.w * wScale;
          ctx.beginPath();
          ctx.moveTo(-h, l.oy);
          ctx.quadraticCurveTo(0, l.oy + l.bend - w, h, l.oy + 4);
          ctx.quadraticCurveTo(0, l.oy + l.bend + w * 0.6, -h, l.oy);
          ctx.closePath();
          ctx.fillStyle = fillStyle;
          ctx.fill();
        };
        drawCurve(1.45, rgba(color, 0.42));
        drawCurve(0.95, rgba(color, 0.9));
        drawCurve(0.35, core);
      }
    },
  });
}

function createArcaneCircleGroup(x, y, radius, primaryHex, secondaryHex, sides = 8) {
  const container = new Konva.Group({ x, y, scaleX: 0.15, scaleY: 0.15, opacity: 0 });
  const outer = new Konva.Group();
  const inner = new Konva.Group();

  outer.add(
    new Konva.Circle({
      radius,
      stroke: primaryHex,
      strokeWidth: 2.6,
      opacity: 0.88,
      globalCompositeOperation: 'lighter',
    }),
    new Konva.Circle({
      radius: radius * 0.91,
      stroke: secondaryHex,
      strokeWidth: 1.4,
      dash: [4, 7],
      opacity: 0.78,
      globalCompositeOperation: 'lighter',
    })
  );

  const ticks = 24;
  for (let i = 0; i < ticks; i++) {
    const a = (i / ticks) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const r1 = radius * (isMajor ? 0.83 : 0.88);
    const r2 = radius * 0.98;
    outer.add(
      new Konva.Line({
        points: [Math.cos(a) * r1, Math.sin(a) * r1, Math.cos(a) * r2, Math.sin(a) * r2],
        stroke: isMajor ? '#FFFBEB' : primaryHex,
        strokeWidth: isMajor ? 2 : 1,
        opacity: isMajor ? 0.85 : 0.55,
        globalCompositeOperation: 'lighter',
      })
    );
  }

  inner.add(
    new Konva.RegularPolygon({
      sides,
      radius: radius * 0.76,
      stroke: primaryHex,
      strokeWidth: 2,
      opacity: 0.8,
      globalCompositeOperation: 'lighter',
    }),
    new Konva.RegularPolygon({
      sides,
      radius: radius * 0.76,
      rotation: 180 / sides,
      stroke: secondaryHex,
      strokeWidth: 1.6,
      opacity: 0.72,
      globalCompositeOperation: 'lighter',
    }),
    new Konva.Circle({
      radius: radius * 0.42,
      stroke: '#FFFBEB',
      strokeWidth: 1.5,
      dash: [8, 5],
      opacity: 0.7,
      globalCompositeOperation: 'lighter',
    })
  );

  const glowCanvas = getGlowSprite(primaryHex);
  if (glowCanvas) {
    const gs = radius * 1.45;
    container.add(
      new Konva.Image({
        image: glowCanvas,
        x: -gs / 2,
        y: -gs / 2,
        width: gs,
        height: gs,
        opacity: 0.34,
        globalCompositeOperation: 'lighter',
      })
    );
  }

  container.add(outer, inner);
  return { container, outer, inner };
}

function createConcaveRiftNode(x, y, outerHex, coreHex = '#FFFFFF', scaleBase = 1) {
  const g = new Konva.Group({ x, y, scaleX: 0.01, scaleY: 0.01 });
  const glow = getGlowSprite(outerHex);
  if (glow) {
    const gs = 78 * scaleBase;
    g.add(
      new Konva.Image({
        image: glow,
        x: -gs / 2,
        y: -gs / 2,
        width: gs,
        height: gs,
        opacity: 0.62,
        globalCompositeOperation: 'lighter',
      })
    );
  }

  g.add(
    new Konva.Shape({
      globalCompositeOperation: 'lighter',
      sceneFunc(ctx) {
        const h = 42 * scaleBase;
        const w = 18 * scaleBase;
        const drawRift = (s, fill) => {
          ctx.beginPath();
          ctx.moveTo(0, -h * s);
          ctx.quadraticCurveTo(w * 0.18 * s, -h * 0.18 * s, w * s, 0);
          ctx.quadraticCurveTo(w * 0.18 * s, h * 0.18 * s, 0, h * s);
          ctx.quadraticCurveTo(-w * 0.18 * s, h * 0.18 * s, -w * s, 0);
          ctx.quadraticCurveTo(-w * 0.18 * s, -h * 0.18 * s, 0, -h * s);
          ctx.closePath();
          ctx.fillStyle = fill;
          ctx.fill();
        };
        drawRift(1.2, rgba(outerHex, 0.55));
        drawRift(0.82, rgba(coreHex, 0.94));
      },
    })
  );
  return g;
}

// ==================== ตัววาด Organic VFX 2.0 + วงเวทร่ายใต้เท้าก่อนยิง ====================
function SingleVfxEffect({ vfx, tokens, tileSize }) {
  const groupRef = useRef(null);
  const snapshotRef = useRef({ vfx, tokens, tileSize });
  snapshotRef.current = { vfx, tokens, tileSize };

  useEffect(() => {
    const root = groupRef.current;
    if (!root) return;

    const { vfx: data, tokens: curTokens, tileSize: ts } = snapshotRef.current;
    const style = data.style && data.style !== 'none' ? data.style : data.abilityId || 'none';
    if (!style || style === 'none') return;

    const layer = root.getLayer();
    const color = data.color || '#F2C679';
    const isBurst = BURST_STYLES.has(style);
    const isInstant = INSTANT_STYLES.has(style);

    // กำหนดจังหวะง้างร่ายก่อนยิง (Burst รอคัตอินพาดจอ 500ms / สกิลทั่วไป 190ms / วาร์ปและมอนตี 0ms)
    const launchDelay = isBurst ? 500 : isInstant ? 0 : style === 'razor_dash' ? 90 : 190;

    const casterTok = curTokens.find((t) => t.id === data.casterId);
    const origin = data.origin
      ? gridToCenterPx(data.origin.col, data.origin.row, ts)
      : casterTok
        ? gridToCenterPx(casterTok.col, casterTok.row, ts)
        : null;
    const dest = data.dest ? gridToCenterPx(data.dest.col, data.dest.row, ts) : origin;

    let pathPts = (data.path || []).map((p) => gridToCenterPx(p.col, p.row, ts));
    if (pathPts.length === 0 && (data.targets || []).length > 0) {
      pathPts = data.targets
        .map((t) => curTokens.find((tok) => tok.id === t.tokenId))
        .filter(Boolean)
        .map((tok) => gridToCenterPx(tok.col, tok.row, ts));
    }

    const center = data.center
      ? gridToCenterPx(data.center.col, data.center.row, ts)
      : pathPts[0] || dest || origin;

    if (!center && !origin) return;

    const fxCenter = center || origin;
    const fxOrigin = origin || fxCenter;
    const fxDest = dest || fxOrigin;
    const hitPoints = pathPts.length > 0 ? pathPts : [fxCenter];
    const areaR = Math.max(ts * 0.95, ((data.radiusFt ?? 1) + 0.55) * ts);

    // แยก 2 เลเยอร์ย่อย: castGroup (วงเวทร่ายใต้เท้าตอนง้าง) และ mainGroup (เอฟเฟกต์หลักหลังปล่อย)
    const castGroup = new Konva.Group({ listening: false });
    const mainGroup = new Konva.Group({ listening: false, visible: launchDelay === 0 });
    root.add(castGroup, mainGroup);

    // ==================== วงเวทร่ายใต้เท้าผู้ร่าย (Cast Anticipation) ====================
    let castCircle = null;
    let castCoreGlow = null;
    const gatherMotes = [];

    if (launchDelay > 0 && fxOrigin) {
      const castRadius = isBurst ? 58 : 40;
      const castSides = isBurst ? 8 : 6;
      castCircle = createArcaneCircleGroup(
        fxOrigin.x,
        fxOrigin.y,
        castRadius,
        color,
        '#FFFBEB',
        castSides
      );
      castGroup.add(castCircle.container);

      const coreSprite = getGlowSprite(color);
      if (coreSprite) {
        const s = isBurst ? 92 : 62;
        castCoreGlow = new Konva.Image({
          image: coreSprite,
          x: fxOrigin.x,
          y: fxOrigin.y,
          width: s,
          height: s,
          offsetX: s / 2,
          offsetY: s / 2,
          opacity: 0,
          globalCompositeOperation: 'lighter',
        });
        castGroup.add(castCoreGlow);
      }

      // ละอองพลังงานดูดรวบเข้ากลางตัวผู้ร่ายก่อนระเบิดออก
      const sparkSprite = getGlowSprite('#FFFBEB');
      if (sparkSprite) {
        const moteCount = isBurst ? 14 : 7;
        for (let i = 0; i < moteCount; i++) {
          const ang = (i / moteCount) * Math.PI * 2 + rand(-0.2, 0.2);
          const startDist = rand(castRadius * 1.1, castRadius * 1.75);
          const sz = isBurst ? rand(14, 24) : rand(10, 16);
          const m = new Konva.Image({
            image: sparkSprite,
            x: fxOrigin.x + Math.cos(ang) * startDist,
            y: fxOrigin.y + Math.sin(ang) * startDist,
            width: sz,
            height: sz,
            offsetX: sz / 2,
            offsetY: sz / 2,
            opacity: 0,
            globalCompositeOperation: 'lighter',
          });
          castGroup.add(m);
          gatherMotes.push({ node: m, ang, startDist });
        }
      }
    }

    // คลังวัตถุของเอฟเฟกต์หลัก (ทำงานเมื่อ mt = t - launchDelay >= 0)
    const rings = [];
    const glowBursts = [];
    const decals = [];
    const particles = [];
    const blooms = [];
    const floatTexts = [];
    const bolts = [];
    const arcaneCircles = [];
    const spinners = [];
    const slashes = [];
    const projectiles = [];
    const pillars = [];
    const customUpdaters = [];

    const addGlowBurst = (x, y, hex, startSize = 26, endSize = 130, delay = 0, duration = 520, peak = 0.85) => {
      const sprite = getGlowSprite(hex);
      if (!sprite) return;
      const node = new Konva.Image({
        image: sprite,
        x,
        y,
        width: startSize,
        height: startSize,
        offsetX: startSize / 2,
        offsetY: startSize / 2,
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      mainGroup.add(node);
      glowBursts.push({ node, startSize, endSize, delay, duration, peak });
    };

    const addScorchDecal = (x, y, emberHex = '#FFD758', size = 112, delay = 0, duration = 1650) => {
      const sprite = getScorchSprite(emberHex);
      if (!sprite) return;
      const node = new Konva.Image({
        image: sprite,
        x,
        y,
        width: size,
        height: size,
        offsetX: size / 2,
        offsetY: size / 2,
        rotation: rand(0, 360),
        opacity: 0,
      });
      mainGroup.add(node);
      node.moveToBottom();
      decals.push({ node, delay, duration });
    };

    const addRing = (x, y, hex, startR, endR, strokeWidth = 3.5, delay = 0, duration = 680, dash = null) => {
      const node = new Konva.Circle({
        x,
        y,
        radius: startR,
        stroke: hex,
        strokeWidth,
        dash: dash || undefined,
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      mainGroup.add(node);
      rings.push({ node, startR, endR, strokeWidth, delay, duration });
    };

    const addPillar = (x, y, hex, width = 32, height = 190, delay = 0, duration = 780, fromTop = false) => {
      const rect = new Konva.Rect({
        x: x - width / 2,
        y: y - height,
        width,
        height,
        cornerRadius: width / 2,
        fillLinearGradientStartPoint: { x: 0, y: 0 },
        fillLinearGradientEndPoint: { x: 0, y: height },
        fillLinearGradientColorStops: fromTop
          ? [0, rgba(hex, 0), 0.45, rgba(hex, 0.72), 1, '#FFFFFF']
          : [0, rgba(hex, 0), 0.55, rgba(hex, 0.68), 1, '#FFFBEB'],
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      mainGroup.add(rect);
      pillars.push({ node: rect, baseW: width, cx: x, delay, duration });
    };

    const addBolt = (p1, p2, hex, jitter = 20, width = 10, delay = 0, duration = 700, withBranches = true) => {
      const pts = buildJaggedPoints(p1, p2, 8, jitter);
      const glow = new Konva.Line({
        points: pts,
        stroke: hex,
        strokeWidth: width * 1.25,
        lineCap: 'round',
        lineJoin: 'round',
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      const mid = new Konva.Line({
        points: pts,
        stroke: '#FFF7AE',
        strokeWidth: width * 0.48,
        lineCap: 'round',
        lineJoin: 'round',
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      const core = new Konva.Line({
        points: pts,
        stroke: '#FFFFFF',
        strokeWidth: Math.max(2, width * 0.22),
        lineCap: 'round',
        lineJoin: 'round',
        opacity: 0,
      });
      mainGroup.add(glow, mid, core);

      const branches = [];
      if (withBranches) {
        for (let b = 0; b < 3; b++) {
          const br = new Konva.Line({
            points: [p1.x, p1.y, p1.x, p1.y],
            stroke: b === 0 ? '#FFFBEB' : hex,
            strokeWidth: Math.max(2, width * 0.26),
            lineCap: 'round',
            opacity: 0,
            globalCompositeOperation: 'lighter',
          });
          mainGroup.add(br);
          branches.push(br);
        }
      }
      bolts.push({ glow, mid, core, branches, p1, p2, jitter, delay, duration, lastTick: -999 });
    };

    const spawnSprites = (
      x,
      y,
      count,
      palette,
      {
        kind = 'spark',
        speedMin = 60,
        speedMax = 195,
        upDraft = 0,
        drag = 0.945,
        delayBase = 0,
        lifeMin = 560,
        lifeMax = 1250,
        spread = 10,
        sizeMin = 14,
        sizeMax = 28,
        gravity = 0,
      } = {}
    ) => {
      for (let i = 0; i < count; i++) {
        const ang = rand(0, Math.PI * 2);
        const spd = rand(speedMin, speedMax);
        const hex = palette[i % palette.length];
        const sz = rand(sizeMin, sizeMax);

        let sprite = null;
        let w = sz;
        let h = sz;
        let composite = 'lighter';

        if (kind === 'petal') {
          sprite = getPetalSprite(hex, '#FFFBEB');
          w = sz;
          h = sz * 0.62;
        } else if (kind === 'smoke') {
          sprite = getSmokeSprite(hex);
          composite = 'source-over';
        } else if (kind === 'spark') {
          sprite = getSparkSprite(hex);
          w = sz * 1.45;
          h = sz * 0.52;
        } else {
          sprite = getGlowSprite(hex);
        }

        if (!sprite) continue;
        const vx = Math.cos(ang) * spd;
        const vy = Math.sin(ang) * spd - upDraft;

        const node = new Konva.Image({
          image: sprite,
          x: x + rand(-spread, spread),
          y: y + rand(-spread, spread),
          width: w,
          height: h,
          offsetX: w / 2,
          offsetY: h / 2,
          rotation: kind === 'spark' ? (Math.atan2(vy, vx) * 180) / Math.PI : rand(0, 360),
          opacity: 0,
          globalCompositeOperation: composite,
        });
        mainGroup.add(node);

        particles.push({
          node,
          kind,
          vx,
          vy,
          drag,
          gravity,
          swayPhase: rand(0, Math.PI * 2),
          rotSpeed: kind === 'spark' ? 0 : rand(-200, 200),
          delay: delayBase + rand(0, 140),
          maxLife: rand(lifeMin, lifeMax),
          baseScale: rand(0.85, 1.25),
        });
      }
    };

    const spawnFloatGlyphs = (cx, cy, glyphs, palette, count, spreadR, delayBase = 0) => {
      for (let i = 0; i < count; i++) {
        const ang = (i / Math.max(1, count)) * Math.PI * 2 + rand(-0.25, 0.25);
        const rad = rand(spreadR * 0.25, spreadR);
        const gx = cx + Math.cos(ang) * rad - 10;
        const gy = cy + Math.sin(ang) * rad - 10;
        const hex = palette[i % palette.length];
        const node = new Konva.Text({
          x: gx,
          y: gy,
          text: glyphs[i % glyphs.length],
          fontSize: rand(18, 26),
          fontStyle: 'bold',
          fill: hex,
          shadowColor: hex,
          shadowBlur: 12,
          opacity: 0,
          globalCompositeOperation: 'lighter',
        });
        mainGroup.add(node);
        floatTexts.push({
          node,
          x0: gx,
          y0: gy,
          vy: rand(-48, -86),
          phase: rand(0, Math.PI * 2),
          delay: delayBase + i * 45,
          duration: 1120,
        });
      }
    };

    let mainDuration = 1380;

    // =========================================================================
    // 1. เดเมียน (Demian Maestro) — #7C3B4F / #ECC35A / #4F374F
    // =========================================================================
    if (style === 'vicious_chord') {
      const p1 = fxOrigin;
      const p2 = hitPoints[0] || fxCenter;
      const strGlow = new Konva.Line({
        points: buildSineWavePoints(p1, p2, 3, 18, 0),
        stroke: '#7C3B4F',
        strokeWidth: 11,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      });
      const strGold = new Konva.Line({
        points: buildSineWavePoints(p1, p2, 3, 18, 0),
        stroke: '#ECC35A',
        strokeWidth: 3.4,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      });
      const strCore = new Konva.Line({
        points: buildSineWavePoints(p1, p2, 3, 18, 0),
        stroke: '#FFFBEB',
        strokeWidth: 1.4,
        lineCap: 'round',
      });
      mainGroup.add(strGlow, strGold, strCore);
      customUpdaters.push((mt) => {
        const amp = Math.max(0, 20 * Math.pow(1 - Math.min(1, mt / 760), 1.4));
        const pts = buildSineWavePoints(p1, p2, 3.5, amp, mt * 0.044);
        strGlow.points(pts);
        strGold.points(pts);
        strCore.points(pts);
        const alpha = mt < 520 ? 0.95 : Math.max(0, 1 - (mt - 520) / 340);
        strGlow.opacity(alpha * 0.72);
        strGold.opacity(alpha);
        strCore.opacity(alpha * 0.85);
      });

      const angle = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
      const slashG = new Konva.Group({ x: p2.x, y: p2.y, rotation: angle - 25, scaleX: 0.25, scaleY: 0.25, opacity: 0 });
      slashG.add(createTaperedCrescentNode(34, Math.PI * 0.85, 11, '#ECC35A', '#FFFBEB'));
      mainGroup.add(slashG);
      slashes.push({ group: slashG, delay: 70, duration: 480, rotSpin: 110 });

      addGlowBurst(p2.x, p2.y, '#ECC35A', 22, 112, 70, 480, 0.88);
      spawnFloatGlyphs(p2.x, p2.y, ['♪', '♫', '♯'], ['#ECC35A', '#7C3B4F', '#FFF3D1'], 4, 34, 60);
      spawnSprites(p2.x, p2.y, 16, ['#ECC35A', '#7C3B4F', '#FFFBEB'], { kind: 'spark', delayBase: 70 });
    } else if (style === 'symphony_of_healing') {
      mainDuration = 1550;
      const circle = createArcaneCircleGroup(fxCenter.x, fxCenter.y, areaR * 0.92, '#6EE7B7', '#ECC35A', 6);
      mainGroup.add(circle.container);
      arcaneCircles.push({ ...circle, outerSpeed: 22, innerSpeed: -36, duration: 1420 });

      addGlowBurst(fxCenter.x, fxCenter.y, '#6EE7B7', 40, areaR * 1.65, 0, 820, 0.52);
      addRing(fxCenter.x, fxCenter.y, '#6EE7B7', 16, areaR, 3.8, 0, 860);
      addRing(fxCenter.x, fxCenter.y, '#ECC35A', 12, areaR * 0.9, 2.4, 150, 840, [8, 6]);
      for (const pt of hitPoints) {
        addPillar(pt.x, pt.y + 18, '#6EE7B7', 26, 130, 60, 880);
        addGlowBurst(pt.x, pt.y, '#ECC35A', 18, 80, 80, 600, 0.65);
      }
      spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '𝄞'], ['#6EE7B7', '#ECC35A', '#FFFBEB'], 8, areaR * 0.72);
      spawnSprites(fxCenter.x, fxCenter.y, 26, ['#6EE7B7', '#ECC35A', '#FFFBEB'], {
        kind: 'bokeh',
        speedMin: 18,
        speedMax: 72,
        upDraft: 75,
        spread: areaR * 0.6,
        sizeMin: 14,
        sizeMax: 28,
      });
    } else if (style === 'ballad_of_valor') {
      mainDuration = 1520;
      const circle = createArcaneCircleGroup(fxCenter.x, fxCenter.y, areaR * 0.94, '#ECC35A', '#7C3B4F', 8);
      mainGroup.add(circle.container);
      arcaneCircles.push({ ...circle, outerSpeed: 34, innerSpeed: -52, duration: 1400 });

      addGlowBurst(fxCenter.x, fxCenter.y, '#ECC35A', 35, areaR * 1.5, 0, 740, 0.62);
      for (const pt of hitPoints) {
        addPillar(pt.x, pt.y + 20, '#ECC35A', 34, 175, 50, 920);
        addRing(pt.x, pt.y, '#ECC35A', 10, 48, 3.2, 50, 640);
      }
      spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♫', '✦', '𝄞'], ['#ECC35A', '#FFFBEB'], 7, areaR * 0.7, 70);
      spawnSprites(fxCenter.x, fxCenter.y, 24, ['#ECC35A', '#FFFBEB', '#7C3B4F'], {
        kind: 'spark',
        speedMin: 45,
        speedMax: 150,
        upDraft: 65,
        spread: areaR * 0.5,
      });
    } else if (style === 'melody_of_mesmerism') {
      mainDuration = 1580;
      spawnSprites(fxCenter.x, fxCenter.y, 12, ['#4F374F', '#7C3B4F', '#3B1D3B'], {
        kind: 'smoke',
        speedMin: 14,
        speedMax: 52,
        spread: areaR * 0.55,
        sizeMin: 56,
        sizeMax: 96,
        lifeMin: 950,
        lifeMax: 1450,
      });

      const hypno = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
      [0, Math.PI].forEach((off, idx) => {
        hypno.add(
          new Konva.Line({
            points: buildSpiralPoints(0, 0, 8, areaR * 0.92, 2.8, off, 46),
            tension: 0.48,
            stroke: idx === 0 ? '#7C3B4F' : '#ECC35A',
            strokeWidth: idx === 0 ? 5.5 : 2.6,
            lineCap: 'round',
            globalCompositeOperation: 'lighter',
          })
        );
      });
      mainGroup.add(hypno);
      spinners.push({ node: hypno, rotSpeed: -108, targetScale: 1, duration: 1450 });

      for (const pt of hitPoints) {
        addGlowBurst(pt.x, pt.y, '#C084FC', 18, 86, 100, 620, 0.65);
        addRing(pt.x, pt.y, '#ECC35A', 10, 44, 2.5, 110, 680, [6, 5]);
        spawnFloatGlyphs(pt.x, pt.y - 16, ['♪', '✦', '♫'], ['#ECC35A', '#C084FC', '#F472B6'], 4, 24, 110);
      }
    } else if (style === 'epic_tale_of_resilience') {
      mainDuration = 1480;
      const circle = createArcaneCircleGroup(fxCenter.x, fxCenter.y, areaR * 0.94, '#ECC35A', '#7C3B4F', 6);
      mainGroup.add(circle.container);
      arcaneCircles.push({ ...circle, outerSpeed: 28, innerSpeed: -42, duration: 1360 });

      addRing(fxCenter.x, fxCenter.y, '#ECC35A', 16, areaR, 4, 0, 740);
      for (const pt of hitPoints) {
        const ward = createArcaneCircleGroup(pt.x, pt.y, 34, '#ECC35A', '#FFFBEB', 6);
        mainGroup.add(ward.container);
        arcaneCircles.push({ ...ward, outerSpeed: -55, innerSpeed: 72, duration: 1180 });
      }
      spawnSprites(fxCenter.x, fxCenter.y, 20, ['#ECC35A', '#FFFBEB', '#7C3B4F'], {
        kind: 'bokeh',
        speedMin: 24,
        speedMax: 90,
        upDraft: 40,
        spread: areaR * 0.55,
      });
    } else if (style === 'grand_finale') {
      mainDuration = 1850;
      addPillar(fxCenter.x, fxCenter.y + 26, '#ECC35A', 84, 280, 0, 1150, true);
      addPillar(fxCenter.x - 54, fxCenter.y + 18, '#7C3B4F', 42, 230, 80, 980, true);
      addPillar(fxCenter.x + 54, fxCenter.y + 18, '#7C3B4F', 42, 230, 80, 980, true);

      const grandCircle = createArcaneCircleGroup(fxCenter.x, fxCenter.y, areaR * 0.96, '#ECC35A', '#7C3B4F', 8);
      mainGroup.add(grandCircle.container);
      arcaneCircles.push({ ...grandCircle, outerSpeed: 32, innerSpeed: -48, duration: 1720 });

      addGlowBurst(fxCenter.x, fxCenter.y, '#FFFBEB', 40, areaR * 2.1, 30, 780, 0.85);
      addRing(fxCenter.x, fxCenter.y, '#ECC35A', 18, areaR * 1.05, 6.5, 0, 920);
      addRing(fxCenter.x, fxCenter.y, '#7C3B4F', 14, areaR * 1.12, 5.5, 130, 940);
      addRing(fxCenter.x, fxCenter.y, '#FFFBEB', 16, areaR * 1.2, 2.8, 250, 960, [14, 8]);
      spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '♬', '𝄞'], ['#ECC35A', '#FFFBEB', '#7C3B4F', '#6EE7B7'], 14, areaR * 0.86, 50);
      spawnSprites(fxCenter.x, fxCenter.y, 38, ['#ECC35A', '#FFFBEB', '#7C3B4F', '#F4DDA7'], {
        kind: 'spark',
        speedMin: 80,
        speedMax: 260,
        sizeMin: 16,
        sizeMax: 32,
      });
    }

    // =========================================================================
    // 2. นาเดีย (Nadia Flosarest) — #979ABA / #F4DDA7 / #A4D0C1
    // =========================================================================
    else if (style === 'thorn_whip') {
      const p1 = fxOrigin;
      const p2 = hitPoints[0] || fxCenter;
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      const whipOuter = new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        tension: 0.55,
        stroke: '#A4D0C1',
        strokeWidth: 9.5,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      });
      const whipCore = new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        tension: 0.55,
        stroke: '#F4DDA7',
        strokeWidth: 3.2,
        dash: [7, 8],
        lineCap: 'round',
      });
      mainGroup.add(whipOuter, whipCore);
      customUpdaters.push((mt) => {
        const snap = Math.sin(Math.min(1, mt / 460) * Math.PI * 1.5);
        const bend = Math.min(64, len * 0.38) * snap;
        const pts = [p1.x, p1.y, mx + nx * bend, my + ny * bend, p2.x, p2.y];
        whipOuter.points(pts);
        whipCore.points(pts);
        const alpha = mt < 540 ? 0.96 : Math.max(0, 1 - (mt - 540) / 340);
        whipOuter.opacity(alpha * 0.85);
        whipCore.opacity(alpha);
      });

      addGlowBurst(p2.x, p2.y, '#A4D0C1', 18, 98, 60, 480, 0.85);
      addRing(p2.x, p2.y, '#F4DDA7', 42, 8, 3.2, 130, 440);
      spawnSprites(p2.x, p2.y, 18, ['#A4D0C1', '#F4DDA7', '#979ABA', '#6EE7B7'], {
        kind: 'petal',
        speedMin: 45,
        speedMax: 155,
        upDraft: 28,
        delayBase: 60,
        sizeMin: 16,
        sizeMax: 26,
      });
    } else if (style === 'natures_wrath') {
      const p1 = fxOrigin;
      const p2 = hitPoints[0] || fxCenter;
      const deg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;

      const trail = new Konva.Line({
        points: [p1.x, p1.y, p2.x, p2.y],
        stroke: '#A4D0C1',
        strokeWidth: 11,
        opacity: 0.62,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      });
      mainGroup.add(trail);
      customUpdaters.push((mt) => {
        trail.opacity(mt < 200 ? 0.68 : Math.max(0, 0.68 * (1 - (mt - 200) / 380)));
      });

      const lance = new Konva.Group({ x: p1.x, y: p1.y, rotation: deg });
      lance.add(createTaperedCutNode(58, 11, '#A4D0C1', '#FFFBEB'));
      mainGroup.add(lance);
      projectiles.push({ node: lance, p1, p2, duration: 210 });

      addGlowBurst(p2.x, p2.y, '#A4D0C1', 26, 136, 160, 560, 0.9);
      addRing(p2.x, p2.y, '#F4DDA7', 10, 62, 4, 160, 620);
      const impactFl = createOrganicFlowerNode(p2.x, p2.y, '#F4DDA7', '#FFFFFF', 1.15, 5);
      mainGroup.add(impactFl);
      blooms.push({ node: impactFl, delay: 160, maxScale: 1.18, rotSpeed: 72 });
      spawnSprites(p2.x, p2.y, 24, ['#A4D0C1', '#34D399', '#F4DDA7', '#979ABA'], {
        kind: 'petal',
        delayBase: 160,
        speedMin: 60,
        speedMax: 195,
        sizeMin: 16,
        sizeMax: 26,
      });
      spawnSprites(p2.x, p2.y, 12, ['#A4D0C1', '#FFFBEB'], { kind: 'spark', delayBase: 160 });
    } else if (style === 'vine_ensnarement') {
      mainDuration = 1600;
      addRing(fxCenter.x, fxCenter.y, '#A4D0C1', 12, areaR, 3.8, 0, 880, [10, 6]);
      spawnSprites(fxCenter.x, fxCenter.y, 10, ['#1F3B36', '#4C4F6B'], {
        kind: 'smoke',
        speedMin: 10,
        speedMax: 42,
        spread: areaR * 0.55,
        sizeMin: 48,
        sizeMax: 84,
      });

      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + rand(-0.18, 0.18);
        const endPt = {
          x: fxCenter.x + Math.cos(ang) * areaR * 0.92,
          y: fxCenter.y + Math.sin(ang) * areaR * 0.92,
        };
        const fullPts = buildJaggedPoints(fxCenter, endPt, 6, 13);
        const vine = new Konva.Line({
          points: fullPts,
          tension: 0.45,
          stroke: i % 2 === 0 ? '#A4D0C1' : '#979ABA',
          strokeWidth: 4.8,
          dash: [220, 220],
          dashOffset: 220,
          lineCap: 'round',
          globalCompositeOperation: 'lighter',
        });
        mainGroup.add(vine);
        customUpdaters.push((mt) => {
          const gp = easeOutCubic(Math.min(1, mt / 420));
          vine.dashOffset(220 * (1 - gp));
          vine.opacity(mt < 1100 ? 0.88 : Math.max(0, 0.88 * (1 - (mt - 1100) / 480)));
        });
      }

      hitPoints.forEach((pt, idx) => {
        const coil = new Konva.Group({ x: pt.x, y: pt.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
        [0, Math.PI].forEach((off, k) => {
          coil.add(
            new Konva.Line({
              points: buildSpiralPoints(0, 0, 10, 35, 2.3, off, 30),
              tension: 0.48,
              stroke: k === 0 ? '#34D399' : '#A4D0C1',
              strokeWidth: 5,
              lineCap: 'round',
              globalCompositeOperation: 'lighter',
            })
          );
        });
        mainGroup.add(coil);
        spinners.push({ node: coil, rotSpeed: 84, targetScale: 1, duration: 1450 });
        const bud = createOrganicFlowerNode(pt.x, pt.y - 12, '#979ABA', '#F4DDA7', 0.95, 5);
        mainGroup.add(bud);
        blooms.push({ node: bud, delay: 80 + idx * 65, maxScale: 1.08, rotSpeed: 48 });
        spawnSprites(pt.x, pt.y, 14, ['#A4D0C1', '#979ABA', '#F4DDA7'], {
          kind: 'petal',
          delayBase: 70,
          sizeMin: 15,
          sizeMax: 24,
        });
      });
    } else if (style === 'sylvan_shield') {
      mainDuration = 1500;
      const circle = createArcaneCircleGroup(fxCenter.x, fxCenter.y, areaR * 0.9, '#A4D0C1', '#F4DDA7', 6);
      mainGroup.add(circle.container);
      arcaneCircles.push({ ...circle, outerSpeed: 42, innerSpeed: -56, duration: 1380 });

      const lotus = createOrganicFlowerNode(fxCenter.x, fxCenter.y, '#A4D0C1', '#F4DDA7', 1.85, 6);
      mainGroup.add(lotus);
      blooms.push({ node: lotus, delay: 0, maxScale: 1.15, rotSpeed: 54 });

      for (const pt of hitPoints) {
        addGlowBurst(pt.x, pt.y, '#A4D0C1', 20, 86, 40, 620, 0.72);
        addRing(pt.x, pt.y, '#F4DDA7', 10, 42, 3, 40, 640);
      }
      spawnSprites(fxCenter.x, fxCenter.y, 20, ['#A4D0C1', '#F4DDA7', '#FFFBEB'], {
        kind: 'petal',
        speedMin: 30,
        speedMax: 115,
        upDraft: 32,
        spread: areaR * 0.45,
        sizeMin: 16,
        sizeMax: 26,
      });
    } else if (style === 'blossom_of_benevolence') {
      mainDuration = 1700;
      const petalPalette = ['#F4DDA7', '#A4D0C1', '#F9A8D4', '#979ABA'];
      addGlowBurst(fxCenter.x, fxCenter.y, '#F4DDA7', 42, areaR * 1.9, 0, 840, 0.62);
      addRing(fxCenter.x, fxCenter.y, '#A4D0C1', 16, areaR, 3.6, 0, 980);
      addRing(fxCenter.x, fxCenter.y, '#F4DDA7', 12, areaR * 0.85, 2.4, 150, 920, [10, 6]);

      const centerFl = createOrganicFlowerNode(fxCenter.x, fxCenter.y, '#F4DDA7', '#FFFBEB', 1.65, 5);
      mainGroup.add(centerFl);
      blooms.push({ node: centerFl, delay: 0, maxScale: 1.18, rotSpeed: 32 });

      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + rand(-0.2, 0.2);
        const dist = rand(ts * 0.55, areaR * 0.86);
        const fl = createOrganicFlowerNode(
          fxCenter.x + Math.cos(ang) * dist,
          fxCenter.y + Math.sin(ang) * dist,
          petalPalette[i % petalPalette.length],
          '#FFFBEB',
          rand(0.95, 1.42),
          5
        );
        mainGroup.add(fl);
        blooms.push({ node: fl, delay: 55 + i * 48, maxScale: 1.16, rotSpeed: rand(-55, 55) });
      }
      spawnSprites(fxCenter.x, fxCenter.y, 32, petalPalette, {
        kind: 'petal',
        speedMin: 35,
        speedMax: 140,
        upDraft: 42,
        spread: areaR * 0.45,
        sizeMin: 16,
        sizeMax: 28,
      });
      spawnSprites(fxCenter.x, fxCenter.y, 20, ['#F4DDA7', '#FFFBEB', '#A4D0C1'], {
        kind: 'bokeh',
        speedMin: 14,
        speedMax: 58,
        upDraft: 68,
        spread: areaR * 0.65,
        sizeMin: 12,
        sizeMax: 24,
      });
    } else if (style === 'wrath_of_the_ancient_tree') {
      mainDuration = 1880;
      const mandala = createArcaneCircleGroup(fxCenter.x, fxCenter.y, areaR * 0.96, '#F4DDA7', '#A4D0C1', 8);
      mainGroup.add(mandala.container);
      arcaneCircles.push({ ...mandala, outerSpeed: 20, innerSpeed: -32, duration: 1760 });

      const giantLotus = createOrganicFlowerNode(fxCenter.x, fxCenter.y, '#F4DDA7', '#FFFFFF', 2.45, 8);
      mainGroup.add(giantLotus);
      blooms.push({ node: giantLotus, delay: 30, maxScale: 1.22, rotSpeed: -24 });

      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const fl = createOrganicFlowerNode(
          fxCenter.x + Math.cos(ang) * areaR * 0.78,
          fxCenter.y + Math.sin(ang) * areaR * 0.78,
          i % 2 === 0 ? '#A4D0C1' : '#979ABA',
          '#F4DDA7',
          1.22,
          5
        );
        mainGroup.add(fl);
        blooms.push({ node: fl, delay: 90 + i * 45, maxScale: 1.14, rotSpeed: 42 });
      }
      addGlowBurst(fxCenter.x, fxCenter.y, '#F4DDA7', 50, areaR * 2.2, 0, 880, 0.75);
      addRing(fxCenter.x, fxCenter.y, '#A4D0C1', 20, areaR * 1.08, 6, 0, 1050);
      spawnSprites(fxCenter.x, fxCenter.y, 40, ['#F4DDA7', '#A4D0C1', '#979ABA', '#F9A8D4'], {
        kind: 'petal',
        speedMin: 55,
        speedMax: 210,
        upDraft: 40,
        spread: areaR * 0.35,
        sizeMin: 18,
        sizeMax: 30,
      });
      spawnSprites(fxCenter.x, fxCenter.y, 26, ['#FFFBEB', '#F4DDA7', '#A4D0C1'], {
        kind: 'bokeh',
        speedMin: 16,
        speedMax: 70,
        upDraft: 82,
        spread: areaR * 0.75,
        sizeMin: 14,
        sizeMax: 26,
      });
    }

    // =========================================================================
    // 3. เมเปิ้ล (Maple Nightshade) — #548CA6 / #CFF0FE / #90C4DA
    // =========================================================================
    else if (style === 'razor_dash') {
      const p1 = fxOrigin;
      const pDest = fxDest;
      const hitPt = hitPoints[0] || fxCenter;

      if (Math.hypot(pDest.x - p1.x, pDest.y - p1.y) > 8) {
        [0.18, 0.5, 0.82].forEach((ratio, idx) => {
          const gx = p1.x + (pDest.x - p1.x) * ratio;
          const gy = p1.y + (pDest.y - p1.y) * ratio;
          addGlowBurst(gx, gy, '#90C4DA', 58, 22, idx * 40, 480, 0.65);
          spawnSprites(gx, gy, 4, ['#548CA6', '#1E293B'], { kind: 'smoke', speedMax: 36, sizeMin: 34, sizeMax: 58, delayBase: idx * 35 });
        });
        const dashLine = new Konva.Line({
          points: [p1.x, p1.y, pDest.x, pDest.y],
          stroke: '#CFF0FE',
          strokeWidth: 7,
          lineCap: 'round',
          opacity: 0.7,
          globalCompositeOperation: 'lighter',
        });
        mainGroup.add(dashLine);
        customUpdaters.push((mt) => {
          dashLine.opacity(Math.max(0, 0.7 * (1 - mt / 420)));
        });
      }

      const angle = (Math.atan2(hitPt.y - p1.y, hitPt.x - p1.x) * 180) / Math.PI;
      const arcG = new Konva.Group({ x: hitPt.x, y: hitPt.y, rotation: angle - 48, scaleX: 0.25, scaleY: 0.25, opacity: 0 });
      arcG.add(createTaperedCrescentNode(42, Math.PI * 0.92, 14, '#90C4DA', '#FFFFFF'));
      mainGroup.add(arcG);
      slashes.push({ group: arcG, delay: 65, duration: 480, rotSpin: 145 });

      addGlowBurst(hitPt.x, hitPt.y, '#CFF0FE', 22, 118, 65, 440, 0.88);
      spawnSprites(hitPt.x, hitPt.y, 20, ['#CFF0FE', '#90C4DA', '#548CA6', '#FFFFFF'], {
        kind: 'spark',
        speedMin: 95,
        speedMax: 260,
        delayBase: 65,
      });
    } else if (style === 'vanish_strike') {
      const hitPt = hitPoints[0] || fxCenter;
      spawnSprites(fxOrigin.x, fxOrigin.y, 14, ['#0F172A', '#334155', '#548CA6'], {
        kind: 'smoke',
        speedMin: 16,
        speedMax: 68,
        sizeMin: 44,
        sizeMax: 84,
      });
      addRing(fxOrigin.x, fxOrigin.y, '#548CA6', 34, 6, 3, 0, 480);

      const xMark = new Konva.Group({ x: hitPt.x, y: hitPt.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
      const cut1 = createTaperedCutNode(94, 11, '#548CA6', '#CFF0FE');
      cut1.rotation(40);
      const cut2 = createTaperedCutNode(94, 11, '#90C4DA', '#FFFFFF');
      cut2.rotation(-40);
      xMark.add(cut1, cut2);
      mainGroup.add(xMark);
      slashes.push({ group: xMark, delay: 130, duration: 580 });

      addGlowBurst(hitPt.x, hitPt.y, '#CFF0FE', 26, 138, 130, 500, 0.92);
      spawnSprites(hitPt.x, hitPt.y, 24, ['#CFF0FE', '#90C4DA', '#548CA6', '#FFFFFF'], {
        kind: 'spark',
        delayBase: 130,
        speedMin: 100,
        speedMax: 270,
      });
    } else if (style === 'shadow_evasion') {
      spawnSprites(fxOrigin.x, fxOrigin.y, 14, ['#548CA6', '#90C4DA', '#1E293B'], {
        kind: 'smoke',
        speedMin: 26,
        speedMax: 95,
        sizeMin: 42,
        sizeMax: 78,
      });
      addGlowBurst(fxOrigin.x, fxOrigin.y, '#90C4DA', 56, 18, 0, 460, 0.7);
      if (Math.hypot(fxDest.x - fxOrigin.x, fxDest.y - fxOrigin.y) > 6) {
        const streak = new Konva.Line({
          points: [fxOrigin.x, fxOrigin.y, fxDest.x, fxDest.y],
          stroke: '#CFF0FE',
          strokeWidth: 6,
          dash: [12, 8],
          lineCap: 'round',
          globalCompositeOperation: 'lighter',
        });
        mainGroup.add(streak);
        customUpdaters.push((mt) => {
          streak.opacity(Math.max(0, 0.85 * (1 - mt / 480)));
        });
      }
      addRing(fxDest.x, fxDest.y, '#CFF0FE', 8, 48, 3.2, 80, 580);
      spawnSprites(fxDest.x, fxDest.y, 14, ['#CFF0FE', '#FFFFFF'], { kind: 'spark', delayBase: 80 });
    } else if (style === 'blink_step') {
      const rift1 = createConcaveRiftNode(fxOrigin.x, fxOrigin.y, '#548CA6', '#CFF0FE', 1.0);
      const rift2 = createConcaveRiftNode(fxDest.x, fxDest.y, '#CFF0FE', '#FFFFFF', 1.25);
      mainGroup.add(rift1, rift2);
      blooms.push({ node: rift1, delay: 0, maxScale: 1.05, rotSpeed: 0 });
      blooms.push({ node: rift2, delay: 65, maxScale: 1.18, rotSpeed: 0 });

      const flashOuter = new Konva.Line({
        points: [fxOrigin.x, fxOrigin.y, fxDest.x, fxDest.y],
        stroke: '#90C4DA',
        strokeWidth: 9,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      });
      const flashCore = new Konva.Line({
        points: [fxOrigin.x, fxOrigin.y, fxDest.x, fxDest.y],
        stroke: '#FFFFFF',
        strokeWidth: 2.8,
        lineCap: 'round',
      });
      mainGroup.add(flashOuter, flashCore);
      customUpdaters.push((mt) => {
        const a = mt < 200 ? 1 : Math.max(0, 1 - (mt - 200) / 340);
        flashOuter.opacity(a * 0.8);
        flashCore.opacity(a);
      });

      addRing(fxDest.x, fxDest.y, '#CFF0FE', 10, 62, 4, 65, 660);
      spawnSprites(fxOrigin.x, fxOrigin.y, 8, ['#334155', '#548CA6'], { kind: 'smoke', sizeMin: 36, sizeMax: 64 });
      spawnSprites(fxDest.x, fxDest.y, 20, ['#CFF0FE', '#90C4DA', '#FFFFFF'], { kind: 'spark', delayBase: 65 });
    } else if (style === 'phantom_eclipse') {
      mainDuration = 1800;
      spawnSprites(fxCenter.x, fxCenter.y, 16, ['#090B12', '#1E293B', '#548CA6'], {
        kind: 'smoke',
        speedMin: 24,
        speedMax: 95,
        spread: areaR * 0.55,
        sizeMin: 68,
        sizeMax: 120,
        lifeMin: 950,
        lifeMax: 1650,
      });

      const eclipse = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.15, scaleY: 0.15, opacity: 0 });
      eclipse.add(
        new Konva.Circle({
          radius: areaR * 0.94,
          fill: 'rgba(6, 9, 18, 0.62)',
          stroke: '#CFF0FE',
          strokeWidth: 3.5,
        }),
        new Konva.Circle({
          radius: areaR * 0.94,
          stroke: '#90C4DA',
          strokeWidth: 11,
          opacity: 0.65,
          globalCompositeOperation: 'lighter',
        }),
        new Konva.Circle({
          x: 10,
          y: -8,
          radius: areaR * 0.52,
          fill: '#05070E',
          stroke: '#CFF0FE',
          strokeWidth: 2.5,
        })
      );
      mainGroup.add(eclipse);
      spinners.push({ node: eclipse, rotSpeed: -24, targetScale: 1, duration: 1620 });

      for (let i = 0; i < 6; i++) {
        const deg = (i / 6) * 180 + rand(-14, 14);
        const sg = new Konva.Group({
          x: fxCenter.x + rand(-28, 28),
          y: fxCenter.y + rand(-28, 28),
          rotation: deg,
          scaleX: 0.2,
          scaleY: 0.2,
          opacity: 0,
        });
        sg.add(createTaperedCutNode(areaR * 1.95, 13, i % 2 === 0 ? '#CFF0FE' : '#548CA6', '#FFFFFF'));
        mainGroup.add(sg);
        slashes.push({ group: sg, delay: 80 + i * 75, duration: 480 });
      }
      addGlowBurst(fxCenter.x, fxCenter.y, '#CFF0FE', 36, areaR * 1.85, 90, 680, 0.72);
      spawnSprites(fxCenter.x, fxCenter.y, 38, ['#CFF0FE', '#90C4DA', '#548CA6', '#FFFFFF'], {
        kind: 'spark',
        speedMin: 110,
        speedMax: 290,
        delayBase: 90,
      });
    }

    // =========================================================================
    // 4. เอลรันโด (Elrando Tempertia) — #FFD758 / #FFEDB9 / #FCE59A
    // =========================================================================
    else if (style === 'luminous_bolt') {
      const p1 = fxOrigin;
      const p2 = hitPoints[0] || fxCenter;
      const deg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;

      const trail = new Konva.Line({
        points: [p1.x, p1.y, p2.x, p2.y],
        stroke: '#FFD758',
        strokeWidth: 9,
        opacity: 0.72,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      });
      mainGroup.add(trail);
      customUpdaters.push((mt) => {
        trail.opacity(mt < 190 ? 0.78 : Math.max(0, 0.78 * (1 - (mt - 190) / 360)));
      });

      const comet = new Konva.Group({ x: p1.x, y: p1.y, rotation: deg });
      comet.add(createTaperedCutNode(66, 9.5, '#FFD758', '#FFFFFF'));
      mainGroup.add(comet);
      projectiles.push({ node: comet, p1, p2, duration: 190 });

      addScorchDecal(p2.x, p2.y, '#FFD758', 84, 150, 1250);
      addGlowBurst(p2.x, p2.y, '#FFFBEB', 24, 134, 150, 480, 0.95);
      addRing(p2.x, p2.y, '#FFD758', 10, 56, 3.8, 150, 540);
      spawnSprites(p2.x, p2.y, 22, ['#FFD758', '#FFEDB9', '#FFFFFF'], {
        kind: 'spark',
        delayBase: 150,
        speedMin: 95,
        speedMax: 250,
      });
    } else if (style === 'forked_lightning') {
      mainDuration = 1520;
      let prev = fxOrigin;
      hitPoints.forEach((pt, idx) => {
        const d = idx * 105;
        addBolt(prev, pt, '#FFD758', 22, 10.5, d, 740, true);
        addScorchDecal(pt.x, pt.y, '#FFD758', 92, d, 1350);
        addGlowBurst(pt.x, pt.y, '#FFFBEB', 24, 128, d, 460, 0.92);
        addRing(pt.x, pt.y, '#FCE59A', 10, 54, 3.8, d, 580);
        spawnSprites(pt.x, pt.y, 18, ['#FFD758', '#FFEDB9', '#FFFFFF', '#7DD3FC'], {
          kind: 'spark',
          delayBase: d,
          speedMin: 95,
          speedMax: 245,
        });
        prev = pt;
      });
    } else if (style === 'lightning_shackles') {
      mainDuration = 1580;
      const hitPt = hitPoints[0] || fxCenter;
      if (Math.hypot(hitPt.x - fxOrigin.x, hitPt.y - fxOrigin.y) > 16) {
        addBolt(fxOrigin, hitPt, '#FFD758', 16, 8, 0, 560, false);
      }

      addScorchDecal(hitPt.x, hitPt.y, '#FFD758', 104, 60, 1450);
      const circle = createArcaneCircleGroup(hitPt.x, hitPt.y, 40, '#FFD758', '#FCE59A', 4);
      mainGroup.add(circle.container);
      arcaneCircles.push({ ...circle, outerSpeed: 48, innerSpeed: -68, duration: 1450 });

      addBolt({ x: hitPt.x - 26, y: hitPt.y - 24 }, { x: hitPt.x + 26, y: hitPt.y + 24 }, '#FFEDB9', 11, 6, 80, 960, false);
      addBolt({ x: hitPt.x + 26, y: hitPt.y - 24 }, { x: hitPt.x - 26, y: hitPt.y + 24 }, '#FFD758', 11, 6, 120, 960, false);
      addGlowBurst(hitPt.x, hitPt.y, '#FFD758', 24, 114, 70, 560, 0.82);
      spawnSprites(hitPt.x, hitPt.y, 20, ['#FFD758', '#FFEDB9', '#FFFFFF'], {
        kind: 'spark',
        delayBase: 70,
        speedMin: 70,
        speedMax: 195,
      });
    } else if (style === 'wrath_of_lightning') {
      mainDuration = 1560;
      const hitPt = hitPoints[0] || fxCenter;
      const skyPt = { x: hitPt.x + rand(-18, 18), y: hitPt.y - 270 };

      addScorchDecal(hitPt.x, hitPt.y, '#FFD758', 132, 0, 1500);
      addPillar(hitPt.x, hitPt.y + 12, '#FFD758', 46, 280, 0, 480, true);
      addBolt(skyPt, hitPt, '#FFD758', 24, 16, 0, 780, true);
      addBolt({ x: skyPt.x + 14, y: skyPt.y }, hitPt, '#FFEDB9', 18, 8, 35, 700, false);
      addGlowBurst(hitPt.x, hitPt.y, '#FFFFFF', 36, 180, 0, 560, 0.98);
      addRing(hitPt.x, hitPt.y, '#FFD758', 14, 82, 5.2, 0, 700);
      addRing(hitPt.x, hitPt.y, '#FFEDB9', 10, 62, 2.8, 90, 620, [10, 6]);
      spawnSprites(hitPt.x, hitPt.y, 10, ['#18181B', '#3F3F46'], {
        kind: 'smoke',
        speedMin: 25,
        speedMax: 85,
        sizeMin: 46,
        sizeMax: 86,
      });
      spawnSprites(hitPt.x, hitPt.y, 28, ['#FFD758', '#FFEDB9', '#FFFFFF', '#7DD3FC'], {
        kind: 'spark',
        speedMin: 110,
        speedMax: 290,
      });
    } else if (style === 'cataclysmic_horizon') {
      mainDuration = 1920;
      spawnSprites(fxCenter.x, fxCenter.y, 16, ['#1E1B2E', '#332C44', '#52442A'], {
        kind: 'smoke',
        speedMin: 20,
        speedMax: 80,
        spread: areaR * 0.65,
        sizeMin: 76,
        sizeMax: 132,
        lifeMin: 1050,
        lifeMax: 1750,
      });

      const stormCircle = createArcaneCircleGroup(fxCenter.x, fxCenter.y, areaR * 0.96, '#FFD758', '#FCE59A', 8);
      mainGroup.add(stormCircle.container);
      arcaneCircles.push({ ...stormCircle, outerSpeed: -56, innerSpeed: 84, duration: 1780 });

      const strikes = [
        fxCenter,
        ...hitPoints,
        { x: fxCenter.x - ts * 1.3, y: fxCenter.y - ts * 0.9 },
        { x: fxCenter.x + ts * 1.3, y: fxCenter.y + ts * 0.8 },
        { x: fxCenter.x + ts * 1.0, y: fxCenter.y - ts * 1.2 },
        { x: fxCenter.x - ts * 1.1, y: fxCenter.y + ts * 1.1 },
        { x: fxCenter.x, y: fxCenter.y - ts * 1.4 },
      ].slice(0, 8);

      strikes.forEach((pt, idx) => {
        const d = idx * 85;
        addScorchDecal(pt.x, pt.y, '#FFD758', 96, d, 1450);
        addBolt({ x: pt.x + rand(-36, 36), y: pt.y - 250 }, pt, '#FFD758', 22, 13, d, 660, true);
        addGlowBurst(pt.x, pt.y, '#FFFBEB', 26, 148, d, 480, 0.9);
      });

      addRing(fxCenter.x, fxCenter.y, '#FFD758', 20, areaR * 1.08, 6.5, 0, 1080);
      addRing(fxCenter.x, fxCenter.y, '#FFEDB9', 14, areaR * 1.16, 3.6, 160, 1020, [14, 8]);
      spawnSprites(fxCenter.x, fxCenter.y, 44, ['#FFD758', '#FFEDB9', '#FFFFFF', '#7DD3FC'], {
        kind: 'spark',
        speedMin: 110,
        speedMax: 310,
        sizeMin: 16,
        sizeMax: 32,
      });
    }

    // =========================================================================
    // 5. มอนสเตอร์ (Monster Strike)
    // =========================================================================
    else if (style === 'monster_strike') {
      const hitPt = hitPoints[0] || fxCenter;
      const clawG = new Konva.Group({ x: hitPt.x, y: hitPt.y, rotation: -32, scaleX: 0.25, scaleY: 0.25, opacity: 0 });
      clawG.add(createCurvedClawNode('#E11D48', '#FFE4E6'));
      mainGroup.add(clawG);
      slashes.push({ group: clawG, delay: 0, duration: 540, rotSpin: 26 });

      addGlowBurst(hitPt.x, hitPt.y, '#FB7185', 22, 126, 0, 480, 0.86);
      spawnSprites(hitPt.x, hitPt.y, 8, ['#4C0519', '#881337'], {
        kind: 'smoke',
        speedMin: 24,
        speedMax: 78,
        sizeMin: 40,
        sizeMax: 74,
      });
      spawnSprites(hitPt.x, hitPt.y, 20, ['#FB7185', '#E11D48', '#FDA4AF', '#FFFBEB'], {
        kind: 'spark',
        speedMin: 85,
        speedMax: 240,
      });
    } else {
      addGlowBurst(fxCenter.x, fxCenter.y, color, 24, 128, 0, 520, 0.85);
      addRing(fxCenter.x, fxCenter.y, color, 12, areaR, 3.8, 0, 800);
      spawnSprites(fxCenter.x, fxCenter.y, 18, [color, '#FFFBEB'], { kind: 'spark' });
    }

    // ==================== ลูปอนิเมชั่น 60fps (ง้างร่าย -> ปล่อยเอฟเฟกต์หลัก) ====================
    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const t = frame.time;
      const dtSec = Math.min(0.05, (frame.timeDiff || 16) / 1000);

      // เฟส 1: วงเวทร่ายใต้เท้าผู้ร่าย (Cast Anticipation)
      if (launchDelay > 0 && castCircle) {
        const castEnd = launchDelay + 260;
        if (t <= castEnd) {
          const chargeP = Math.min(1, t / launchDelay);
          const sc = 0.25 + easeOutExpo(chargeP) * 0.85;
          castCircle.container.scale({ x: sc, y: sc });
          castCircle.outer.rotation((t / 1000) * (isBurst ? 115 : 85));
          castCircle.inner.rotation(-(t / 1000) * (isBurst ? 160 : 120));

          const fadeAlpha =
            t < launchDelay
              ? Math.min(1, t / 85)
              : Math.max(0, 1 - (t - launchDelay) / 260);
          castCircle.container.opacity(fadeAlpha * 0.94);

          if (castCoreGlow) {
            castCoreGlow.opacity(
              t < launchDelay
                ? Math.pow(chargeP, 1.4) * (isBurst ? 0.92 : 0.72)
                : fadeAlpha * 0.75
            );
          }

          // ดึงละอองพลังรวบเข้าหาศูนย์กลางผู้ร่าย
          for (const gm of gatherMotes) {
            const dist = gm.startDist * (1 - easeOutCubic(chargeP));
            gm.node.position({
              x: fxOrigin.x + Math.cos(gm.ang + chargeP * 1.4) * dist,
              y: fxOrigin.y + Math.sin(gm.ang + chargeP * 1.4) * dist,
            });
            gm.node.opacity(t < launchDelay ? Math.sin(chargeP * Math.PI) * 0.92 : 0);
          }
        } else {
          castGroup.visible(false);
        }
      }

      // เฟส 2: เอฟเฟกต์หลักหลังครบเวลาจังหวะง้างร่าย
      const mt = t - launchDelay;
      if (mt < 0) return;

      if (!mainGroup.visible()) {
        mainGroup.visible(true);
      }

      const mp = Math.min(1, mt / mainDuration);

      for (const fn of customUpdaters) {
        fn(mt, dtSec);
      }

      for (const b of bolts) {
        const lt = mt - b.delay;
        if (lt < 0 || lt > b.duration) {
          b.glow.opacity(0);
          b.mid.opacity(0);
          b.core.opacity(0);
          b.branches.forEach((br) => br.opacity(0));
          continue;
        }
        if (lt - b.lastTick > 48) {
          b.lastTick = lt;
          const pts = buildJaggedPoints(b.p1, b.p2, 8, b.jitter);
          b.glow.points(pts);
          b.mid.points(pts);
          b.core.points(pts);
          for (const br of b.branches) {
            const idx = Math.floor(rand(2, pts.length / 2 - 2)) * 2;
            const bx = pts[idx] ?? b.p1.x;
            const by = pts[idx + 1] ?? b.p1.y;
            br.points(buildJaggedPoints({ x: bx, y: by }, { x: bx + rand(-56, 56), y: by + rand(-56, 56) }, 3, 11));
          }
        }
        const bp = lt / b.duration;
        const alpha = bp < 0.55 ? 0.72 + Math.random() * 0.28 : Math.max(0, 1 - (bp - 0.55) / 0.45);
        b.glow.opacity(alpha * 0.78);
        b.mid.opacity(alpha * 0.94);
        b.core.opacity(alpha);
        b.branches.forEach((br) => br.opacity(alpha * 0.72));
      }

      for (const gb of glowBursts) {
        const lt = mt - gb.delay;
        if (lt < 0 || lt > gb.duration) {
          gb.node.opacity(0);
          continue;
        }
        const gp = lt / gb.duration;
        const sz = Math.max(2, gb.startSize + (gb.endSize - gb.startSize) * easeOutExpo(gp));
        gb.node.width(sz);
        gb.node.height(sz);
        gb.node.offsetX(sz / 2);
        gb.node.offsetY(sz / 2);
        const alpha = gp < 0.14 ? (gp / 0.14) * gb.peak : Math.pow(1 - (gp - 0.14) / 0.86, 1.5) * gb.peak;
        gb.node.opacity(Math.max(0, alpha));
      }

      for (const dc of decals) {
        const lt = mt - dc.delay;
        if (lt < 0 || lt > dc.duration) {
          dc.node.opacity(0);
          continue;
        }
        const dp = lt / dc.duration;
        dc.node.opacity(dp < 0.1 ? (dp / 0.1) * 0.85 : Math.max(0, (1 - (dp - 0.1) / 0.9) * 0.85));
      }

      for (const r of rings) {
        const lt = mt - r.delay;
        if (lt < 0 || lt > r.duration) {
          r.node.opacity(0);
          continue;
        }
        const rp = lt / r.duration;
        const eased = easeOutExpo(rp);
        r.node.radius(Math.max(1, r.startR + (r.endR - r.startR) * eased));
        r.node.strokeWidth(Math.max(0.8, r.strokeWidth * (1 - rp * 0.65)));
        r.node.opacity(Math.pow(1 - rp, 1.35) * 0.92);
      }

      for (const pl of pillars) {
        const lt = mt - pl.delay;
        if (lt < 0 || lt > pl.duration) {
          pl.node.opacity(0);
          continue;
        }
        const pp = lt / pl.duration;
        const alpha = pp < 0.16 ? pp / 0.16 : Math.pow(1 - (pp - 0.16) / 0.84, 1.4);
        const w = pl.baseW * (0.55 + Math.sin(pp * Math.PI) * 0.6);
        pl.node.width(w);
        pl.node.x(pl.cx - w / 2);
        pl.node.opacity(alpha * 0.84);
      }

      for (const ac of arcaneCircles) {
        const ap = Math.min(1, mt / ac.duration);
        const sc = Math.max(0.05, 0.2 + easeOutExpo(Math.min(1, ap / 0.24)) * 0.8);
        ac.container.scale({ x: sc, y: sc });
        ac.outer.rotation((mt / 1000) * ac.outerSpeed);
        ac.inner.rotation((mt / 1000) * ac.innerSpeed);
        const alpha = ap < 0.15 ? ap / 0.15 : ap < 0.65 ? 1 : Math.max(0, 1 - (ap - 0.65) / 0.35);
        ac.container.opacity(alpha * 0.92);
      }

      for (const sp of spinners) {
        const spP = Math.min(1, mt / sp.duration);
        const sc = Math.max(0.05, (0.2 + easeOutExpo(Math.min(1, spP / 0.22)) * 0.8) * sp.targetScale);
        sp.node.scale({ x: sc, y: sc });
        sp.node.rotation((mt / 1000) * sp.rotSpeed);
        sp.node.opacity(spP < 0.66 ? 0.92 : Math.max(0, (1 - (spP - 0.66) / 0.34) * 0.92));
      }

      for (const pr of projectiles) {
        const pp = Math.min(1, mt / pr.duration);
        const ep = easeOutCubic(pp);
        pr.node.position({
          x: pr.p1.x + (pr.p2.x - pr.p1.x) * ep,
          y: pr.p1.y + (pr.p2.y - pr.p1.y) * ep,
        });
        pr.node.opacity(pp < 1 ? 1 : 0);
      }

      for (const bl of blooms) {
        const lt = mt - bl.delay;
        if (lt < 0) {
          bl.node.opacity(0);
          continue;
        }
        const bp = Math.min(1, lt / 1200);
        const grow = bp < 0.22 ? easeOutExpo(bp / 0.22) * 1.14 : 1.14 - ((bp - 0.22) / 0.78) * 0.18;
        const sc = Math.max(0.01, grow * bl.maxScale);
        bl.node.scale({ x: sc, y: sc });
        bl.node.rotation((lt / 1000) * bl.rotSpeed);
        bl.node.opacity(bp < 0.65 ? 0.96 : Math.max(0, 1 - (bp - 0.65) / 0.35));
      }

      for (const ft of floatTexts) {
        const lt = mt - ft.delay;
        if (lt < 0 || lt > ft.duration) {
          ft.node.opacity(0);
          continue;
        }
        const fp = lt / ft.duration;
        const sec = lt / 1000;
        ft.node.position({
          x: ft.x0 + Math.sin(sec * 5 + ft.phase) * 12,
          y: ft.y0 + ft.vy * sec,
        });
        ft.node.opacity(fp < 0.16 ? fp / 0.16 : Math.pow(1 - (fp - 0.16) / 0.84, 1.4));
      }

      for (const sl of slashes) {
        const lt = mt - sl.delay;
        if (lt < 0 || lt > sl.duration) {
          sl.group.opacity(0);
          continue;
        }
        const sp = lt / sl.duration;
        const sc = 0.28 + easeOutExpo(Math.min(1, sp / 0.26)) * 0.96;
        sl.group.scale({ x: sc, y: sc });
        if (sl.rotSpin) {
          sl.group.rotation(sl.group.rotation() + sl.rotSpin * dtSec * (1 - sp * 0.7));
        }
        sl.group.opacity(sp < 0.32 ? 1 : Math.pow(1 - (sp - 0.32) / 0.68, 1.4));
      }

      for (const pt of particles) {
        const lt = mt - pt.delay;
        if (lt < 0 || lt > pt.maxLife) {
          pt.node.opacity(0);
          continue;
        }
        const pp = lt / pt.maxLife;
        const sway = pt.kind === 'petal' ? Math.sin(lt * 0.006 + pt.swayPhase) * 28 * dtSec : 0;
        pt.vy += pt.gravity * dtSec;
        pt.node.x(pt.node.x() + pt.vx * dtSec + sway);
        pt.node.y(pt.node.y() + pt.vy * dtSec);
        pt.vx *= pt.drag;
        pt.vy *= pt.drag;

        if (pt.kind === 'spark') {
          pt.node.rotation((Math.atan2(pt.vy, pt.vx) * 180) / Math.PI);
        } else {
          pt.node.rotation(pt.node.rotation() + pt.rotSpeed * dtSec);
        }

        const sc =
          pt.kind === 'smoke'
            ? pt.baseScale * (0.75 + pp * 1.15)
            : pt.baseScale * (1 - pp * 0.45);
        pt.node.scale({ x: sc, y: sc });

        const maxOp = pt.kind === 'smoke' ? 0.62 : 0.96;
        const fade = pp < 0.14 ? pp / 0.14 : Math.pow(1 - (pp - 0.14) / 0.86, 1.35);
        pt.node.opacity(fade * maxOp);
      }

      if (mp > 0.85) {
        mainGroup.opacity(Math.max(0, 1 - (mp - 0.85) / 0.15));
      }

      if (mp >= 1) {
        mainGroup.opacity(0);
        anim.stop();
      }
    }, layer);

    anim.start();

    return () => {
      anim.stop();
      root.destroyChildren();
      root.opacity(1);
    };
  }, [vfx.id]);

  return <Group ref={groupRef} listening={false} />;
}

// ==================== แอนิเมชันพื้นอาณาเขตค้างบนแมพ ====================
function SingleAnimatedZone({ zone, cols, rows, tileSize }) {
  const groupRef = useRef(null);

  useEffect(() => {
    const root = groupRef.current;
    if (!root) return;

    const layer = root.getLayer();
    const radiusFt = zone.radiusFt ?? 2;
    const minCol = Math.max(0, zone.col - radiusFt);
    const maxCol = Math.min(cols - 1, zone.col + radiusFt);
    const minRow = Math.max(0, zone.row - radiusFt);
    const maxRow = Math.min(rows - 1, zone.row + radiusFt);

    const boxX = minCol * tileSize + 4;
    const boxY = minRow * tileSize + 4;
    const boxW = (maxCol - minCol + 1) * tileSize - 8;
    const boxH = (maxRow - minRow + 1) * tileSize - 8;
    const center = gridToCenterPx(zone.col, zone.row, tileSize);

    const isTree = zone.abilityId === 'wrath_of_the_ancient_tree' || zone.icon === '🌳';
    const color = zone.color || (isTree ? '#A4D0C1' : '#FFD758');

    const bgRect = new Konva.Rect({
      x: boxX,
      y: boxY,
      width: boxW,
      height: boxH,
      cornerRadius: 14,
      fill: rgba(color, 0.14),
      stroke: color,
      strokeWidth: 2.2,
      dash: [10, 6],
      shadowColor: color,
      shadowBlur: 18,
      shadowOpacity: 0.6,
    });
    root.add(bgRect);

    const magic = createArcaneCircleGroup(
      center.x,
      center.y,
      Math.min(boxW, boxH) * 0.36,
      color,
      isTree ? '#F4DDA7' : '#FFEDB9',
      isTree ? 8 : 6
    );
    magic.container.scale({ x: 1, y: 1 });
    magic.container.opacity(0.68);
    root.add(magic.container);

    const ambientFlowers = [];
    const ambientBolts = [];
    const ambientMotes = [];

    if (isTree) {
      const petalColors = ['#F4DDA7', '#A4D0C1', '#F9A8D4', '#979ABA'];
      const points = [
        { x: boxX + 26, y: boxY + 28 },
        { x: boxX + boxW - 26, y: boxY + 28 },
        { x: boxX + 26, y: boxY + boxH - 26 },
        { x: boxX + boxW - 26, y: boxY + boxH - 26 },
        { x: center.x, y: center.y },
      ];
      points.forEach((pt, idx) => {
        const fl = createOrganicFlowerNode(pt.x, pt.y, petalColors[idx % petalColors.length], '#FFFBEB', 0.92, 5);
        fl.scale({ x: 0.9, y: 0.9 });
        root.add(fl);
        ambientFlowers.push({ node: fl, phase: idx * 1.1 });
      });

      const moteSprite = getGlowSprite('#F4DDA7');
      if (moteSprite) {
        for (let i = 0; i < 8; i++) {
          const mx = rand(boxX + 16, boxX + boxW - 16);
          const my = rand(boxY + 16, boxY + boxH - 16);
          const sz = rand(12, 22);
          const m = new Konva.Image({
            image: moteSprite,
            x: mx,
            y: my,
            width: sz,
            height: sz,
            offsetX: sz / 2,
            offsetY: sz / 2,
            opacity: 0.55,
            globalCompositeOperation: 'lighter',
          });
          root.add(m);
          ambientMotes.push({ node: m, x0: mx, y0: my, phase: rand(0, Math.PI * 2), spd: rand(1.4, 2.6) });
        }
      }
    } else {
      for (let i = 0; i < 2; i++) {
        const bolt = new Konva.Line({
          points: [center.x, center.y, center.x, center.y],
          stroke: '#FFD758',
          strokeWidth: 3.4,
          lineCap: 'round',
          opacity: 0,
          globalCompositeOperation: 'lighter',
        });
        root.add(bolt);
        ambientBolts.push(bolt);
      }
    }

    const label = new Konva.Text({
      x: boxX + 10,
      y: boxY + 8,
      text: `${zone.icon || '✦'} ${zone.name} (${zone.remainingTurns}T)`,
      fontSize: 12,
      fontStyle: 'bold',
      fontFamily: 'Noto Sans Thai',
      fill: '#FFFBEB',
      stroke: '#0A0C12',
      strokeWidth: 3.5,
      fillAfterStrokeEnabled: true,
    });
    root.add(label);

    let lastZap = 0;
    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const t = frame.time;
      const sec = t / 1000;
      magic.outer.rotation(sec * (isTree ? 12 : -28));
      magic.inner.rotation(sec * (isTree ? -18 : 40));
      bgRect.dashOffset(-sec * 18);

      if (isTree) {
        for (const fl of ambientFlowers) {
          const pulse = 0.88 + Math.sin(t * 0.0028 + fl.phase) * 0.14;
          fl.node.scale({ x: pulse, y: pulse });
          fl.node.rotation(sec * 14 + fl.phase * 40);
        }
        for (const mt of ambientMotes) {
          mt.node.x(mt.x0 + Math.sin(sec * mt.spd + mt.phase) * 10);
          mt.node.y(mt.y0 + Math.cos(sec * (mt.spd * 0.8) + mt.phase) * 10);
          mt.node.opacity(0.32 + (Math.sin(sec * 2.4 + mt.phase) + 1) * 0.3);
        }
      } else {
        if (t - lastZap > 380) {
          lastZap = t;
          for (const b of ambientBolts) {
            const p1 = { x: rand(boxX + 18, boxX + boxW - 18), y: rand(boxY + 18, boxY + boxH - 18) };
            const p2 = { x: p1.x + rand(-74, 74), y: p1.y + rand(-74, 74) };
            b.points(buildJaggedPoints(p1, p2, 5, 13));
            b.opacity(0.92);
          }
        } else {
          for (const b of ambientBolts) {
            b.opacity(Math.max(0, b.opacity() - 0.06));
          }
        }
      }
    }, layer);

    anim.start();

    return () => {
      anim.stop();
      root.destroyChildren();
    };
  }, [zone.id, zone.remainingTurns, zone.col, zone.row, zone.radiusFt, cols, rows, tileSize]);

  return <Group ref={groupRef} listening={false} />;
}

export function AnimatedGroundZones({ zones = [], cols, rows, tileSize }) {
  return (
    <>
      {zones.map((zone) => (
        <SingleAnimatedZone
          key={zone.id}
          zone={zone}
          cols={cols}
          rows={rows}
          tileSize={tileSize}
        />
      ))}
    </>
  );
}

export default function SkillVfxLayer({ vfxList = [], tokens = [], tileSize }) {
  return (
    <>
      {vfxList.map((vfx) => (
        <SingleVfxEffect
          key={`vfx-${vfx.id}`}
          vfx={vfx}
          tokens={tokens}
          tileSize={tileSize}
        />
      ))}
    </>
  );
}