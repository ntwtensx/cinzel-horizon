import Konva from 'konva';

const SPRITE_CACHE = new Map();

export function rand(min, max) {
  return min + Math.random() * (max - min);
}

export function easeOutExpo(x) {
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function easeOutCubic(x) {
  return 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
}

export function hexToRgb(hex) {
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

export function rgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// ระบุลายวงแหวนเวทประจำตัวละครจากชื่อสกิลหรือ characterId
export function resolveSigilVariant(style = '', characterId = '') {
  if (
    characterId === 'nadia' ||
    [
      'thorn_whip',
      'natures_wrath',
      'vine_ensnarement',
      'sylvan_shield',
      'blossom_of_benevolence',
      'wrath_of_the_ancient_tree',
    ].includes(style)
  ) {
    return 'nadia';
  }
  if (
    characterId === 'demian' ||
    [
      'vicious_chord',
      'symphony_of_healing',
      'ballad_of_valor',
      'melody_of_mesmerism',
      'epic_tale_of_resilience',
      'grand_finale',
    ].includes(style)
  ) {
    return 'demian';
  }
  if (
    characterId === 'maple' ||
    [
      'razor_dash',
      'vanish_strike',
      'shadow_evasion',
      'blink_step',
      'phantom_eclipse',
    ].includes(style)
  ) {
    return 'maple';
  }
  if (
    characterId === 'elrando' ||
    [
      'luminous_bolt',
      'forked_lightning',
      'lightning_shackles',
      'wrath_of_lightning',
      'cataclysmic_horizon',
    ].includes(style)
  ) {
    return 'elrando';
  }
  if (style === 'monster_strike') {
    return 'monster';
  }
  return 'arcane';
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

// ==================== Offscreen Sprites ====================
export function getGlowSprite(hex) {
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

export function getSmokeSprite(hex) {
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

export function getSparkSprite(hex) {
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

export function getPetalSprite(hex, tipHex = '#FFFBEB') {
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

export function getShardSprite(hex, coreHex = '#FFFFFF') {
  return getCachedCanvas(`shard:${hex}:${coreHex}`, 48, 28, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, rgba(coreHex, 0.95));
    grad.addColorStop(0.55, rgba(hex, 0.85));
    grad.addColorStop(1, rgba(hex, 0.25));

    ctx.beginPath();
    ctx.moveTo(2, h * 0.55);
    ctx.lineTo(w * 0.38, 3);
    ctx.lineTo(w - 2, h * 0.42);
    ctx.lineTo(w * 0.52, h - 3);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  });
}

export function getStarSprite(hex) {
  return getCachedCanvas(`star:${hex}`, 64, 64, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, cx);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.3, rgba(hex, 0.85));
    g.addColorStop(1, rgba(hex, 0));

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, 2);
    ctx.quadraticCurveTo(cx + 3, cy - 3, w - 2, cy);
    ctx.quadraticCurveTo(cx + 3, cy + 3, cx, h - 2);
    ctx.quadraticCurveTo(cx - 3, cy + 3, 2, cy);
    ctx.quadraticCurveTo(cx - 3, cy - 3, cx, 2);
    ctx.closePath();
    ctx.fill();
  });
}

export function getScorchSprite(emberHex = '#FFD758') {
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
    ctx.strokeStyle = rgba(emberHex, 0.58);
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

// ==================== ตัวช่วยสร้างพิกัดเส้น & เถาวัลย์โค้งพริ้วมีหนาม ====================
export function buildJaggedPoints(p1, p2, segments = 7, jitter = 18) {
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

export function buildSineWavePoints(p1, p2, cycles = 3, amp = 14, phase = 0, steps = 28) {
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

export function buildSpiralPoints(cx, cy, startR, endR, turns = 2.6, offsetAng = 0, steps = 36) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = offsetAng + t * Math.PI * 2 * turns;
    const r = startR + (endR - startR) * t;
    pts.push(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
  }
  return pts;
}

// สุ่มจุดเถาวัลย์โค้งพริ้วเป็นคลื่นธรรมชาติ (คืน Array ของ {x, y})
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

// วาดเถาวัลย์โค้งพริ้วพร้อมหนามแหลมจริงเรียงสลับซ้าย-ขวาตามความโค้ง (ใช้ใน Konva.Shape sceneFunc)
export function drawThornyVine(
  ctx,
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

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const traceStem = () => {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++) {
      const mx = (points[i].x + points[i + 1].x) / 2;
      const my = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, mx, my);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
  };

  // ชั้นแสงฟุ้งนอก
  traceStem();
  ctx.strokeStyle = rgba(glowHex, 0.36 * alpha);
  ctx.lineWidth = width * 2.15;
  ctx.stroke();

  // ลำต้นเถาวัลย์หลัก
  traceStem();
  ctx.strokeStyle = rgba(vineHex, 0.92 * alpha);
  ctx.lineWidth = width;
  ctx.stroke();

  // แกนเส้นแสงด้านใน
  traceStem();
  ctx.strokeStyle = rgba(coreHex, 0.78 * alpha);
  ctx.lineWidth = Math.max(1.4, width * 0.3);
  ctx.stroke();

  // วาดหนามแหลมโค้งงอน + ใบเล็กๆ สลับข้างตามแนวโค้งเถาวัลย์
  for (let i = 2; i < points.length - 1; i += thornEvery) {
    const prev = points[i - 1];
    const cur = points[i];
    const next = points[i + 1];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const tLen = Math.hypot(tx, ty) || 1;
    const ux = tx / tLen;
    const uy = ty / tLen;
    const side = (Math.floor(i / thornEvery) % 2 === 0 ? 1 : -1);
    const nx = -uy * side;
    const ny = ux * side;

    const taper = 0.65 + Math.sin((i / points.length) * Math.PI) * 0.45;
    const len = thornLen * taper;
    const baseHalf = Math.max(2.2, width * 0.42);

    // ฐานหนาม 2 จุดเกาะบนลำต้น แล้วพุ่งโค้งเฉียงย้อนเล็กน้อยแบบหนามกุหลาบ
    const b1x = cur.x - ux * baseHalf;
    const b1y = cur.y - uy * baseHalf;
    const b2x = cur.x + ux * baseHalf;
    const b2y = cur.y + uy * baseHalf;
    const tipX = cur.x + nx * len - ux * (len * 0.22);
    const tipY = cur.y + ny * len - uy * (len * 0.22);
    const ctrlX = cur.x + nx * (len * 0.55) + ux * (len * 0.16);
    const ctrlY = cur.y + ny * (len * 0.55) + uy * (len * 0.16);

    ctx.beginPath();
    ctx.moveTo(b1x, b1y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
    ctx.lineTo(b2x, b2y);
    ctx.closePath();
    ctx.fillStyle = rgba(thornHex, 0.94 * alpha);
    ctx.fill();
    ctx.strokeStyle = rgba('#FFFBEB', 0.65 * alpha);
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // ใบอ่อนเล็กๆ โผล่ฝั่งตรงข้ามทุกๆ หนามคู่
    if (leafTips && i % (thornEvery * 2) === 0) {
      const lnx = -nx;
      const lny = -ny;
      const lTipX = cur.x + lnx * (len * 0.85) + ux * (len * 0.35);
      const lTipY = cur.y + lny * (len * 0.85) + uy * (len * 0.35);
      ctx.beginPath();
      ctx.moveTo(cur.x, cur.y);
      ctx.quadraticCurveTo(
        cur.x + lnx * (len * 0.6) - ux * 2,
        cur.y + lny * (len * 0.6) - uy * 2,
        lTipX,
        lTipY
      );
      ctx.quadraticCurveTo(
        cur.x + lnx * (len * 0.25) + ux * (len * 0.45),
        cur.y + lny * (len * 0.25) + uy * (len * 0.45),
        cur.x,
        cur.y
      );
      ctx.closePath();
      ctx.fillStyle = rgba(glowHex, 0.72 * alpha);
      ctx.fill();
    }
  }

  ctx.restore();
}

// ==================== ตัวสร้างโหนด Konva รูปทรงเฉพาะ ====================
export function createOrganicFlowerNode(x, y, petalHex, coreHex = '#FFFBEB', scaleBase = 1, petals = 5) {
  const flower = new Konva.Group({ x, y, scaleX: 0.01, scaleY: 0.01 });
  const glowCanvas = getGlowSprite(petalHex);
  const petalCanvas = getPetalSprite(petalHex, coreHex);

  if (glowCanvas) {
    const gSize = 48 * scaleBase;
    flower.add(
      new Konva.Image({
        image: glowCanvas,
        x: -gSize / 2,
        y: -gSize / 2,
        width: gSize,
        height: gSize,
        opacity: 0.56,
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
          opacity: 0.94,
          globalCompositeOperation: 'lighter',
        })
      );
    }
  }

  const coreGlow = getGlowSprite(coreHex);
  if (coreGlow) {
    const cs = 19 * scaleBase;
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

export function createButterflyNode(wingHex, tipHex = '#FFFBEB', scaleBase = 1) {
  const group = new Konva.Group({ scaleX: scaleBase, scaleY: scaleBase });
  const shape = new Konva.Shape({
    globalCompositeOperation: 'lighter',
    sceneFunc(ctx) {
      const drawWingSide = (dir) => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(dir * 12, -13, dir * 18, -3, dir * 10, 3);
        ctx.bezierCurveTo(dir * 14, 9, dir * 6, 13, 0, 4);
        ctx.closePath();
        ctx.fillStyle = rgba(wingHex, 0.88);
        ctx.fill();
        ctx.strokeStyle = rgba(tipHex, 0.78);
        ctx.lineWidth = 1;
        ctx.stroke();
      };
      drawWingSide(-1);
      drawWingSide(1);
    },
  });
  group.add(shape);
  return group;
}

export function createTaperedCrescentNode(radius, sweepRad, thickness, outerHex, coreHex = '#FFFFFF') {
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

      drawCrescent(1.38, rgba(outerHex, 0.35));
      drawCrescent(0.95, rgba(outerHex, 0.84));
      drawCrescent(0.42, coreHex);
    },
  });
}

