import { useEffect, useRef } from 'react';
import { Group } from 'react-konva';
import Konva from 'konva';
import { gridToCenterPx } from '@shared/gameRules.js';
import {
  buildJaggedPoints,
  createButterflyNode,
  createOrganicFlowerNode,
  getGlowSprite,
  rand,
  rgba,
} from './vfx/vfxPrimitives.js';

const COSMIC_DOME_PALETTE = [
  '#3BAD82',
  '#EAB37B',
  '#38BDF8',
  '#A855F7',
  '#F472B6',
  '#FDE047',
  '#A7F3D0',
  '#FFFBEB',
];

const TREE_ZONE_FLOWER_PALETTE = [
  { outer: '#F9A8D4', inner: '#FDF2F8', core: '#FEF08A' }, // ซากุระชมพูนม
  { outer: '#C4B5FD', inner: '#F5F3FF', core: '#FDE68A' }, // ลาเวนเดอร์พาสเทล
  { outer: '#86EFAC', inner: '#ECFDF5', core: '#FEF08A' }, // มิ้นต์อ่อน
  { outer: '#FDE68A', inner: '#FFFDF7', core: '#FFFFFF' }, // ครีมทองนวล
  { outer: '#BAE6FD', inner: '#F0F9FF', core: '#FEF08A' }, // เบบี้บลูพาสเทล
  { outer: '#F5D0FE', inner: '#FDF4FF', core: '#FFFBEB' }, // ออร์คิดพาสเทล
];

const TREE_BUTTERFLY_COLORS = [
  '#F9A8D4',
  '#C4B5FD',
  '#86EFAC',
  '#FDE68A',
  '#BAE6FD',
  '#F5D0FE',
];

const PRISM_GRADIENT_STOPS = [
  0, '#3BAD82',
  0.26, '#38BDF8',
  0.52, '#A855F7',
  0.76, '#F472B6',
  1, '#EAB37B',
];

const PRISM_GRADIENT_REVERSE_STOPS = [
  0, '#EAB37B',
  0.28, '#F472B6',
  0.54, '#A855F7',
  0.78, '#38BDF8',
  1, '#3BAD82',
];

let cachedCosmicDomeSky = null;
const TREE_MINI_FLOWER_CACHE = new Map();

// แคช Sprite ดอกไม้ซากุระพาสเทลจิ๋ว (วาดครั้งเดียว ใช้เป็น Konva.Image เดี่ยว ลื่น 60fps บนมือถือ)
function getTreeMiniFlowerSprite(outerHex, innerHex, coreHex = '#FEF08A') {
  if (typeof document === 'undefined') return null;
  const key = `${outerHex}:${innerHex}:${coreHex}`;
  if (TREE_MINI_FLOWER_CACHE.has(key)) return TREE_MINI_FLOWER_CACHE.get(key);

  const size = 64;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // แสงฟุ้งนุ่มใต้ดอกไม้
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 29);
  halo.addColorStop(0, rgba(outerHex, 0.42));
  halo.addColorStop(0.65, rgba(outerHex, 0.14));
  halo.addColorStop(1, rgba(outerHex, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 29, 0, Math.PI * 2);
  ctx.fill();

  // กลีบซากุระ 5 กลีบโปร่งแสงขอบสว่าง
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 5; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 5);
    const grad = ctx.createLinearGradient(2, 0, 24, 0);
    grad.addColorStop(0, rgba(outerHex, 0.62));
    grad.addColorStop(0.55, rgba(innerHex, 0.56));
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.52)');

    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.bezierCurveTo(6, -9, 18, -11, 23, -5);
    ctx.bezierCurveTo(25, -3, 24, -1, 20, 0);
    ctx.bezierCurveTo(24, 1, 25, 3, 23, 5);
    ctx.bezierCurveTo(18, 11, 6, 9, 2, 0);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 253, 247, 0.9)';
    ctx.lineWidth = 1.0;
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = coreHex;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  TREE_MINI_FLOWER_CACHE.set(key, canvas);
  return canvas;
}

