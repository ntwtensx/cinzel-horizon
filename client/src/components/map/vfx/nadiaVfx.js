import Konva from 'konva';
import {
  buildJaggedPoints,
  buildSineWavePoints,
  buildSpiralPoints,
  createButterflyNode,
  createOrganicFlowerNode,
  createTaperedCutNode,
  easeOutCubic,
  rand,
  rgba,
} from './vfxPrimitives.js';

export const NADIA_VFX_HANDLERS = {
  // 1. แส้หนามพฤกษา: เถาวัลย์เกลียวคู่มรกต+หนามกุหลาบแดงอมชมพู ฟาดสะบัดแล้วกระตุกดึงกลับ
  thorn_whip(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1280);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    const vineA = fx.addNode(
      new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        tension: 0.55,
        stroke: '#34D399',
        strokeWidth: 9,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      })
    );
    const vineB = fx.addNode(
      new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        tension: 0.55,
        stroke: '#F472B6',
        strokeWidth: 4.2,
        dash: [8, 9],
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      })
    );
    const vineCore = fx.addNode(
      new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        tension: 0.55,
        stroke: '#F4DDA7',
        strokeWidth: 2,
        lineCap: 'round',
      })
    );

    fx.addUpdater((mt) => {
      const snap = Math.sin(Math.min(1, mt / 440) * Math.PI * 1.5);
      const bend = Math.min(68, len * 0.4) * snap;
      const ptsA = [p1.x, p1.y, mx + nx * bend, my + ny * bend, p2.x, p2.y];
      const ptsB = [p1.x, p1.y, mx - nx * (bend * 0.48), my - ny * (bend * 0.48), p2.x, p2.y];
      vineA.points(ptsA);
      vineB.points(ptsB);
      vineCore.points(ptsA);
      const alpha = mt < 520 ? 0.96 : Math.max(0, 1 - (mt - 520) / 340);
      vineA.opacity(alpha * 0.85);
      vineB.opacity(alpha * 0.92);
      vineCore.opacity(alpha);
    });

    fx.addGlowBurst(p2.x, p2.y, '#34D399', 18, 108, 60, 460, 0.86);
    fx.addRing(p2.x, p2.y, '#F472B6', 44, 8, 3.4, 110, 440); // วงหดดึงเข้าหาตัว
    fx.spawnSprites(p2.x, p2.y, 18, ['#34D399', '#F472B6', '#F4DDA7', '#A4D0C1'], {
      kind: 'petal',
      speedMin: 55,
      speedMax: 165,
      upDraft: 28,
      delayBase: 60,
      sizeMin: 16,
      sizeMax: 26,
    });
  },

  // 2. พิโรธแห่งพงไพร: ลำแสงเกลียวคู่สีมรกต-ม่วงลาเวนเดอร์ + หอกใบไม้พุ่งทะลวงระเบิดพายุกลีบ
  natures_wrath(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1380);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const deg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;

    const helix1 = fx.addNode(
      new Konva.Line({
        points: buildSineWavePoints(p1, p2, 3, 14, 0),
        stroke: '#A4D0C1',
        strokeWidth: 7.5,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      })
    );
    const helix2 = fx.addNode(
      new Konva.Line({
        points: buildSineWavePoints(p1, p2, 3, 14, Math.PI),
        stroke: '#C084FC',
        strokeWidth: 5.5,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      })
    );

    fx.addUpdater((mt) => {
      const phase = mt * 0.025;
      const amp = 14 * (1 - Math.min(1, mt / 540) * 0.5);
      helix1.points(buildSineWavePoints(p1, p2, 3, amp, phase));
      helix2.points(buildSineWavePoints(p1, p2, 3, amp, phase + Math.PI));
      const a = mt < 260 ? 0.92 : Math.max(0, 0.92 * (1 - (mt - 260) / 380));
      helix1.opacity(a);
      helix2.opacity(a * 0.88);
    });

    const lance = new Konva.Group({ x: p1.x, y: p1.y, rotation: deg });
    lance.add(createTaperedCutNode(66, 12, '#34D399', '#FFFBEB'));
    fx.addProjectile(lance, p1, p2, 200);

    fx.addGlowBurst(p2.x, p2.y, '#C084FC', 28, 148, 150, 560, 0.92);
    fx.addRing(p2.x, p2.y, '#34D399', 10, 68, 4.2, 150, 620);
    fx.addRing(p2.x, p2.y, '#F4DDA7', 8, 52, 2.5, 220, 560, [8, 6]);
    fx.addBloom(createOrganicFlowerNode(p2.x, p2.y, '#A4D0C1', '#F4DDA7', 1.2, 6), 150, 1.2, 85);
    fx.spawnSprites(p2.x, p2.y, 26, ['#34D399', '#A4D0C1', '#C084FC', '#F4DDA7'], {
      kind: 'petal',
      delayBase: 150,
      speedMin: 65,
      speedMax: 210,
      sizeMin: 16,
      sizeMax: 26,
    });
    fx.spawnSprites(p2.x, p2.y, 14, ['#F4DDA7', '#A4D0C1', '#E879F9'], { kind: 'spark', delayBase: 150 });
  },

  // 3. เถาวัลย์พันธนาการ: รากไม้สีม่วงอเมทิสต์-มรกตเลื้อยแผ่ 8 ทิศ + กรงหนามรัดศัตรู
  vine_ensnarement(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1650);
    fx.addRing(fxCenter.x, fxCenter.y, '#979ABA', 14, areaR, 4, 0, 880, [10, 6]);
    fx.addRing(fxCenter.x, fxCenter.y, '#34D399', 10, areaR * 0.82, 2.5, 110, 820);
    fx.spawnSprites(fxCenter.x, fxCenter.y, 10, ['#2E1F47', '#1B3B34'], {
      kind: 'smoke',
      speedMin: 12,
      speedMax: 44,
      spread: areaR * 0.55,
      sizeMin: 50,
      sizeMax: 88,
    });

    const rootColors = ['#34D399', '#979ABA', '#A4D0C1', '#C084FC'];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + rand(-0.14, 0.14);
      const endPt = {
        x: fxCenter.x + Math.cos(ang) * areaR * 0.94,
        y: fxCenter.y + Math.sin(ang) * areaR * 0.94,
      };
      const vine = fx.addNode(
        new Konva.Line({
          points: buildJaggedPoints(fxCenter, endPt, 6, 14),
          tension: 0.45,
          stroke: rootColors[i % rootColors.length],
          strokeWidth: 4.8,
          dash: [240, 240],
          dashOffset: 240,
          lineCap: 'round',
          globalCompositeOperation: 'lighter',
        })
      );
      fx.addUpdater((mt) => {
        const gp = easeOutCubic(Math.min(1, mt / 420));
        vine.dashOffset(240 * (1 - gp));
        vine.opacity(mt < 1120 ? 0.9 : Math.max(0, 0.9 * (1 - (mt - 1120) / 480)));
      });
    }

    hitPoints.forEach((pt, idx) => {
      const coil = new Konva.Group({ x: pt.x, y: pt.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
      [0, Math.PI].forEach((off, k) => {
        coil.add(
          new Konva.Line({
            points: buildSpiralPoints(0, 0, 10, 36, 2.4, off, 32),
            tension: 0.48,
            stroke: k === 0 ? '#A855F7' : '#34D399',
            strokeWidth: 5.2,
            lineCap: 'round',
            globalCompositeOperation: 'lighter',
          })
        );
      });
      fx.addSpinner(coil, 92, 1, 1480);
      fx.addBloom(createOrganicFlowerNode(pt.x, pt.y - 12, '#C084FC', '#F4DDA7', 0.98, 5), 75 + idx * 65, 1.1, 52);
      fx.spawnSprites(pt.x, pt.y, 16, ['#34D399', '#C084FC', '#979ABA', '#F4DDA7'], {
        kind: 'petal',
        delayBase: 70,
        sizeMin: 15,
        sizeMax: 24,
      });
    });
  },

  // 4. ปราการพฤกษา: โดมปริซึมกลีบบัว 3 สี (มรกต-ลาเวนเดอร์-ทอง) หมุนปกป้องรอบตัว
  sylvan_shield(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1520);
    // โดมแก้วโปร่งแสงสีมินต์-ลาเวนเดอร์
    const prismDome = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    prismDome.add(
      new Konva.Circle({
        radius: areaR * 0.9,
        fillRadialGradientStartPoint: { x: 0, y: 0 },
        fillRadialGradientStartRadius: 8,
        fillRadialGradientEndPoint: { x: 0, y: 0 },
        fillRadialGradientEndRadius: areaR * 0.9,
        fillRadialGradientColorStops: [
          0,
          rgba('#A4D0C1', 0.04),
          0.65,
          rgba('#979ABA', 0.16),
          1,
          rgba('#F4DDA7', 0.36),
        ],
        stroke: '#A4D0C1',
        strokeWidth: 3,
        globalCompositeOperation: 'lighter',
      }),
      new Konva.RegularPolygon({
        sides: 6,
        radius: areaR * 0.86,
        stroke: '#F4DDA7',
        strokeWidth: 2,
        dash: [10, 6],
        globalCompositeOperation: 'lighter',
      })
    );
    fx.addSpinner(prismDome, 36, 1, 1400);

    // กลีบบัว 6 กลีบหลากสีหมุนรอบขอบเกราะ
    fx.addBloom(createOrganicFlowerNode(fxCenter.x, fxCenter.y, '#A4D0C1', '#F4DDA7', 1.9, 6), 0, 1.15, 52);
    fx.addBloom(createOrganicFlowerNode(fxCenter.x, fxCenter.y, '#C084FC', '#FFFFFF', 1.25, 6), 80, 1.1, -68);

    for (const pt of hitPoints) {
      fx.addGlowBurst(pt.x, pt.y, '#A4D0C1', 22, 96, 40, 620, 0.78);
      fx.addRing(pt.x, pt.y, '#F4DDA7', 10, 44, 3, 40, 640);
    }
    fx.spawnSprites(fxCenter.x, fxCenter.y, 18, ['#A4D0C1', '#F4DDA7', '#C084FC', '#6EE7B7'], {
      kind: 'shard',
      speedMin: 35,
      speedMax: 120,
      upDraft: 28,
      spread: areaR * 0.45,
      sizeMin: 12,
      sizeMax: 20,
    });
  },

  // 5. บุปผาการุณย์: สวนดอกไม้หลากสี (ซากุระชมพู, วิสทีเรียม่วง, ทอง, พีช, มินต์) + ผีเสื้อภูตพรายโบยบิน
  blossom_of_benevolence(fx, { fxCenter, areaR, ts }) {
    fx.setDuration(1800);
    const springPalette = ['#F472B6', '#F4DDA7', '#A4D0C1', '#C084FC', '#FB923C', '#6EE7B7'];

    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#F472B6', 44, areaR * 1.95, 0, 860, 0.56);
    fx.addRing(fxCenter.x, fxCenter.y, '#F472B6', 16, areaR, 3.8, 0, 960);
    fx.addRing(fxCenter.x, fxCenter.y, '#F4DDA7', 12, areaR * 0.88, 2.6, 140, 920, [10, 6]);

    // ดอกไม้หลักกลางวง
    fx.addBloom(createOrganicFlowerNode(fxCenter.x, fxCenter.y, '#F472B6', '#FFFBEB', 1.7, 5), 0, 1.18, 30);

    // ดอกไม้ 9 ดอกหลากเฉดบานทั่ววง
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2 + rand(-0.2, 0.2);
      const dist = rand(ts * 0.52, areaR * 0.88);
      const fl = createOrganicFlowerNode(
        fxCenter.x + Math.cos(ang) * dist,
        fxCenter.y + Math.sin(ang) * dist,
        springPalette[i % springPalette.length],
        '#FFFBEB',
        rand(0.95, 1.45),
        i % 2 === 0 ? 5 : 6
      );
      fx.addBloom(fl, 50 + i * 45, 1.16, rand(-55, 55));
    }

    // ผีเสื้อภูตพราย 6 ตัวขยับปีกบินวนขึ้นฟ้า
    const butterflies = [];
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const startR = rand(18, areaR * 0.55);
      const bf = fx.addNode(
        createButterflyNode(springPalette[i % springPalette.length], '#FFFBEB', rand(0.9, 1.25))
      );
      bf.opacity(0);
      butterflies.push({
        node: bf,
        ang0: ang,
        r0: startR,
        speed: rand(1.3, 2.2) * (i % 2 === 0 ? 1 : -1),
        climb: rand(42, 78),
        phase: rand(0, Math.PI * 2),
        delay: 70 + i * 55,
      });
    }

    fx.addUpdater((mt) => {
      for (const b of butterflies) {
        const lt = mt - b.delay;
        if (lt < 0 || lt > 1450) {
          b.node.opacity(0);
          continue;
        }
        const p = lt / 1450;
        const sec = lt / 1000;
        const a = b.ang0 + sec * b.speed;
        const r = b.r0 + p * (areaR * 0.42);
        b.node.position({
          x: fxCenter.x + Math.cos(a) * r,
          y: fxCenter.y + Math.sin(a) * r * 0.85 - p * b.climb,
        });
        b.node.rotation((a * 180) / Math.PI + 90);
        // ปีกขยับพะเยิบพะยาบ
        const flap = 0.38 + Math.abs(Math.sin(lt * 0.024 + b.phase)) * 0.72;
        b.node.scaleX(flap);
        b.node.opacity(p < 0.16 ? p / 0.16 : Math.pow(1 - (p - 0.16) / 0.84, 1.3));
      }
    });

    fx.spawnSprites(fxCenter.x, fxCenter.y, 34, springPalette, {
      kind: 'petal',
      speedMin: 35,
      speedMax: 150,
      upDraft: 48,
      spread: areaR * 0.45,
      sizeMin: 16,
      sizeMax: 28,
    });
    fx.spawnSprites(fxCenter.x, fxCenter.y, 18, ['#F4DDA7', '#F472B6', '#6EE7B7'], {
      kind: 'bokeh',
      speedMin: 15,
      speedMax: 58,
      upDraft: 72,
      spread: areaR * 0.65,
      sizeMin: 14,
      sizeMax: 26,
    });
  },

  // 6. ★ มหาพฤกษาพิพากษา (Burst โทนม่วงเวทมนตร์): วงเวทพฤกษาม่วงเข้ม-ลาเวนเดอร์-ชมพูเวท + รากไม้ม่วง 10 สาย + บัวอเมทิสต์ยักษ์ + ผีเสื้อและหิ่งห้อยม่วงทอง
  wrath_of_the_ancient_tree(fx, { fxCenter, areaR }) {
    fx.setDuration(1950);
    const purpleArcanePalette = ['#A855F7', '#C084FC', '#E879F9', '#979ABA', '#F4DDA7'];

    // หมอกเวทมนตร์สีม่วงลึกลับปูพื้น
    fx.spawnSprites(fxCenter.x, fxCenter.y, 14, ['#3B0764', '#581C87', '#6B21A8'], {
      kind: 'smoke',
      speedMin: 16,
      speedMax: 68,
      spread: areaR * 0.65,
      sizeMin: 72,
      sizeMax: 126,
      lifeMin: 1100,
      lifeMax: 1850,
    });

    // วงเวทมันดาลาพฤกษาม่วง-ทอง 8 แฉก + วงเวทชั้นใน 12 แฉกหมุนสวนทาง
    fx.addArcaneCircle(fxCenter.x, fxCenter.y, areaR * 0.98, '#C084FC', '#F4DDA7', 8, 22, -34, 1820);
    fx.addArcaneCircle(fxCenter.x, fxCenter.y, areaR * 0.64, '#E879F9', '#979ABA', 6, -38, 52, 1750);

    // รากพฤกษาเวทสีม่วงเรืองแสง 10 สายพุ่งแผ่ออกทั่วพื้นที่ 5×5
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + rand(-0.1, 0.1);
      const endPt = {
        x: fxCenter.x + Math.cos(ang) * areaR * 0.98,
        y: fxCenter.y + Math.sin(ang) * areaR * 0.98,
      };
      const rootLine = fx.addNode(
        new Konva.Line({
          points: buildJaggedPoints(fxCenter, endPt, 7, 16),
          tension: 0.45,
          stroke: i % 3 === 0 ? '#E879F9' : i % 2 === 0 ? '#A855F7' : '#979ABA',
          strokeWidth: i % 2 === 0 ? 6 : 4,
          dash: [320, 320],
          dashOffset: 320,
          lineCap: 'round',
          globalCompositeOperation: 'lighter',
        })
      );
      fx.addUpdater((mt) => {
        const gp = easeOutCubic(Math.min(1, mt / 480));
        rootLine.dashOffset(320 * (1 - gp));
        rootLine.opacity(mt < 1300 ? 0.92 : Math.max(0, 0.92 * (1 - (mt - 1300) / 550)));
      });
    }

    // ดอกบัวอเมทิสต์ยักษ์ 8 กลีบซ้อน 2 ชั้นกลางวง
    fx.addBloom(createOrganicFlowerNode(fxCenter.x, fxCenter.y, '#A855F7', '#F4DDA7', 2.6, 8), 20, 1.24, -22, 1550);
    fx.addBloom(createOrganicFlowerNode(fxCenter.x, fxCenter.y, '#E879F9', '#FFFFFF', 1.65, 8), 70, 1.18, 34, 1500);

    // ดอกวิสทีเรียสีม่วง-ลาเวนเดอร์-ชมพูเวท 8 ดอกบานล้อมรอบ
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const fl = createOrganicFlowerNode(
        fxCenter.x + Math.cos(ang) * areaR * 0.8,
        fxCenter.y + Math.sin(ang) * areaR * 0.8,
        purpleArcanePalette[i % purpleArcanePalette.length],
        '#F4DDA7',
        1.3,
        6
      );
      fx.addBloom(fl, 90 + i * 48, 1.16, 46, 1450);
    }

    // เสาแสงเวทสีม่วงส่องลงกลางมหาพฤกษา
    fx.addPillar(fxCenter.x, fxCenter.y + 24, '#C084FC', 76, 265, 0, 1080, true);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#E879F9', 56, areaR * 2.35, 0, 920, 0.82);
    fx.addRing(fxCenter.x, fxCenter.y, '#C084FC', 20, areaR * 1.1, 6.5, 0, 1080);
    fx.addRing(fxCenter.x, fxCenter.y, '#F4DDA7', 16, areaR * 1.18, 3.5, 160, 1040, [14, 8]);

    fx.spawnSprites(fxCenter.x, fxCenter.y, 44, ['#A855F7', '#C084FC', '#E879F9', '#979ABA', '#F4DDA7'], {
      kind: 'petal',
      speedMin: 55,
      speedMax: 225,
      upDraft: 42,
      spread: areaR * 0.38,
      sizeMin: 18,
      sizeMax: 32,
    });
    fx.spawnSprites(fxCenter.x, fxCenter.y, 26, ['#E879F9', '#C084FC', '#F4DDA7', '#A4D0C1'], {
      kind: 'star',
      speedMin: 24,
      speedMax: 110,
      upDraft: 86,
      spread: areaR * 0.72,
      sizeMin: 14,
      sizeMax: 28,
    });
  },
};