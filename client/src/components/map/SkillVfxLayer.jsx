import { useEffect, useRef } from 'react';
import { Group } from 'react-konva';
import Konva from 'konva';
import { gridToCenterPx } from '@shared/gameRules.js';

function rand(min, max) {
  return min + Math.random() * (max - min);
}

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
    const offset = (Math.random() - 0.5) * 2 * jitter * (0.45 + taper * 0.75);
    pts.push(p1.x + dx * t + nx * offset, p1.y + dy * t + ny * offset);
  }
  pts.push(p2.x, p2.y);
  return pts;
}

function buildSineWavePoints(p1, p2, cycles = 3, amp = 14, phase = 0, steps = 26) {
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

function buildSpiralPoints(cx, cy, startR, endR, turns = 2.6, offsetAng = 0, steps = 32) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = offsetAng + t * Math.PI * 2 * turns;
    const r = startR + (endR - startR) * t;
    pts.push(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
  }
  return pts;
}

function createFlowerNode(x, y, petalColor, coreColor = '#FFFBEB', scaleBase = 1, petals = 5) {
  const flower = new Konva.Group({ x, y, scaleX: 0.01, scaleY: 0.01 });

  flower.add(
    new Konva.Circle({
      radius: 15 * scaleBase,
      fill: petalColor,
      opacity: 0.34,
      globalCompositeOperation: 'lighter',
    })
  );

  const stepDeg = 360 / petals;
  for (let i = 0; i < petals; i++) {
    const deg = i * stepDeg;
    const ang = (deg * Math.PI) / 180;
    const dist = 7.5 * scaleBase;
    flower.add(
      new Konva.Ellipse({
        x: Math.cos(ang) * dist,
        y: Math.sin(ang) * dist,
        radiusX: 7.5 * scaleBase,
        radiusY: 4.2 * scaleBase,
        rotation: deg,
        fill: petalColor,
        stroke: '#FFFBEB',
        strokeWidth: 0.8,
        globalCompositeOperation: 'lighter',
      })
    );
  }

  flower.add(
    new Konva.Circle({
      radius: 3.8 * scaleBase,
      fill: coreColor,
      globalCompositeOperation: 'lighter',
    })
  );

  return flower;
}

function createDiamondRift(x, y, outerColor, innerColor = '#FFFFFF', scaleBase = 1) {
  const g = new Konva.Group({ x, y, scaleX: 0.01, scaleY: 0.01 });
  const h = 36 * scaleBase;
  const w = 16 * scaleBase;

  g.add(
    new Konva.Line({
      points: [0, -h, w, 0, 0, h, -w, 0],
      closed: true,
      fill: `${outerColor}55`,
      stroke: outerColor,
      strokeWidth: 4,
      globalCompositeOperation: 'lighter',
    }),
    new Konva.Line({
      points: [0, -h * 0.72, w * 0.55, 0, 0, h * 0.72, -w * 0.55, 0],
      closed: true,
      fill: innerColor,
      opacity: 0.9,
      globalCompositeOperation: 'lighter',
    })
  );
  return g;
}