// ผืนท้องฟ้ากลางคืนแบบโปร่งบางขึ้น ไม่ทึบบังกระดาน + เนบิวลาหลากสี + ดวงดาว 84 ดวง
function getCosmicDomeSkySprite() {
  if (typeof document === 'undefined') return null;
  if (cachedCosmicDomeSky) return cachedCosmicDomeSky;

  const size = 256;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.485;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const base = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
  base.addColorStop(0, 'rgba(3, 6, 18, 0.54)');
  base.addColorStop(0.52, 'rgba(7, 13, 34, 0.44)');
  base.addColorStop(0.82, 'rgba(16, 26, 52, 0.24)');
  base.addColorStop(1, 'rgba(4, 7, 22, 0)');
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  const clouds = [
    [cx - 40, cy - 30, 72, '#A855F7', 0.34],
    [cx + 40, cy - 22, 70, '#3BAD82', 0.38],
    [cx + 28, cy + 38, 70, '#38BDF8', 0.34],
    [cx - 32, cy + 34, 66, '#F472B6', 0.32],
    [cx + 4, cy - 6, 58, '#FDE047', 0.24],
  ];

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [nx, ny, nr, hex, alpha] of clouds) {
    const ng = ctx.createRadialGradient(nx, ny, 2, nx, ny, nr);
    ng.addColorStop(0, rgba(hex, alpha));
    ng.addColorStop(0.52, rgba(hex, alpha * 0.34));
    ng.addColorStop(1, rgba(hex, 0));
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(nx, ny, nr, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 84; i++) {
    const a = i * 2.39996;
    const dist = Math.sqrt((i + 1) / 84) * (r * 0.88);
    const sx = cx + Math.cos(a) * dist;
    const sy = cy + Math.sin(a) * dist;
    const hex = COSMIC_DOME_PALETTE[i % COSMIC_DOME_PALETTE.length];

    if (i % 4 === 0) {
      const haloR = 7.5 + (i % 3) * 2.5;
      const halo = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, haloR);
      halo.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
      halo.addColorStop(0.35, rgba(hex, 0.56));
      halo.addColorStop(1, rgba(hex, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
      ctx.fill();

      const len = 6 + (i % 3) * 2.0;
      ctx.strokeStyle = rgba(hex, 0.94);
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(sx - len, sy);
      ctx.lineTo(sx + len, sy);
      ctx.moveTo(sx, sy - len);
      ctx.lineTo(sx, sy + len);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = rgba(hex, 0.88);
      ctx.beginPath();
      ctx.arc(sx, sy, 1.0 + (i % 3) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  cachedCosmicDomeSky = canvas;
  return canvas;
}

// ==================== 1. วงแหวนดาราจักรอัสนีสำหรับพื้นอาณาเขตเอลรันโด ====================
function createStormZoneAstrolabe(cx, cy, radius, primaryHex = '#FFD758') {
  const container = new Konva.Group({ x: cx, y: cy, listening: false });

  const haloSprite = getGlowSprite(primaryHex);
  if (haloSprite) {
    const haloSize = radius * 2.1;
    container.add(
      new Konva.Image({
        image: haloSprite,
        width: haloSize,
        height: haloSize,
        offsetX: haloSize / 2,
        offsetY: haloSize / 2,
        opacity: 0.28,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      })
    );
  }

  const outer = new Konva.Group({ listening: false });

  outer.add(
    new Konva.Circle({
      radius: radius * 1.12,
      stroke: '#4338CA',
      strokeWidth: 3.4,
      dash: [14, 8],
      opacity: 0.72,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    }),
    new Konva.Circle({
      radius,
      stroke: primaryHex,
      strokeWidth: 2.2,
      opacity: 0.88,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    }),
    new Konva.Circle({
      radius: radius * 0.87,
      stroke: '#818CF8',
      strokeWidth: 1.5,
      dash: [6, 6],
      opacity: 0.78,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    })
  );

  for (let i = 0; i < 6; i++) {
    outer.add(
      new Konva.Arc({
        innerRadius: radius * 1.03,
        outerRadius: radius * 1.085,
        angle: 34,
        rotation: i * 60,
        fill: i % 2 === 0 ? primaryHex : '#FFF7AE',
        opacity: 0.85,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      })
    );
  }

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const r1 = radius * (isMajor ? 0.8 : 0.88);
    const r2 = radius * (isMajor ? 1.0 : 0.96);
    outer.add(
      new Konva.Line({
        points: [Math.cos(a) * r1, Math.sin(a) * r1, Math.cos(a) * r2, Math.sin(a) * r2],
        stroke: isMajor ? '#FFFBEB' : primaryHex,
        strokeWidth: isMajor ? 2 : 1,
        opacity: isMajor ? 0.86 : 0.52,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      })
    );
  }
  container.add(outer);

  const inner = new Konva.Group({ listening: false });

  const vertices = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    vertices.push({
      x: Math.cos(a) * (radius * 0.78),
      y: Math.sin(a) * (radius * 0.78),
      deg: (a * 180) / Math.PI,
    });
  }

  const triPoints = (indices) =>
    indices.flatMap((idx) => [vertices[idx].x, vertices[idx].y]);

  inner.add(
    new Konva.Line({
      points: triPoints([0, 2, 4]),
      closed: true,
      stroke: primaryHex,
      strokeWidth: 2.1,
      lineJoin: 'round',
      opacity: 0.88,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    }),
    new Konva.Line({
      points: triPoints([1, 3, 5]),
      closed: true,
      stroke: '#FFF7AE',
      strokeWidth: 1.75,
      lineJoin: 'round',
      opacity: 0.8,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    }),
    new Konva.Circle({
      radius: radius * 0.45,
      stroke: '#C4B5FD',
      strokeWidth: 1.4,
      dash: [8, 5],
      opacity: 0.68,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    })
  );

  const vertexStars = [];
  vertices.forEach((v, i) => {
    const isEven = i % 2 === 0;
    inner.add(
      new Konva.RegularPolygon({
        x: v.x,
        y: v.y,
        sides: 4,
        radius: Math.max(5.5, radius * 0.095),
        rotation: v.deg + 45,
        stroke: isEven ? '#FDE68A' : '#C4B5FD',
        strokeWidth: 1.2,
        opacity: 0.78,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      })
    );

    const star = new Konva.Star({
      x: v.x,
      y: v.y,
      numPoints: 4,
      innerRadius: Math.max(1.8, radius * 0.03),
      outerRadius: Math.max(6.8, radius * 0.125),
      fill: isEven ? '#FFFBEB' : primaryHex,
      stroke: '#F59E0B',
      strokeWidth: 0.7,
      opacity: 0.94,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });
    inner.add(star);
    vertexStars.push({ node: star, phase: i * 0.9 });
  });

  const vertexArcs = [];
  for (let i = 0; i < 2; i++) {
    const arc = new Konva.Line({
      points: [0, 0, 0, 0],
      stroke: i === 0 ? '#FFFBEB' : '#FDE68A',
      strokeWidth: i === 0 ? 1.8 : 2.6,
      lineCap: 'round',
      lineJoin: 'round',
      opacity: 0,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });
    inner.add(arc);
    vertexArcs.push(arc);
  }
  container.add(inner);

  const core = new Konva.Group({ listening: false });
  core.add(
    new Konva.Circle({
      radius: radius * 0.24,
      fill: 'rgba(12, 14, 28, 0.76)',
      stroke: primaryHex,
      strokeWidth: 2,
      opacity: 0.92,
      perfectDrawEnabled: false,
    })
  );

  const coreCompass = new Konva.Star({
    numPoints: 8,
    innerRadius: radius * 0.075,
    outerRadius: radius * 0.22,
    fill: '#FFFBEB',
    stroke: primaryHex,
    strokeWidth: 1,
    opacity: 0.95,
    globalCompositeOperation: 'lighter',
    perfectDrawEnabled: false,
  });
  core.add(coreCompass);
  container.add(core);

  let lastVertexZap = 0;

  return {
    container,
    outer,
    inner,
    updateExtras(tMs) {
      const sec = tMs / 1000;
      const pulse = 0.9 + Math.sin(tMs * 0.0055) * 0.1;
      core.scale({ x: pulse, y: pulse });
      coreCompass.rotation(sec * 34);

      for (const vs of vertexStars) {
        const sc = 0.84 + Math.sin(tMs * 0.007 + vs.phase) * 0.22;
        vs.node.scale({ x: sc, y: sc });
        vs.node.rotation(-sec * 42);
      }

      if (tMs - lastVertexZap > 260) {
        lastVertexZap = tMs;
        for (const arc of vertexArcs) {
          const i1 = Math.floor(Math.random() * 6);
          const i2 = (i1 + (Math.random() < 0.5 ? 1 : 2)) % 6;
          arc.points(buildJaggedPoints(vertices[i1], vertices[i2], 4, radius * 0.09));
          arc.opacity(0.88);
        }
      } else {
        for (const arc of vertexArcs) {
          arc.opacity(Math.max(0, arc.opacity() - 0.075));
        }
      }
    },
  };
}

// ==================== 2. วงแหวนอาณาเขตมหาพฤกษาสำหรับนาเดีย ====================
function createAncientTreeZoneSigil(cx, cy, radius, primaryHex = '#C4B5FD') {
  const container = new Konva.Group({ x: cx, y: cy, listening: false });

  const haloSprite = getGlowSprite(primaryHex);
  if (haloSprite) {
    const haloSize = radius * 2.15;
    container.add(
      new Konva.Image({
        image: haloSprite,
        width: haloSize,
        height: haloSize,
        offsetX: haloSize / 2,
        offsetY: haloSize / 2,
        opacity: 0.28,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      })
    );
  }

  const outer = new Konva.Group({ listening: false });

  const buildVineLoop = (phase, ampRatio, rBaseRatio) => {
    const pts = [];
    const segs = 48;
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const r = radius * (rBaseRatio + Math.sin(a * 6 + phase) * ampRatio);
      pts.push(Math.cos(a) * r, Math.sin(a) * r);
    }
    return pts;
  };

  outer.add(
    new Konva.Line({
      points: buildVineLoop(0, 0.055, 0.96),
      closed: true,
      tension: 0.42,
      stroke: primaryHex,
      strokeWidth: 2.3,
      opacity: 0.88,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    }),
    new Konva.Line({
      points: buildVineLoop(Math.PI, 0.048, 0.92),
      closed: true,
      tension: 0.42,
      stroke: '#F9A8D4',
      strokeWidth: 1.45,
      opacity: 0.74,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    }),
    new Konva.Circle({
      radius: radius * 0.83,
      stroke: '#FDE9C9',
      strokeWidth: 1.2,
      dash: [7, 5],
      opacity: 0.66,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    })
  );

  const outerBuds = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rBase = radius * 0.94;
    const side = i % 2 === 0 ? 1 : -1;
    const tx = Math.cos(a + 0.07) * (rBase + side * radius * 0.12);
    const ty = Math.sin(a + 0.07) * (rBase + side * radius * 0.12);
    const b1x = Math.cos(a - 0.05) * rBase;
    const b1y = Math.sin(a - 0.05) * rBase;
    const b2x = Math.cos(a + 0.04) * rBase;
    const b2y = Math.sin(a + 0.04) * rBase;

    outer.add(
      new Konva.Line({
        points: [b1x, b1y, tx, ty, b2x, b2y],
        closed: true,
        fill: side > 0 ? '#F9A8D4' : '#86EFAC',
        stroke: '#FFFDF7',
        strokeWidth: 0.6,
        opacity: 0.84,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      })
    );

    if (i % 2 === 0) {
      const bud = new Konva.Star({
        x: Math.cos(a) * (radius * 1.05),
        y: Math.sin(a) * (radius * 1.05),
        numPoints: 4,
        innerRadius: Math.max(1.8, radius * 0.028),
        outerRadius: Math.max(6.0, radius * 0.105),
        fill: '#FDE9C9',
        stroke: primaryHex,
        strokeWidth: 0.65,
        opacity: 0.92,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      });
      outer.add(bud);
      outerBuds.push({ node: bud, phase: i * 0.65 });
    }
  }
  container.add(outer);

  const inner = new Konva.Group({ listening: false });

  const lotusPetals = [];
  for (let i = 0; i < 6; i++) {
    const isEven = i % 2 === 0;
    const petal = new Konva.Shape({
      rotation: i * 60,
      sceneFunc(ctx, shape) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(radius * 0.28, -radius * 0.22, radius * 0.64, -radius * 0.15, radius * 0.8, 0);
        ctx.bezierCurveTo(radius * 0.64, radius * 0.15, radius * 0.28, radius * 0.22, 0, 0);
        ctx.closePath();
        ctx.fillStrokeShape(shape);
      },
      fill: rgba(isEven ? '#C4B5FD' : '#F9A8D4', 0.18),
      stroke: isEven ? '#FDE9C9' : '#F9A8D4',
      strokeWidth: 1.55,
      opacity: 0.88,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });
    inner.add(petal);
    lotusPetals.push(petal);
  }

  inner.add(
    new Konva.Circle({
      radius: radius * 0.44,
      stroke: '#FDE9C9',
      strokeWidth: 1.3,
      opacity: 0.7,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    })
  );
  container.add(inner);

  const core = new Konva.Group({ listening: false });
  core.add(
    new Konva.Circle({
      radius: radius * 0.23,
      fill: 'rgba(30, 18, 48, 0.66)',
      stroke: '#FDE9C9',
      strokeWidth: 1.8,
      opacity: 0.9,
      perfectDrawEnabled: false,
    })
  );

  const coreBlossom = new Konva.Star({
    numPoints: 6,
    innerRadius: radius * 0.08,
    outerRadius: radius * 0.2,
    fill: '#FFFDF7',
    stroke: '#F9A8D4',
    strokeWidth: 0.95,
    opacity: 0.94,
    globalCompositeOperation: 'lighter',
    perfectDrawEnabled: false,
  });
  core.add(coreBlossom);
  container.add(core);

  return {
    container,
    outer,
    inner,
    updateExtras(tMs) {
      const sec = tMs / 1000;
      const breath = 0.92 + Math.sin(tMs * 0.0038) * 0.08;
      core.scale({ x: breath, y: breath });
      coreBlossom.rotation(sec * 24);

      const petalBreath = 0.94 + Math.sin(tMs * 0.0032) * 0.07;
      for (let i = 0; i < lotusPetals.length; i++) {
        lotusPetals[i].scale({ x: petalBreath, y: 0.92 + petalBreath * 0.08 });
      }

      for (const b of outerBuds) {
        const sc = 0.85 + Math.sin(tMs * 0.0055 + b.phase) * 0.2;
        b.node.scale({ x: sc, y: sc });
        b.node.rotation(-sec * 30);
      }
    },
  };
}

