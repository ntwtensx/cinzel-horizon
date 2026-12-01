import Konva from 'konva';
import {
  buildSineWavePoints,
  buildSpiralPoints,
  createButterflyNode,
  createOrganicFlowerNode,
  createTaperedCutNode,
  drawThornyVine,
  easeOutCubic,
  easeOutExpo,
  getGlowSprite,
  getPetalSprite,
  getStarSprite,
  rand,
  rgba,
  sampleFlowingVinePoints,
} from './vfxPrimitives.js';

export const NADIA_VFX_HANDLERS = {
  // 1. แส้หนามพฤกษา: เถาวัลย์โค้งพริ้วติดหนามกุหลาบแหลมจริง ฟาดสะบัด -> รัด -> กระชากตึงดึงกลับ!
  thorn_whip(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1420);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;

    const whipState = { t: 0 };
    const whipShape = fx.addNode(
      new Konva.Shape({
        globalCompositeOperation: 'lighter',
        sceneFunc(ctx) {
          const mt = whipState.t;
          if (mt > 960) return;

          let progress = 1;
          let bend = 0;
          let waveAmp = 0;
          let phase = mt * 0.025;
          let alpha = 1;
          let endPt = p2;

          if (mt < 190) {
            // เฟส 1: สะบัดแส้พุ่งโค้งพริ้วเข้าใส่ศัตรู
            const p = easeOutExpo(mt / 190);
            progress = p;
            bend = Math.min(72, len * 0.42) * Math.sin(p * Math.PI * 0.85);
            waveAmp = 14 * (1 - p * 0.3);
          } else if (mt < 360) {
            // เฟส 2: รัดเกาะเป้าหมายแล้วเริ่มดึงตึง
            const p = (mt - 190) / 170;
            bend = Math.min(36, len * 0.22) * (1 - p);
            waveAmp = 9 * (1 - p * 0.6);
          } else if (mt < 620) {
            // เฟส 3: กระชากตึงดึงกลับ! (สายตึงสั่นสะเทือน + ปลายแส้กระตุกเข้าหาตัวผู้ร่าย)
            const p = (mt - 360) / 260;
            const yankBack = Math.sin(p * Math.PI) * Math.min(34, len * 0.34);
            endPt = { x: p2.x - ux * yankBack, y: p2.y - uy * yankBack };
            bend = Math.sin(mt * 0.09) * 8 * (1 - p);
            waveAmp = Math.sin(mt * 0.12) * 5 * (1 - p);
          } else {
            // เฟส 4: คลายตัวสลายเป็นละอองกลีบดอกไม้
            const p = (mt - 620) / 340;
            bend = -14 * p;
            waveAmp = 6 * p;
            alpha = Math.max(0, 1 - p);
          }

          const mainPts = sampleFlowingVinePoints(p1, endPt, {
            bend,
            waveAmp,
            waveCycles: 1.8,
            phase,
            steps: 24,
            progress,
          });
          drawThornyVine(ctx, mainPts, {
            width: 6.4,
            vineHex: '#34D399',
            glowHex: '#A4D0C1',
            thornHex: '#F472B6',
            coreHex: '#F4DDA7',
            thornEvery: 3,
            thornLen: 12,
            alpha,
            leafTips: true,
          });

          // เถาวัลย์รองเส้นบางพันเกลียวคู่เสริมความพริ้ว
          const subPts = sampleFlowingVinePoints(p1, endPt, {
            bend: -bend * 0.45,
            waveAmp: waveAmp * 1.15,
            waveCycles: 2.4,
            phase: phase + Math.PI,
            steps: 22,
            progress,
          });
          drawThornyVine(ctx, subPts, {
            width: 3.2,
            vineHex: '#A4D0C1',
            glowHex: '#34D399',
            thornHex: '#F4DDA7',
            coreHex: '#FFFFFF',
            thornEvery: 4,
            thornLen: 8,
            alpha: alpha * 0.85,
            leafTips: false,
          });
        },
      })
    );

    // วงรัดหนามรอบตัวศัตรูที่หดกระชากตอนจังหวะดึง
    const gripCoil = new Konva.Group({ x: p2.x, y: p2.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    gripCoil.add(
      new Konva.Line({
        points: buildSpiralPoints(0, 0, 12, 34, 2.0, 0, 26),
        tension: 0.45,
        stroke: '#34D399',
        strokeWidth: 4.5,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      }),
      new Konva.Line({
        points: buildSpiralPoints(0, 0, 10, 30, 1.8, Math.PI, 24),
        tension: 0.45,
        stroke: '#F472B6',
        strokeWidth: 2.4,
        dash: [6, 6],
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      })
    );
    fx.addNode(gripCoil);

    fx.addUpdater((mt) => {
      whipState.t = mt;
      whipShape.getLayer()?.batchDraw();

      // จังหวะวงรัดหดแน่นแล้วกระชากกลับ
      if (mt >= 160 && mt < 760) {
        const lt = mt - 160;
        const p = lt / 600;
        const yankScale = lt < 200 ? 0.5 + easeOutExpo(lt / 200) * 0.72 : 1.22 - ((lt - 200) / 400) * 0.55;
        const pullShift = lt >= 200 ? Math.min(26, ((lt - 200) / 240) * 26) : 0;
        gripCoil.position({ x: p2.x - ux * pullShift, y: p2.y - uy * pullShift });
        gripCoil.scale({ x: yankScale, y: yankScale });
        gripCoil.rotation((lt / 1000) * 140);
        gripCoil.opacity(p < 0.7 ? 0.92 : Math.max(0, (1 - (p - 0.7) / 0.3) * 0.92));
      } else {
        gripCoil.opacity(0);
      }
    });

    fx.addGlowBurst(p2.x, p2.y, '#34D399', 20, 118, 165, 480, 0.9);
    fx.addRing(p2.x, p2.y, '#F472B6', 48, 8, 3.8, 340, 420); // วงหดสื่อแรงกระชาก
    fx.addRing(p2.x, p2.y, '#34D399', 14, 56, 3, 175, 460);
    fx.spawnSprites(p2.x, p2.y, 22, ['#34D399', '#F472B6', '#F4DDA7', '#A4D0C1'], {
      kind: 'petal',
      speedMin: 55,
      speedMax: 185,
      upDraft: 32,
      delayBase: 175,
      sizeMin: 16,
      sizeMax: 26,
    });
    fx.spawnSprites(p2.x, p2.y, 14, ['#F472B6', '#F4DDA7', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 80,
      speedMax: 210,
      delayBase: 350,
    });
  },

  // 2. พิโรธแห่งพงไพร: ลำแสงเวทพฤกษา 4 ชั้นสุดอลังการ (มรกต + เกลียวคู่ลาเวนเดอร์/ทอง + กลีบและดาวไหลตามแนว + ระเบิดบุปผา)
  natures_wrath(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1520);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;

    // วงแหวนยิงต้นทาง (Muzzle Flash)
    fx.addGlowBurst(p1.x, p1.y, '#A4D0C1', 20, 110, 0, 460, 0.88);
    fx.addRing(p1.x, p1.y, '#F4DDA7', 12, 48, 3.2, 0, 420);

    // ลำแสงเวท 4 ชั้นยืดพุ่งจาก p1 -> p2 อย่างฉับไวแล้วสั่นเรืองแสงก่อนสลาย
    const beamOuter = fx.addNode(
      new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        stroke: '#34D399',
        strokeWidth: 28,
        lineCap: 'round',
        opacity: 0,
        globalCompositeOperation: 'lighter',
      })
    );
    const beamMid = fx.addNode(
      new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        stroke: '#A4D0C1',
        strokeWidth: 14,
        lineCap: 'round',
        opacity: 0,
        globalCompositeOperation: 'lighter',
      })
    );
    const beamCore = fx.addNode(
      new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        stroke: '#FFFBEB',
        strokeWidth: 5,
        lineCap: 'round',
        opacity: 0,
        globalCompositeOperation: 'lighter',
      })
    );
    const helixLav = fx.addNode(
      new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        stroke: '#C084FC',
        strokeWidth: 5.8,
        lineCap: 'round',
        opacity: 0,
        globalCompositeOperation: 'lighter',
      })
    );
    const helixGold = fx.addNode(
      new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        stroke: '#F4DDA7',
        strokeWidth: 4.2,
        lineCap: 'round',
        opacity: 0,
        globalCompositeOperation: 'lighter',
      })
    );

    // กลีบดอกไม้และดาวแสง 10 ดวงไหลเร่งความเร็วไปตามลำแสง
    const streamNodes = [];
    const streamColors = ['#A4D0C1', '#C084FC', '#F4DDA7', '#34D399', '#E879F9'];
    for (let i = 0; i < 10; i++) {
      const hex = streamColors[i % streamColors.length];
      const isPetal = i % 2 === 0;
      const sprite = isPetal ? getPetalSprite(hex, '#FFFBEB') : getStarSprite(hex);
      if (!sprite) continue;
      const sz = rand(14, 24);
      const node = fx.addNode(
        new Konva.Image({
          image: sprite,
          x: p1.x,
          y: p1.y,
          width: isPetal ? sz * 1.25 : sz,
          height: isPetal ? sz * 0.72 : sz,
          offsetX: (isPetal ? sz * 1.25 : sz) / 2,
          offsetY: (isPetal ? sz * 0.72 : sz) / 2,
          opacity: 0,
          globalCompositeOperation: 'lighter',
        })
      );
      streamNodes.push({
        node,
        delay: i * 32,
        dur: rand(260, 420),
        swirlAmp: rand(10, 22),
        swirlPhase: rand(0, Math.PI * 2),
      });
    }

    const nx = -dy / len;
    const ny = dx / len;

    fx.addUpdater((mt) => {
      // ความยาวลำแสงพุ่งถึงเป้าใน 195ms
      const reach = easeOutExpo(Math.min(1, mt / 195));
      const tip = { x: p1.x + dx * reach, y: p1.y + dy * reach };

      const fade = mt < 420 ? 1 : Math.max(0, 1 - (mt - 420) / 480);
      const pulse = 1 + Math.sin(mt * 0.045) * 0.16;

      beamOuter.points([p1.x, p1.y, tip.x, tip.y]);
      beamMid.points([p1.x, p1.y, tip.x, tip.y]);
      beamCore.points([p1.x, p1.y, tip.x, tip.y]);

      beamOuter.strokeWidth(28 * pulse * (0.45 + fade * 0.55));
      beamMid.strokeWidth(14 * pulse * (0.45 + fade * 0.55));
      beamCore.strokeWidth(5.2 * fade);

      beamOuter.opacity(fade * 0.55);
      beamMid.opacity(fade * 0.92);
      beamCore.opacity(fade);

      const cycles = Math.max(2.4, len / 78);
      const amp = 17 * (0.55 + fade * 0.45);
      const phase = -mt * 0.036;
      helixLav.points(buildSineWavePoints(p1, tip, cycles, amp, phase, 30));
      helixGold.points(buildSineWavePoints(p1, tip, cycles, amp * 0.85, phase + Math.PI, 30));
      helixLav.opacity(fade * 0.92);
      helixGold.opacity(fade * 0.9);

      for (const st of streamNodes) {
        const lt = mt - st.delay;
        if (lt < 0 || lt > st.dur) {
          st.node.opacity(0);
          continue;
        }
        const sp = lt / st.dur;
        const off = Math.sin(sp * Math.PI * 3 + st.swirlPhase) * st.swirlAmp * Math.sin(sp * Math.PI);
        st.node.position({
          x: p1.x + dx * sp + nx * off,
          y: p1.y + dy * sp + ny * off,
        });
        st.node.rotation(deg + sp * 260);
        st.node.opacity(Math.sin(sp * Math.PI) * 0.95);
      }
    });

    // หัวหอกแสงพุ่งนำหน้าลำแสง
    const lance = new Konva.Group({ x: p1.x, y: p1.y, rotation: deg });
    lance.add(
      createTaperedCutNode(78, 15, '#34D399', '#FFFBEB'),
      createTaperedCutNode(52, 9, '#C084FC', '#FFFFFF')
    );
    fx.addProjectile(lance, p1, p2, 195);

    // ระเบิดบุปผา-มรกต-ลาเวนเดอร์ตรงจุดปะทะ
    fx.addGlowBurst(p2.x, p2.y, '#FFFFFF', 32, 178, 185, 580, 0.95);
    fx.addGlowBurst(p2.x, p2.y, '#C084FC', 28, 154, 210, 640, 0.85);
    fx.addRing(p2.x, p2.y, '#34D399', 12, 82, 5, 185, 680);
    fx.addRing(p2.x, p2.y, '#C084FC', 10, 68, 3.6, 230, 640);
    fx.addRing(p2.x, p2.y, '#F4DDA7', 8, 56, 2.5, 280, 580, [8, 6]);

    fx.addBloom(createOrganicFlowerNode(p2.x, p2.y, '#34D399', '#FFFBEB', 1.4, 6), 185, 1.24, 78);
    fx.addBloom(createOrganicFlowerNode(p2.x, p2.y, '#C084FC', '#F4DDA7', 1.0, 6), 220, 1.18, -92);

    fx.spawnSprites(p2.x, p2.y, 30, ['#34D399', '#A4D0C1', '#C084FC', '#F4DDA7', '#E879F9'], {
      kind: 'petal',
      delayBase: 185,
      speedMin: 75,
      speedMax: 235,
      sizeMin: 16,
      sizeMax: 28,
    });
    fx.spawnSprites(p2.x, p2.y, 18, ['#F4DDA7', '#A4D0C1', '#E879F9', '#FFFFFF'], {
      kind: 'star',
      delayBase: 185,
      speedMin: 60,
      speedMax: 210,
      sizeMin: 14,
      sizeMax: 26,
    });
  },

  // 3. เถาวัลย์พันธนาการ: เถาวัลย์โค้งพริ้วติดหนามจริง 8 สายเลื้อยแผ่ 3×3 + กรงหนามรัดกระชากศัตรู
  vine_ensnarement(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1720);
    fx.addCharacterSigil('nadia', fxCenter.x, fxCenter.y, areaR * 0.94, '#34D399', '#C084FC', 26, -38, 1580);
    fx.addRing(fxCenter.x, fxCenter.y, '#34D399', 14, areaR, 4, 0, 880, [10, 6]);
    fx.spawnSprites(fxCenter.x, fxCenter.y, 10, ['#2E1F47', '#1B3B34'], {
      kind: 'smoke',
      speedMin: 12,
      speedMax: 44,
      spread: areaR * 0.55,
      sizeMin: 50,
      sizeMax: 88,
    });

    // สเปกเถาวัลย์พริ้ว 8 สายเลื้อยออกจากจุดศูนย์กลางพร้อมหนามจริง
    const rootConfigs = Array.from({ length: 8 }).map((_, i) => {
      const ang = (i / 8) * Math.PI * 2 + rand(-0.14, 0.14);
      return {
        endPt: {
          x: fxCenter.x + Math.cos(ang) * areaR * 0.96,
          y: fxCenter.y + Math.sin(ang) * areaR * 0.96,
        },
        bend: (i % 2 === 0 ? 1 : -1) * rand(18, 34),
        waveAmp: rand(8, 15),
        phase: rand(0, Math.PI * 2),
        vineHex: i % 2 === 0 ? '#34D399' : '#A4D0C1',
        thornHex: i % 2 === 0 ? '#C084FC' : '#F472B6',
      };
    });

    const vineState = { t: 0 };
    const vineWeb = fx.addNode(
      new Konva.Shape({
        globalCompositeOperation: 'lighter',
        sceneFunc(ctx) {
          const mt = vineState.t;
          if (mt > 1580) return;
          const growP = easeOutCubic(Math.min(1, mt / 380));
          // จังหวะกระชากตึงที่ 420-620ms
          const yank = mt >= 420 && mt < 680 ? Math.sin(((mt - 420) / 260) * Math.PI) : 0;
          const alpha = mt < 1120 ? 0.94 : Math.max(0, 0.94 * (1 - (mt - 1120) / 460));

          for (const rc of rootConfigs) {
            const pts = sampleFlowingVinePoints(fxCenter, rc.endPt, {
              bend: rc.bend * (1 - yank * 0.45),
              waveAmp: rc.waveAmp * (1 - yank * 0.4) + yank * 4,
              waveCycles: 1.6,
              phase: rc.phase + mt * 0.008,
              steps: 18,
              progress: growP,
            });
            drawThornyVine(ctx, pts, {
              width: 5.2,
              vineHex: rc.vineHex,
              glowHex: '#A4D0C1',
              thornHex: rc.thornHex,
              coreHex: '#F4DDA7',
              thornEvery: 3,
              thornLen: 10,
              alpha,
              leafTips: true,
            });
          }
        },
      })
    );

    // กรงเกลียวเถาวัลย์รัดกระชากแน่นรอบศัตรูแต่ละตัว
    const targetCoils = hitPoints.map((pt, idx) => {
      const coil = new Konva.Group({ x: pt.x, y: pt.y, scaleX: 1.45, scaleY: 1.45, opacity: 0 });
      [0, Math.PI].forEach((off, k) => {
        coil.add(
          new Konva.Line({
            points: buildSpiralPoints(0, 0, 10, 38, 2.4, off, 32),
            tension: 0.48,
            stroke: k === 0 ? '#34D399' : '#C084FC',
            strokeWidth: k === 0 ? 5.6 : 3.6,
            lineCap: 'round',
            globalCompositeOperation: 'lighter',
          })
        );
      });
      fx.addNode(coil);
      fx.addBloom(createOrganicFlowerNode(pt.x, pt.y - 12, '#C084FC', '#F4DDA7', 1.0, 5), 110 + idx * 65, 1.12, 52);
      fx.spawnSprites(pt.x, pt.y, 16, ['#34D399', '#C084FC', '#979ABA', '#F4DDA7'], {
        kind: 'petal',
        delayBase: 90,
        sizeMin: 15,
        sizeMax: 24,
      });
      return { node: coil, delay: 90 + idx * 50 };
    });

    fx.addUpdater((mt) => {
      vineState.t = mt;
      vineWeb.getLayer()?.batchDraw();

      for (const tc of targetCoils) {
        const lt = mt - tc.delay;
        if (lt < 0 || lt > 1450) {
          tc.node.opacity(0);
          continue;
        }
        // ขยายโอบแล้วหดกระชากรัดแน่น (1.42 -> 0.88)
        let sc = 1;
        if (lt < 240) {
          sc = 1.42 - easeOutExpo(lt / 240) * 0.56;
        } else if (lt < 440) {
          sc = 0.86 + Math.sin(((lt - 240) / 200) * Math.PI) * 0.1;
        } else {
          sc = 0.92;
        }
        tc.node.scale({ x: sc, y: sc });
        tc.node.rotation((lt / 1000) * 96);
        const p = lt / 1450;
        tc.node.opacity(p < 0.7 ? 0.94 : Math.max(0, (1 - (p - 0.7) / 0.3) * 0.94));
      }
    });
  },

  // 4. ปราการพฤกษา: วงแหวนพฤกษาเฉพาะตัว + โดมกลีบบัว 3 สีหมุนปกป้องรอบตัว
  sylvan_shield(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1560);
    fx.addCharacterSigil('nadia', fxCenter.x, fxCenter.y, areaR * 0.92, '#A4D0C1', '#F4DDA7', 34, -48, 1450);

    const prismDome = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    prismDome.add(
      new Konva.Circle({
        radius: areaR * 0.88,
        fillRadialGradientStartPoint: { x: 0, y: 0 },
        fillRadialGradientStartRadius: 8,
        fillRadialGradientEndPoint: { x: 0, y: 0 },
        fillRadialGradientEndRadius: areaR * 0.88,
        fillRadialGradientColorStops: [
          0,
          rgba('#A4D0C1', 0.04),
          0.65,
          rgba('#979ABA', 0.16),
          1,
          rgba('#F4DDA7', 0.38),
        ],
        stroke: '#A4D0C1',
        strokeWidth: 2.8,
        globalCompositeOperation: 'lighter',
      })
    );
    fx.addSpinner(prismDome, 30, 1, 1420);

    fx.addBloom(createOrganicFlowerNode(fxCenter.x, fxCenter.y, '#A4D0C1', '#F4DDA7', 1.95, 6), 0, 1.16, 52);
    fx.addBloom(createOrganicFlowerNode(fxCenter.x, fxCenter.y, '#C084FC', '#FFFFFF', 1.28, 6), 80, 1.12, -68);

    for (const pt of hitPoints) {
      fx.addGlowBurst(pt.x, pt.y, '#A4D0C1', 22, 98, 40, 620, 0.78);
      fx.addRing(pt.x, pt.y, '#F4DDA7', 10, 46, 3, 40, 640);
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

  // 5. บุปผาการุณย์: สวนดอกไม้หลากสี + วงพฤกษา + ผีเสื้อภูตพราย 6 ตัวโบยบิน
  blossom_of_benevolence(fx, { fxCenter, areaR, ts }) {
    fx.setDuration(1820);
    const springPalette = ['#F472B6', '#F4DDA7', '#A4D0C1', '#C084FC', '#FB923C', '#6EE7B7'];

    fx.addCharacterSigil('nadia', fxCenter.x, fxCenter.y, areaR * 0.9, '#F472B6', '#F4DDA7', 22, -32, 1680);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#F472B6', 44, areaR * 1.95, 0, 860, 0.56);
    fx.addRing(fxCenter.x, fxCenter.y, '#F472B6', 16, areaR, 3.8, 0, 960);
    fx.addRing(fxCenter.x, fxCenter.y, '#F4DDA7', 12, areaR * 0.88, 2.6, 140, 920, [10, 6]);

    fx.addBloom(createOrganicFlowerNode(fxCenter.x, fxCenter.y, '#F472B6', '#FFFBEB', 1.72, 5), 0, 1.18, 30);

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

  // 6. ★ มหาพฤกษาพิพากษา (Burst โทนม่วงเวทมนตร์): วงพฤกษาม่วง-ทอง + เถาวัลย์หนามม่วง 10 สายเลื้อยแผ่กระชาก + บัวอเมทิสต์ยักษ์
  wrath_of_the_ancient_tree(fx, { fxCenter, areaR }) {
    fx.setDuration(2000);
    const purpleArcanePalette = ['#A855F7', '#C084FC', '#E879F9', '#979ABA', '#F4DDA7'];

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

    fx.addCharacterSigil('nadia', fxCenter.x, fxCenter.y, areaR * 0.98, '#C084FC', '#F4DDA7', 22, -34, 1860);
    fx.addCharacterSigil('nadia', fxCenter.x, fxCenter.y, areaR * 0.62, '#E879F9', '#979ABA', -36, 52, 1780);

    // เถาวัลย์หนามเวทมนตร์สีม่วง 10 สายเลื้อยพริ้วแผ่เต็มพื้นที่ 5×5
    const burstRoots = Array.from({ length: 10 }).map((_, i) => {
      const ang = (i / 10) * Math.PI * 2 + rand(-0.1, 0.1);
      return {
        endPt: {
          x: fxCenter.x + Math.cos(ang) * areaR * 0.99,
          y: fxCenter.y + Math.sin(ang) * areaR * 0.99,
        },
        bend: (i % 2 === 0 ? 1 : -1) * rand(20, 38),
        waveAmp: rand(10, 18),
        phase: rand(0, Math.PI * 2),
        vineHex: i % 3 === 0 ? '#E879F9' : i % 2 === 0 ? '#A855F7' : '#979ABA',
        thornHex: i % 2 === 0 ? '#F4DDA7' : '#F472B6',
      };
    });

    const rootState = { t: 0 };
    const rootShape = fx.addNode(
      new Konva.Shape({
        globalCompositeOperation: 'lighter',
        sceneFunc(ctx) {
          const mt = rootState.t;
          if (mt > 1860) return;
          const growP = easeOutCubic(Math.min(1, mt / 460));
          const yank = mt >= 520 && mt < 780 ? Math.sin(((mt - 520) / 260) * Math.PI) : 0;
          const alpha = mt < 1340 ? 0.94 : Math.max(0, 0.94 * (1 - (mt - 1340) / 520));

          for (const br of burstRoots) {
            const pts = sampleFlowingVinePoints(fxCenter, br.endPt, {
              bend: br.bend * (1 - yank * 0.45),
              waveAmp: br.waveAmp * (1 - yank * 0.35),
              waveCycles: 2.0,
              phase: br.phase + mt * 0.008,
              steps: 20,
              progress: growP,
            });
            drawThornyVine(ctx, pts, {
              width: 5.8,
              vineHex: br.vineHex,
              glowHex: '#C084FC',
              thornHex: br.thornHex,
              coreHex: '#FFFBEB',
              thornEvery: 3,
              thornLen: 11,
              alpha,
              leafTips: true,
            });
          }
        },
      })
    );

    fx.addUpdater((mt) => {
      rootState.t = mt;
      rootShape.getLayer()?.batchDraw();
    });

    fx.addBloom(createOrganicFlowerNode(fxCenter.x, fxCenter.y, '#A855F7', '#F4DDA7', 2.65, 8), 20, 1.24, -22, 1600);
    fx.addBloom(createOrganicFlowerNode(fxCenter.x, fxCenter.y, '#E879F9', '#FFFFFF', 1.68, 8), 70, 1.18, 34, 1540);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const fl = createOrganicFlowerNode(
        fxCenter.x + Math.cos(ang) * areaR * 0.8,
        fxCenter.y + Math.sin(ang) * areaR * 0.8,
        purpleArcanePalette[i % purpleArcanePalette.length],
        '#F4DDA7',
        1.32,
        6
      );
      fx.addBloom(fl, 90 + i * 48, 1.16, 46, 1480);
    }

    fx.addPillar(fxCenter.x, fxCenter.y + 24, '#C084FC', 80, 275, 0, 1120, true);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#E879F9', 58, areaR * 2.4, 0, 940, 0.84);
    fx.addRing(fxCenter.x, fxCenter.y, '#C084FC', 20, areaR * 1.12, 6.5, 0, 1100);
    fx.addRing(fxCenter.x, fxCenter.y, '#F4DDA7', 16, areaR * 1.2, 3.5, 160, 1060, [14, 8]);

    fx.spawnSprites(fxCenter.x, fxCenter.y, 44, ['#A855F7', '#C084FC', '#E879F9', '#979ABA', '#F4DDA7'], {
      kind: 'petal',
      speedMin: 55,
      speedMax: 225,
      upDraft: 42,
      spread: areaR * 0.38,
      sizeMin: 18,
      sizeMax: 32,
    });
    fx.spawnSprites(fxCenter.x, fxCenter.y, 28, ['#E879F9', '#C084FC', '#F4DDA7', '#A4D0C1'], {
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