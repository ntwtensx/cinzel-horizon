import { useEffect, useRef } from 'react';
import { Group } from 'react-konva';
import Konva from 'konva';
import { gridToCenterPx } from '@shared/gameRules.js';
import {
  buildJaggedPoints,
  createCharacterSigilGroup,
  createOrganicFlowerNode,
  getGlowSprite,
  rand,
  rgba,
} from './vfx/vfxPrimitives.js';

// ==================== วงแหวนดาราจักรอัสนีสำหรับพื้นอาณาเขต (ไร้จุดวงกลมสีฟ้า) ====================
function createStormZoneAstrolabe(cx, cy, radius, primaryHex = '#FFD758') {
  const container = new Konva.Group({ x: cx, y: cy, listening: false });

  // แสงฟุ้งสีทองอ่อนรองพื้นใจกลาง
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

  // --- ชั้นนอก (Outer): วงแหวนรูน + แถบโค้งขาดช่วง 6 ช่วง + ขีดองศาเข็มทิศ 24 ทิศ ---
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

  // แถบวงโค้งดาราจักร 6 ช่วงรอบนอก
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

  // ขีดองศาเข็มทิศ 24 ทิศ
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

  // --- ชั้นกลาง (Inner): ดาราจักร 6 แฉก + ดาวคริสตัล 4 แฉกและรูนข้าวหลามตัดทั้ง 6 มุม ---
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

  // เปลี่ยนหมุดทั้ง 6 มุมเป็นรูนข้าวหลามตัด + ดาวคริสตัล 4 แฉกสีทอง-ขาว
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

  // สายฟ้าช็อตเชื่อมมุมต่อมุมระหว่างปลายดาวทั้ง 6 มุม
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

  // --- แกนกลาง (Core): ดวงตาพายุขอบทอง + ดาวเข็มทิศ 8 แฉก ---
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
      opacity: 0.32,
      perfectDrawEnabled: false,
      shadowForStrokeEnabled: false,
    });
    root.add(bgRect, innerBorder);

    const sigilRadius = Math.min(boxW, boxH) * 0.4;
    const magic = isTree
      ? createCharacterSigilGroup('nadia', center.x, center.y, sigilRadius, color, '#F4DDA7')
      : createStormZoneAstrolabe(center.x, center.y, sigilRadius, color);

    magic.container.scale({ x: 1, y: 1 });
    magic.container.opacity(isTree ? 0.76 : 0.86);
    root.add(magic.container);

    const ambientFlowers = [];
    const ambientBolts = [];
    const ambientMotes = [];

    if (isTree) {
      const purpleFlowerPalette = ['#A855F7', '#C084FC', '#E879F9', '#979ABA', '#F4DDA7'];
      const points = [
        { x: boxX + 26, y: boxY + 28 },
        { x: boxX + boxW - 26, y: boxY + 28 },
        { x: boxX + 26, y: boxY + boxH - 26 },
        { x: boxX + boxW - 26, y: boxY + boxH - 26 },
        { x: center.x, y: center.y },
      ];
      points.forEach((pt, idx) => {
        const fl = createOrganicFlowerNode(
          pt.x,
          pt.y,
          purpleFlowerPalette[idx % purpleFlowerPalette.length],
          '#F4DDA7',
          0.96,
          6
        );
        fl.scale({ x: 0.9, y: 0.9 });
        root.add(fl);
        ambientFlowers.push({ node: fl, phase: idx * 1.1 });
      });

      const moteColors = ['#E879F9', '#C084FC', '#F4DDA7'];
      for (let i = 0; i < 10; i++) {
        const moteSprite = getGlowSprite(moteColors[i % moteColors.length]);
        if (!moteSprite) continue;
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
          perfectDrawEnabled: false,
        });
        root.add(m);
        ambientMotes.push({
          node: m,
          x0: mx,
          y0: my,
          phase: rand(0, Math.PI * 2),
          spd: rand(1.4, 2.6),
        });
      }
    } else {
      // สายฟ้าแลบประปรายทั่วพื้นที่พายุ โทนทอง-ขาว-ม่วงอ่อน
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
      magic.outer.rotation(sec * (isTree ? 12 : 20));
      magic.inner.rotation(sec * (isTree ? -18 : -30));
      if (magic.updateExtras) magic.updateExtras(t);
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