// ==================== 3. โดมม่านดารากาลพิทักษ์: พื้นหลังโปร่งบางขึ้น + วงแหวนเส้นทึบเพรียวไล่สี ====================
function createAegisDomeSigil(cx, cy, radius, skyDiameter) {
  const container = new Konva.Group({ x: cx, y: cy, listening: false });

  const skySprite = getCosmicDomeSkySprite();
  let skyNode = null;
  if (skySprite) {
    skyNode = new Konva.Image({
      image: skySprite,
      width: skyDiameter,
      height: skyDiameter,
      offsetX: skyDiameter / 2,
      offsetY: skyDiameter / 2,
      opacity: 0.68,
      perfectDrawEnabled: false,
    });
    container.add(skyNode);
  }

  const outer = new Konva.Group({ listening: false });
  outer.add(
    new Konva.Circle({
      radius,
      strokeLinearGradientStartPoint: { x: -radius, y: -radius },
      strokeLinearGradientEndPoint: { x: radius, y: radius },
      strokeLinearGradientColorStops: PRISM_GRADIENT_STOPS,
      strokeWidth: 1.75,
      opacity: 0.92,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    }),
    new Konva.Circle({
      radius: radius * 0.91,
      strokeLinearGradientStartPoint: { x: radius, y: -radius },
      strokeLinearGradientEndPoint: { x: -radius, y: radius },
      strokeLinearGradientColorStops: PRISM_GRADIENT_REVERSE_STOPS,
      strokeWidth: 1.0,
      opacity: 0.68,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    })
  );

  const rimStars = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const isMajor = i % 2 === 0;
    const starHex = COSMIC_DOME_PALETTE[i % COSMIC_DOME_PALETTE.length];

    const star = new Konva.Star({
      x: Math.cos(a) * (radius * 0.955),
      y: Math.sin(a) * (radius * 0.955),
      numPoints: 4,
      innerRadius: Math.max(1.5, radius * 0.022),
      outerRadius: Math.max(5.2, radius * (isMajor ? 0.098 : 0.068)),
      fill: starHex,
      stroke: '#FFFFFF',
      strokeWidth: 0.55,
      opacity: 0.95,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });
    outer.add(star);
    rimStars.push({ node: star, phase: i * 0.78 });
  }
  container.add(outer);

  const inner = new Konva.Group({ listening: false });
  const polyR = radius * 0.74;
  [
    { rot: 0, stops: PRISM_GRADIENT_STOPS, width: 1.3 },
    { rot: 30, stops: PRISM_GRADIENT_REVERSE_STOPS, width: 1.15 },
    { rot: 60, stops: PRISM_GRADIENT_STOPS, width: 1.0 },
  ].forEach((poly) => {
    inner.add(
      new Konva.RegularPolygon({
        sides: 4,
        radius: polyR,
        rotation: poly.rot,
        strokeLinearGradientStartPoint: { x: -polyR, y: -polyR },
        strokeLinearGradientEndPoint: { x: polyR, y: polyR },
        strokeLinearGradientColorStops: poly.stops,
        strokeWidth: poly.width,
        opacity: 0.78,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      })
    );
  });

  const innerRingR = radius * 0.5;
  inner.add(
    new Konva.Circle({
      radius: innerRingR,
      strokeLinearGradientStartPoint: { x: -innerRingR, y: 0 },
      strokeLinearGradientEndPoint: { x: innerRingR, y: 0 },
      strokeLinearGradientColorStops: PRISM_GRADIENT_REVERSE_STOPS,
      strokeWidth: 1.0,
      opacity: 0.72,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    })
  );
  container.add(inner);

  const core = new Konva.Group({ listening: false });
  const coreR = radius * 0.21;
  core.add(
    new Konva.Circle({
      radius: coreR,
      fill: 'rgba(3, 6, 20, 0.58)',
      strokeLinearGradientStartPoint: { x: -coreR, y: -coreR },
      strokeLinearGradientEndPoint: { x: coreR, y: coreR },
      strokeLinearGradientColorStops: PRISM_GRADIENT_STOPS,
      strokeWidth: 1.4,
      opacity: 0.92,
      perfectDrawEnabled: false,
    })
  );

  const coreStar = new Konva.Star({
    numPoints: 8,
    innerRadius: radius * 0.068,
    outerRadius: radius * 0.19,
    fill: '#FFFFFF',
    stroke: '#FDE047',
    strokeWidth: 0.9,
    opacity: 0.98,
    globalCompositeOperation: 'lighter',
    perfectDrawEnabled: false,
  });
  core.add(coreStar);
  container.add(core);

  return {
    container,
    outer,
    inner,
    updateExtras(tMs) {
      const sec = tMs / 1000;
      if (skyNode) skyNode.rotation(sec * 5);

      const pulse = 0.93 + Math.sin(tMs * 0.0044) * 0.09;
      core.scale({ x: pulse, y: pulse });
      coreStar.rotation(sec * 26);

      for (const rs of rimStars) {
        const sc = 0.78 + Math.sin(tMs * 0.0068 + rs.phase) * 0.3;
        rs.node.scale({ x: sc, y: sc });
        rs.node.rotation(-sec * 38);
      }
    },
  };
}

