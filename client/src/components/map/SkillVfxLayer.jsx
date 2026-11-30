import { useEffect, useRef } from 'react';
import { Group } from 'react-konva';
import Konva from 'konva';
import { gridToCenterPx } from '@shared/gameRules.js';

// แมปสำรองจาก abilityId เผื่อกรณี style ไม่ได้ถูกส่งมา
const ABILITY_STYLE_FALLBACK = {
  blossom_of_benevolence: 'bloom',
  sylvan_shield: 'bloom',
  vine_ensnarement: 'vines',
  thorn_whip: 'whip',
  natures_wrath: 'nature_beam',
  wrath_of_the_ancient_tree: 'nature_burst',
  forked_lightning: 'chain_lightning',
  cataclysmic_horizon: 'storm_burst',
  luminous_bolt: 'lightning',
  lightning_shackles: 'lightning',
  wrath_of_lightning: 'lightning',
  vicious_chord: 'music_beam',
  grand_finale: 'music_burst',
  symphony_of_healing: 'music_aura',
  ballad_of_valor: 'music_aura',
  melody_of_mesmerism: 'music_aura',
  epic_tale_of_resilience: 'music_aura',
  blink_step: 'teleport',
  shadow_evasion: 'teleport',
  phantom_eclipse: 'shadow_burst',
  razor_dash: 'slash',
  vanish_strike: 'slash',
  monster_strike: 'claw',
};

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

// สร้างดอกไม้ 5 กลีบเรืองแสงด้วย Konva (บานขยายและหมุนได้)
function createFlowerNode(x, y, petalColor, coreColor = '#FFFBEB', scaleBase = 1) {
  const flower = new Konva.Group({ x, y, scaleX: 0.01, scaleY: 0.01 });

  // แสงฟุ้งหลังดอกไม้
  flower.add(
    new Konva.Circle({
      radius: 16 * scaleBase,
      fill: petalColor,
      opacity: 0.35,
      globalCompositeOperation: 'lighter',
    })
  );

  // กลีบดอกไม้ 5 กลีบจัดเรียงรอบศูนย์กลาง
  for (let i = 0; i < 5; i++) {
    const ang = (i * 72 * Math.PI) / 180;
    const dist = 7.5 * scaleBase;
    flower.add(
      new Konva.Ellipse({
        x: Math.cos(ang) * dist,
        y: Math.sin(ang) * dist,
        radiusX: 7.5 * scaleBase,
        radiusY: 4.5 * scaleBase,
        rotation: i * 72,
        fill: petalColor,
        stroke: '#FFFBEB',
        strokeWidth: 0.8,
        globalCompositeOperation: 'lighter',
      })
    );
  }

  // เกสรกลางดอกสีทองสว่าง
  flower.add(
    new Konva.Circle({
      radius: 4 * scaleBase,
      fill: coreColor,
      globalCompositeOperation: 'lighter',
    })
  );

  return flower;
}

// สร้างเถาวัลย์เกลียวพันวนรอบเป้าหมาย + ใบและดอกตูม
function createVineSpiral(container, x, y, color = '#A4D0C1') {
  const spirals = [];
  for (let k = 0; k < 2; k++) {
    const pts = [];
    const offsetAng = k * Math.PI;
    for (let i = 0; i <= 26; i++) {
      const t = i / 26;
      const ang = offsetAng + t * Math.PI * 3.4;
      const r = 10 + t * 26;
      pts.push(x + Math.cos(ang) * r, y + Math.sin(ang) * r);
    }
    const outer = new Konva.Line({
      points: pts,
      tension: 0.45,
      stroke: k === 0 ? color : '#34D399',
      strokeWidth: 5.5,
      lineCap: 'round',
      globalCompositeOperation: 'lighter',
    });
    const inner = new Konva.Line({
      points: pts,
      tension: 0.45,
      stroke: '#F4DDA7',
      strokeWidth: 1.8,
      dash: [7, 5],
      lineCap: 'round',
    });
    container.add(outer, inner);
    spirals.push(outer, inner);
  }
  return spirals;
}

