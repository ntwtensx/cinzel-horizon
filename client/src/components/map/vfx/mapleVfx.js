import Konva from 'konva';
import {
  createConcaveRiftNode,
  createTaperedCrescentNode,
  createTaperedCutNode,
  easeOutExpo,
  rand,
  rgba,
} from './vfxPrimitives.js';

export const MAPLE_VFX_HANDLERS = {
  // 1. พุ่งคมมีดสายลม: ร่างเงา 4 ร่างตามแนวพุ่ง + เส้นตัดลมความเร็วสูง + คมมีดจันทร์เสี้ยว 3 ชั้นเฉือนสวนกัน
  razor_dash(fx, { fxOrigin, fxDest, fxCenter, hitPoints }) {
    fx.setDuration(1380);
    const p1 = fxOrigin;
    const pDest = fxDest;
    const hitPt = hitPoints[0] || fxCenter;
    const distDash = Math.hypot(pDest.x - p1.x, pDest.y - p1.y);

    if (distDash > 8) {
      const ghostColors = ['#38BDF8', '#90C4DA', '#818CF8', '#CFF0FE'];
      [0.16, 0.4, 0.65, 0.88].forEach((ratio, idx) => {
        const gx = p1.x + (pDest.x - p1.x) * ratio;
        const gy = p1.y + (pDest.y - p1.y) * ratio;
        fx.addGlowBurst(gx, gy, ghostColors[idx], 66, 16, idx * 32, 500, 0.76);
        fx.addRing(gx, gy, ghostColors[idx], 24, 5, 2.4, idx * 32, 420);
        fx.spawnSprites(gx, gy, 3, ['#548CA6', '#1E293B'], {
          kind: 'smoke',
          speedMax: 32,
          sizeMin: 34,
          sizeMax: 56,
          delayBase: idx * 30,
        });
      });

      const dx = pDest.x - p1.x;
      const dy = pDest.y - p1.y;
      const nx = -dy / distDash;
      const ny = dx / distDash;

      // เส้นตัดลมคู่ขนาน 3 เส้นพุ่งตามแนวพุ่งประชิด
      const trails = [-10, 0, 10].map((off, i) => ({
        off,
        line: fx.addNode(
          new Konva.Line({
            points: [p1.x + nx * off, p1.y + ny * off, p1.x + nx * off, p1.y + ny * off],
            stroke: i === 1 ? '#CFF0FE' : i === 0 ? '#38BDF8' : '#818CF8',
            strokeWidth: i === 1 ? 6 : 2.6,
            lineCap: 'round',
            globalCompositeOperation: 'lighter',
          })
        ),
      }));

      fx.addUpdater((mt) => {
        const reach = easeOutExpo(Math.min(1, mt / 140));
        const a = mt < 180 ? 0.92 : Math.max(0, 0.92 * (1 - (mt - 180) / 360));
        for (const tr of trails) {
          const sx = p1.x + nx * tr.off;
          const sy = p1.y + ny * tr.off;
          tr.line.points([sx, sy, sx + dx * reach, sy + dy * reach]);
          tr.line.opacity(a);
        }
      });
    }

    const angle = (Math.atan2(hitPt.y - p1.y, hitPt.x - p1.x) * 180) / Math.PI;
    const arc1 = new Konva.Group({ x: hitPt.x, y: hitPt.y, rotation: angle - 58, scaleX: 0.25, scaleY: 0.25, opacity: 0 });
    arc1.add(createTaperedCrescentNode(46, Math.PI * 0.96, 15, '#38BDF8', '#FFFFFF'));
    fx.addSlash(arc1, 60, 480, 165);

    const arc2 = new Konva.Group({ x: hitPt.x, y: hitPt.y, rotation: angle + 48, scaleX: 0.25, scaleY: 0.25, opacity: 0 });
    arc2.add(createTaperedCrescentNode(36, Math.PI * 0.86, 11, '#818CF8', '#CFF0FE'));
    fx.addSlash(arc2, 120, 460, -155);

    const cutFinish = new Konva.Group({ x: hitPt.x, y: hitPt.y, rotation: angle + 14, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    cutFinish.add(createTaperedCutNode(92, 9, '#CFF0FE', '#FFFFFF'));
    fx.addSlash(cutFinish, 155, 420);

    fx.addGlowBurst(hitPt.x, hitPt.y, '#CFF0FE', 24, 134, 65, 460, 0.92);
    fx.spawnSprites(hitPt.x, hitPt.y, 14, ['#CFF0FE', '#38BDF8', '#818CF8'], {
      kind: 'shard',
      speedMin: 80,
      speedMax: 220,
      delayBase: 75,
      sizeMin: 12,
      sizeMax: 22,
    });
    fx.spawnSprites(hitPt.x, hitPt.y, 20, ['#CFF0FE', '#38BDF8', '#818CF8', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 105,
      speedMax: 280,
      delayBase: 65,
    });
  },

  // 2. คมมีดเร้นเงา: เงาครามดูดหายจุดเริ่ม + ตราเล็งลอบสังหารคริมสัน-น้ำแข็ง + ฟันกากบาท 3 จังหวะ
  vanish_strike(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1520);
    const hitPt = hitPoints[0] || fxCenter;

    fx.spawnSprites(fxOrigin.x, fxOrigin.y, 16, ['#0F172A', '#312E81', '#548CA6'], {
      kind: 'smoke',
      speedMin: 16,
      speedMax: 68,
      sizeMin: 46,
      sizeMax: 88,
    });
    fx.addRing(fxOrigin.x, fxOrigin.y, '#818CF8', 40, 4, 3.4, 0, 460);

    // ตราเล็งลอบสังหารเฉพาะตัวเมเปิ้ลล็อกกลางเป้าหมาย
    fx.addCharacterSigil('maple', hitPt.x, hitPt.y, 38, '#FB7185', '#CFF0FE', -105, 140, 740);

    // ฟันกากบาท 2 สี (คริมสัน + ฟ้าคริสตัล) + ฟันผ่าซ้ำตรงกลาง
    const cut1G = new Konva.Group({ x: hitPt.x, y: hitPt.y, rotation: 40, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    cut1G.add(createTaperedCutNode(108, 13, '#FB7185', '#FFF1F2'));
    fx.addSlash(cut1G, 115, 560);

    const cut2G = new Konva.Group({ x: hitPt.x, y: hitPt.y, rotation: -40, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    cut2G.add(createTaperedCutNode(108, 13, '#38BDF8', '#FFFFFF'));
    fx.addSlash(cut2G, 175, 560);

    const cut3G = new Konva.Group({ x: hitPt.x, y: hitPt.y, rotation: 0, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    cut3G.add(createTaperedCutNode(122, 9, '#818CF8', '#FFFFFF'));
    fx.addSlash(cut3G, 230, 500);

    fx.addGlowBurst(hitPt.x, hitPt.y, '#FB7185', 28, 148, 120, 520, 0.92);
    fx.addGlowBurst(hitPt.x, hitPt.y, '#CFF0FE', 20, 112, 175, 460, 0.88);
    fx.addRing(hitPt.x, hitPt.y, '#FB7185', 10, 62, 3.6, 170, 520);
    fx.spawnSprites(hitPt.x, hitPt.y, 20, ['#CFF0FE', '#FB7185', '#818CF8'], {
      kind: 'shard',
      delayBase: 130,
      speedMin: 85,
      speedMax: 240,
      sizeMin: 14,
      sizeMax: 24,
    });
    fx.spawnSprites(hitPt.x, hitPt.y, 18, ['#FB7185', '#CFF0FE', '#FFFFFF'], {
      kind: 'spark',
      delayBase: 130,
      speedMin: 115,
      speedMax: 290,
    });
  },

  // 3. เงาเลือนหลบหลีก: ร่างเงากระจกหกเหลี่ยมแตกละเอียด + ลมน้ำแข็งถอยหลบ + วงเวทเมเปิ้ลจุดลงพื้น
  shadow_evasion(fx, { fxOrigin, fxDest }) {
    fx.setDuration(1360);

    const mirrorCrack = new Konva.Group({ x: fxOrigin.x, y: fxOrigin.y, scaleX: 0.4, scaleY: 0.4, opacity: 0 });
    mirrorCrack.add(
      new Konva.RegularPolygon({
        sides: 6,
        radius: 36,
        stroke: '#CFF0FE',
        strokeWidth: 2.6,
        fill: rgba('#548CA6', 0.28),
        globalCompositeOperation: 'lighter',
      })
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      mirrorCrack.add(
        new Konva.Line({
          points: [0, 0, Math.cos(a) * 36, Math.sin(a) * 36],
          stroke: '#FFFFFF',
          strokeWidth: 1.6,
          globalCompositeOperation: 'lighter',
        })
      );
    }
    fx.addSlash(mirrorCrack, 0, 400, 46);

    fx.spawnSprites(fxOrigin.x, fxOrigin.y, 24, ['#CFF0FE', '#90C4DA', '#818CF8', '#FFFFFF'], {
      kind: 'shard',
      speedMin: 65,
      speedMax: 215,
      sizeMin: 14,
      sizeMax: 26,
    });
    fx.spawnSprites(fxOrigin.x, fxOrigin.y, 12, ['#334155', '#548CA6'], {
      kind: 'smoke',
      speedMin: 24,
      speedMax: 88,
      sizeMin: 42,
      sizeMax: 78,
    });

    if (Math.hypot(fxDest.x - fxOrigin.x, fxDest.y - fxOrigin.y) > 6) {
      const streak = fx.addNode(
        new Konva.Line({
          points: [fxOrigin.x, fxOrigin.y, fxDest.x, fxDest.y],
          stroke: '#CFF0FE',
          strokeWidth: 7,
          dash: [12, 8],
          lineCap: 'round',
          globalCompositeOperation: 'lighter',
        })
      );
      fx.addUpdater((mt) => {
        streak.opacity(Math.max(0, 0.9 * (1 - mt / 480)));
      });
    }

    fx.addCharacterSigil('maple', fxDest.x, fxDest.y, 38, '#CFF0FE', '#818CF8', 65, -90, 960);
    fx.addRing(fxDest.x, fxDest.y, '#CFF0FE', 10, 54, 3.4, 70, 580);
    fx.spawnSprites(fxDest.x, fxDest.y, 16, ['#CFF0FE', '#818CF8', '#FFFFFF'], { kind: 'star', delayBase: 70 });
  },

  // 4. ย่างก้าวพริบตา: ประตูมิติคู่ `maple` + รอยแยกเว้าโค้ง Bezier + แฟลชปริซึม 3 ชั้นเชื่อม 2 จุด
  blink_step(fx, { fxOrigin, fxDest }) {
    fx.setDuration(1400);

    fx.addCharacterSigil('maple', fxOrigin.x, fxOrigin.y, 38, '#818CF8', '#548CA6', 95, -130, 820);
    fx.addCharacterSigil('maple', fxDest.x, fxDest.y, 44, '#CFF0FE', '#38BDF8', -110, 145, 980);

    fx.addBloom(createConcaveRiftNode(fxOrigin.x, fxOrigin.y, '#818CF8', '#CFF0FE', 1.08), 0, 1.1, 0, 820);
    fx.addBloom(createConcaveRiftNode(fxDest.x, fxDest.y, '#38BDF8', '#FFFFFF', 1.34), 55, 1.22, 0, 1000);

    const flashOuter = fx.addNode(
      new Konva.Line({
        points: [fxOrigin.x, fxOrigin.y, fxDest.x, fxDest.y],
        stroke: '#818CF8',
        strokeWidth: 12,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      })
    );
    const flashMid = fx.addNode(
      new Konva.Line({
        points: [fxOrigin.x, fxOrigin.y, fxDest.x, fxDest.y],
        stroke: '#CFF0FE',
        strokeWidth: 4.8,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      })
    );
    const flashCore = fx.addNode(
      new Konva.Line({
        points: [fxOrigin.x, fxOrigin.y, fxDest.x, fxDest.y],
        stroke: '#FFFFFF',
        strokeWidth: 2,
        lineCap: 'round',
      })
    );
    fx.addUpdater((mt) => {
      const a = mt < 200 ? 1 : Math.max(0, 1 - (mt - 200) / 360);
      flashOuter.opacity(a * 0.74);
      flashMid.opacity(a * 0.94);
      flashCore.opacity(a);
    });

    fx.addRing(fxOrigin.x, fxOrigin.y, '#818CF8', 42, 6, 3, 0, 440);
    fx.addRing(fxDest.x, fxDest.y, '#CFF0FE', 10, 70, 4.4, 55, 680);
    fx.addRing(fxDest.x, fxDest.y, '#818CF8', 6, 52, 2.6, 115, 600, [6, 6]);
    fx.spawnSprites(fxOrigin.x, fxOrigin.y, 14, ['#818CF8', '#548CA6', '#CFF0FE'], { kind: 'star', sizeMin: 12, sizeMax: 22 });
    fx.spawnSprites(fxDest.x, fxDest.y, 24, ['#CFF0FE', '#38BDF8', '#818CF8', '#FFFFFF'], {
      kind: 'shard',
      delayBase: 55,
      sizeMin: 12,
      sizeMax: 24,
    });
  },

  // 5. ★ คราสเงาสะบั้นชีพ: จันทรุปราคาดำ + ตราคมมีดเมเปิ้ลยักษ์ + ฟันไขว้รัว 9 เส้นปิดท้ายคริมสัน-น้ำแข็ง
  phantom_eclipse(fx, { fxCenter, areaR }) {
    fx.setDuration(1980);

    fx.spawnSprites(fxCenter.x, fxCenter.y, 18, ['#090B12', '#1E1B4B', '#312E81'], {
      kind: 'smoke',
      speedMin: 24,
      speedMax: 100,
      spread: areaR * 0.56,
      sizeMin: 74,
      sizeMax: 132,
      lifeMin: 1050,
      lifeMax: 1800,
    });

    fx.addCharacterSigil('maple', fxCenter.x, fxCenter.y, areaR * 1.0, '#38BDF8', '#818CF8', 32, -52, 1820);

    const eclipse = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.15, scaleY: 0.15, opacity: 0 });
    eclipse.add(
      new Konva.Circle({
        radius: areaR * 0.92,
        fill: 'rgba(6, 9, 18, 0.66)',
        stroke: '#38BDF8',
        strokeWidth: 4,
      }),
      new Konva.Circle({
        radius: areaR * 0.92,
        stroke: '#818CF8',
        strokeWidth: 12,
        opacity: 0.65,
        globalCompositeOperation: 'lighter',
      }),
      new Konva.Circle({
        radius: areaR * 0.62,
        stroke: '#CFF0FE',
        strokeWidth: 2,
        dash: [10, 6],
        globalCompositeOperation: 'lighter',
      }),
      new Konva.Circle({
        x: 10,
        y: -8,
        radius: areaR * 0.45,
        fill: '#05070E',
        stroke: '#CFF0FE',
        strokeWidth: 3,
      })
    );
    fx.addSpinner(eclipse, -26, 1, 1780);

    const cutColors = ['#CFF0FE', '#38BDF8', '#818CF8', '#90C4DA', '#FB7185'];
    for (let i = 0; i < 9; i++) {
      const deg = (i / 9) * 180 + rand(-12, 12);
      const isFinal = i === 8;
      const sg = new Konva.Group({
        x: fxCenter.x + (isFinal ? 0 : rand(-36, 36)),
        y: fxCenter.y + (isFinal ? 0 : rand(-36, 36)),
        rotation: deg,
        scaleX: 0.2,
        scaleY: 0.2,
        opacity: 0,
      });
      sg.add(
        createTaperedCutNode(
          isFinal ? areaR * 2.35 : areaR * 1.92,
          isFinal ? 20 : 12.5,
          isFinal ? '#FB7185' : cutColors[i % 4],
          '#FFFFFF'
        )
      );
      fx.addSlash(sg, 65 + i * 64, isFinal ? 660 : 480);
    }

    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#CFF0FE', 42, areaR * 2.1, 75, 760, 0.8);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#FB7185', 34, areaR * 1.75, 580, 560, 0.78);
    fx.addRing(fxCenter.x, fxCenter.y, '#38BDF8', 18, areaR * 1.15, 5.8, 580, 780);
    fx.addRing(fxCenter.x, fxCenter.y, '#FB7185', 14, areaR * 1.24, 3.6, 620, 720, [10, 6]);
    fx.spawnSprites(fxCenter.x, fxCenter.y, 32, ['#CFF0FE', '#38BDF8', '#818CF8', '#FB7185'], {
      kind: 'shard',
      speedMin: 105,
      speedMax: 290,
      delayBase: 140,
      sizeMin: 14,
      sizeMax: 28,
    });
    fx.spawnSprites(fxCenter.x, fxCenter.y, 32, ['#CFF0FE', '#818CF8', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 120,
      speedMax: 310,
      delayBase: 90,
    });
  },
};