// ==================== ตัววาด Signature VFX เฉพาะรายสกิลทั้ง 23 ท่า ====================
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

    // คลังวัตถุอัปเดตรายเฟรม 60fps
    const rings = [];
    const particles = [];
    const blooms = [];
    const floatTexts = [];
    const bolts = [];
    const spinners = [];
    const slashes = [];
    const projectiles = [];
    const pillars = [];
    const customUpdaters = [];

    const addFlash = (x, y, c, startR = 14, endR = 54, delay = 0, duration = 480, peak = 0.55) => {
      const node = new Konva.Circle({
        x,
        y,
        radius: startR,
        fill: c,
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      root.add(node);
      rings.push({ node, startR, endR, delay, duration, isFill: true, peak });
    };

    const addRing = (
      x,
      y,
      c,
      startR,
      endR,
      strokeWidth = 4,
      delay = 0,
      duration = 760,
      dash = null
    ) => {
      const node = new Konva.Circle({
        x,
        y,
        radius: startR,
        stroke: c,
        strokeWidth,
        dash: dash || undefined,
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      root.add(node);
      rings.push({ node, startR, endR, delay, duration, isFill: false, peak: 0.95 });
    };

    const addPillar = (x, y, c, width = 26, height = 160, delay = 0, duration = 760, fromTop = false) => {
      const rect = new Konva.Rect({
        x: x - width / 2,
        y: fromTop ? y - height : y - height,
        width,
        height,
        cornerRadius: width / 2,
        fillLinearGradientStartPoint: { x: 0, y: 0 },
        fillLinearGradientEndPoint: { x: 0, y: height },
        fillLinearGradientColorStops: fromTop
          ? [0, 'rgba(255,255,255,0)', 0.35, c, 1, '#FFFFFF']
          : [0, 'rgba(255,255,255,0)', 0.5, c, 1, '#FFFBEB'],
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      root.add(rect);
      pillars.push({ node: rect, baseW: width, cx: x, delay, duration });
    };

    const addBolt = (p1, p2, c, jitter = 18, width = 10, delay = 0, duration = 720, withBranches = true) => {
      const pts = buildJaggedPoints(p1, p2, 7, jitter);
      const glow = new Konva.Line({
        points: pts,
        stroke: c,
        strokeWidth: width,
        lineCap: 'round',
        lineJoin: 'round',
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      const mid = new Konva.Line({
        points: pts,
        stroke: '#FFF7AE',
        strokeWidth: width * 0.45,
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
      root.add(glow, mid, core);

      const branches = [];
      if (withBranches) {
        for (let b = 0; b < 2; b++) {
          const br = new Konva.Line({
            points: [p1.x, p1.y, p1.x, p1.y],
            stroke: c,
            strokeWidth: Math.max(2.4, width * 0.3),
            lineCap: 'round',
            opacity: 0,
            globalCompositeOperation: 'lighter',
          });
          root.add(br);
          branches.push(br);
        }
      }
      bolts.push({ glow, mid, core, branches, p1, p2, jitter, delay, duration, lastTick: -999 });
    };

    const spawnParticles = (
      x,
      y,
      count,
      palette,
      {
        speedMin = 45,
        speedMax = 155,
        shape = 'circle',
        upDraft = 0,
        delayBase = 0,
        lifeMin = 650,
        lifeMax = 1300,
        spread = 12,
      } = {}
    ) => {
      for (let i = 0; i < count; i++) {
        const ang = rand(0, Math.PI * 2);
        const spd = rand(speedMin, speedMax);
        const c = palette[i % palette.length];
        let node;
        if (shape === 'petal') {
          node = new Konva.Ellipse({
            x: x + rand(-spread, spread),
            y: y + rand(-spread, spread),
            radiusX: rand(5, 9),
            radiusY: rand(2.6, 4.8),
            rotation: rand(0, 360),
            fill: c,
            opacity: 0,
            globalCompositeOperation: 'lighter',
          });
        } else if (shape === 'star') {
          node = new Konva.Star({
            x: x + rand(-spread, spread),
            y: y + rand(-spread, spread),
            numPoints: 4,
            innerRadius: 2.2,
            outerRadius: rand(5.5, 9.5),
            rotation: rand(0, 360),
            fill: c,
            opacity: 0,
            globalCompositeOperation: 'lighter',
          });
        } else if (shape === 'smoke') {
          node = new Konva.Circle({
            x: x + rand(-spread, spread),
            y: y + rand(-spread, spread),
            radius: rand(8, 17),
            fill: c,
            opacity: 0,
          });
        } else {
          node = new Konva.Circle({
            x: x + rand(-spread, spread),
            y: y + rand(-spread, spread),
            radius: rand(2.2, 5),
            fill: c,
            opacity: 0,
            globalCompositeOperation: 'lighter',
          });
        }
        root.add(node);
        particles.push({
          node,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - upDraft,
          rotSpeed: rand(-240, 240),
          delay: delayBase + rand(0, 180),
          maxLife: rand(lifeMin, lifeMax),
          baseScale: rand(0.85, 1.25),
          isSmoke: shape === 'smoke',
        });
      }
    };

    const spawnFloatGlyphs = (cx, cy, glyphs, palette, count, spreadR, delayBase = 0) => {
      for (let i = 0; i < count; i++) {
        const ang = (i / Math.max(1, count)) * Math.PI * 2 + rand(-0.25, 0.25);
        const rad = rand(spreadR * 0.25, spreadR);
        const gx = cx + Math.cos(ang) * rad - 10;
        const gy = cy + Math.sin(ang) * rad - 10;
        const node = new Konva.Text({
          x: gx,
          y: gy,
          text: glyphs[i % glyphs.length],
          fontSize: rand(19, 28),
          fontStyle: 'bold',
          fill: palette[i % palette.length],
          stroke: '#10121C',
          strokeWidth: 2.2,
          fillAfterStrokeEnabled: true,
          opacity: 0,
        });
        root.add(node);
        floatTexts.push({
          node,
          x0: gx,
          y0: gy,
          vy: rand(-52, -92),
          phase: rand(0, Math.PI * 2),
          delay: delayBase + i * 45,
          duration: 1150,
        });
      }
    };

    let totalDuration = 1350;

    // =========================================================================
    // 1. เดเมียน (Demian Maestro) — #7C3B4F / #ECC35A / #4F374F
    // =========================================================================
    if (style === 'vicious_chord') {
      // สายพิณสั่นเป็นคลื่นเสียง + คมดาบโน้ตผ่าเป้าหมาย
      const p1 = fxOrigin;
      const p2 = hitPoints[0] || fxCenter;
      const strOuter = new Konva.Line({
        points: buildSineWavePoints(p1, p2, 3, 16, 0),
        stroke: '#7C3B4F',
        strokeWidth: 9,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      });
      const strCore = new Konva.Line({
        points: buildSineWavePoints(p1, p2, 3, 16, 0),
        stroke: '#ECC35A',
        strokeWidth: 3.2,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      });
      root.add(strOuter, strCore);
      customUpdaters.push((t) => {
        const amp = Math.max(0, 18 * (1 - t / 780));
        const pts = buildSineWavePoints(p1, p2, 3.5, amp, t * 0.038);
        strOuter.points(pts);
        strCore.points(pts);
        const alpha = t < 620 ? 0.95 : Math.max(0, 1 - (t - 620) / 300);
        strOuter.opacity(alpha * 0.85);
        strCore.opacity(alpha);
      });

      const slashG = new Konva.Group({ x: p2.x, y: p2.y, scaleX: 0.3, scaleY: 0.3, opacity: 0 });
      slashG.add(
        new Konva.Line({
          points: [-28, -18, 28, 18],
          stroke: '#ECC35A',
          strokeWidth: 7,
          lineCap: 'round',
          globalCompositeOperation: 'lighter',
        }),
        new Konva.Line({
          points: [-26, -16, 26, 16],
          stroke: '#FFFBEB',
          strokeWidth: 2.4,
          lineCap: 'round',
        })
      );
      root.add(slashG);
      slashes.push({ group: slashG, delay: 90, duration: 540 });
      addFlash(p2.x, p2.y, '#ECC35A', 12, 48, 80, 480);
      spawnFloatGlyphs(p2.x, p2.y, ['♪', '♫', '♯'], ['#ECC35A', '#7C3B4F', '#FFF3D1'], 5, 36, 60);
      spawnParticles(p2.x, p2.y, 14, ['#ECC35A', '#7C3B4F', '#FFFBEB'], { shape: 'star', delayBase: 80 });
    } else if (style === 'symphony_of_healing') {
      // ระลอกคลื่นเสียงมรกต-ทอง + โน้ตดนตรีและละอองฮีลลอยขึ้น
      totalDuration = 1550;
      addFlash(fxCenter.x, fxCenter.y, '#6EE7B7', 20, areaR * 0.72, 0, 700, 0.42);
      addRing(fxCenter.x, fxCenter.y, '#6EE7B7', 12, areaR, 4.5, 0, 980);
      addRing(fxCenter.x, fxCenter.y, '#ECC35A', 10, areaR * 0.92, 3.2, 160, 960, [10, 6]);
      addRing(fxCenter.x, fxCenter.y, '#FFFBEB', 8, areaR * 0.78, 2, 320, 860);
      for (const pt of hitPoints) {
        addPillar(pt.x, pt.y + 18, '#6EE7B7', 24, 110, 80, 840);
      }
      spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '𝄞', '✦'], ['#6EE7B7', '#ECC35A', '#FFFBEB'], 10, areaR * 0.78);
      spawnParticles(fxCenter.x, fxCenter.y, 24, ['#6EE7B7', '#ECC35A', '#FFFBEB'], { upDraft: 65, spread: areaR * 0.55 });
    } else if (style === 'ballad_of_valor') {
      // ตราแสงผู้กล้า 8 แฉกหมุนวน + เสาแสงสีทองพุ่งขึ้นรอบเพื่อน
      totalDuration = 1500;
      const crest = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
      crest.add(
        new Konva.Star({
          numPoints: 8,
          innerRadius: areaR * 0.44,
          outerRadius: areaR * 0.88,
          stroke: '#ECC35A',
          strokeWidth: 3.2,
          fill: 'rgba(236, 195, 90, 0.14)',
          globalCompositeOperation: 'lighter',
        }),
        new Konva.Circle({
          radius: areaR * 0.62,
          stroke: '#FFFBEB',
          strokeWidth: 2,
          dash: [10, 6],
          globalCompositeOperation: 'lighter',
        })
      );
      root.add(crest);
      spinners.push({ node: crest, rotSpeed: 42, targetScale: 1, duration: 1350 });
      for (const pt of hitPoints) {
        addPillar(pt.x, pt.y + 16, '#ECC35A', 30, 145, 60, 900);
        addRing(pt.x, pt.y, '#ECC35A', 8, 44, 3.5, 60, 650);
      }
      spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['★', '♫', '⚔'], ['#ECC35A', '#FFFBEB'], 8, areaR * 0.72, 80);
      spawnParticles(fxCenter.x, fxCenter.y, 22, ['#ECC35A', '#FFFBEB', '#7C3B4F'], { shape: 'star', upDraft: 55, spread: areaR * 0.5 });
    } else if (style === 'melody_of_mesmerism') {
      // วงก้นหอยสะกดจิตสีม่วงไวน์หมุนวน + ดาวมึนงงลอยรอบหัวศัตรู
      totalDuration = 1550;
      const hypno = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
      [0, Math.PI].forEach((off, idx) => {
        hypno.add(
          new Konva.Line({
            points: buildSpiralPoints(0, 0, 8, areaR * 0.92, 2.8, off, 42),
            tension: 0.45,
            stroke: idx === 0 ? '#7C3B4F' : '#ECC35A',
            strokeWidth: idx === 0 ? 6 : 3,
            lineCap: 'round',
            globalCompositeOperation: 'lighter',
          })
        );
      });
      root.add(hypno);
      spinners.push({ node: hypno, rotSpeed: -115, targetScale: 1, duration: 1450 });
      for (const pt of hitPoints) {
        addRing(pt.x, pt.y, '#C084FC', 10, 42, 3, 120, 700, [6, 5]);
        spawnFloatGlyphs(pt.x, pt.y - 16, ['✦', '♪', '💫'], ['#ECC35A', '#C084FC', '#F472B6'], 4, 24, 120);
      }
      spawnParticles(fxCenter.x, fxCenter.y, 20, ['#7C3B4F', '#C084FC', '#ECC35A'], { speedMin: 25, speedMax: 90, spread: areaR * 0.45 });
    } else if (style === 'epic_tale_of_resilience') {
      // โดมเกราะหกเหลี่ยมเสียงกังวานสีทอง-ม่วง + วงบรรทัด 5 เส้น
      totalDuration = 1450;
      const dome = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.25, scaleY: 0.25, opacity: 0 });
      dome.add(
        new Konva.RegularPolygon({
          sides: 6,
          radius: areaR * 0.94,
          stroke: '#ECC35A',
          strokeWidth: 4.5,
          fill: 'rgba(124, 59, 79, 0.22)',
          globalCompositeOperation: 'lighter',
        }),
        new Konva.RegularPolygon({
          sides: 6,
          radius: areaR * 0.72,
          rotation: 30,
          stroke: '#FFFBEB',
          strokeWidth: 2,
          dash: [8, 6],
          globalCompositeOperation: 'lighter',
        })
      );
      root.add(dome);
      spinners.push({ node: dome, rotSpeed: 28, targetScale: 1, duration: 1320 });
      for (const pt of hitPoints) {
        const hex = new Konva.RegularPolygon({
          x: pt.x,
          y: pt.y,
          sides: 6,
          radius: 30,
          stroke: '#ECC35A',
          strokeWidth: 3,
          fill: 'rgba(236, 195, 90, 0.16)',
          globalCompositeOperation: 'lighter',
        });
        root.add(hex);
        spinners.push({ node: hex, rotSpeed: -55, targetScale: 1.08, duration: 1100 });
      }
      spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['🛡️', '𝄞', '♫'], ['#ECC35A', '#FFFBEB'], 7, areaR * 0.7);
    } else if (style === 'grand_finale') {
      // ★ ปัจฉิมบทคีตกาล: สปอตไลต์เวทีส่องลง + คลื่นช็อกเวฟ 3 ชั้น + พายุโน้ต & ดาวทอง
      totalDuration = 1800;
      addPillar(fxCenter.x, fxCenter.y + 24, '#ECC35A', 74, 260, 0, 1050, true);
      addPillar(fxCenter.x - 42, fxCenter.y + 16, '#7C3B4F', 34, 220, 90, 920, true);
      addPillar(fxCenter.x + 42, fxCenter.y + 16, '#7C3B4F', 34, 220, 90, 920, true);
      addFlash(fxCenter.x, fxCenter.y, '#FFFBEB', 24, areaR * 0.85, 40, 740, 0.6);
      addRing(fxCenter.x, fxCenter.y, '#ECC35A', 18, areaR, 7, 0, 1150);
      addRing(fxCenter.x, fxCenter.y, '#7C3B4F', 12, areaR * 1.06, 6, 160, 1100);
      addRing(fxCenter.x, fxCenter.y, '#FFFBEB', 14, areaR * 1.15, 3, 300, 1050, [14, 8]);
      spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '♬', '𝄞', '★'], ['#ECC35A', '#FFFBEB', '#7C3B4F', '#6EE7B7'], 16, areaR * 0.88, 60);
      spawnParticles(fxCenter.x, fxCenter.y, 34, ['#ECC35A', '#FFFBEB', '#7C3B4F', '#F4DDA7'], { shape: 'star', speedMin: 70, speedMax: 220 });
    }

    // =========================================================================
    // 2. นาเดีย (Nadia Flosarest) — #979ABA / #F4DDA7 / #A4D0C1
    // =========================================================================
    else if (style === 'thorn_whip') {
      // แส้เถาวัลย์โค้งติดหนามสะบัดฟาดแล้วกระตุกดึงกลับ + ใบไม้ปลิว
      const p1 = fxOrigin;
      const p2 = hitPoints[0] || fxCenter;
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;

      const whipGlow = new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        tension: 0.55,
        stroke: '#A4D0C1',
        strokeWidth: 9,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      });
      const whipThorns = new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        tension: 0.55,
        stroke: '#F4DDA7',
        strokeWidth: 3.5,
        dash: [6, 8],
        lineCap: 'round',
      });
      root.add(whipGlow, whipThorns);
      customUpdaters.push((t) => {
        const snap = Math.sin(Math.min(1, t / 520) * Math.PI * 1.5);
        const bend = Math.min(62, len * 0.38) * snap;
        const pts = [p1.x, p1.y, mx + nx * bend, my + ny * bend, p2.x, p2.y];
        whipGlow.points(pts);
        whipThorns.points(pts);
        const alpha = t < 580 ? 1 : Math.max(0, 1 - (t - 580) / 360);
        whipGlow.opacity(alpha);
        whipThorns.opacity(alpha);
      });
      addFlash(p2.x, p2.y, '#A4D0C1', 12, 46, 80, 480);
      addRing(p2.x, p2.y, '#F4DDA7', 38, 10, 3.5, 160, 460); // วงหดเข้าสื่อถึงการดึง
      spawnParticles(p2.x, p2.y, 18, ['#A4D0C1', '#F4DDA7', '#979ABA', '#34D399'], { shape: 'petal', delayBase: 60 });
    } else if (style === 'natures_wrath') {
      // หอกพลังพฤกษาสีเขียวมรกตพุ่งทะลวง + พายุใบไม้หมุนระเบิดจุดปะทะ
      const p1 = fxOrigin;
      const p2 = hitPoints[0] || fxCenter;
      const deg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;

      const trail = new Konva.Line({
        points: [p1.x, p1.y, p2.x, p2.y],
        stroke: '#A4D0C1',
        strokeWidth: 10,
        opacity: 0.65,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      });
      root.add(trail);
      customUpdaters.push((t) => {
        trail.opacity(t < 240 ? 0.7 : Math.max(0, 0.7 * (1 - (t - 240) / 420)));
      });

      const spear = new Konva.Group({ x: p1.x, y: p1.y, rotation: deg });
      spear.add(
        new Konva.Line({
          points: [-24, 0, 14, -9, 26, 0, 14, 9],
          closed: true,
          fill: '#A4D0C1',
          stroke: '#FFFBEB',
          strokeWidth: 2,
          globalCompositeOperation: 'lighter',
        })
      );
      root.add(spear);
      projectiles.push({ node: spear, p1, p2, duration: 240 });

      addFlash(p2.x, p2.y, '#A4D0C1', 16, 62, 180, 560);
      addRing(p2.x, p2.y, '#F4DDA7', 10, 56, 4.5, 180, 680);
      spawnParticles(p2.x, p2.y, 24, ['#A4D0C1', '#34D399', '#F4DDA7', '#979ABA'], { shape: 'petal', delayBase: 170, speedMax: 185 });
    } else if (style === 'vine_ensnarement') {
      // ตาข่ายรากไม้โผล่จากพื้น 3×3 + เกลียวหนามรัดแน่นรอบศัตรู
      totalDuration = 1600;
      addRing(fxCenter.x, fxCenter.y, '#A4D0C1', 12, areaR, 4.5, 0, 960, [10, 6]);
      // เส้นรากไม้แผ่ออก 6 ทิศจากจุดศูนย์กลางพื้นที่ 3x3
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + rand(-0.15, 0.15);
        const endPt = {
          x: fxCenter.x + Math.cos(ang) * areaR * 0.9,
          y: fxCenter.y + Math.sin(ang) * areaR * 0.9,
        };
        const rootPts = buildJaggedPoints(fxCenter, endPt, 5, 12);
        root.add(
          new Konva.Line({
            points: rootPts,
            tension: 0.4,
            stroke: i % 2 === 0 ? '#A4D0C1' : '#979ABA',
            strokeWidth: 5,
            lineCap: 'round',
            globalCompositeOperation: 'lighter',
          })
        );
      }
      hitPoints.forEach((pt, idx) => {
        const coil = new Konva.Group({ x: pt.x, y: pt.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
        [0, Math.PI].forEach((off, k) => {
          coil.add(
            new Konva.Line({
              points: buildSpiralPoints(0, 0, 10, 34, 2.2, off, 28),
              tension: 0.45,
              stroke: k === 0 ? '#34D399' : '#A4D0C1',
              strokeWidth: 5.5,
              lineCap: 'round',
              globalCompositeOperation: 'lighter',
            })
          );
        });
        root.add(coil);
        spinners.push({ node: coil, rotSpeed: 85, targetScale: 1, duration: 1380 });
        const bud = createFlowerNode(pt.x, pt.y - 12, '#979ABA', '#F4DDA7', 0.95);
        root.add(bud);
        blooms.push({ node: bud, delay: idx * 70, maxScale: 1.05, rotSpeed: 55 });
        spawnParticles(pt.x, pt.y, 14, ['#A4D0C1', '#979ABA', '#F4DDA7'], { shape: 'petal', delayBase: 60 });
      });
    } else if (style === 'sylvan_shield') {
      // กลีบดอกไม้ 6 กลีบเรืองแสงหมุนเป็นวงแหวนเกราะบัวรอบตัว
      totalDuration = 1500;
      const lotusShield = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.25, scaleY: 0.25, opacity: 0 });
      lotusShield.add(
        new Konva.Circle({
          radius: areaR * 0.88,
          stroke: '#A4D0C1',
          strokeWidth: 3.5,
          fill: 'rgba(164, 208, 193, 0.14)',
          globalCompositeOperation: 'lighter',
        })
      );
      for (let i = 0; i < 6; i++) {
        const deg = i * 60;
        const rad = (deg * Math.PI) / 180;
        lotusShield.add(
          new Konva.Ellipse({
            x: Math.cos(rad) * (areaR * 0.72),
            y: Math.sin(rad) * (areaR * 0.72),
            radiusX: 16,
            radiusY: 9,
            rotation: deg + 90,
            fill: i % 2 === 0 ? '#A4D0C1' : '#F4DDA7',
            stroke: '#FFFBEB',
            strokeWidth: 1.2,
            globalCompositeOperation: 'lighter',
          })
        );
      }
      root.add(lotusShield);
      spinners.push({ node: lotusShield, rotSpeed: 64, targetScale: 1, duration: 1380 });
      for (const pt of hitPoints) {
        addRing(pt.x, pt.y, '#A4D0C1', 12, 38, 3.5, 40, 720);
      }
      spawnParticles(fxCenter.x, fxCenter.y, 20, ['#A4D0C1', '#F4DDA7', '#FFFBEB'], { shape: 'petal', upDraft: 30, spread: areaR * 0.5 });
    } else if (style === 'blossom_of_benevolence') {
      // ดอกไม้ 5 กลีบหลากเฉดบานพรึ่บทั่ววง + กลีบดอกและเกสรปลิวฟุ้ง
      totalDuration = 1700;
      const petalPalette = ['#F4DDA7', '#A4D0C1', '#F9A8D4', '#979ABA', '#FFFFFF'];
      addFlash(fxCenter.x, fxCenter.y, '#F4DDA7', 20, areaR * 0.85, 0, 720, 0.45);
      addRing(fxCenter.x, fxCenter.y, '#A4D0C1', 14, areaR, 4, 0, 1100);
      addRing(fxCenter.x, fxCenter.y, '#F4DDA7', 10, areaR * 0.84, 3, 160, 1020, [10, 6]);

      const centerFl = createFlowerNode(fxCenter.x, fxCenter.y, '#F4DDA7', '#FFFBEB', 1.65);
      root.add(centerFl);
      blooms.push({ node: centerFl, delay: 0, maxScale: 1.15, rotSpeed: 38 });

      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + rand(-0.2, 0.2);
        const dist = rand(ts * 0.55, areaR * 0.86);
        const fl = createFlowerNode(
          fxCenter.x + Math.cos(ang) * dist,
          fxCenter.y + Math.sin(ang) * dist,
          petalPalette[i % petalPalette.length],
          '#FFFBEB',
          rand(0.95, 1.45)
        );
        root.add(fl);
        blooms.push({ node: fl, delay: 60 + i * 50, maxScale: 1.15, rotSpeed: rand(-65, 65) });
      }
      spawnParticles(fxCenter.x, fxCenter.y, 30, petalPalette, { shape: 'petal', upDraft: 45, speedMax: 160, spread: areaR * 0.45 });
      spawnParticles(fxCenter.x, fxCenter.y, 16, ['#F4DDA7', '#FFFFFF'], { shape: 'star', upDraft: 55, spread: areaR * 0.5 });
    } else if (style === 'wrath_of_the_ancient_tree') {
      // ★ มหาพฤกษาพิพากษา: มันดาลาต้นไม้ศักดิ์สิทธิ์ 8 แฉก + ดอกบัวทองกลางวง + หิ่งห้อย
      totalDuration = 1850;
      const mandala = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.15, scaleY: 0.15, opacity: 0 });
      mandala.add(
        new Konva.Circle({
          radius: areaR * 0.96,
          stroke: '#F4DDA7',
          strokeWidth: 5,
          fill: 'rgba(164, 208, 193, 0.18)',
          globalCompositeOperation: 'lighter',
        }),
        new Konva.Star({
          numPoints: 8,
          innerRadius: areaR * 0.52,
          outerRadius: areaR * 0.92,
          stroke: '#A4D0C1',
          strokeWidth: 3,
          globalCompositeOperation: 'lighter',
        }),
        new Konva.Circle({
          radius: areaR * 0.52,
          stroke: '#979ABA',
          strokeWidth: 2.5,
          dash: [12, 6],
          globalCompositeOperation: 'lighter',
        })
      );
      root.add(mandala);
      spinners.push({ node: mandala, rotSpeed: 24, targetScale: 1, duration: 1700 });

      const giantLotus = createFlowerNode(fxCenter.x, fxCenter.y, '#F4DDA7', '#FFFFFF', 2.4, 8);
      root.add(giantLotus);
      blooms.push({ node: giantLotus, delay: 40, maxScale: 1.2, rotSpeed: -28 });

      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const fl = createFlowerNode(
          fxCenter.x + Math.cos(ang) * areaR * 0.78,
          fxCenter.y + Math.sin(ang) * areaR * 0.78,
          i % 2 === 0 ? '#A4D0C1' : '#979ABA',
          '#F4DDA7',
          1.25
        );
        root.add(fl);
        blooms.push({ node: fl, delay: 100 + i * 45, maxScale: 1.12, rotSpeed: 48 });
      }
      addFlash(fxCenter.x, fxCenter.y, '#F4DDA7', 26, areaR * 0.95, 0, 820, 0.5);
      spawnParticles(fxCenter.x, fxCenter.y, 38, ['#F4DDA7', '#A4D0C1', '#979ABA', '#F9A8D4'], { shape: 'petal', upDraft: 45, speedMax: 210, spread: areaR * 0.4 });
      spawnParticles(fxCenter.x, fxCenter.y, 20, ['#FFFBEB', '#F4DDA7'], { shape: 'star', upDraft: 75, spread: areaR * 0.65 });
    }

    // =========================================================================
    // 3. เมเปิ้ล (Maple Nightshade) — #548CA6 / #CFF0FE / #90C4DA
    // =========================================================================
    else if (style === 'razor_dash') {
      // ร่างเงาฟ้าอ่อน 3 ร่างค้างตามเส้นทางพุ่ง + คมมีดจันทร์เสี้ยวเฉือน
      const p1 = fxOrigin;
      const pDest = fxDest;
      const hitPt = hitPoints[0] || fxCenter;

      if (Math.hypot(pDest.x - p1.x, pDest.y - p1.y) > 8) {
        [0.2, 0.5, 0.8].forEach((ratio, idx) => {
          const gx = p1.x + (pDest.x - p1.x) * ratio;
          const gy = p1.y + (pDest.y - p1.y) * ratio;
          addFlash(gx, gy, '#90C4DA', 22, 10, idx * 45, 520, 0.42);
        });
        root.add(
          new Konva.Line({
            points: [p1.x, p1.y, pDest.x, pDest.y],
            stroke: '#CFF0FE',
            strokeWidth: 10,
            opacity: 0.45,
            lineCap: 'round',
            dash: [14, 8],
            globalCompositeOperation: 'lighter',
          })
        );
      }

      const arcG = new Konva.Group({ x: hitPt.x, y: hitPt.y, scaleX: 0.35, scaleY: 0.35, opacity: 0 });
      arcG.add(
        new Konva.Arc({
          innerRadius: 16,
          outerRadius: 38,
          angle: 145,
          rotation: -115,
          fill: '#90C4DA',
          opacity: 0.78,
          globalCompositeOperation: 'lighter',
        }),
        new Konva.Arc({
          innerRadius: 28,
          outerRadius: 36,
          angle: 135,
          rotation: -110,
          fill: '#FFFFFF',
          globalCompositeOperation: 'lighter',
        })
      );
      root.add(arcG);
      slashes.push({ group: arcG, delay: 70, duration: 540, rotSpin: 65 });
      addFlash(hitPt.x, hitPt.y, '#CFF0FE', 10, 48, 70, 440);
      spawnParticles(hitPt.x, hitPt.y, 18, ['#CFF0FE', '#90C4DA', '#548CA6', '#FFFFFF'], { speedMin: 75, speedMax: 205, delayBase: 70 });
    } else if (style === 'vanish_strike') {
      // ควันเงาสีครามจุดเริ่ม + รอยกากบาทลอบสังหารโผล่ฉับพลันที่เป้า
      const hitPt = hitPoints[0] || fxCenter;
      spawnParticles(fxOrigin.x, fxOrigin.y, 16, ['#1E293B', '#548CA6', '#334155'], { shape: 'smoke', speedMin: 18, speedMax: 65 });
      addRing(fxOrigin.x, fxOrigin.y, '#548CA6', 32, 6, 3.5, 0, 520);

      const xMark = new Konva.Group({ x: hitPt.x, y: hitPt.y, scaleX: 0.3, scaleY: 0.3, opacity: 0 });
      [
        [-34, -30, 34, 30],
        [34, -30, -34, 30],
      ].forEach((pts) => {
        xMark.add(
          new Konva.Line({
            points: pts,
            stroke: '#548CA6',
            strokeWidth: 11,
            lineCap: 'round',
            globalCompositeOperation: 'lighter',
          }),
          new Konva.Line({
            points: pts,
            stroke: '#CFF0FE',
            strokeWidth: 3.5,
            lineCap: 'round',
          })
        );
      });
      root.add(xMark);
      slashes.push({ group: xMark, delay: 140, duration: 640 });
      addFlash(hitPt.x, hitPt.y, '#CFF0FE', 14, 58, 140, 500);
      spawnParticles(hitPt.x, hitPt.y, 20, ['#CFF0FE', '#548CA6', '#90C4DA', '#FFFFFF'], { shape: 'star', delayBase: 140, speedMax: 210 });
    } else if (style === 'shadow_evasion') {
      // ร่างเงาหลอกแตกเป็นหมอกเงินจุดเดิม + แนวลมน้ำแข็งถอยหลบ
      addRing(fxOrigin.x, fxOrigin.y, '#90C4DA', 28, 48, 3, 0, 560, [6, 5]);
      spawnParticles(fxOrigin.x, fxOrigin.y, 18, ['#CFF0FE', '#90C4DA', '#548CA6'], { shape: 'smoke', speedMin: 35, speedMax: 115 });
      if (Math.hypot(fxDest.x - fxOrigin.x, fxDest.y - fxOrigin.y) > 6) {
        root.add(
          new Konva.Line({
            points: [fxOrigin.x, fxOrigin.y, fxDest.x, fxDest.y],
            stroke: '#CFF0FE',
            strokeWidth: 6,
            dash: [10, 6],
            lineCap: 'round',
            globalCompositeOperation: 'lighter',
          })
        );
      }
      addRing(fxDest.x, fxDest.y, '#CFF0FE', 10, 44, 3.5, 90, 620);
      spawnParticles(fxDest.x, fxDest.y, 14, ['#CFF0FE', '#FFFFFF'], { shape: 'star', delayBase: 80 });
    } else if (style === 'blink_step') {
      // รอยแยกมิติทรงข้าวหลามตัดสีฟ้าแก้ว 2 จุดเชื่อมด้วยเส้นแฟลช
      const rift1 = createDiamondRift(fxOrigin.x, fxOrigin.y, '#548CA6', '#CFF0FE', 1.05);
      const rift2 = createDiamondRift(fxDest.x, fxDest.y, '#CFF0FE', '#FFFFFF', 1.25);
      root.add(rift1, rift2);
      blooms.push({ node: rift1, delay: 0, maxScale: 1.05, rotSpeed: 0 });
      blooms.push({ node: rift2, delay: 70, maxScale: 1.15, rotSpeed: 0 });

      const flashLine = new Konva.Line({
        points: [fxOrigin.x, fxOrigin.y, fxDest.x, fxDest.y],
        stroke: '#CFF0FE',
        strokeWidth: 7,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      });
      const flashCore = new Konva.Line({
        points: [fxOrigin.x, fxOrigin.y, fxDest.x, fxDest.y],
        stroke: '#FFFFFF',
        strokeWidth: 2.5,
        lineCap: 'round',
      });
      root.add(flashLine, flashCore);
      customUpdaters.push((t) => {
        const a = t < 240 ? 1 : Math.max(0, 1 - (t - 240) / 360);
        flashLine.opacity(a);
        flashCore.opacity(a);
      });
      addRing(fxDest.x, fxDest.y, '#CFF0FE', 10, 58, 4.5, 60, 720);
      spawnParticles(fxOrigin.x, fxOrigin.y, 12, ['#548CA6', '#CFF0FE'], { shape: 'star' });
      spawnParticles(fxDest.x, fxDest.y, 20, ['#CFF0FE', '#90C4DA', '#FFFFFF'], { shape: 'star', delayBase: 70 });
    } else if (style === 'phantom_eclipse') {
      // ★ คราสเงาสะบั้นชีพ: วงแหวนจันทรุปราคาดำ-ฟ้าครอบ 5×5 + คมมีด 6 เส้นฟันไขว้รัวทั้งวง
      totalDuration = 1750;
      const eclipse = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
      eclipse.add(
        new Konva.Circle({
          radius: areaR * 0.94,
          fill: 'rgba(15, 23, 42, 0.56)',
          stroke: '#CFF0FE',
          strokeWidth: 5,
          globalCompositeOperation: 'source-over',
        }),
        new Konva.Circle({
          radius: areaR * 0.94,
          stroke: '#90C4DA',
          strokeWidth: 10,
          opacity: 0.65,
          globalCompositeOperation: 'lighter',
        }),
        new Konva.Circle({
          x: 10,
          y: -8,
          radius: areaR * 0.56,
          fill: '#090B12',
          stroke: '#CFF0FE',
          strokeWidth: 3,
        })
      );
      root.add(eclipse);
      spinners.push({ node: eclipse, rotSpeed: -22, targetScale: 1, duration: 1550 });

      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI + rand(-0.2, 0.2);
        const len = areaR * 0.92;
        const dx = Math.cos(ang) * len;
        const dy = Math.sin(ang) * len;
        const sg = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.25, scaleY: 0.25, opacity: 0 });
        sg.add(
          new Konva.Line({
            points: [-dx, -dy, dx, dy],
            stroke: i % 2 === 0 ? '#CFF0FE' : '#548CA6',
            strokeWidth: 9,
            lineCap: 'round',
            globalCompositeOperation: 'lighter',
          }),
          new Konva.Line({
            points: [-dx, -dy, dx, dy],
            stroke: '#FFFFFF',
            strokeWidth: 3,
            lineCap: 'round',
          })
        );
        root.add(sg);
        slashes.push({ group: sg, delay: 90 + i * 75, duration: 540 });
      }
      spawnParticles(fxCenter.x, fxCenter.y, 34, ['#CFF0FE', '#90C4DA', '#548CA6', '#FFFFFF'], { shape: 'star', speedMin: 90, speedMax: 240, delayBase: 100 });
    }

    // =========================================================================
    // 4. เอลรันโด (Elrando Tempertia) — #FFD758 / #FFEDB9 / #FCE59A
    // =========================================================================
    else if (style === 'luminous_bolt') {
      // หอกพลาสมาแสงสุริยะพร้อมหางดาวหางพุ่งเร็ว + แตกแฉกไฟฟ้า
      const p1 = fxOrigin;
      const p2 = hitPoints[0] || fxCenter;
      const deg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;

      const beamGlow = new Konva.Line({
        points: [p1.x, p1.y, p2.x, p2.y],
        stroke: '#FFD758',
        strokeWidth: 8,
        opacity: 0.72,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      });
      root.add(beamGlow);
      customUpdaters.push((t) => {
        beamGlow.opacity(t < 240 ? 0.78 : Math.max(0, 0.78 * (1 - (t - 240) / 380)));
      });

      const comet = new Konva.Group({ x: p1.x, y: p1.y, rotation: deg });
      comet.add(
        new Konva.Line({
          points: [-42, 0, 12, -7, 22, 0, 12, 7],
          closed: true,
          fill: '#FFD758',
          globalCompositeOperation: 'lighter',
        }),
        new Konva.Circle({ x: 8, y: 0, radius: 7, fill: '#FFFFFF', globalCompositeOperation: 'lighter' })
      );
      root.add(comet);
      projectiles.push({ node: comet, p1, p2, duration: 220 });

      const burstStar = new Konva.Star({
        x: p2.x,
        y: p2.y,
        numPoints: 6,
        innerRadius: 8,
        outerRadius: 34,
        fill: '#FFEDB9',
        stroke: '#FFD758',
        strokeWidth: 2,
        scaleX: 0.01,
        scaleY: 0.01,
        globalCompositeOperation: 'lighter',
      });
      root.add(burstStar);
      blooms.push({ node: burstStar, delay: 160, maxScale: 1.25, rotSpeed: 120 });
      addFlash(p2.x, p2.y, '#FFFBEB', 12, 54, 160, 460);
      spawnParticles(p2.x, p2.y, 18, ['#FFD758', '#FFEDB9', '#FFFFFF'], { shape: 'star', delayBase: 160, speedMax: 195 });
    } else if (style === 'forked_lightning') {
      // สายฟ้าซิกแซกแตกแขนงชิ่งต่อเป็นทอดๆ ทีละเป้าหมาย + ประกายช็อต
      totalDuration = 1450;
      let prev = fxOrigin;
      hitPoints.forEach((pt, idx) => {
        const d = idx * 110;
        addBolt(prev, pt, '#FFD758', 22, 11, d, 760, true);
        addFlash(pt.x, pt.y, '#FFFBEB', 14, 56, d, 480);
        addRing(pt.x, pt.y, '#FCE59A', 10, 50, 4, d, 620);
        spawnParticles(pt.x, pt.y, 16, ['#FFD758', '#FFEDB9', '#FFFFFF', '#7DD3FC'], { delayBase: d, speedMax: 190 });
        prev = pt;
      });
    } else if (style === 'lightning_shackles') {
      // โซ่สายฟ้าพุ่งล็อก + กรงเสาไฟฟ้าล้อมศัตรูพร้อมวงแหวนช็อต
      totalDuration = 1550;
      const hitPt = hitPoints[0] || fxCenter;
      if (Math.hypot(hitPt.x - fxOrigin.x, hitPt.y - fxOrigin.y) > 16) {
        addBolt(fxOrigin, hitPt, '#FFD758', 16, 8, 0, 580, false);
      }

      // กรงเสาไฟฟ้า 4 มุมล้อมศัตรู
      const cage = new Konva.Group({ x: hitPt.x, y: hitPt.y, scaleX: 0.3, scaleY: 0.3, opacity: 0 });
      const offsets = [
        [-24, -24],
        [24, -24],
        [24, 24],
        [-24, 24],
      ];
      offsets.forEach(([ox, oy]) => {
        cage.add(
          new Konva.Rect({
            x: ox - 3,
            y: oy - 16,
            width: 6,
            height: 32,
            cornerRadius: 3,
            fill: '#FFD758',
            stroke: '#FFFFFF',
            strokeWidth: 1,
            globalCompositeOperation: 'lighter',
          })
        );
      });
      cage.add(
        new Konva.Circle({
          radius: 34,
          stroke: '#FCE59A',
          strokeWidth: 3.5,
          dash: [8, 6],
          globalCompositeOperation: 'lighter',
        })
      );
      root.add(cage);
      spinners.push({ node: cage, rotSpeed: 48, targetScale: 1.05, duration: 1380 });

      addBolt({ x: hitPt.x - 24, y: hitPt.y - 22 }, { x: hitPt.x + 24, y: hitPt.y + 22 }, '#FFEDB9', 10, 6, 80, 920, false);
      addBolt({ x: hitPt.x + 24, y: hitPt.y - 22 }, { x: hitPt.x - 24, y: hitPt.y + 22 }, '#FFD758', 10, 6, 120, 920, false);
      spawnParticles(hitPt.x, hitPt.y, 18, ['#FFD758', '#FFEDB9', '#FFFFFF'], { speedMax: 165, delayBase: 80 });
    } else if (style === 'wrath_of_lightning') {
      // ลำเสาฟ้าผ่าหนาพิเศษฟาดดิ่งจากขอบฟ้าลงกลางหัว + คลื่นไหม้พื้น
      totalDuration = 1450;
      const hitPt = hitPoints[0] || fxCenter;
      const skyPt = { x: hitPt.x + rand(-18, 18), y: hitPt.y - 250 };
      addPillar(hitPt.x, hitPt.y + 10, '#FFD758', 38, 260, 0, 520, true);
      addBolt(skyPt, hitPt, '#FFD758', 24, 16, 0, 820, true);
      addBolt({ x: skyPt.x + 14, y: skyPt.y }, hitPt, '#FFEDB9', 18, 8, 40, 740, false);
      addFlash(hitPt.x, hitPt.y, '#FFFFFF', 20, 82, 0, 560, 0.72);
      addRing(hitPt.x, hitPt.y, '#FFD758', 12, 74, 5.5, 0, 760);
      addRing(hitPt.x, hitPt.y, '#FFEDB9', 8, 56, 3, 100, 680, [10, 6]);
      spawnParticles(hitPt.x, hitPt.y, 26, ['#FFD758', '#FFEDB9', '#FFFFFF', '#7DD3FC'], { speedMin: 80, speedMax: 230 });
    } else if (style === 'cataclysmic_horizon') {
      // ★ อัสนีบาตทลายนภา: พายุหมุนสีทอง + ฟ้าผ่า 8 สายกระหน่ำลงสลับจังหวะทั่วพื้นที่ 5×5
      totalDuration = 1850;
      const vortex = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
      [0, Math.PI * 0.66, Math.PI * 1.33].forEach((off, idx) => {
        vortex.add(
          new Konva.Line({
            points: buildSpiralPoints(0, 0, 14, areaR * 0.96, 2.2, off, 38),
            tension: 0.45,
            stroke: idx === 0 ? '#FFD758' : '#FCE59A',
            strokeWidth: idx === 0 ? 6 : 3.5,
            lineCap: 'round',
            globalCompositeOperation: 'lighter',
          })
        );
      });
      root.add(vortex);
      spinners.push({ node: vortex, rotSpeed: -130, targetScale: 1, duration: 1650 });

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
        addBolt({ x: pt.x + rand(-36, 36), y: pt.y - 230 }, pt, '#FFD758', 22, 13, d, 680, true);
        addFlash(pt.x, pt.y, '#FFFBEB', 16, 68, d, 480, 0.62);
      });

      addRing(fxCenter.x, fxCenter.y, '#FFD758', 20, areaR, 7, 0, 1180);
      addRing(fxCenter.x, fxCenter.y, '#FFEDB9', 14, areaR * 1.08, 4, 180, 1080, [14, 8]);
      spawnParticles(fxCenter.x, fxCenter.y, 40, ['#FFD758', '#FFEDB9', '#FFFFFF', '#7DD3FC'], { speedMin: 90, speedMax: 260 });
    }

    // =========================================================================
    // 5. มอนสเตอร์ (Monster Strike)
    // =========================================================================
    else if (style === 'monster_strike') {
      // รอยกรงเล็บ 3 แถบสีแดงฉานตวัดเฉียง + ประกายเพลิงเข้ม
      const hitPt = hitPoints[0] || fxCenter;
      const clawG = new Konva.Group({ x: hitPt.x, y: hitPt.y, scaleX: 0.35, scaleY: 0.35, opacity: 0 });
      [-15, 0, 15].forEach((off) => {
        clawG.add(
          new Konva.Line({
            points: [-28 + off, -26, 28 + off, 26],
            stroke: '#E11D48',
            strokeWidth: 8.5,
            lineCap: 'round',
            globalCompositeOperation: 'lighter',
          }),
          new Konva.Line({
            points: [-26 + off, -24, 26 + off, 24],
            stroke: '#FFE4E6',
            strokeWidth: 2.5,
            lineCap: 'round',
          })
        );
      });
      root.add(clawG);
      slashes.push({ group: clawG, delay: 0, duration: 580 });
      addFlash(hitPt.x, hitPt.y, '#FB7185', 14, 54, 0, 480);
      spawnParticles(hitPt.x, hitPt.y, 18, ['#FB7185', '#E11D48', '#FDA4AF', '#FFFBEB'], { speedMin: 70, speedMax: 195 });
    } else {
      // Fallback สกิลคัสตอมทั่วไป
      addFlash(fxCenter.x, fxCenter.y, color, 14, 56, 0, 540);
      addRing(fxCenter.x, fxCenter.y, color, 12, areaR, 4, 0, 860);
      spawnParticles(fxCenter.x, fxCenter.y, 18, [color, '#FFFBEB']);
    }

    // ==================== ลูปอนิเมชั่นรวม 60fps ====================
    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const t = frame.time;
      const dtSec = (frame.timeDiff || 16) / 1000;
      const p = Math.min(1, t / totalDuration);

      for (const fn of customUpdaters) {
        fn(t, dtSec);
      }

      // 1. สายฟ้าช็อตสุ่มเส้นใหม่ทุก 50ms
      for (const b of bolts) {
        const lt = t - b.delay;
        if (lt < 0 || lt > b.duration) {
          b.glow.opacity(0);
          b.mid.opacity(0);
          b.core.opacity(0);
          b.branches.forEach((br) => br.opacity(0));
          continue;
        }
        if (lt - b.lastTick > 50) {
          b.lastTick = lt;
          const pts = buildJaggedPoints(b.p1, b.p2, 7, b.jitter);
          b.glow.points(pts);
          b.mid.points(pts);
          b.core.points(pts);
          for (const br of b.branches) {
            const idx = Math.floor(pts.length / 4) * 2;
            const bx = pts[idx] ?? b.p1.x;
            const by = pts[idx + 1] ?? b.p1.y;
            br.points(buildJaggedPoints({ x: bx, y: by }, { x: bx + rand(-50, 50), y: by + rand(-50, 50) }, 3, 10));
          }
        }
        const bp = lt / b.duration;
        const alpha = bp < 0.6 ? 0.72 + Math.random() * 0.28 : Math.max(0, 1 - (bp - 0.6) / 0.4);
        b.glow.opacity(alpha * 0.82);
        b.mid.opacity(alpha * 0.94);
        b.core.opacity(alpha);
        b.branches.forEach((br) => br.opacity(alpha * 0.75));
      }

      // 2. วงคลื่นและแฟลชปะทะ
      for (const r of rings) {
        const lt = t - r.delay;
        if (lt < 0 || lt > r.duration) {
          r.node.opacity(0);
          continue;
        }
        const rp = lt / r.duration;
        const eased = 1 - Math.pow(1 - rp, 3);
        r.node.radius(Math.max(1, r.startR + (r.endR - r.startR) * eased));
        r.node.opacity((1 - rp) * r.peak);
      }

      // 3. เสาแสงพุ่งขึ้น / สปอตไลต์ส่องลง
      for (const pl of pillars) {
        const lt = t - pl.delay;
        if (lt < 0 || lt > pl.duration) {
          pl.node.opacity(0);
          continue;
        }
        const pp = lt / pl.duration;
        const alpha = pp < 0.2 ? pp / 0.2 : Math.max(0, 1 - (pp - 0.2) / 0.8);
        const w = pl.baseW * (0.65 + Math.sin(pp * Math.PI) * 0.5);
        pl.node.width(w);
        pl.node.x(pl.cx - w / 2);
        pl.node.opacity(alpha * 0.85);
      }

      // 4. วงเวท / กรงไฟฟ้า / พายุ / ก้นหอยหมุนวน
      for (const sp of spinners) {
        const spP = Math.min(1, t / sp.duration);
        const grow = spP < 0.18 ? spP / 0.18 : 1;
        const sc = Math.max(0.05, grow * sp.targetScale);
        sp.node.scale({ x: sc, y: sc });
        sp.node.rotation((t / 1000) * sp.rotSpeed);
        sp.node.opacity(spP < 0.65 ? 0.92 : Math.max(0, (1 - (spP - 0.65) / 0.35) * 0.92));
      }

      // 5. โปรเจกไทล์ (หอกพฤกษา / หอกพลาสมา)
      for (const pr of projectiles) {
        const pp = Math.min(1, t / pr.duration);
        pr.node.position({
          x: pr.p1.x + (pr.p2.x - pr.p1.x) * pp,
          y: pr.p1.y + (pr.p2.y - pr.p1.y) * pp,
        });
        pr.node.opacity(pp < 1 ? 1 : 0);
      }

      // 6. ดอกไม้บาน / รอยแยกมิติ / แฉกดาว
      for (const bl of blooms) {
        const lt = t - bl.delay;
        if (lt < 0) {
          bl.node.opacity(0);
          continue;
        }
        const bp = Math.min(1, lt / 1150);
        const grow = bp < 0.22 ? (bp / 0.22) * 1.15 : 1.15 - ((bp - 0.22) / 0.78) * 0.2;
        const sc = Math.max(0.01, grow * bl.maxScale);
        bl.node.scale({ x: sc, y: sc });
        bl.node.rotation((lt / 1000) * bl.rotSpeed);
        bl.node.opacity(bp < 0.65 ? 0.96 : Math.max(0, 1 - (bp - 0.65) / 0.35));
      }

      // 7. โน้ตดนตรีและสัญลักษณ์ลอยพลิ้ว
      for (const ft of floatTexts) {
        const lt = t - ft.delay;
        if (lt < 0 || lt > ft.duration) {
          ft.node.opacity(0);
          continue;
        }
        const fp = lt / ft.duration;
        const sec = lt / 1000;
        ft.node.position({
          x: ft.x0 + Math.sin(sec * 5.2 + ft.phase) * 12,
          y: ft.y0 + ft.vy * sec,
        });
        ft.node.opacity(fp < 0.18 ? fp / 0.18 : Math.max(0, 1 - (fp - 0.18) / 0.82));
      }

      // 8. คมมีดฟัน / รอยกรงเล็บ
      for (const sl of slashes) {
        const lt = t - sl.delay;
        if (lt < 0 || lt > sl.duration) {
          sl.group.opacity(0);
          continue;
        }
        const sp = lt / sl.duration;
        const sc = sp < 0.24 ? 0.35 + (sp / 0.24) * 0.95 : 1.3;
        sl.group.scale({ x: sc, y: sc });
        if (sl.rotSpin) sl.group.rotation((lt / 1000) * sl.rotSpin);
        sl.group.opacity(sp < 0.35 ? 1 : Math.max(0, 1 - (sp - 0.35) / 0.65));
      }

      // 9. พาร์ติเคิล (กลีบดอกไม้ / สะเก็ดดาว / ควันเงา / ประกายไฟ)
      for (const pt of particles) {
        const lt = t - pt.delay;
        if (lt < 0 || lt > pt.maxLife) {
          pt.node.opacity(0);
          continue;
        }
        const pp = lt / pt.maxLife;
        pt.node.x(pt.node.x() + pt.vx * dtSec);
        pt.node.y(pt.node.y() + pt.vy * dtSec);
        pt.vx *= 0.962;
        pt.vy *= 0.962;
        pt.node.rotation(pt.node.rotation() + pt.rotSpeed * dtSec);
        const sc = pt.isSmoke
          ? pt.baseScale * (0.8 + pp * 1.1)
          : pt.baseScale * (1 - pp * 0.45);
        pt.node.scale({ x: sc, y: sc });
        const maxOp = pt.isSmoke ? 0.58 : 0.96;
        pt.node.opacity((pp < 0.18 ? pp / 0.18 : Math.max(0, 1 - (pp - 0.18) / 0.82)) * maxOp);
      }

      if (p > 0.82) {
        root.opacity(Math.max(0, 1 - (p - 0.82) / 0.18));
      }

      if (p >= 1) {
        root.opacity(0);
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
      fill: `${color}24`,
      stroke: color,
      strokeWidth: 2.6,
      dash: [10, 6],
      shadowColor: color,
      shadowBlur: 18,
      shadowOpacity: 0.65,
    });
    root.add(bgRect);

    const auraRing = new Konva.Circle({
      x: center.x,
      y: center.y,
      radius: tileSize * 0.62,
      stroke: color,
      strokeWidth: 2.2,
      dash: [8, 6],
      opacity: 0.78,
      globalCompositeOperation: 'lighter',
    });
    root.add(auraRing);

    const ambientFlowers = [];
    const ambientBolts = [];

    if (isTree) {
      const petalColors = ['#F4DDA7', '#A4D0C1', '#F9A8D4', '#979ABA'];
      const points = [
        { x: boxX + 24, y: boxY + 26 },
        { x: boxX + boxW - 24, y: boxY + 26 },
        { x: boxX + 24, y: boxY + boxH - 24 },
        { x: boxX + boxW - 24, y: boxY + boxH - 24 },
        { x: center.x, y: center.y },
      ];
      points.forEach((pt, idx) => {
        const fl = createFlowerNode(pt.x, pt.y, petalColors[idx % petalColors.length], '#FFFBEB', 0.95);
        fl.scale({ x: 0.9, y: 0.9 });
        root.add(fl);
        ambientFlowers.push({ node: fl, phase: idx * 1.1 });
      });
    } else {
      for (let i = 0; i < 2; i++) {
        const bolt = new Konva.Line({
          points: [center.x, center.y, center.x, center.y],
          stroke: '#FFD758',
          strokeWidth: 3.8,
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
      auraRing.rotation((t / 1000) * (isTree ? 18 : -44));
      bgRect.dashOffset(-(t / 1000) * 18);

      if (isTree) {
        for (const fl of ambientFlowers) {
          const pulse = 0.88 + Math.sin(t * 0.003 + fl.phase) * 0.14;
          fl.node.scale({ x: pulse, y: pulse });
          fl.node.rotation((t / 1000) * 16 + fl.phase * 40);
        }
      } else {
        if (t - lastZap > 400) {
          lastZap = t;
          for (const b of ambientBolts) {
            const p1 = { x: rand(boxX + 18, boxX + boxW - 18), y: rand(boxY + 18, boxY + boxH - 18) };
            const p2 = { x: p1.x + rand(-70, 70), y: p1.y + rand(-70, 70) };
            b.points(buildJaggedPoints(p1, p2, 4, 12));
            b.opacity(0.9);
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