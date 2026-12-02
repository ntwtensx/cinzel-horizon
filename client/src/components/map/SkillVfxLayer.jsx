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

// ==================== 2. วงแหวนอาณาเขตมหาพฤกษาโฉมใหม่สำหรับนาเดีย (เถาวัลย์หนามคู่ + บัว 6 กลีบอเมทิสต์-ทอง) ====================
function createAncientTreeZoneSigil(cx, cy, radius, primaryHex = '#C084FC') {
  const container = new Konva.Group({ x: cx, y: cy, listening: false });

  // แสงฟุ้งสีอเมทิสต์รองพื้น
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

  // --- ชั้นนอก (Outer): วงเถาวัลย์คลื่นคู่สานรอบนอก + หนามกุหลาบ 12 จุด + ดอกตูมคริสตัล 6 ทิศ ---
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

  // หนามกุหลาบ 12 จุดสลับนอก-ใน + ดอกตูมทอง 6 ทิศ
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

  // --- ชั้นกลาง (Inner): ดอกบัวเรขาคณิต 6 กลีบอเมทิสต์-ทอง + วงรูนพฤกษา ---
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

  // --- แกนกลาง (Core): หัวใจมหาพฤกษาสีม่วงเข้มขอบทอง + ดอกแสง 6 แฉกเต้นละมุน ---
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

// ตัวช่วยวาดยอดเถาวัลย์ม้วนก้นหอยประดับ 4 มุมของอาณาเขตมหาพฤกษา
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

    const isTree = zone.abilityId === 'wrath_of_the_ancient_tree' || zone.icon === '🌳';
    const color = isTree ? '#C084FC' : zone.color || '#FFD758';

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
      perfectDrawEnabled: false,
      shadowForStrokeEnabled: false,
    });
    const innerBorder = new Konva.Rect({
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

    const sigilRadius = Math.min(boxW, boxH) * 0.4;
    const magic = isTree
      ? createAncientTreeZoneSigil(center.x, center.y, sigilRadius, color)
      : createStormZoneAstrolabe(center.x, center.y, sigilRadius, color);

    magic.container.scale({ x: 1, y: 1 });
    magic.container.opacity(0.86);
    root.add(magic.container);

    const ambientFlowers = [];
    const ambientBolts = [];
    const ambientMotes = [];

    if (isTree) {
      // ยอดเถาวัลย์ม้วนก้นหอยประดับ 4 มุม + ดอกบัวอเมทิสต์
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

      // ละอองเกสรทอง-ม่วงลอยขึ้นช้าๆ ตลอด 3 เทิร์น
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
      perfectDrawEnabled: false,
    });
    root.add(label);

    let lastZap = 0;
    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const t = frame.time;
      const sec = t / 1000;
      const dtSec = Math.min(0.05, (frame.timeDiff || 16) / 1000);

      magic.outer.rotation(sec * (isTree ? 12 : 20));
      magic.inner.rotation(sec * (isTree ? -18 : -30));
      if (magic.updateExtras) magic.updateExtras(t);
      bgRect.dashOffset(-sec * 18);

      if (isTree) {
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

// เอฟเฟกต์สกิลทั้งหมดถูกย้ายไปเรนเดอร์บน PixiVfxOverlay (WebGL) แล้ว
export default function SkillVfxLayer() {
  return null;
}