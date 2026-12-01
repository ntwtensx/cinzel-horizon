import Konva from 'konva';
import {
  createConcaveRiftNode,
  createTaperedCrescentNode,
  createTaperedCutNode,
  rand,
  rgba,
} from './vfxPrimitives.js';

export const MAPLE_VFX_HANDLERS = {
  // 1. พุ่งคมมีดสายลม: ร่างเงาสีฟ้า-คราม 3 ร่างตามเส้นทางพุ่ง + คมมีดจันทร์เสี้ยวคู่เฉือนประสาน
  razor_dash(fx, { fxOrigin, fxDest, fxCenter, hitPoints }) {
    fx.setDuration(1300);
    const p1 = fxOrigin;
    const pDest = fxDest;
    const hitPt = hitPoints[0] || fxCenter;

    if (Math.hypot(pDest.x - p1.x, pDest.y - p1.y) > 8) {
      const ghostColors = ['#38BDF8', '#90C4DA', '#818CF8'];
      [0.2, 0.5, 0.8].forEach((ratio, idx) => {
        const gx = p1.x + (pDest.x - p1.x) * ratio;
        const gy = p1.y + (pDest.y - p1.y) * ratio;
        fx.addGlowBurst(gx, gy, ghostColors[idx], 62, 18, idx * 38, 480, 0.72);
        fx.addRing(gx, gy, ghostColors[idx], 22, 6, 2.2, idx * 38, 420);
        fx.spawnSprites(gx, gy, 4, ['#548CA6', '#1E293B'], {
          kind: 'smoke',
          speedMax: 34,
          sizeMin: 34,
          sizeMax: 58,
          delayBase: idx * 35,
        });
      });

      const dashOuter = fx.addNode(
        new Konva.Line({
          points: [p1.x, p1.y, pDest.x, pDest.y],
          stroke: '#38BDF8',
          strokeWidth: 9,
          lineCap: 'round',
          opacity: 0.72,
          globalCompositeOperation: 'lighter',
        })
      );
      const dashCore = fx.addNode(
        new Konva.Line({
          points: [p1.x, p1.y, pDest.x, pDest.y],
          stroke: '#CFF0FE',
          strokeWidth: 3,
          lineCap: 'round',
        })
      );
      fx.addUpdater((mt) => {
        const a = Math.max(0, 1 - mt / 420);
        dashOuter.opacity(a * 0.72);
        dashCore.opacity(a);
      });
    }

    // คมมีดเสี้ยวพระจันทร์คู่หมุนเฉือนสวนกัน (ฟ้าคริสตัล + น้ำเงินอมม่วง)
    const angle = (Math.atan2(hitPt.y - p1.y, hitPt.x - p1.x) * 180) / Math.PI;
    const arc1 = new Konva.Group({ x: hitPt.x, y: hitPt.y, rotation: angle - 52, scaleX: 0.25, scaleY: 0.25, opacity: 0 });
    arc1.add(createTaperedCrescentNode(44, Math.PI * 0.94, 14, '#38BDF8', '#FFFFFF'));
    fx.addSlash(arc1, 60, 480, 155);

    const arc2 = new Konva.Group({ x: hitPt.x, y: hitPt.y, rotation: angle + 45, scaleX: 0.25, scaleY: 0.25, opacity: 0 });
    arc2.add(createTaperedCrescentNode(34, Math.PI * 0.82, 10, '#818CF8', '#CFF0FE'));
    fx.addSlash(arc2, 115, 460, -145);

    fx.addGlowBurst(hitPt.x, hitPt.y, '#CFF0FE', 22, 124, 65, 440, 0.9);
    fx.spawnSprites(hitPt.x, hitPt.y, 22, ['#CFF0FE', '#38BDF8', '#818CF8', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 100,
      speedMax: 270,
      delayBase: 65,
    });
  },

  // 2. คมมีดเร้นเงา: วังวนควันเงาครามจุดเริ่ม + เป้าเล็งลอบสังหารสีคริมสัน-น้ำแข็ง + ฟันกากบาทคมกริบ
  vanish_strike(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1450);
    const hitPt = hitPoints[0] || fxCenter;

    // ควันเงาดูดหายจุดเริ่มต้น
    fx.spawnSprites(fxOrigin.x, fxOrigin.y, 14, ['#0F172A', '#312E81', '#548CA6'], {
      kind: 'smoke',
      speedMin: 16,
      speedMax: 66,
      sizeMin: 46,
      sizeMax: 84,
    });
    fx.addRing(fxOrigin.x, fxOrigin.y, '#818CF8', 36, 4, 3.2, 0, 460);

    // ตราเล็งลอบสังหารสีแดงคริมสัน-ฟ้าล็อกกลางเป้าหมายก่อนฉับ
    const lockMark = new Konva.Group({ x: hitPt.x, y: hitPt.y, scaleX: 1.5, scaleY: 1.5, opacity: 0 });
    lockMark.add(
      new Konva.Circle({
        radius: 30,
        stroke: '#FB7185',
        strokeWidth: 2.2,
        dash: [8, 6],
        globalCompositeOperation: 'lighter',
      }),
      new Konva.RegularPolygon({
        sides: 4,
        radius: 22,
        stroke: '#CFF0FE',
        strokeWidth: 1.8,
        globalCompositeOperation: 'lighter',
      })
    );
    fx.addSpinner(lockMark, -95, 0.95, 620);

    // กากบาทคมมีดลอบสังหาร 2 สี (คริมสัน + ฟ้าคริสตัล)
    const xMark = new Konva.Group({ x: hitPt.x, y: hitPt.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    const cut1 = createTaperedCutNode(102, 12, '#FB7185', '#FFF1F2');
    cut1.rotation(42);
    const cut2 = createTaperedCutNode(102, 12, '#38BDF8', '#FFFFFF');
    cut2.rotation(-42);
    xMark.add(cut1, cut2);
    fx.addSlash(xMark, 130, 580);

    fx.addGlowBurst(hitPt.x, hitPt.y, '#FB7185', 26, 140, 130, 500, 0.9);
    fx.addGlowBurst(hitPt.x, hitPt.y, '#CFF0FE', 18, 100, 150, 440, 0.85);
    fx.spawnSprites(hitPt.x, hitPt.y, 18, ['#CFF0FE', '#FB7185', '#818CF8'], {
      kind: 'shard',
      delayBase: 130,
      speedMin: 80,
      speedMax: 225,
      sizeMin: 14,
      sizeMax: 24,
    });
    fx.spawnSprites(hitPt.x, hitPt.y, 16, ['#FB7185', '#CFF0FE', '#FFFFFF'], {
      kind: 'spark',
      delayBase: 130,
      speedMin: 110,
      speedMax: 280,
    });
  },

  // 3. เงาเลือนหลบหลีก: ร่างเงาหลอกแตกละเอียดเป็นเศษกระจกสีเงิน-ฟ้า-ม่วง + ลมน้ำแข็งถอยหลบ
  shadow_evasion(fx, { fxOrigin, fxDest }) {
    fx.setDuration(1280);

    // กระจกหลอกแตกร้าวกลางจุดเดิม
    const mirrorCrack = new Konva.Group({ x: fxOrigin.x, y: fxOrigin.y, scaleX: 0.4, scaleY: 0.4, opacity: 0 });
    mirrorCrack.add(
      new Konva.RegularPolygon({
        sides: 6,
        radius: 34,
        stroke: '#CFF0FE',
        strokeWidth: 2.5,
        fill: rgba('#548CA6', 0.25),
        globalCompositeOperation: 'lighter',
      })
    );
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      mirrorCrack.add(
        new Konva.Line({
          points: [0, 0, Math.cos(a) * 34, Math.sin(a) * 34],
          stroke: '#FFFFFF',
          strokeWidth: 1.5,
          globalCompositeOperation: 'lighter',
        })
      );
    }
    fx.addSlash(mirrorCrack, 0, 380, 40);

    // เศษกระจกน้ำแข็งปลิวกระจายจุดเดิม
    fx.spawnSprites(fxOrigin.x, fxOrigin.y, 20, ['#CFF0FE', '#90C4DA', '#818CF8', '#FFFFFF'], {
      kind: 'shard',
      speedMin: 60,
      speedMax: 195,
      sizeMin: 14,
      sizeMax: 24,
    });
    fx.spawnSprites(fxOrigin.x, fxOrigin.y, 10, ['#334155', '#548CA6'], {
      kind: 'smoke',
      speedMin: 24,
      speedMax: 85,
      sizeMin: 40,
      sizeMax: 74,
    });

    if (Math.hypot(fxDest.x - fxOrigin.x, fxDest.y - fxOrigin.y) > 6) {
      const streak = fx.addNode(
        new Konva.Line({
          points: [fxOrigin.x, fxOrigin.y, fxDest.x, fxDest.y],
          stroke: '#CFF0FE',
          strokeWidth: 6.5,
          dash: [12, 8],
          lineCap: 'round',
          globalCompositeOperation: 'lighter',
        })
      );
      fx.addUpdater((mt) => {
        streak.opacity(Math.max(0, 0.88 * (1 - mt / 460)));
      });
    }

    fx.addRing(fxDest.x, fxDest.y, '#CFF0FE', 10, 50, 3.2, 70, 560);
    fx.spawnSprites(fxDest.x, fxDest.y, 14, ['#CFF0FE', '#818CF8', '#FFFFFF'], { kind: 'star', delayBase: 70 });
  },

  // 4. ย่างก้าวพริบตา: ประตูมิติคู่เว้าโค้ง Bezier + วงแหวนมิติสีม่วงคราม-ฟ้าแก้วเชื่อมด้วยแฟลชปริซึม
  blink_step(fx, { fxOrigin, fxDest }) {
    fx.setDuration(1320);

    fx.addArcaneCircle(fxOrigin.x, fxOrigin.y, 34, '#818CF8', '#548CA6', 4, 95, -120, 760);
    fx.addArcaneCircle(fxDest.x, fxDest.y, 40, '#CFF0FE', '#38BDF8', 4, -110, 140, 920);

    fx.addBloom(createConcaveRiftNode(fxOrigin.x, fxOrigin.y, '#818CF8', '#CFF0FE', 1.05), 0, 1.08, 0, 780);
    fx.addBloom(createConcaveRiftNode(fxDest.x, fxDest.y, '#38BDF8', '#FFFFFF', 1.3), 55, 1.2, 0, 960);

    const flashOuter = fx.addNode(
      new Konva.Line({
        points: [fxOrigin.x, fxOrigin.y, fxDest.x, fxDest.y],
        stroke: '#818CF8',
        strokeWidth: 11,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      })
    );
    const flashMid = fx.addNode(
      new Konva.Line({
        points: [fxOrigin.x, fxOrigin.y, fxDest.x, fxDest.y],
        stroke: '#CFF0FE',
        strokeWidth: 4.5,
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
      const a = mt < 190 ? 1 : Math.max(0, 1 - (mt - 190) / 340);
      flashOuter.opacity(a * 0.72);
      flashMid.opacity(a * 0.92);
      flashCore.opacity(a);
    });

    fx.addRing(fxDest.x, fxDest.y, '#CFF0FE', 10, 66, 4.2, 55, 660);
    fx.addRing(fxDest.x, fxDest.y, '#818CF8', 6, 48, 2.5, 115, 580, [6, 6]);
    fx.spawnSprites(fxOrigin.x, fxOrigin.y, 12, ['#818CF8', '#548CA6', '#CFF0FE'], { kind: 'star', sizeMin: 12, sizeMax: 22 });
    fx.spawnSprites(fxDest.x, fxDest.y, 22, ['#CFF0FE', '#38BDF8', '#818CF8', '#FFFFFF'], {
      kind: 'shard',
      delayBase: 55,
      sizeMin: 12,
      sizeMax: 22,
    });
  },

  // 5. ★ คราสเงาสะบั้นชีพ: จันทรุปราคาดำขอบโคโรนาฟ้า-ม่วง-คริมสัน + คมมีด 9 เส้นฟันไขว้รัว + กระจกมิติแตก
  phantom_eclipse(fx, { fxCenter, areaR }) {
    fx.setDuration(1900);

    fx.spawnSprites(fxCenter.x, fxCenter.y, 18, ['#090B12', '#1E1B4B', '#312E81'], {
      kind: 'smoke',
      speedMin: 24,
      speedMax: 98,
      spread: areaR * 0.55,
      sizeMin: 72,
      sizeMax: 128,
      lifeMin: 1000,
      lifeMax: 1750,
    });

    // จันทรุปราคาสีดำสนิทพร้อมวงโคโรนา 2 ชั้น (ฟ้าคริสตัล + ม่วงคราม)
    const eclipse = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.15, scaleY: 0.15, opacity: 0 });
    eclipse.add(
      new Konva.Circle({
        radius: areaR * 0.95,
        fill: 'rgba(6, 9, 18, 0.65)',
        stroke: '#38BDF8',
        strokeWidth: 4,
      }),
      new Konva.Circle({
        radius: areaR * 0.95,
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
        radius: areaR * 0.46,
        fill: '#05070E',
        stroke: '#CFF0FE',
        strokeWidth: 3,
      })
    );
    fx.addSpinner(eclipse, -26, 1, 1720);

    // คมมีด 9 เส้นหลากเฉดฟันไขว้รัวทั่ววง (ฟ้าคริสตัล, คราม, ม่วง, แดงคริมสันปิดท้าย)
    const cutColors = ['#CFF0FE', '#38BDF8', '#818CF8', '#90C4DA', '#FB7185'];
    for (let i = 0; i < 9; i++) {
      const deg = (i / 9) * 180 + rand(-12, 12);
      const isFinal = i === 8;
      const sg = new Konva.Group({
        x: fxCenter.x + (isFinal ? 0 : rand(-34, 34)),
        y: fxCenter.y + (isFinal ? 0 : rand(-34, 34)),
        rotation: deg,
        scaleX: 0.2,
        scaleY: 0.2,
        opacity: 0,
      });
      sg.add(
        createTaperedCutNode(
          isFinal ? areaR * 2.25 : areaR * 1.88,
          isFinal ? 18 : 12,
          isFinal ? '#FB7185' : cutColors[i % 4],
          '#FFFFFF'
        )
      );
      fx.addSlash(sg, 65 + i * 62, isFinal ? 620 : 460);
    }

    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#CFF0FE', 40, areaR * 2.0, 75, 720, 0.78);
    fx.addRing(fxCenter.x, fxCenter.y, '#38BDF8', 18, areaR * 1.12, 5.5, 560, 760);
    fx.spawnSprites(fxCenter.x, fxCenter.y, 28, ['#CFF0FE', '#38BDF8', '#818CF8', '#FB7185'], {
      kind: 'shard',
      speedMin: 100,
      speedMax: 275,
      delayBase: 140,
      sizeMin: 14,
      sizeMax: 26,
    });
    fx.spawnSprites(fxCenter.x, fxCenter.y, 30, ['#CFF0FE', '#818CF8', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 115,
      speedMax: 300,
      delayBase: 90,
    });
  },
};