export function createTaperedCutNode(length, maxWidth, outerHex, coreHex = '#FFFFFF') {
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
      drawBlade(1.65, rgba(outerHex, 0.32));
      drawBlade(1.0, rgba(outerHex, 0.86));
      drawBlade(0.38, coreHex);
    },
  });
}

export function createCurvedClawNode(color = '#E11D48', core = '#FFE4E6') {
  return new Konva.Shape({
    globalCompositeOperation: 'lighter',
    sceneFunc(ctx) {
      const lanes = [
        { oy: -16, len: 54, bend: -10, w: 6.8 },
        { oy: 0, len: 68, bend: -15, w: 8.6 },
        { oy: 16, len: 52, bend: -9, w: 6.4 },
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

// ==================== วงแหวนเวทเฉพาะตัว 5 เอกลักษณ์ไม่ซ้ำลาย ====================
export function createCharacterSigilGroup(
  variant,
  x,
  y,
  radius,
  primaryHex,
  secondaryHex = '#FFFBEB'
) {
  const container = new Konva.Group({ x, y, scaleX: 0.15, scaleY: 0.15, opacity: 0 });
  const outer = new Konva.Group();
  const inner = new Konva.Group();
  let updateExtras = null;

  const glowCanvas = getGlowSprite(primaryHex);
  if (glowCanvas) {
    const gs = radius * 1.65;
    container.add(
      new Konva.Image({
        image: glowCanvas,
        x: -gs / 2,
        y: -gs / 2,
        width: gs,
        height: gs,
        opacity: 0.38,
        globalCompositeOperation: 'lighter',
      })
    );
  }

  // 1. นาเดีย: Botanical Filigree Ring — วงเถาวัลย์คลื่นโค้ง + กลีบบัว 6 แฉก + จุดเกสรเรืองแสง
  if (variant === 'nadia') {
    const vinePts = [];
    const segs = 48;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const mod = Math.sin(a * 6) * (radius * 0.085);
      const r = radius * 0.94 + mod;
      vinePts.push(Math.cos(a) * r, Math.sin(a) * r);
    }
    outer.add(
      new Konva.Line({
        points: vinePts,
        closed: true,
        tension: 0.45,
        stroke: primaryHex,
        strokeWidth: 2.8,
        globalCompositeOperation: 'lighter',
      }),
      new Konva.Circle({
        radius: radius * 0.84,
        stroke: secondaryHex,
        strokeWidth: 1.4,
        dash: [3, 6],
        opacity: 0.82,
        globalCompositeOperation: 'lighter',
      })
    );

    // ใบอ่อนและดอกตูม 6 ทิศบนขอบวงแหวนเถาวัลย์
    for (let i = 0; i < 6; i++) {
      const deg = i * 60;
      const rad = (deg * Math.PI) / 180;
      const bx = Math.cos(rad) * (radius * 1.02);
      const by = Math.sin(rad) * (radius * 1.02);
      outer.add(
        new Konva.Circle({
          x: bx,
          y: by,
          radius: Math.max(2.6, radius * 0.06),
          fill: secondaryHex,
          globalCompositeOperation: 'lighter',
        }),
        new Konva.Ellipse({
          x: Math.cos(rad + 0.16) * (radius * 0.94),
          y: Math.sin(rad + 0.16) * (radius * 0.94),
          radiusX: radius * 0.14,
          radiusY: radius * 0.06,
          rotation: deg + 32,
          fill: rgba(primaryHex, 0.55),
          stroke: secondaryHex,
          strokeWidth: 0.8,
          globalCompositeOperation: 'lighter',
        })
      );
    }

    // ชั้นใน: กลีบดอกบัว Bezier 6 กลีบโปร่งแสง + เกสรวงใน
    inner.add(
      new Konva.Shape({
        globalCompositeOperation: 'lighter',
        sceneFunc(ctx) {
          for (let i = 0; i < 6; i++) {
            ctx.save();
            ctx.rotate((i * Math.PI) / 3);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(
              radius * 0.28,
              -radius * 0.24,
              radius * 0.62,
              -radius * 0.16,
              radius * 0.78,
              0
            );
            ctx.bezierCurveTo(
              radius * 0.62,
              radius * 0.16,
              radius * 0.28,
              radius * 0.24,
              0,
              0
            );
            ctx.closePath();
            ctx.fillStyle = rgba(primaryHex, 0.18);
            ctx.fill();
            ctx.strokeStyle = rgba(secondaryHex, 0.85);
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.restore();
          }
        },
      }),
      new Konva.Circle({
        radius: radius * 0.26,
        stroke: secondaryHex,
        strokeWidth: 1.8,
        fill: rgba(primaryHex, 0.22),
        globalCompositeOperation: 'lighter',
      })
    );
  }
  // 2. เดเมียน: Harmonic Rose Seal — บรรทัด 5 เส้นโค้ง + แฉกซิมโฟนี 12 ทิศ + โน้ตดนตรีโคจร
  else if (variant === 'demian') {
    // วงบรรทัดดนตรี 3 เส้นซ้อนกัน
    [1.0, 0.93, 0.86].forEach((scale, idx) => {
      outer.add(
        new Konva.Circle({
          radius: radius * scale,
          stroke: idx === 1 ? secondaryHex : primaryHex,
          strokeWidth: idx === 0 ? 2.4 : 1.2,
          opacity: idx === 1 ? 0.9 : 0.72,
          globalCompositeOperation: 'lighter',
        })
      );
    });

    // โน้ตดนตรี 4 ตัววางโคจรบนบรรทัด
    const glyphs = ['♪', '♫', '𝄞', '♬'];
    glyphs.forEach((g, idx) => {
      const a = (idx / 4) * Math.PI * 2;
      outer.add(
        new Konva.Text({
          x: Math.cos(a) * (radius * 0.94) - 7,
          y: Math.sin(a) * (radius * 0.94) - 8,
          text: g,
          fontSize: Math.max(12, Math.round(radius * 0.28)),
          fontStyle: 'bold',
          fill: idx % 2 === 0 ? secondaryHex : primaryHex,
          shadowColor: primaryHex,
          shadowBlur: 10,
          globalCompositeOperation: 'lighter',
        })
      );
    });

    // ชั้นใน: แฉกดาราซิมโฟนี 12 แฉก + หน้าต่างกุหลาบโค้ง
    inner.add(
      new Konva.Star({
        numPoints: 12,
        innerRadius: radius * 0.42,
        outerRadius: radius * 0.78,
        stroke: primaryHex,
        strokeWidth: 1.8,
        fill: rgba(primaryHex, 0.14),
        globalCompositeOperation: 'lighter',
      }),
      new Konva.Circle({
        radius: radius * 0.48,
        stroke: secondaryHex,
        strokeWidth: 1.8,
        dash: [6, 5],
        globalCompositeOperation: 'lighter',
      })
    );
  }
  // 3. เมเปิ้ล: Crescent Blade Sigil — จันทร์เสี้ยวคู่หมุนสวนทาง + คมมีด 4 ทิศ + กระจกมิติข้าวหลามตัด
  else if (variant === 'maple') {
    const c1 = createTaperedCrescentNode(radius * 0.94, Math.PI * 0.82, Math.max(6, radius * 0.16), primaryHex, '#FFFFFF');
    const c2 = createTaperedCrescentNode(radius * 0.94, Math.PI * 0.82, Math.max(6, radius * 0.16), secondaryHex, '#CFF0FE');
    c2.rotation(180);
    outer.add(c1, c2);

    // ปลายคมมีด 4 ทิศ
    for (let i = 0; i < 4; i++) {
      const blade = createTaperedCutNode(radius * 0.44, Math.max(3, radius * 0.08), secondaryHex, '#FFFFFF');
      const deg = i * 90 + 45;
      const rad = (deg * Math.PI) / 180;
      blade.position({ x: Math.cos(rad) * (radius * 0.94), y: Math.sin(rad) * (radius * 0.94) });
      blade.rotation(deg);
      outer.add(blade);
    }

    // ชั้นใน: ข้าวหลามตัดคู่ไขว้ + เส้นกากบาทเล็งลอบสังหาร
    inner.add(
      new Konva.RegularPolygon({
        sides: 4,
        radius: radius * 0.68,
        stroke: primaryHex,
        strokeWidth: 2.2,
        fill: rgba('#0F172A', 0.35),
        globalCompositeOperation: 'lighter',
      }),
      new Konva.RegularPolygon({
        sides: 4,
        radius: radius * 0.56,
        rotation: 45,
        stroke: secondaryHex,
        strokeWidth: 1.6,
        dash: [6, 4],
        globalCompositeOperation: 'lighter',
      }),
      new Konva.Line({
        points: [-radius * 0.48, 0, radius * 0.48, 0],
        stroke: '#FFFFFF',
        strokeWidth: 1.2,
        opacity: 0.72,
        globalCompositeOperation: 'lighter',
      }),
      new Konva.Line({
        points: [0, -radius * 0.48, 0, radius * 0.48],
        stroke: '#FFFFFF',
        strokeWidth: 1.2,
        opacity: 0.72,
        globalCompositeOperation: 'lighter',
      })
    );
  }
  // 4. เอลรันโด: Storm Compass Sigil — เข็มทิศสายฟ้า 8 แฉก + หมุดเทสลา 4 มุม + ประกายสายฟ้าช็อตขอบวง
  else if (variant === 'elrando') {
    outer.add(
      new Konva.RegularPolygon({
        sides: 8,
        radius: radius * 0.98,
        stroke: primaryHex,
        strokeWidth: 2.5,
        globalCompositeOperation: 'lighter',
      }),
      new Konva.Circle({
        radius: radius * 0.86,
        stroke: secondaryHex,
        strokeWidth: 1.6,
        dash: [10, 5],
        globalCompositeOperation: 'lighter',
      })
    );

    // 4 หมุดประจุเทสลาตามมุมเฉียง + เข็มชี้ 8 ทิศ
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const isCard = i % 2 === 0;
      outer.add(
        new Konva.Line({
          points: [
            Math.cos(a) * (radius * 0.72),
            Math.sin(a) * (radius * 0.72),
            Math.cos(a) * (radius * (isCard ? 1.12 : 0.98)),
            Math.sin(a) * (radius * (isCard ? 1.12 : 0.98)),
          ],
          stroke: isCard ? '#FFFFFF' : primaryHex,
          strokeWidth: isCard ? 2.4 : 1.6,
          lineCap: 'round',
          globalCompositeOperation: 'lighter',
        })
      );
      if (!isCard) {
        outer.add(
          new Konva.Circle({
            x: Math.cos(a) * (radius * 0.94),
            y: Math.sin(a) * (radius * 0.94),
            radius: Math.max(3, radius * 0.07),
            fill: '#38BDF8',
            stroke: '#FFFFFF',
            strokeWidth: 1,
            globalCompositeOperation: 'lighter',
          })
        );
      }
    }

    // ชั้นใน: ดาวสายฟ้า 4 แฉกคมกริบ
    inner.add(
      new Konva.Star({
        numPoints: 4,
        innerRadius: radius * 0.22,
        outerRadius: radius * 0.78,
        stroke: primaryHex,
        strokeWidth: 2.2,
        fill: rgba(primaryHex, 0.2),
        globalCompositeOperation: 'lighter',
      }),
      new Konva.Star({
        numPoints: 4,
        innerRadius: radius * 0.18,
        outerRadius: radius * 0.56,
        rotation: 45,
        stroke: '#38BDF8',
        strokeWidth: 1.8,
        globalCompositeOperation: 'lighter',
      })
    );

    // สายฟ้าช็อตเปรี๊ยะสุ่มรอบขอบวงแหวนตอนชาร์จ
    const arcs = [0, 1].map((idx) => {
      const l = new Konva.Line({
        points: [0, 0, 0, 0],
        stroke: idx === 0 ? '#FFFFFF' : '#38BDF8',
        strokeWidth: idx === 0 ? 2 : 2.6,
        lineCap: 'round',
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      container.add(l);
      return l;
    });
    let lastSpark = -999;
    updateExtras = (t) => {
      if (t - lastSpark > 65) {
        lastSpark = t;
        for (const arc of arcs) {
          const a0 = rand(0, Math.PI * 2);
          const span = rand(0.7, 1.35);
          const pts = [];
          for (let s = 0; s <= 4; s++) {
            const a = a0 + (span * s) / 4;
            const rr = radius * 0.92 + rand(-7, 7);
            pts.push(Math.cos(a) * rr, Math.sin(a) * rr);
          }
          arc.points(pts);
          arc.opacity(0.95);
        }
      } else {
        for (const arc of arcs) {
          arc.opacity(Math.max(0, arc.opacity() - 0.12));
        }
      }
    };
  }
  // 5. มอนสเตอร์: Beast Fang Ring — วงเขี้ยวแหลมสีแดงฉาน + ดาวหนามสีเลือด
  else if (variant === 'monster') {
    outer.add(
      new Konva.Star({
        numPoints: 10,
        innerRadius: radius * 0.78,
        outerRadius: radius * 1.04,
        stroke: '#FB7185',
        strokeWidth: 2.4,
        fill: rgba('#881337', 0.28),
        globalCompositeOperation: 'lighter',
      })
    );
    inner.add(
      new Konva.Star({
        numPoints: 5,
        innerRadius: radius * 0.34,
        outerRadius: radius * 0.72,
        stroke: '#FEF08A',
        strokeWidth: 1.8,
        globalCompositeOperation: 'lighter',
      })
    );
  }
  // Default: วงอักขระมาตรฐาน
  else {
    return { ...createArcaneCircleGroup(x, y, radius, primaryHex, secondaryHex, 8), updateExtras: null };
  }

  container.add(outer, inner);
  return { container, outer, inner, updateExtras };
}

export function createArcaneCircleGroup(x, y, radius, primaryHex, secondaryHex, sides = 8) {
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

export function createConcaveRiftNode(x, y, outerHex, coreHex = '#FFFFFF', scaleBase = 1) {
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

// ==================== ตัวจัดการเอนจินกลางสำหรับทุกไฟล์ตัวละคร ====================
export function createVfxBuilder(mainGroup) {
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
  let duration = 1400;

  const fx = {
    group: mainGroup,

    setDuration(ms) {
      duration = ms;
    },

    getDuration() {
      return duration;
    },

    addNode(node) {
      mainGroup.add(node);
      return node;
    },

    addUpdater(fn) {
      customUpdaters.push(fn);
    },

    addGlowBurst(x, y, hex, startSize = 26, endSize = 130, delay = 0, dur = 520, peak = 0.85) {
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
      glowBursts.push({ node, startSize, endSize, delay, duration: dur, peak });
    },

    addScorchDecal(x, y, emberHex = '#FFD758', size = 112, delay = 0, dur = 1650) {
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
      decals.push({ node, delay, duration: dur });
    },

    addRing(x, y, hex, startR, endR, strokeWidth = 3.5, delay = 0, dur = 680, dash = null) {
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
      rings.push({ node, startR, endR, strokeWidth, delay, duration: dur });
    },

    addPillar(x, y, hex, width = 32, height = 190, delay = 0, dur = 780, fromTop = false, rotation = 0) {
      const group = new Konva.Group({ x, y, rotation, opacity: 0 });
      const rect = new Konva.Rect({
        x: -width / 2,
        y: -height,
        width,
        height,
        cornerRadius: width / 2,
        fillLinearGradientStartPoint: { x: 0, y: 0 },
        fillLinearGradientEndPoint: { x: 0, y: height },
        fillLinearGradientColorStops: fromTop
          ? [0, rgba(hex, 0), 0.42, rgba(hex, 0.72), 1, '#FFFFFF']
          : [0, rgba(hex, 0), 0.55, rgba(hex, 0.68), 1, '#FFFBEB'],
        globalCompositeOperation: 'lighter',
      });
      group.add(rect);
      mainGroup.add(group);
      pillars.push({ group, rect, baseW: width, delay, duration: dur });
    },

    addBolt(p1, p2, hex, jitter = 20, width = 10, delay = 0, dur = 700, withBranches = true, coreTint = '#FFF7AE') {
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
        stroke: coreTint,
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
            stroke: b === 0 ? coreTint : hex,
            strokeWidth: Math.max(2, width * 0.26),
            lineCap: 'round',
            opacity: 0,
            globalCompositeOperation: 'lighter',
          });
          mainGroup.add(br);
          branches.push(br);
        }
      }
      bolts.push({ glow, mid, core, branches, p1, p2, jitter, delay, duration: dur, lastTick: -999 });
    },

    addArcaneCircle(x, y, radius, primaryHex, secondaryHex, sides = 8, outerSpeed = 28, innerSpeed = -42, dur = 1400) {
      const circle = createArcaneCircleGroup(x, y, radius, primaryHex, secondaryHex, sides);
      mainGroup.add(circle.container);
      arcaneCircles.push({ ...circle, outerSpeed, innerSpeed, duration: dur, updateExtras: null });
      return circle;
    },

    addCharacterSigil(variant, x, y, radius, primaryHex, secondaryHex, outerSpeed = 28, innerSpeed = -42, dur = 1400) {
      const sigil = createCharacterSigilGroup(variant, x, y, radius, primaryHex, secondaryHex);
      mainGroup.add(sigil.container);
      arcaneCircles.push({ ...sigil, outerSpeed, innerSpeed, duration: dur });
      return sigil;
    },

    addSpinner(node, rotSpeed = 60, targetScale = 1, dur = 1400) {
      mainGroup.add(node);
      spinners.push({ node, rotSpeed, targetScale, duration: dur });
      return node;
    },

    addBloom(node, delay = 0, maxScale = 1.15, rotSpeed = 40, dur = 1200) {
      mainGroup.add(node);
      blooms.push({ node, delay, maxScale, rotSpeed, duration: dur });
      return node;
    },

    addSlash(group, delay = 0, dur = 520, rotSpin = 0) {
      mainGroup.add(group);
      slashes.push({ group, delay, duration: dur, rotSpin });
      return group;
    },

    addProjectile(node, p1, p2, dur = 210, delay = 0) {
      mainGroup.add(node);
      projectiles.push({ node, p1, p2, duration: dur, delay });
      return node;
    },

    spawnSprites(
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
    ) {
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
        } else if (kind === 'shard') {
          sprite = getShardSprite(hex, '#FFFFFF');
          w = sz * 1.15;
          h = sz * 0.68;
        } else if (kind === 'star') {
          sprite = getStarSprite(hex);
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
          rotSpeed: kind === 'spark' ? 0 : rand(-220, 220),
          delay: delayBase + rand(0, 140),
          maxLife: rand(lifeMin, lifeMax),
          baseScale: rand(0.85, 1.25),
        });
      }
    },

    spawnFloatGlyphs(cx, cy, glyphs, palette, count, spreadR, delayBase = 0) {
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
          fontSize: rand(18, 27),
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
          vy: rand(-48, -88),
          phase: rand(0, Math.PI * 2),
          delay: delayBase + i * 45,
          duration: 1120,
        });
      }
    },

    update(mt, dtSec) {
      const mp = Math.min(1, mt / duration);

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
            br.points(buildJaggedPoints({ x: bx, y: by }, { x: bx + rand(-58, 58), y: by + rand(-58, 58) }, 3, 11));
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
          pl.group.opacity(0);
          continue;
        }
        const pp = lt / pl.duration;
        const alpha = pp < 0.16 ? pp / 0.16 : Math.pow(1 - (pp - 0.16) / 0.84, 1.4);
        const w = pl.baseW * (0.55 + Math.sin(pp * Math.PI) * 0.6);
        pl.rect.width(w);
        pl.rect.x(-w / 2);
        pl.group.opacity(alpha * 0.86);
      }

      for (const ac of arcaneCircles) {
        const ap = Math.min(1, mt / ac.duration);
        const sc = Math.max(0.05, 0.2 + easeOutExpo(Math.min(1, ap / 0.24)) * 0.8);
        ac.container.scale({ x: sc, y: sc });
        ac.outer.rotation((mt / 1000) * ac.outerSpeed);
        ac.inner.rotation((mt / 1000) * ac.innerSpeed);
        if (ac.updateExtras) ac.updateExtras(mt);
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
        const lt = mt - pr.delay;
        if (lt < 0) {
          pr.node.opacity(0);
          continue;
        }
        const pp = Math.min(1, lt / pr.duration);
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
        const bp = Math.min(1, lt / bl.duration);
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

      return mp >= 1;
    },
  };

  return fx;
}