function createCornerVineSpiral(x, y, rotDeg, colorHex = '#C4B5FD') {
  const pts = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * Math.PI * 2.15;
    const r = 18 * (1 - t * 0.85);
    pts.push(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  return new Konva.Line({
    x,
    y,
    rotation: rotDeg,
    points: pts,
    tension: 0.45,
    stroke: colorHex,
    strokeWidth: 1.8,
    lineCap: 'round',
    opacity: 0.72,
    globalCompositeOperation: 'lighter',
    perfectDrawEnabled: false,
  });
}

// ==================== แอนิเมชันพื้นอาณาเขตค้างบนแมพ (อยู่ใต้เหรียญโทเคนบน Konva) ====================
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

    const isAegisDome =
      zone.zoneType === 'aegis_dome' || zone.abilityId === 'celestial_aegis_dome';
    const isTree =
      !isAegisDome &&
      (zone.abilityId === 'wrath_of_the_ancient_tree' || zone.icon === '🌳');
    const isStormZone =
      !isAegisDome &&
      !isTree &&
      (zone.abilityId === 'cataclysmic_horizon' || Boolean(zone.applyConductive));
    const color = isAegisDome
      ? '#3BAD82'
      : isTree
        ? '#C4B5FD'
        : isStormZone
          ? '#6366F1'
          : zone.color || '#FFD758';

    const bgRect = isAegisDome
      ? new Konva.Rect({
          x: boxX,
          y: boxY,
          width: boxW,
          height: boxH,
          cornerRadius: 22,
          fill: 'rgba(3, 6, 18, 0.42)',
          strokeLinearGradientStartPoint: { x: 0, y: 0 },
          strokeLinearGradientEndPoint: { x: boxW, y: boxH },
          strokeLinearGradientColorStops: PRISM_GRADIENT_STOPS,
          strokeWidth: 1.85,
          perfectDrawEnabled: false,
          shadowForStrokeEnabled: false,
        })
      : new Konva.Rect({
          x: boxX,
          y: boxY,
          width: boxW,
          height: boxH,
          cornerRadius: isTree ? 18 : isStormZone ? 20 : 14,
          fill: isTree ? 'rgba(26, 16, 46, 0.34)' : isStormZone ? 'rgba(13, 18, 52, 0.44)' : rgba(color, 0.14),
          stroke: isStormZone ? '#4F46E5' : color,
          strokeWidth: isTree ? 2.0 : isStormZone ? 2.6 : 2.2,
          dash: isTree ? undefined : isStormZone ? [14, 7] : [10, 6],
          perfectDrawEnabled: false,
          shadowForStrokeEnabled: false,
        });

    const innerBorder = isAegisDome
      ? new Konva.Rect({
          x: boxX + 4,
          y: boxY + 4,
          width: boxW - 8,
          height: boxH - 8,
          cornerRadius: 18,
          strokeLinearGradientStartPoint: { x: boxW, y: 0 },
          strokeLinearGradientEndPoint: { x: 0, y: boxH },
          strokeLinearGradientColorStops: PRISM_GRADIENT_REVERSE_STOPS,
          strokeWidth: 0.95,
          opacity: 0.56,
          perfectDrawEnabled: false,
          shadowForStrokeEnabled: false,
        })
      : new Konva.Rect({
          x: boxX + 4,
          y: boxY + 4,
          width: boxW - 8,
          height: boxH - 8,
          cornerRadius: isTree ? 14 : isStormZone ? 16 : 11,
          stroke: isTree ? '#F9A8D4' : isStormZone ? '#818CF8' : '#FFF7AE',
          strokeWidth: isStormZone ? 1.25 : 1,
          opacity: isTree ? 0.48 : isStormZone ? 0.52 : 0.34,
          perfectDrawEnabled: false,
          shadowForStrokeEnabled: false,
        });

    root.add(bgRect, innerBorder);

    // พื้นหลังพายุหมุนบางๆ สีครามเข้มสำหรับอาณาเขตฟ้าผ่า (ตัดขอบให้อยู่ในกรอบโซนพอดี)
    let stormSwirlOuter = null;
    let stormSwirlInner = null;
    let stormCloudFlash = null;
    if (isStormZone) {
      const stormClip = new Konva.Group({
        clipX: boxX + 2,
        clipY: boxY + 2,
        clipWidth: Math.max(10, boxW - 4),
        clipHeight: Math.max(10, boxH - 4),
        listening: false,
      });
      const maxR = Math.hypot(boxW, boxH) * 0.52;
      stormClip.add(
        new Konva.Circle({
          x: center.x,
          y: center.y,
          radius: maxR,
          fillRadialGradientStartPoint: { x: 0, y: 0 },
          fillRadialGradientStartRadius: maxR * 0.08,
          fillRadialGradientEndPoint: { x: 0, y: 0 },
          fillRadialGradientEndRadius: maxR,
          fillRadialGradientColorStops: [
            0, 'rgba(30, 27, 75, 0.06)',
            0.45, 'rgba(30, 27, 75, 0.24)',
            0.82, 'rgba(49, 46, 129, 0.36)',
            1, 'rgba(15, 23, 66, 0.08)',
          ],
          perfectDrawEnabled: false,
        })
      );

      stormSwirlOuter = new Konva.Group({ x: center.x, y: center.y, listening: false });
      for (let arm = 0; arm < 5; arm++) {
        const offset = (arm / 5) * Math.PI * 2;
        const pts = [];
        for (let s = 0; s <= 18; s++) {
          const f = s / 18;
          const rr = maxR * (0.16 + f * 0.82);
          const ang = offset + f * 2.25;
          pts.push(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
        stormSwirlOuter.add(
          new Konva.Line({
            points: pts,
            tension: 0.5,
            stroke: arm % 2 === 0 ? '#312E81' : '#4338CA',
            strokeWidth: Math.max(8, maxR * 0.055),
            opacity: 0.22,
            lineCap: 'round',
            perfectDrawEnabled: false,
          }),
          new Konva.Line({
            points: pts,
            tension: 0.5,
            stroke: arm % 2 === 0 ? '#818CF8' : '#38BDF8',
            strokeWidth: 1.6,
            opacity: 0.24,
            lineCap: 'round',
            globalCompositeOperation: 'lighter',
            perfectDrawEnabled: false,
          })
        );
      }

      stormSwirlInner = new Konva.Group({ x: center.x, y: center.y, listening: false });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        stormSwirlInner.add(
          new Konva.Arc({
            innerRadius: maxR * (0.24 + (i % 2) * 0.16),
            outerRadius: maxR * (0.36 + (i % 2) * 0.18),
            angle: 48,
            rotation: (a * 180) / Math.PI,
            fill: i % 2 === 0 ? '#1E1B4B' : '#3730A3',
            opacity: 0.24,
            perfectDrawEnabled: false,
          })
        );
      }

      stormCloudFlash = new Konva.Circle({
        x: center.x,
        y: center.y,
        radius: maxR * 0.65,
        fill: '#6366F1',
        opacity: 0,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      });

      stormClip.add(stormSwirlOuter, stormSwirlInner, stormCloudFlash);
      root.add(stormClip);
    }

    const minDim = Math.min(boxW, boxH);
    const sigilRadius = minDim * (isAegisDome ? 0.36 : 0.4);
    const magic = isAegisDome
      ? createAegisDomeSigil(center.x, center.y, sigilRadius, minDim * 1.06)
      : isTree
        ? createAncientTreeZoneSigil(center.x, center.y, sigilRadius, color)
        : createStormZoneAstrolabe(center.x, center.y, sigilRadius, color);

    magic.container.scale({ x: 1, y: 1 });
    magic.container.opacity(isAegisDome ? 0.95 : 0.88);
    root.add(magic.container);

    const ambientFlowers = [];
    const zoneMiniFlowers = [];
    const zoneButterflies = [];
    const ambientBolts = [];
    const ambientMotes = [];
    const domeTwinkles = [];

    if (isAegisDome) {
      const cornerStars = [
        { x: boxX + 20, y: boxY + 22, hex: '#3BAD82' },
        { x: boxX + boxW - 20, y: boxY + 22, hex: '#38BDF8' },
        { x: boxX + boxW - 20, y: boxY + boxH - 20, hex: '#F472B6' },
        { x: boxX + 20, y: boxY + boxH - 20, hex: '#FDE047' },
      ];
      cornerStars.forEach((cs, idx) => {
        const gSp = getGlowSprite(cs.hex);
        if (gSp) {
          root.add(
            new Konva.Image({
              image: gSp,
              x: cs.x,
              y: cs.y,
              width: 30,
              height: 30,
              offsetX: 15,
              offsetY: 15,
              opacity: 0.44,
              globalCompositeOperation: 'lighter',
              perfectDrawEnabled: false,
            })
          );
        }
        const st = new Konva.Star({
          x: cs.x,
          y: cs.y,
          numPoints: 4,
          innerRadius: 3.2,
          outerRadius: 11,
          fill: cs.hex,
          stroke: '#FFFFFF',
          strokeWidth: 0.9,
          opacity: 0.96,
          globalCompositeOperation: 'lighter',
          perfectDrawEnabled: false,
        });
        root.add(st);
        domeTwinkles.push({
          node: st,
          halo: null,
          x0: cs.x,
          y0: cs.y,
          minY: cs.y,
          maxY: cs.y,
          riseSpd: 0,
          phase: idx * 1.4,
          fixed: true,
        });
      });

      for (let i = 0; i < 26; i++) {
        const sx = rand(boxX + 16, boxX + boxW - 16);
        const sy = rand(boxY + 18, boxY + boxH - 16);
        const isBig = i < 7;
        const hex = COSMIC_DOME_PALETTE[i % COSMIC_DOME_PALETTE.length];
        const outerR = isBig ? rand(7, 9.8) : rand(4.2, 7);

        let haloNode = null;
        if (isBig) {
          const gSp = getGlowSprite(hex);
          if (gSp) {
            const hSz = outerR * 3.1;
            haloNode = new Konva.Image({
              image: gSp,
              x: sx,
              y: sy,
              width: hSz,
              height: hSz,
              offsetX: hSz / 2,
              offsetY: hSz / 2,
              opacity: 0.44,
              globalCompositeOperation: 'lighter',
              perfectDrawEnabled: false,
            });
            root.add(haloNode);
          }
        }

        const st = new Konva.Star({
          x: sx,
          y: sy,
          numPoints: 4,
          innerRadius: outerR * 0.28,
          outerRadius: outerR,
          fill: hex,
          stroke: '#FFFFFF',
          strokeWidth: isBig ? 0.85 : 0.45,
          opacity: 0.92,
          globalCompositeOperation: 'lighter',
          perfectDrawEnabled: false,
        });
        root.add(st);
        domeTwinkles.push({
          node: st,
          halo: haloNode,
          x0: sx,
          y0: sy,
          minY: boxY + 14,
          maxY: boxY + boxH - 14,
          riseSpd: rand(8, 17),
          phase: rand(0, Math.PI * 2),
          fixed: false,
        });
      }
    } else if (isTree) {
      // ดอกไม้ประจำ 4 มุม + ก้นหอยเถาวัลย์
      const cornerFlowerColors = ['#C4B5FD', '#F9A8D4', '#86EFAC', '#FDE9C9'];
      const corners = [
        { x: boxX + 26, y: boxY + 28, rot: 0 },
        { x: boxX + boxW - 26, y: boxY + 28, rot: 90 },
        { x: boxX + boxW - 26, y: boxY + boxH - 26, rot: 180 },
        { x: boxX + 26, y: boxY + boxH - 26, rot: 270 },
      ];
      corners.forEach((pt, idx) => {
        root.add(createCornerVineSpiral(pt.x, pt.y, pt.rot, idx % 2 === 0 ? '#C4B5FD' : '#FDE9C9'));
        const fl = createOrganicFlowerNode(
          pt.x,
          pt.y,
          cornerFlowerColors[idx % cornerFlowerColors.length],
          '#FFFDF7',
          0.88,
          6
        );
        fl.scale({ x: 0.86, y: 0.86 });
        root.add(fl);
        ambientFlowers.push({ node: fl, phase: idx * 1.1 });
      });

      // ดอกไม้ซากุระพาสเทลจิ๋ว 18 ดอกกระจายเรืองแสงและลอยระยิบระยับทั่ววงเวท (อารมณ์เดียวกับประกายดาวของเอลิเซีย)
      for (let i = 0; i < 18; i++) {
        const pal = TREE_ZONE_FLOWER_PALETTE[i % TREE_ZONE_FLOWER_PALETTE.length];
        const flSprite = getTreeMiniFlowerSprite(pal.outer, pal.inner, pal.core);
        if (!flSprite) continue;

        const isRim = i < 10;
        let fx;
        let fy;
        if (isRim) {
          const a = (i / 10) * Math.PI * 2 + rand(-0.18, 0.18);
          const dist = sigilRadius * rand(0.92, 1.12);
          fx = Math.min(boxX + boxW - 14, Math.max(boxX + 14, center.x + Math.cos(a) * dist));
          fy = Math.min(boxY + boxH - 14, Math.max(boxY + 14, center.y + Math.sin(a) * dist));
        } else {
          fx = rand(boxX + 18, boxX + boxW - 18);
          fy = rand(boxY + 20, boxY + boxH - 18);
        }

        const sz = rand(18, 28);
        const node = new Konva.Image({
          image: flSprite,
          x: fx,
          y: fy,
          width: sz,
          height: sz,
          offsetX: sz / 2,
          offsetY: sz / 2,
          opacity: 0.85,
          perfectDrawEnabled: false,
        });
        root.add(node);
        zoneMiniFlowers.push({
          node,
          x0: fx,
          y0: fy,
          minY: boxY + 14,
          maxY: boxY + boxH - 14,
          riseSpd: isRim ? 0 : rand(6, 13),
          rotSpd: (i % 2 === 0 ? 1 : -1) * rand(14, 32),
          phase: rand(0, Math.PI * 2),
          isRim,
        });
      }

      // ผีเสื้อพาสเทล 6 ตัวกระพือปีกบินวนอ่อนช้อยทั่ววงเวทขอบเขต
      for (let i = 0; i < 6; i++) {
        const baseScale = rand(0.76, 1.04);
        const bf = createButterflyNode(
          TREE_BUTTERFLY_COLORS[i % TREE_BUTTERFLY_COLORS.length],
          '#FFFDF7',
          baseScale
        );
        bf.opacity(0.92);
        root.add(bf);
        zoneButterflies.push({
          node: bf,
          baseScale,
          ang0: (i / 6) * Math.PI * 2,
          orbitRx: sigilRadius * rand(0.68, 1.08),
          orbitRy: sigilRadius * rand(0.62, 1.02),
          speed: (i % 2 === 0 ? 1 : -1) * rand(0.42, 0.72),
          wobbleFreq: rand(1.6, 2.6),
          wobbleAmp: rand(10, 22),
          flapRate: rand(0.016, 0.024),
          phase: rand(0, Math.PI * 2),
        });
      }

      // ละอองเกสรแสงพาสเทล 14 จุดลอยขึ้นเบาๆ
      const moteColors = ['#FDE9C9', '#F9A8D4', '#C4B5FD', '#86EFAC'];
      for (let i = 0; i < 14; i++) {
        const moteSprite = getGlowSprite(moteColors[i % moteColors.length]);
        if (!moteSprite) continue;
        const mx = rand(boxX + 16, boxX + boxW - 16);
        const my = rand(boxY + 18, boxY + boxH - 16);
        const sz = rand(10, 18);
        const m = new Konva.Image({
          image: moteSprite,
          x: mx,
          y: my,
          width: sz,
          height: sz,
          offsetX: sz / 2,
          offsetY: sz / 2,
          opacity: 0.56,
          globalCompositeOperation: 'lighter',
          perfectDrawEnabled: false,
        });
        root.add(m);
        ambientMotes.push({
          node: m,
          x0: mx,
          y0: my,
          minY: boxY + 14,
          maxY: boxY + boxH - 14,
          riseSpd: rand(9, 18),
          phase: rand(0, Math.PI * 2),
          swaySpd: rand(1.3, 2.2),
        });
      }
    } else {
      const boltColors = isStormZone ? ['#FFD758', '#818CF8', '#38BDF8', '#FFFBEB', '#6366F1'] : ['#FFD758', '#FFFBEB', '#C4B5FD'];
      const boltCount = isStormZone ? 5 : 3;
      for (let i = 0; i < boltCount; i++) {
        const bolt = new Konva.Line({
          points: [center.x, center.y, center.x, center.y],
          stroke: boltColors[i % boltColors.length],
          strokeWidth: i === 1 ? 2.2 : 3.2,
          lineCap: 'round',
          opacity: 0,
          globalCompositeOperation: 'lighter',
          perfectDrawEnabled: false,
        });
        root.add(bolt);
        ambientBolts.push(bolt);
      }
    }

    const labelText = isAegisDome
      ? `${zone.icon || '🛡️'} ${zone.name} (AC ${zone.domeAc || zone.dc || 12})`
      : `${zone.icon || '✦'} ${zone.name} (${zone.remainingTurns}T)`;

    const label = new Konva.Text({
      x: boxX + 10,
      y: boxY + 8,
      text: labelText,
      fontSize: 12,
      fontStyle: 'bold',
      fontFamily: 'Noto Sans Thai',
      fill: '#FFFBEB',
      stroke: '#030510',
      strokeWidth: 3.8,
      fillAfterStrokeEnabled: true,
      perfectDrawEnabled: false,
    });
    root.add(label);

    let lastZap = 0;
    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const t = frame.time;
      const sec = t / 1000;
      const dtSec = Math.min(0.05, (frame.timeDiff || 16) / 1000);

      magic.outer.rotation(sec * (isAegisDome ? 11 : isTree ? 12 : 20));
      magic.inner.rotation(sec * (isAegisDome ? -16 : isTree ? -18 : -30));
      if (magic.updateExtras) magic.updateExtras(t);

      if (!isAegisDome && !isTree) {
        bgRect.dashOffset(-sec * 18);
      }

      if (isAegisDome) {
        const ang = sec * 0.7;
        const gx = Math.cos(ang) * (boxW * 0.55);
        const gy = Math.sin(ang) * (boxH * 0.55);
        bgRect.strokeLinearGradientStartPoint({ x: boxW / 2 - gx, y: boxH / 2 - gy });
        bgRect.strokeLinearGradientEndPoint({ x: boxW / 2 + gx, y: boxH / 2 + gy });

        for (const tw of domeTwinkles) {
          let nx = tw.x0;
          let ny = tw.node.y();
          if (!tw.fixed) {
            ny = ny - tw.riseSpd * dtSec;
            if (ny < tw.minY) ny = tw.maxY;
            nx = tw.x0 + Math.sin(sec * 1.45 + tw.phase) * 8;
            tw.node.x(nx);
            tw.node.y(ny);
            if (tw.halo) {
              tw.halo.x(nx);
              tw.halo.y(ny);
            }
          }
          const pulseWave = (Math.sin(t * 0.0062 + tw.phase) + 1) * 0.5;
          const sc = 0.68 + pulseWave * 0.58;
          tw.node.scale({ x: sc, y: sc });
          tw.node.rotation(sec * (tw.fixed ? 26 : 46) + tw.phase * 40);
          tw.node.opacity(0.45 + pulseWave * 0.5);
          if (tw.halo) {
            tw.halo.opacity(0.22 + pulseWave * 0.36);
          }
        }
      } else if (isTree) {
        for (const fl of ambientFlowers) {
          const pulse = 0.84 + Math.sin(t * 0.0028 + fl.phase) * 0.14;
          fl.node.scale({ x: pulse, y: pulse });
          fl.node.rotation(sec * 14 + fl.phase * 40);
        }

        // ดอกไม้เล็กๆ 18 ดอกกะพริบพองและลอยละมุนเหมือนประกายดาว
        for (const mf of zoneMiniFlowers) {
          if (!mf.isRim) {
            let nextY = mf.node.y() - mf.riseSpd * dtSec;
            if (nextY < mf.minY) nextY = mf.maxY;
            mf.node.x(mf.x0 + Math.sin(sec * 1.4 + mf.phase) * 9);
            mf.node.y(nextY);
          } else {
            mf.node.x(mf.x0 + Math.cos(sec * 1.1 + mf.phase) * 3.5);
            mf.node.y(mf.y0 + Math.sin(sec * 1.3 + mf.phase) * 3.5);
          }
          const twinkle = (Math.sin(t * 0.0046 + mf.phase) + 1) * 0.5;
          const sc = 0.72 + twinkle * 0.44;
          mf.node.scale({ x: sc, y: sc });
          mf.node.rotation(sec * mf.rotSpd + mf.phase * 50);
          mf.node.opacity(0.46 + twinkle * 0.48);
        }

        // ผีเสื้อ 6 ตัวบินวนกระพือปีกอ่อนช้อยทั่วขอบเขตวงเวท
        for (const b of zoneButterflies) {
          const a = b.ang0 + sec * b.speed;
          const rMod = Math.sin(sec * b.wobbleFreq + b.phase) * b.wobbleAmp;
          const bx = center.x + Math.cos(a) * (b.orbitRx + rMod);
          const by = center.y + Math.sin(a) * (b.orbitRy + rMod);

          const aNext = a + 0.04 * Math.sign(b.speed);
          const rModNext = Math.sin((sec + 0.04) * b.wobbleFreq + b.phase) * b.wobbleAmp;
          const nbx = center.x + Math.cos(aNext) * (b.orbitRx + rModNext);
          const nby = center.y + Math.sin(aNext) * (b.orbitRy + rModNext);

          const headingDeg = (Math.atan2(nby - by, nbx - bx) * 180) / Math.PI + 90;
          const flap = (0.34 + Math.abs(Math.sin(t * b.flapRate + b.phase)) * 0.74) * b.baseScale;
          b.node.position({ x: bx, y: by });
          b.node.rotation(headingDeg);
          b.node.scale({ x: flap, y: b.baseScale });
          b.node.opacity(0.74 + Math.sin(t * 0.003 + b.phase) * 0.22);
        }

        for (const mt of ambientMotes) {
          let nextY = mt.node.y() - mt.riseSpd * dtSec;
          if (nextY < mt.minY) nextY = mt.maxY;
          mt.node.x(mt.x0 + Math.sin(sec * mt.swaySpd + mt.phase) * 10);
          mt.node.y(nextY);
          const heightRatio = (nextY - mt.minY) / Math.max(1, mt.maxY - mt.minY);
          const edgeFade = Math.sin(heightRatio * Math.PI);
          mt.node.opacity(Math.max(0.14, edgeFade * 0.72));
        }
      } else {
        if (stormSwirlOuter) {
          stormSwirlOuter.rotation(sec * 16);
        }
        if (stormSwirlInner) {
          stormSwirlInner.rotation(-sec * 24);
        }
        if (t - lastZap > (isStormZone ? 290 : 340)) {
          lastZap = t;
          for (const b of ambientBolts) {
            const p1 = {
              x: rand(boxX + 18, boxX + boxW - 18),
              y: rand(boxY + 18, boxY + boxH - 18),
            };
            const span = isStormZone ? 118 : 76;
            const p2 = { x: p1.x + rand(-span, span), y: p1.y + rand(-span, span) };
            b.points(buildJaggedPoints(p1, p2, 5, isStormZone ? 16 : 13));
            b.opacity(0.94);
          }
          if (stormCloudFlash) {
            stormCloudFlash.position({
              x: rand(boxX + boxW * 0.25, boxX + boxW * 0.75),
              y: rand(boxY + boxH * 0.25, boxY + boxH * 0.75),
            });
            stormCloudFlash.opacity(0.22);
          }
        } else {
          for (const b of ambientBolts) {
            b.opacity(Math.max(0, b.opacity() - 0.06));
          }
          if (stormCloudFlash) {
            stormCloudFlash.opacity(Math.max(0, stormCloudFlash.opacity() - 0.018));
          }
        }
      }
    }, layer);

    anim.start();

    return () => {
      anim.stop();
      root.destroyChildren();
    };
  }, [zone.id, zone.zoneType, zone.domeAc, zone.remainingTurns, zone.col, zone.row, zone.radiusFt, cols, rows, tileSize]);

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

// เอฟเฟกต์สกิลทั้งหมดถูกย้ายไปเรนเดอร์บน PixiVfxOverlay (WebGL) แล้ว
export default function SkillVfxLayer() {
  return null;
}