// ตัววาดเอฟเฟกต์ 1 ครั้งแบบ Imperative 60fps (ไม่โดน React re-render รีเซ็ตกลางทาง)
function SingleVfxEffect({ vfx, tokens, tileSize }) {
  const groupRef = useRef(null);
  const snapshotRef = useRef({ vfx, tokens, tileSize });
  snapshotRef.current = { vfx, tokens, tileSize };

  useEffect(() => {
    const root = groupRef.current;
    if (!root) return;

    const { vfx: data, tokens: curTokens, tileSize: ts } = snapshotRef.current;
    const rawStyle =
      data.style && data.style !== 'none'
        ? data.style
        : ABILITY_STYLE_FALLBACK[data.abilityId] || 'none';

    if (rawStyle === 'none') return;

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

    const effectCenter = center || origin;
    const hitPoints = pathPts.length > 0 ? pathPts : [effectCenter];
    const areaRadiusPx = Math.max(ts * 0.95, ((data.radiusFt ?? 1) + 0.55) * ts);

    // คลังวัตถุสำหรับอัปเดตทุกเฟรม 60fps
    const bolts = []; // { glow, core, branches[], p1, p2, jitter }
    const particles = []; // { node, vx, vy, rotSpeed, life, maxLife, baseScale, floatY }
    const blooms = []; // { node, delay, maxScale, rotSpeed }
    const rings = []; // { node, startR, endR, delay, duration }
    const notes = []; // { node, x0, y0, vy, phase, delay }
    const slashes = []; // { group, delay }
    let projectileOrb = null;

    const addFlash = (x, y, flashColor, startR = 14, endR = 54, delay = 0, duration = 520) => {
      const flash = new Konva.Circle({
        x,
        y,
        radius: startR,
        fill: flashColor,
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      root.add(flash);
      rings.push({ node: flash, startR, endR, delay, duration, isFill: true });
    };

    const addRing = (x, y, strokeColor, startR, endR, strokeWidth = 4, delay = 0, duration = 760, dash = null) => {
      const ring = new Konva.Circle({
        x,
        y,
        radius: startR,
        stroke: strokeColor,
        strokeWidth,
        dash: dash || undefined,
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      root.add(ring);
      rings.push({ node: ring, startR, endR, delay, duration, isFill: false });
    };

    const addBolt = (p1, p2, boltColor, jitter = 18, withBranches = true) => {
      const pts = buildJaggedPoints(p1, p2, 7, jitter);
      const glow = new Konva.Line({
        points: pts,
        stroke: boltColor,
        strokeWidth: 11,
        lineCap: 'round',
        lineJoin: 'round',
        opacity: 0.78,
        globalCompositeOperation: 'lighter',
      });
      const mid = new Konva.Line({
        points: pts,
        stroke: '#FFF7AE',
        strokeWidth: 5,
        lineCap: 'round',
        lineJoin: 'round',
        opacity: 0.92,
        globalCompositeOperation: 'lighter',
      });
      const core = new Konva.Line({
        points: pts,
        stroke: '#FFFFFF',
        strokeWidth: 2.2,
        lineCap: 'round',
        lineJoin: 'round',
      });
      root.add(glow, mid, core);

      const branches = [];
      if (withBranches) {
        for (let b = 0; b < 2; b++) {
          const br = new Konva.Line({
            points: [p1.x, p1.y, p1.x, p1.y],
            stroke: boltColor,
            strokeWidth: 3.2,
            lineCap: 'round',
            opacity: 0.8,
            globalCompositeOperation: 'lighter',
          });
          root.add(br);
          branches.push(br);
        }
      }
      bolts.push({ glow, mid, core, branches, p1, p2, jitter });
    };

    const spawnSparks = (x, y, count, paletteColors, speedMin = 45, speedMax = 150, shape = 'circle') => {
      for (let i = 0; i < count; i++) {
        const ang = rand(0, Math.PI * 2);
        const speed = rand(speedMin, speedMax);
        const c = paletteColors[i % paletteColors.length];
        let node;
        if (shape === 'petal') {
          node = new Konva.Ellipse({
            x: x + rand(-14, 14),
            y: y + rand(-14, 14),
            radiusX: rand(5, 9),
            radiusY: rand(2.8, 5),
            rotation: rand(0, 360),
            fill: c,
            opacity: 0.95,
            globalCompositeOperation: 'lighter',
          });
        } else {
          node = new Konva.Circle({
            x: x + rand(-8, 8),
            y: y + rand(-8, 8),
            radius: rand(2.2, 5.2),
            fill: c,
            opacity: 0.95,
            globalCompositeOperation: 'lighter',
          });
        }
        root.add(node);
        particles.push({
          node,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - (shape === 'petal' ? 28 : 0),
          rotSpeed: rand(-240, 240),
          maxLife: rand(650, 1350),
          delay: rand(0, 180),
          baseScale: rand(0.85, 1.3),
        });
      }
    };

    // ==================== สร้างฉากเอฟเฟกต์ตามสไตล์ ====================
    const isLightningFamily =
      rawStyle === 'lightning' || rawStyle === 'chain_lightning' || rawStyle === 'storm_burst';

    if (rawStyle === 'lightning' || rawStyle === 'chain_lightning') {
      const boltColor = color === '#F2C679' ? '#FFD758' : color;
      if (rawStyle === 'chain_lightning' && origin) {
        let prev = origin;
        for (const pt of hitPoints) {
          addBolt(prev, pt, boltColor, 20, true);
          prev = pt;
        }
      } else {
        const startPt = origin || { x: effectCenter.x, y: effectCenter.y - 180 };
        for (const pt of hitPoints) {
          // ถ้าผู้ร่ายกับเป้าทับจุดกัน ให้ฟ้าผ่าลงมาจากฟ้าแทน
          const fromPt =
            Math.hypot(startPt.x - pt.x, startPt.y - pt.y) < 18
              ? { x: pt.x + rand(-24, 24), y: pt.y - 190 }
              : startPt;
          addBolt(fromPt, pt, boltColor, 20, true);
        }
      }

      for (const pt of hitPoints) {
        addFlash(pt.x, pt.y, '#FFFBEB', 16, 62, 0, 480);
        addRing(pt.x, pt.y, boltColor, 10, 56, 4.5, 0, 620);
        addRing(pt.x, pt.y, '#FFFFFF', 6, 42, 2.2, 80, 520, [8, 6]);
        spawnSparks(pt.x, pt.y, 18, [boltColor, '#FFEDB9', '#FFFFFF', '#7DD3FC'], 70, 190, 'circle');
      }
    } else if (rawStyle === 'storm_burst') {
      const stormColors = ['#FFD758', '#FFEDB9', '#7DD3FC', '#FFFFFF'];
      // ฟ้าผ่าหลายสายกระหน่ำลงกลางพายุ 5×5
      const strikePoints = [
        effectCenter,
        ...hitPoints,
        { x: effectCenter.x - ts * 1.2, y: effectCenter.y - ts * 0.8 },
        { x: effectCenter.x + ts * 1.2, y: effectCenter.y + ts * 0.7 },
        { x: effectCenter.x + ts * 0.9, y: effectCenter.y - ts * 1.1 },
        { x: effectCenter.x - ts * 1.0, y: effectCenter.y + ts * 1.0 },
      ];
      strikePoints.slice(0, 7).forEach((pt, idx) => {
        addBolt({ x: pt.x + rand(-34, 34), y: pt.y - 210 }, pt, '#FFD758', 22, true);
        addFlash(pt.x, pt.y, '#FFFBEB', 18, 72, idx * 45, 520);
      });
      addRing(effectCenter.x, effectCenter.y, '#FFD758', 18, areaRadiusPx, 7, 0, 1050);
      addRing(effectCenter.x, effectCenter.y, '#FFEDB9', 10, areaRadiusPx * 1.08, 3.5, 110, 980, [14, 8]);
      spawnSparks(effectCenter.x, effectCenter.y, 34, stormColors, 90, 240, 'circle');
    } else if (rawStyle === 'bloom' || rawStyle === 'nature_burst') {
      // นาเดีย: ดอกไม้ 5 กลีบบานพรึ่บ + กลีบดอกลอยฟุ้ง + แสงออร่าพงไพร
      const petalPalette = ['#F4DDA7', '#A4D0C1', '#F9A8D4', '#979ABA', '#FFFFFF'];
      const isBurst = rawStyle === 'nature_burst';
      const flowerCount = isBurst ? 11 : 7;

      addFlash(effectCenter.x, effectCenter.y, '#F4DDA7', 22, areaRadiusPx * 0.85, 0, 720);
      addRing(effectCenter.x, effectCenter.y, '#A4D0C1', 14, areaRadiusPx, isBurst ? 6 : 4, 0, 1100);
      addRing(effectCenter.x, effectCenter.y, '#F4DDA7', 10, areaRadiusPx * 0.82, 3, 140, 1000, [10, 6]);

      // ดอกไม้หลักกลางวง
      const mainFlower = createFlowerNode(
        effectCenter.x,
        effectCenter.y,
        isBurst ? '#F4DDA7' : '#A4D0C1',
        '#FFFBEB',
        isBurst ? 2.1 : 1.5
      );
      root.add(mainFlower);
      blooms.push({ node: mainFlower, delay: 0, maxScale: 1.15, rotSpeed: 38 });

      // ดอกไม้รอบวงแหวน
      for (let i = 0; i < flowerCount; i++) {
        const ang = (i / flowerCount) * Math.PI * 2 + rand(-0.2, 0.2);
        const dist = rand(ts * 0.55, areaRadiusPx * 0.88);
        const fx = effectCenter.x + Math.cos(ang) * dist;
        const fy = effectCenter.y + Math.sin(ang) * dist;
        const fl = createFlowerNode(fx, fy, petalPalette[i % petalPalette.length], '#FFFBEB', rand(0.9, 1.45));
        root.add(fl);
        blooms.push({
          node: fl,
          delay: 60 + i * 45,
          maxScale: rand(0.95, 1.25),
          rotSpeed: rand(-65, 65),
        });
      }

      // ถ้าเป็น Burst มหาพฤกษา ใส่เถาวัลย์พันศัตรูด้วย
      if (isBurst) {
        for (const pt of hitPoints) {
          createVineSpiral(root, pt.x, pt.y, '#A4D0C1');
        }
      }

      // กลีบดอกไม้และละอองเกสรปลิวกระจาย
      spawnSparks(effectCenter.x, effectCenter.y, isBurst ? 34 : 24, petalPalette, 45, 165, 'petal');
      spawnSparks(effectCenter.x, effectCenter.y, 14, ['#F4DDA7', '#FFFFFF', '#A4D0C1'], 35, 110, 'circle');
    } else if (rawStyle === 'vines') {
      // เถาวัลย์พันธนาการ: เกลียวเถาวัลย์ + ดอกไม้เล็ก + ใบไม้ปลิว
      addRing(effectCenter.x, effectCenter.y, '#A4D0C1', 12, areaRadiusPx, 4.5, 0, 950, [10, 6]);
      const targetsToWrap = hitPoints.length > 0 ? hitPoints : [effectCenter];
      targetsToWrap.forEach((pt, idx) => {
        createVineSpiral(root, pt.x, pt.y, '#A4D0C1');
        const bud = createFlowerNode(pt.x, pt.y - 10, '#F4DDA7', '#FFFFFF', 1.0);
        root.add(bud);
        blooms.push({ node: bud, delay: idx * 70, maxScale: 1.05, rotSpeed: 55 });
        spawnSparks(pt.x, pt.y, 14, ['#A4D0C1', '#979ABA', '#F4DDA7', '#34D399'], 40, 130, 'petal');
      });
    } else if (rawStyle === 'whip') {
      // แส้หนามพฤกษา: แส้โค้งเรืองแสงฟาดตวัด + ดอกไม้/หนามแตกกระจายที่เป้าหมาย
      const p1 = origin || effectCenter;
      const p2 = hitPoints[0] || effectCenter;
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2;
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const len = Math.hypot(dx, dy) || 1;
      const bend = Math.min(54, len * 0.34);
      const whipPts = [p1.x, p1.y, mx + (-dy / len) * bend, my + (dx / len) * bend, p2.x, p2.y];

      root.add(
        new Konva.Line({
          points: whipPts,
          tension: 0.55,
          stroke: '#A4D0C1',
          strokeWidth: 9,
          lineCap: 'round',
          globalCompositeOperation: 'lighter',
        }),
        new Konva.Line({
          points: whipPts,
          tension: 0.55,
          stroke: '#F4DDA7',
          strokeWidth: 3,
          dash: [10, 6],
          lineCap: 'round',
        })
      );
      addFlash(p2.x, p2.y, '#A4D0C1', 12, 48, 0, 500);
      const hitFlower = createFlowerNode(p2.x, p2.y, '#F4DDA7', '#FFFFFF', 1.1);
      root.add(hitFlower);
      blooms.push({ node: hitFlower, delay: 40, maxScale: 1.1, rotSpeed: 80 });
      spawnSparks(p2.x, p2.y, 16, ['#A4D0C1', '#F4DDA7', '#979ABA', '#FFFFFF'], 55, 155, 'petal');
    } else if (rawStyle === 'nature_beam') {
      const p1 = origin || effectCenter;
      const p2 = hitPoints[0] || effectCenter;
      root.add(
        new Konva.Line({
          points: [p1.x, p1.y, p2.x, p2.y],
          stroke: color,
          strokeWidth: 10,
          lineCap: 'round',
          opacity: 0.75,
          globalCompositeOperation: 'lighter',
        }),
        new Konva.Line({
          points: [p1.x, p1.y, p2.x, p2.y],
          stroke: '#FFFBEB',
          strokeWidth: 3,
          lineCap: 'round',
        })
      );
      projectileOrb = {
        node: new Konva.Circle({
          x: p1.x,
          y: p1.y,
          radius: 11,
          fill: '#FFFBEB',
          stroke: color,
          strokeWidth: 4,
          globalCompositeOperation: 'lighter',
        }),
        p1,
        p2,
      };
      root.add(projectileOrb.node);
      addFlash(p2.x, p2.y, color, 14, 58, 120, 560);
      const fl = createFlowerNode(p2.x, p2.y, '#F4DDA7', '#FFFFFF', 1.15);
      root.add(fl);
      blooms.push({ node: fl, delay: 120, maxScale: 1.15, rotSpeed: 70 });
      spawnSparks(p2.x, p2.y, 16, ['#A4D0C1', '#F4DDA7', '#979ABA', '#FFFFFF'], 55, 160, 'petal');
    } else if (rawStyle === 'music_beam' || rawStyle === 'music_aura' || rawStyle === 'music_burst') {
      // เดเมียน: คลื่นเสียงทองคำ + โน้ตดนตรีเรืองแสงลอยขึ้นฟ้า
      const musicColors = ['#ECC35A', '#7C3B4F', '#FFF3D1', '#F4DDA7'];
      const noteGlyphs = ['♪', '♫', '♬', '𝄞'];

      if (rawStyle === 'music_beam' && origin && hitPoints[0]) {
        const p1 = origin;
        const p2 = hitPoints[0];
        const wavePts = buildJaggedPoints(p1, p2, 8, 14);
        root.add(
          new Konva.Line({
            points: wavePts,
            tension: 0.5,
            stroke: '#ECC35A',
            strokeWidth: 8,
            lineCap: 'round',
            globalCompositeOperation: 'lighter',
          }),
          new Konva.Line({
            points: wavePts,
            tension: 0.5,
            stroke: '#FFFBEB',
            strokeWidth: 2.5,
            lineCap: 'round',
          })
        );
        addFlash(p2.x, p2.y, '#ECC35A', 12, 54, 0, 540);
      } else {
        const isBurst = rawStyle === 'music_burst';
        addFlash(effectCenter.x, effectCenter.y, '#ECC35A', 18, areaRadiusPx * 0.78, 0, 680);
        addRing(effectCenter.x, effectCenter.y, '#ECC35A', 14, areaRadiusPx, isBurst ? 6 : 4, 0, 1050);
        addRing(effectCenter.x, effectCenter.y, '#7C3B4F', 8, areaRadiusPx * 0.9, 5, 140, 980);
        if (isBurst) {
          addRing(effectCenter.x, effectCenter.y, '#FFFBEB', 12, areaRadiusPx * 1.1, 3, 220, 950, [12, 8]);
        }
      }

      const noteCenter = rawStyle === 'music_beam' ? hitPoints[0] || effectCenter : effectCenter;
      const noteCount = rawStyle === 'music_burst' ? 14 : 8;
      for (let i = 0; i < noteCount; i++) {
        const ang = (i / noteCount) * Math.PI * 2 + rand(-0.2, 0.2);
        const rad = rawStyle === 'music_beam' ? rand(10, 36) : rand(20, areaRadiusPx * 0.72);
        const nx = noteCenter.x + Math.cos(ang) * rad;
        const ny = noteCenter.y + Math.sin(ang) * rad;
        const noteNode = new Konva.Text({
          x: nx - 12,
          y: ny - 12,
          text: noteGlyphs[i % noteGlyphs.length],
          fontSize: rand(20, 30),
          fontStyle: 'bold',
          fill: musicColors[i % musicColors.length],
          stroke: '#12141E',
          strokeWidth: 2,
          fillAfterStrokeEnabled: true,
          opacity: 0,
        });
        root.add(noteNode);
        notes.push({
          node: noteNode,
          x0: nx - 12,
          y0: ny - 12,
          vy: rand(-55, -95),
          phase: rand(0, Math.PI * 2),
          delay: i * 45,
        });
      }
      spawnSparks(noteCenter.x, noteCenter.y, 18, musicColors, 45, 155, 'circle');
    } else if (rawStyle === 'slash' || rawStyle === 'claw' || rawStyle === 'shadow_burst') {
      // เมเปิ้ล & มอนสเตอร์: เส้นพุ่งเงา + รอยฟัน X-Slash / กรงเล็บ + ประกายไฟ
      const slashColor = rawStyle === 'claw' ? '#FB7185' : color || '#90C4DA';
      const sparkPalette =
        rawStyle === 'claw'
          ? ['#FB7185', '#FDA4AF', '#FFFBEB']
          : ['#CFF0FE', '#90C4DA', '#548CA6', '#FFFFFF'];

      if (origin && dest && Math.hypot(origin.x - dest.x, origin.y - dest.y) > 8) {
        root.add(
          new Konva.Line({
            points: [origin.x, origin.y, dest.x, dest.y],
            stroke: slashColor,
            strokeWidth: 14,
            opacity: 0.45,
            lineCap: 'round',
            dash: [14, 8],
            globalCompositeOperation: 'lighter',
          })
        );
      }

      if (rawStyle === 'shadow_burst') {
        addRing(effectCenter.x, effectCenter.y, '#90C4DA', 16, areaRadiusPx, 6, 0, 960);
        addRing(effectCenter.x, effectCenter.y, '#CFF0FE', 10, areaRadiusPx * 0.85, 3, 120, 880, [10, 6]);
      }

      hitPoints.forEach((pt, idx) => {
        const g = new Konva.Group({ x: pt.x, y: pt.y, scaleX: 0.4, scaleY: 0.4, opacity: 0 });
        if (rawStyle === 'claw') {
          [-14, 0, 14].forEach((off) => {
            g.add(
              new Konva.Line({
                points: [-26 + off, -26, 26 + off, 26],
                stroke: '#FB7185',
                strokeWidth: 7,
                lineCap: 'round',
                globalCompositeOperation: 'lighter',
              }),
              new Konva.Line({
                points: [-24 + off, -24, 24 + off, 24],
                stroke: '#FFFFFF',
                strokeWidth: 2.2,
                lineCap: 'round',
              })
            );
          });
        } else {
          const pairs = [
            [-30, -26, 30, 26],
            [30, -26, -30, 26],
          ];
          pairs.forEach((pts) => {
            g.add(
              new Konva.Line({
                points: pts,
                stroke: slashColor,
                strokeWidth: 8,
                lineCap: 'round',
                globalCompositeOperation: 'lighter',
              }),
              new Konva.Line({
                points: pts,
                stroke: '#FFFFFF',
                strokeWidth: 2.6,
                lineCap: 'round',
              })
            );
          });
        }
        root.add(g);
        slashes.push({ group: g, delay: idx * 70 });
        addFlash(pt.x, pt.y, slashColor, 10, 48, idx * 70, 460);
        spawnSparks(pt.x, pt.y, 16, sparkPalette, 65, 185, 'circle');
      });
    } else if (rawStyle === 'teleport') {
      // ย่างก้าวพริบตา / เงาเลือนหลบหลีก: วงแหวนวาร์ปต้นทาง-ปลายทาง + ละอองแสงเงา
      const warpColors = ['#CFF0FE', '#90C4DA', '#548CA6', '#FFFFFF'];
      if (origin && dest) {
        root.add(
          new Konva.Line({
            points: [origin.x, origin.y, dest.x, dest.y],
            stroke: '#CFF0FE',
            strokeWidth: 5,
            dash: [10, 8],
            lineCap: 'round',
            globalCompositeOperation: 'lighter',
          })
        );
        addRing(origin.x, origin.y, '#548CA6', 34, 8, 4, 0, 560);
        addRing(dest.x, dest.y, '#CFF0FE', 10, 58, 5, 60, 740);
        addFlash(dest.x, dest.y, '#CFF0FE', 12, 54, 40, 500);
        spawnSparks(origin.x, origin.y, 12, warpColors, 35, 110, 'circle');
        spawnSparks(dest.x, dest.y, 18, warpColors, 55, 165, 'circle');
      }
    }

    // ==================== ลูปอนิเมชั่น 60fps ====================
    const totalDuration =
      rawStyle.includes('burst') || rawStyle === 'bloom' || rawStyle === 'vines' ? 1650 : 1280;
    let lastBoltCrackle = 0;

    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const t = frame.time;
      const p = Math.min(1, t / totalDuration);

      // 1. สายฟ้ากระพริบสุ่มเส้นใหม่ทุก 55ms ให้ดูช็อตมีชีวิตจริง
      if (bolts.length > 0) {
        if (t - lastBoltCrackle > 55 && t < 820) {
          lastBoltCrackle = t;
          for (const b of bolts) {
            const nextPts = buildJaggedPoints(b.p1, b.p2, 7, b.jitter);
            b.glow.points(nextPts);
            b.mid.points(nextPts);
            b.core.points(nextPts);

            // สุ่มกิ่งสายฟ้าแตกแขนงจากจุดกึ่งกลาง
            for (const br of b.branches) {
              const midIdx = Math.floor(nextPts.length / 4) * 2;
              const bx = nextPts[midIdx] ?? b.p1.x;
              const by = nextPts[midIdx + 1] ?? b.p1.y;
              const bEnd = { x: bx + rand(-48, 48), y: by + rand(-48, 48) };
              br.points(buildJaggedPoints({ x: bx, y: by }, bEnd, 3, 10));
            }
          }
        }
        const boltAlpha =
          t < 680 ? 0.72 + Math.random() * 0.28 : Math.max(0, 1 - (t - 680) / 360);
        for (const b of bolts) {
          b.glow.opacity(boltAlpha * 0.78);
          b.mid.opacity(boltAlpha * 0.92);
          b.core.opacity(boltAlpha);
          b.branches.forEach((br) => br.opacity(boltAlpha * 0.75));
        }
      }

      // 2. วงคลื่นแสงและแฟลชปะทะ
      for (const r of rings) {
        const lt = t - r.delay;
        if (lt < 0) {
          r.node.opacity(0);
          continue;
        }
        const rp = Math.min(1, lt / r.duration);
        const eased = 1 - Math.pow(1 - rp, 3);
        r.node.radius(r.startR + (r.endR - r.startR) * eased);
        r.node.opacity(r.isFill ? (1 - rp) * 0.52 : (1 - rp) * 0.92);
      }

      // 3. ลูกบอลพลังพุ่งตามลำแสง
      if (projectileOrb) {
        const op = Math.min(1, t / 260);
        projectileOrb.node.position({
          x: projectileOrb.p1.x + (projectileOrb.p2.x - projectileOrb.p1.x) * op,
          y: projectileOrb.p1.y + (projectileOrb.p2.y - projectileOrb.p1.y) * op,
        });
        projectileOrb.node.opacity(op < 1 ? 1 : 0);
      }

      // 4. ดอกไม้บานขยายและหมุนพลิ้ว
      for (const bl of blooms) {
        const lt = t - bl.delay;
        if (lt < 0) {
          bl.node.opacity(0);
          continue;
        }
        const bp = Math.min(1, lt / 1150);
        const grow = bp < 0.25 ? (bp / 0.25) * 1.15 : 1.15 - ((bp - 0.25) / 0.75) * 0.2;
        const sc = Math.max(0.01, grow * bl.maxScale);
        bl.node.scale({ x: sc, y: sc });
        bl.node.rotation((lt / 1000) * bl.rotSpeed);
        bl.node.opacity(bp < 0.65 ? 0.96 : Math.max(0, 1 - (bp - 0.65) / 0.35));
      }

      // 5. โน้ตดนตรีลอยพลิ้วขึ้นฟ้า
      for (const n of notes) {
        const lt = t - n.delay;
        if (lt < 0) {
          n.node.opacity(0);
          continue;
        }
        const np = Math.min(1, lt / 1100);
        const sec = lt / 1000;
        n.node.position({
          x: n.x0 + Math.sin(sec * 5 + n.phase) * 12,
          y: n.y0 + n.vy * sec,
        });
        n.node.opacity(np < 0.2 ? np / 0.2 : Math.max(0, 1 - (np - 0.2) / 0.8));
      }

      // 6. รอยฟันคมมีด/กรงเล็บ
      for (const sl of slashes) {
        const lt = t - sl.delay;
        if (lt < 0) {
          sl.group.opacity(0);
          continue;
        }
        const sp = Math.min(1, lt / 560);
        const sc = sp < 0.25 ? 0.4 + (sp / 0.25) * 0.9 : 1.3;
        sl.group.scale({ x: sc, y: sc });
        sl.group.opacity(sp < 0.35 ? 1 : Math.max(0, 1 - (sp - 0.35) / 0.65));
      }

      // 7. กลีบดอกไม้ & ประกายไฟปลิวกระจาย
      const dtSec = (frame.timeDiff || 16) / 1000;
      for (const pt of particles) {
        const lt = t - pt.delay;
        if (lt < 0) {
          pt.node.opacity(0);
          continue;
        }
        const pp = Math.min(1, lt / pt.maxLife);
        pt.node.x(pt.node.x() + pt.vx * dtSec);
        pt.node.y(pt.node.y() + pt.vy * dtSec);
        pt.vx *= 0.965;
        pt.vy *= 0.965;
        pt.node.rotation(pt.node.rotation() + pt.rotSpeed * dtSec);
        const sc = pt.baseScale * (1 - pp * 0.45);
        pt.node.scale({ x: sc, y: sc });
        pt.node.opacity(pp < 0.2 ? pp / 0.2 : Math.max(0, 1 - (pp - 0.2) / 0.8));
      }

      // จางรวมทั้งกลุ่มช่วงท้าย (สำหรับเส้นเถาวัลย์/แส้/ลำแสง)
      if (!isLightningFamily && p > 0.72) {
        root.opacity(Math.max(0, 1 - (p - 0.72) / 0.28));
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

// แอนิเมชันพื้นอาณาเขตค้างบนแมพ (ดอกไม้บานหมุน + กลีบดอกลอย / พายุสายฟ้ากะพริบ)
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

    // พื้นอาณาเขตโปร่งแสง + ขอบเส้นประ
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

    // วงเวทตรงกลางอาณาเขต
    const auraRing = new Konva.Circle({
      x: center.x,
      y: center.y,
      radius: tileSize * 0.6,
      stroke: color,
      strokeWidth: 2,
      dash: [8, 6],
      opacity: 0.75,
      globalCompositeOperation: 'lighter',
    });
    root.add(auraRing);

    const ambientFlowers = [];
    const ambientBolts = [];

    if (isTree) {
      const petalColors = ['#F4DDA7', '#A4D0C1', '#F9A8D4', '#979ABA'];
      const corners = [
        { x: boxX + 24, y: boxY + 26 },
        { x: boxX + boxW - 24, y: boxY + 26 },
        { x: boxX + 24, y: boxY + boxH - 24 },
        { x: boxX + boxW - 24, y: boxY + boxH - 24 },
        { x: center.x, y: center.y },
      ];
      corners.forEach((pt, idx) => {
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
          strokeWidth: 3.5,
          lineCap: 'round',
          opacity: 0,
          globalCompositeOperation: 'lighter',
        });
        root.add(bolt);
        ambientBolts.push(bolt);
      }
    }

    // ป้ายชื่อและจำนวนเทิร์นคงเหลือ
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
      auraRing.rotation((t / 1000) * (isTree ? 18 : -42));
      bgRect.dashOffset(-(t / 1000) * 18);

      if (isTree) {
        for (const fl of ambientFlowers) {
          const pulse = 0.88 + Math.sin(t * 0.003 + fl.phase) * 0.14;
          fl.node.scale({ x: pulse, y: pulse });
          fl.node.rotation((t / 1000) * 16 + fl.phase * 40);
        }
      } else {
        if (t - lastZap > 420) {
          lastZap = t;
          for (const b of ambientBolts) {
            const p1 = { x: rand(boxX + 18, boxX + boxW - 18), y: rand(boxY + 18, boxY + boxH - 18) };
            const p2 = { x: p1.x + rand(-68, 68), y: p1.y + rand(-68, 68) };
            b.points(buildJaggedPoints(p1, p2, 4, 12));
            b.opacity(0.88);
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