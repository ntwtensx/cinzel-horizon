import { useEffect, useRef } from 'react';
import { Group } from 'react-konva';
import Konva from 'konva';
import { gridToCenterPx } from '@shared/gameRules.js';
import {
  buildJaggedPoints,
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

// ผืนท้องฟ้ากลางคืนมืดลึก + เนบิวลาหลากสี + ดวงดาว 84 ดวง (แคชครั้งเดียว ลื่น 60fps บนมือถือ)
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

  // 1. พื้นท้องฟ้าห้วงอวกาศมืดเข้มจัดเพื่อขับสีดาวและเนบิวลาให้สว่างโดดเด่น
  const base = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
  base.addColorStop(0, 'rgba(2, 4, 15, 0.98)');
  base.addColorStop(0.52, 'rgba(6, 11, 32, 0.95)');
  base.addColorStop(0.82, 'rgba(16, 26, 52, 0.74)');
  base.addColorStop(1, 'rgba(4, 7, 22, 0)');
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // 2. ก้อนเนบิวลาหลากสีเข้มสดซ้อนในความมืด
  const clouds = [
    [cx - 40, cy - 30, 72, '#A855F7', 0.48],
    [cx + 40, cy - 22, 70, '#3BAD82', 0.54],
    [cx + 28, cy + 38, 70, '#38BDF8', 0.48],
    [cx - 32, cy + 34, 66, '#F472B6', 0.45],
    [cx + 4, cy - 6, 58, '#EAB37B', 0.34],
  ];

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [nx, ny, nr, hex, alpha] of clouds) {
    const ng = ctx.createRadialGradient(nx, ny, 2, nx, ny, nr);
    ng.addColorStop(0, rgba(hex, alpha));
    ng.addColorStop(0.52, rgba(hex, alpha * 0.38));
    ng.addColorStop(1, rgba(hex, 0));
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(nx, ny, nr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. ดวงดาวหลากสี 84 ดวง
  for (let i = 0; i < 84; i++) {
    const a = i * 2.39996;
    const dist = Math.sqrt((i + 1) / 84) * (r * 0.88);
    const sx = cx + Math.cos(a) * dist;
    const sy = cy + Math.sin(a) * dist;
    const hex = COSMIC_DOME_PALETTE[i % COSMIC_DOME_PALETTE.length];

    if (i % 4 === 0) {
      const haloR = 8 + (i % 3) * 3;
      const halo = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, haloR);
      halo.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      halo.addColorStop(0.35, rgba(hex, 0.62));
      halo.addColorStop(1, rgba(hex, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
      ctx.fill();

      const len = 6.5 + (i % 3) * 2.2;
      ctx.strokeStyle = rgba(hex, 0.96);
      ctx.lineWidth = 1.45;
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
      ctx.fillStyle = rgba(hex, 0.92);
      ctx.beginPath();
      ctx.arc(sx, sy, 1.1 + (i % 3) * 0.55, 0, Math.PI * 2);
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
      radius,
      stroke: primaryHex,
      strokeWidth: 2.2,
      opacity: 0.88,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    }),
    new Konva.Circle({
      radius: radius * 0.87,
      stroke: '#FDE68A',
      strokeWidth: 1.25,
      dash: [5, 6],
      opacity: 0.68,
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
function createAncientTreeZoneSigil(cx, cy, radius, primaryHex = '#C084FC') {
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
        opacity: 0.3,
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
      strokeWidth: 2.5,
      opacity: 0.9,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    }),
    new Konva.Line({
      points: buildVineLoop(Math.PI, 0.048, 0.92),
      closed: true,
      tension: 0.42,
      stroke: '#E879F9',
      strokeWidth: 1.55,
      opacity: 0.76,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    }),
    new Konva.Circle({
      radius: radius * 0.83,
      stroke: '#F4DDA7',
      strokeWidth: 1.25,
      dash: [7, 5],
      opacity: 0.68,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    })
  );

  const outerBuds = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rBase = radius * 0.94;
    const side = i % 2 === 0 ? 1 : -1;
    const tx = Math.cos(a + 0.07) * (rBase + side * radius * 0.13);
    const ty = Math.sin(a + 0.07) * (rBase + side * radius * 0.13);
    const b1x = Math.cos(a - 0.055) * rBase;
    const b1y = Math.sin(a - 0.055) * rBase;
    const b2x = Math.cos(a + 0.045) * rBase;
    const b2y = Math.sin(a + 0.045) * rBase;

    outer.add(
      new Konva.Line({
        points: [b1x, b1y, tx, ty, b2x, b2y],
        closed: true,
        fill: side > 0 ? '#E879F9' : '#F4DDA7',
        stroke: '#FFFBEB',
        strokeWidth: 0.65,
        opacity: 0.88,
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
        outerRadius: Math.max(6.2, radius * 0.105),
        fill: '#F4DDA7',
        stroke: primaryHex,
        strokeWidth: 0.7,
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
      fill: rgba(isEven ? '#A855F7' : '#E879F9', 0.2),
      stroke: isEven ? '#F4DDA7' : '#E879F9',
      strokeWidth: 1.65,
      opacity: 0.9,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });
    inner.add(petal);
    lotusPetals.push(petal);
  }

  inner.add(
    new Konva.Circle({
      radius: radius * 0.44,
      stroke: '#F4DDA7',
      strokeWidth: 1.35,
      opacity: 0.72,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    })
  );
  container.add(inner);

  const core = new Konva.Group({ listening: false });
  core.add(
    new Konva.Circle({
      radius: radius * 0.23,
      fill: 'rgba(30, 12, 48, 0.78)',
      stroke: '#F4DDA7',
      strokeWidth: 1.9,
      opacity: 0.92,
      perfectDrawEnabled: false,
    })
  );

  const coreBlossom = new Konva.Star({
    numPoints: 6,
    innerRadius: radius * 0.08,
    outerRadius: radius * 0.2,
    fill: '#FFFBEB',
    stroke: '#E879F9',
    strokeWidth: 1,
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

// ==================== 3. โดมม่านดารากาลพิทักษ์: วงแหวนเส้นทึบเพรียวไล่สี (ไร้เส้นประ) บนท้องฟ้ากลางคืน 5×5 ====================
function createAegisDomeSigil(cx, cy, radius, skyDiameter) {
  const container = new Konva.Group({ x: cx, y: cy, listening: false });

  // ผืนท้องฟ้ากลางคืนมืดลึกเต็มพื้นที่ 5×5
  const skySprite = getCosmicDomeSkySprite();
  let skyNode = null;
  if (skySprite) {
    skyNode = new Konva.Image({
      image: skySprite,
      width: skyDiameter,
      height: skyDiameter,
      offsetX: skyDiameter / 2,
      offsetY: skyDiameter / 2,
      opacity: 0.98,
      perfectDrawEnabled: false,
    });
    container.add(skyNode);
  }

  // ชั้นนอก: วงแหวนทึบเส้นเล็กไล่สีปริซึม 2 ชั้น (ไม่มีเส้นประและแถบโค้งหนา) + ดาวเรืองแสง 8 ทิศขนาดกระชับ
  const outer = new Konva.Group({ listening: false });
  outer.add(
    new Konva.Circle({
      radius,
      strokeLinearGradientStartPoint: { x: -radius, y: -radius },
      strokeLinearGradientEndPoint: { x: radius, y: radius },
      strokeLinearGradientColorStops: PRISM_GRADIENT_STOPS,
      strokeWidth: 1.75,
      opacity: 0.95,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    }),
    new Konva.Circle({
      radius: radius * 0.91,
      strokeLinearGradientStartPoint: { x: radius, y: -radius },
      strokeLinearGradientEndPoint: { x: -radius, y: radius },
      strokeLinearGradientColorStops: PRISM_GRADIENT_REVERSE_STOPS,
      strokeWidth: 1.0,
      opacity: 0.72,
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
      opacity: 0.96,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });
    outer.add(star);
    rimStars.push({ node: star, phase: i * 0.78 });
  }
  container.add(outer);

  // ชั้นกลาง: ดารา 12 แฉกเส้นเพรียวไล่สี + วงแหวนทึบบางไล่สีด้านใน
  const inner = new Konva.Group({ listening: false });
  const polyR = radius * 0.74;
  [
    { rot: 0, stops: PRISM_GRADIENT_STOPS, width: 1.35 },
    { rot: 30, stops: PRISM_GRADIENT_REVERSE_STOPS, width: 1.2 },
    { rot: 60, stops: PRISM_GRADIENT_STOPS, width: 1.05 },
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
        opacity: 0.82,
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
      strokeWidth: 1.05,
      opacity: 0.78,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    })
  );
  container.add(inner);

  // แกนกลางขนาดกระชับ: ห้วงอวกาศมืดขอบไล่สีบางๆ + ดาว 8 แฉกสว่างคม
  const core = new Konva.Group({ listening: false });
  const coreR = radius * 0.21;
  core.add(
    new Konva.Circle({
      radius: coreR,
      fill: 'rgba(3, 5, 18, 0.94)',
      strokeLinearGradientStartPoint: { x: -coreR, y: -coreR },
      strokeLinearGradientEndPoint: { x: coreR, y: coreR },
      strokeLinearGradientColorStops: PRISM_GRADIENT_STOPS,
      strokeWidth: 1.45,
      opacity: 0.96,
      perfectDrawEnabled: false,
    })
  );

  const coreStar = new Konva.Star({
    numPoints: 8,
    innerRadius: radius * 0.068,
    outerRadius: radius * 0.19,
    fill: '#FFFFFF',
    stroke: '#38BDF8',
    strokeWidth: 0.9,
    opacity: 1,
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

function createCornerVineSpiral(x, y, rotDeg, colorHex = '#C084FC') {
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
    const color = isAegisDome
      ? '#3BAD82'
      : isTree
        ? '#C084FC'
        : zone.color || '#FFD758';

    const bgRect = isAegisDome
      ? new Konva.Rect({
          x: boxX,
          y: boxY,
          width: boxW,
          height: boxH,
          cornerRadius: 22,
          fill: 'rgba(3, 6, 18, 0.86)',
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
          cornerRadius: 14,
          fill: rgba(color, 0.14),
          stroke: color,
          strokeWidth: 2.2,
          dash: [10, 6],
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
          opacity: 0.58,
          perfectDrawEnabled: false,
          shadowForStrokeEnabled: false,
        })
      : new Konva.Rect({
          x: boxX + 4,
          y: boxY + 4,
          width: boxW - 8,
          height: boxH - 8,
          cornerRadius: 11,
          stroke: isTree ? '#F4DDA7' : '#FFF7AE',
          strokeWidth: 1,
          opacity: 0.34,
          perfectDrawEnabled: false,
          shadowForStrokeEnabled: false,
        });

    root.add(bgRect, innerBorder);

    const minDim = Math.min(boxW, boxH);
    const sigilRadius = minDim * (isAegisDome ? 0.36 : 0.4);
    const magic = isAegisDome
      ? createAegisDomeSigil(center.x, center.y, sigilRadius, minDim * 1.06)
      : isTree
        ? createAncientTreeZoneSigil(center.x, center.y, sigilRadius, color)
        : createStormZoneAstrolabe(center.x, center.y, sigilRadius, color);

    magic.container.scale({ x: 1, y: 1 });
    magic.container.opacity(isAegisDome ? 1 : 0.86);
    root.add(magic.container);

    const ambientFlowers = [];
    const ambientBolts = [];
    const ambientMotes = [];
    const domeTwinkles = [];

    if (isAegisDome) {
      // ดาว 4 มุมหลักสีต่างกันพร้อมแสงฟุ้ง
      const cornerStars = [
        { x: boxX + 20, y: boxY + 22, hex: '#3BAD82' },
        { x: boxX + boxW - 20, y: boxY + 22, hex: '#38BDF8' },
        { x: boxX + boxW - 20, y: boxY + boxH - 20, hex: '#F472B6' },
        { x: boxX + 20, y: boxY + boxH - 20, hex: '#EAB37B' },
      ];
      cornerStars.forEach((cs, idx) => {
        const gSp = getGlowSprite(cs.hex);
        if (gSp) {
          root.add(
            new Konva.Image({
              image: gSp,
              x: cs.x,
              y: cs.y,
              width: 34,
              height: 34,
              offsetX: 17,
              offsetY: 17,
              opacity: 0.52,
              globalCompositeOperation: 'lighter',
              perfectDrawEnabled: false,
            })
          );
        }
        const st = new Konva.Star({
          x: cs.x,
          y: cs.y,
          numPoints: 4,
          innerRadius: 3.4,
          outerRadius: 12,
          fill: cs.hex,
          stroke: '#FFFFFF',
          strokeWidth: 1,
          opacity: 1,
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

      // ดวงดาวหลากสี 30 ดวงลอยกะพริบสว่างทั่วโดม (8 ดวงใหญ่มีแสงฟุ้งรองหลัง)
      for (let i = 0; i < 30; i++) {
        const sx = rand(boxX + 16, boxX + boxW - 16);
        const sy = rand(boxY + 18, boxY + boxH - 16);
        const isBig = i < 8;
        const hex = COSMIC_DOME_PALETTE[i % COSMIC_DOME_PALETTE.length];
        const outerR = isBig ? rand(7.5, 10.5) : rand(4.5, 7.5);

        let haloNode = null;
        if (isBig) {
          const gSp = getGlowSprite(hex);
          if (gSp) {
            const hSz = outerR * 3.4;
            haloNode = new Konva.Image({
              image: gSp,
              x: sx,
              y: sy,
              width: hSz,
              height: hSz,
              offsetX: hSz / 2,
              offsetY: hSz / 2,
              opacity: 0.55,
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
          strokeWidth: isBig ? 0.9 : 0.5,
          opacity: 0.95,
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
          riseSpd: rand(8, 18),
          phase: rand(0, Math.PI * 2),
          fixed: false,
        });
      }
    } else if (isTree) {
      const purpleFlowerPalette = ['#A855F7', '#C084FC', '#E879F9', '#F4DDA7'];
      const corners = [
        { x: boxX + 26, y: boxY + 28, rot: 0 },
        { x: boxX + boxW - 26, y: boxY + 28, rot: 90 },
        { x: boxX + boxW - 26, y: boxY + boxH - 26, rot: 180 },
        { x: boxX + 26, y: boxY + boxH - 26, rot: 270 },
      ];
      corners.forEach((pt, idx) => {
        root.add(createCornerVineSpiral(pt.x, pt.y, pt.rot, idx % 2 === 0 ? '#C084FC' : '#F4DDA7'));
        const fl = createOrganicFlowerNode(
          pt.x,
          pt.y,
          purpleFlowerPalette[idx % purpleFlowerPalette.length],
          '#F4DDA7',
          0.92,
          6
        );
        fl.scale({ x: 0.88, y: 0.88 });
        root.add(fl);
        ambientFlowers.push({ node: fl, phase: idx * 1.1 });
      });

      const moteColors = ['#F4DDA7', '#E879F9', '#C084FC'];
      for (let i = 0; i < 12; i++) {
        const moteSprite = getGlowSprite(moteColors[i % moteColors.length]);
        if (!moteSprite) continue;
        const mx = rand(boxX + 16, boxX + boxW - 16);
        const my = rand(boxY + 18, boxY + boxH - 16);
        const sz = rand(11, 20);
        const m = new Konva.Image({
          image: moteSprite,
          x: mx,
          y: my,
          width: sz,
          height: sz,
          offsetX: sz / 2,
          offsetY: sz / 2,
          opacity: 0.52,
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
      const boltColors = ['#FFD758', '#FFFBEB', '#C4B5FD'];
      for (let i = 0; i < 3; i++) {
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

      if (!isAegisDome) {
        bgRect.dashOffset(-sec * 18);
      }

      if (isAegisDome) {
        // เลื่อนทิศทางการไล่สีรอบกรอบโดม 5×5 อย่างนุ่มนวล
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
          const sc = 0.68 + pulseWave * 0.62;
          tw.node.scale({ x: sc, y: sc });
          tw.node.rotation(sec * (tw.fixed ? 26 : 46) + tw.phase * 40);
          tw.node.opacity(0.48 + pulseWave * 0.52);
          if (tw.halo) {
            tw.halo.opacity(0.28 + pulseWave * 0.44);
          }
        }
      } else if (isTree) {
        for (const fl of ambientFlowers) {
          const pulse = 0.86 + Math.sin(t * 0.0028 + fl.phase) * 0.14;
          fl.node.scale({ x: pulse, y: pulse });
          fl.node.rotation(sec * 14 + fl.phase * 40);
        }
        for (const mt of ambientMotes) {
          let nextY = mt.node.y() - mt.riseSpd * dtSec;
          if (nextY < mt.minY) nextY = mt.maxY;
          mt.node.x(mt.x0 + Math.sin(sec * mt.swaySpd + mt.phase) * 10);
          mt.node.y(nextY);
          const heightRatio = (nextY - mt.minY) / Math.max(1, mt.maxY - mt.minY);
          const edgeFade = Math.sin(heightRatio * Math.PI);
          mt.node.opacity(Math.max(0.12, edgeFade * 0.68));
        }
      } else {
        if (t - lastZap > 340) {
          lastZap = t;
          for (const b of ambientBolts) {
            const p1 = {
              x: rand(boxX + 18, boxX + boxW - 18),
              y: rand(boxY + 18, boxY + boxH - 18),
            };
            const p2 = { x: p1.x + rand(-76, 76), y: p1.y + rand(-76, 76) };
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