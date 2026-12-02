import { Container, Graphics, Sprite } from 'pixi.js';
import {
  createPixiButterfly,
  createPixiFlower,
  drawStrokePath,
  drawThornyVinePixi,
  easeOutCubic,
  easeOutExpo,
  getGlowTexture,
  getPetalTexture,
  getStarTexture,
  getTaperedCutTexture,
  hexToInt,
  rand,
  sampleFlowingVinePoints,
  sampleSineWavePath,
  sampleSpiralPath,
} from './pixiPrimitives.js';

export const PIXI_NADIA_HANDLERS = {
  // 1. แส้หนามพฤกษา: เถาวัลย์โค้งพริ้วติดหนามแหลมจริง ฟาดสะบัด -> รัด -> กระชากตึงดึงกลับ!
  thorn_whip(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1460);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;

    const whipG = new Graphics();
    whipG.blendMode = 'add';
    fx.addChild(whipG);

    // วงรัดหนามรอบตัวศัตรูที่จะหดกระชากตอนจังหวะดึง
    const gripCoil = new Container();
    gripCoil.position.set(p2.x, p2.y);
    gripCoil.alpha = 0;

    const coilG = new Graphics();
    coilG.blendMode = 'add';
    drawStrokePath(coilG, sampleSpiralPath(0, 0, 12, 34, 2.1, 0, 32), {
      colorHex: '#34D399',
      width: 5,
      alpha: 0.92,
    });
    drawStrokePath(coilG, sampleSpiralPath(0, 0, 10, 30, 1.9, Math.PI, 28), {
      colorHex: '#F472B6',
      width: 2.8,
      alpha: 0.88,
    });
    gripCoil.addChild(coilG);
    fx.addChild(gripCoil);

    fx.addUpdater((mt) => {
      whipG.clear();
      if (mt <= 980) {
        let progress = 1;
        let bend = 0;
        let waveAmp = 0;
        const phase = mt * 0.025;
        let alpha = 1;
        let endPt = p2;

        if (mt < 190) {
          const p = easeOutExpo(mt / 190);
          progress = p;
          bend = Math.min(72, len * 0.42) * Math.sin(p * Math.PI * 0.85);
          waveAmp = 14 * (1 - p * 0.3);
        } else if (mt < 360) {
          const p = (mt - 190) / 170;
          bend = Math.min(36, len * 0.22) * (1 - p);
          waveAmp = 9 * (1 - p * 0.6);
        } else if (mt < 620) {
          // เฟสกระชากตึงดึงกลับ
          const p = (mt - 360) / 260;
          const yankBack = Math.sin(p * Math.PI) * Math.min(34, len * 0.34);
          endPt = { x: p2.x - ux * yankBack, y: p2.y - uy * yankBack };
          bend = Math.sin(mt * 0.09) * 8 * (1 - p);
          waveAmp = Math.sin(mt * 0.12) * 5 * (1 - p);
        } else {
          const p = (mt - 620) / 360;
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
        drawThornyVinePixi(whipG, mainPts, {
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

        const subPts = sampleFlowingVinePoints(p1, endPt, {
          bend: -bend * 0.45,
          waveAmp: waveAmp * 1.15,
          waveCycles: 2.4,
          phase: phase + Math.PI,
          steps: 22,
          progress,
        });
        drawThornyVinePixi(whipG, subPts, {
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
      }

      if (mt >= 160 && mt < 760) {
        const lt = mt - 160;
        const p = lt / 600;
        const yankScale =
          lt < 200 ? 0.5 + easeOutExpo(lt / 200) * 0.72 : 1.22 - ((lt - 200) / 400) * 0.55;
        const pullShift = lt >= 200 ? Math.min(26, ((lt - 200) / 240) * 26) : 0;
        gripCoil.position.set(p2.x - ux * pullShift, p2.y - uy * pullShift);
        gripCoil.scale.set(yankScale);
        gripCoil.rotation = (lt / 1000) * 2.45;
        gripCoil.alpha = p < 0.7 ? 0.92 : Math.max(0, (1 - (p - 0.7) / 0.3) * 0.92);
      } else {
        gripCoil.alpha = 0;
      }
    });

    fx.addGlowBurst(p2.x, p2.y, '#34D399', 22, 128, 165, 480, 0.92);
    fx.addShockwave(p2.x, p2.y, '#34D399', 14, 62, 175, 460, 0.9);
    fx.addShockwave(p2.x, p2.y, '#F472B6', 54, 10, 350, 420, 0.88);
    fx.spawnParticles(p2.x, p2.y, 24, ['#34D399', '#F472B6', '#F4DDA7', '#A4D0C1'], {
      kind: 'petal',
      speedMin: 55,
      speedMax: 195,
      upDraft: 32,
      delayBase: 175,
      sizeMin: 16,
      sizeMax: 28,
    });
    fx.spawnParticles(p2.x, p2.y, 16, ['#F472B6', '#F4DDA7', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 80,
      speedMax: 220,
      delayBase: 350,
    });
  },

  // 2. พิโรธแห่งพงไพร: ลำแสงเวทพฤกษา 4 ชั้น + เกลียวคู่ลาเวนเดอร์/ทอง + กลีบและดาวไหลตามแนว + ระเบิดบุปผา
  natures_wrath(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1560);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    const rad = Math.atan2(dy, dx);
    const nx = -dy / len;
    const ny = dx / len;

    fx.addGlowBurst(p1.x, p1.y, '#A4D0C1', 22, 118, 0, 460, 0.9);
    fx.addShockwave(p1.x, p1.y, '#F4DDA7', 10, 52, 0, 420, 0.86);

    const beamG = new Graphics();
    beamG.blendMode = 'add';
    fx.addChild(beamG);

    // กลีบดอกไม้และดาวแสง 12 ดวงไหลเร่งความเร็วตามแนวลำแสง
    const streamNodes = [];
    const streamColors = ['#A4D0C1', '#C084FC', '#F4DDA7', '#34D399', '#E879F9'];
    for (let i = 0; i < 12; i++) {
      const hex = streamColors[i % streamColors.length];
      const isPetal = i % 2 === 0;
      const sz = rand(15, 25);
      const sp = new Sprite(isPetal ? getPetalTexture(hex, '#FFFBEB') : getStarTexture(hex));
      sp.anchor.set(0.5);
      sp.width = isPetal ? sz * 1.3 : sz;
      sp.height = isPetal ? sz * 0.74 : sz;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      streamNodes.push({
        node: sp,
        delay: i * 28,
        dur: rand(260, 420),
        swirlAmp: rand(10, 22),
        swirlPhase: rand(0, Math.PI * 2),
      });
    }

    // หัวหอกแสงพุ่งนำหน้าลำแสง
    const lance = new Container();
    lance.rotation = rad;
    const l1 = new Sprite(getTaperedCutTexture('#34D399', '#FFFBEB'));
    l1.anchor.set(0.5);
    l1.width = 86;
    l1.height = 30;
    l1.blendMode = 'add';
    const l2 = new Sprite(getTaperedCutTexture('#C084FC', '#FFFFFF'));
    l2.anchor.set(0.5);
    l2.width = 58;
    l2.height = 18;
    l2.blendMode = 'add';
    lance.addChild(l1, l2);
    fx.addProjectile(lance, p1, p2, 195);

    fx.addUpdater((mt) => {
      beamG.clear();
      const reach = easeOutExpo(Math.min(1, mt / 195));
      const tip = { x: p1.x + dx * reach, y: p1.y + dy * reach };
      const fade = mt < 430 ? 1 : Math.max(0, 1 - (mt - 430) / 480);

      if (fade > 0.01) {
        const pulse = 1 + Math.sin(mt * 0.045) * 0.16;
        const wScale = pulse * (0.45 + fade * 0.55);

        // 3 ชั้นลำแสงหลัก
        beamG.moveTo(p1.x, p1.y).lineTo(tip.x, tip.y);
        beamG.stroke({ width: 30 * wScale, color: hexToInt('#34D399'), alpha: fade * 0.45, cap: 'round' });
        beamG.moveTo(p1.x, p1.y).lineTo(tip.x, tip.y);
        beamG.stroke({ width: 15 * wScale, color: hexToInt('#A4D0C1'), alpha: fade * 0.88, cap: 'round' });
        beamG.moveTo(p1.x, p1.y).lineTo(tip.x, tip.y);
        beamG.stroke({ width: 5.5 * fade, color: 0xfffbeb, alpha: fade, cap: 'round' });

        // เกลียวคู่ลาเวนเดอร์ & ทองหมุนไหลตามแนวลำแสง
        const cycles = Math.max(2.4, len / 78);
        const amp = 18 * (0.55 + fade * 0.45);
        const phase = -mt * 0.036;
        drawStrokePath(beamG, sampleSineWavePath(p1, tip, cycles, amp, phase, 30), {
          colorHex: '#C084FC',
          width: 5.8,
          alpha: fade * 0.92,
        });
        drawStrokePath(beamG, sampleSineWavePath(p1, tip, cycles, amp * 0.85, phase + Math.PI, 30), {
          colorHex: '#F4DDA7',
          width: 4.2,
          alpha: fade * 0.9,
        });
      }

      for (const st of streamNodes) {
        const lt = mt - st.delay;
        if (lt < 0 || lt > st.dur) {
          st.node.alpha = 0;
          continue;
        }
        const sp = lt / st.dur;
        const off = Math.sin(sp * Math.PI * 3 + st.swirlPhase) * st.swirlAmp * Math.sin(sp * Math.PI);
        st.node.position.set(p1.x + dx * sp + nx * off, p1.y + dy * sp + ny * off);
        st.node.rotation = rad + sp * 4.5;
        st.node.alpha = Math.sin(sp * Math.PI) * 0.95;
      }
    });

    fx.addGlowBurst(p2.x, p2.y, '#FFFFFF', 34, 190, 185, 580, 0.96);
    fx.addGlowBurst(p2.x, p2.y, '#C084FC', 28, 164, 210, 640, 0.86);
    fx.addShockwave(p2.x, p2.y, '#34D399', 12, 88, 185, 680, 0.95);
    fx.addShockwave(p2.x, p2.y, '#C084FC', 10, 72, 230, 640, 0.9);
    fx.addShockwave(p2.x, p2.y, '#F4DDA7', 8, 58, 280, 580, 0.82);

    fx.addBloom(createPixiFlower(p2.x, p2.y, '#34D399', '#FFFBEB', 1.4, 6), 185, 1.24, 1.35);
    fx.addBloom(createPixiFlower(p2.x, p2.y, '#C084FC', '#F4DDA7', 1.02, 6), 220, 1.18, -1.6);

    fx.spawnParticles(p2.x, p2.y, 32, ['#34D399', '#A4D0C1', '#C084FC', '#F4DDA7', '#E879F9'], {
      kind: 'petal',
      delayBase: 185,
      speedMin: 75,
      speedMax: 245,
      sizeMin: 16,
      sizeMax: 28,
    });
    fx.spawnParticles(p2.x, p2.y, 20, ['#F4DDA7', '#A4D0C1', '#E879F9', '#FFFFFF'], {
      kind: 'star',
      delayBase: 185,
      speedMin: 60,
      speedMax: 215,
      sizeMin: 14,
      sizeMax: 26,
    });
  },

  // 3. เถาวัลย์พันธนาการ: เถาวัลย์โค้งพริ้วติดหนามจริง 8 สายเลื้อยแผ่ 3×3 + กรงหนามรัดกระชากศัตรู
  vine_ensnarement(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1740);
    fx.addSigil(
      'nadia',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.95,
      { primaryHex: '#34D399', secondaryHex: '#F4DDA7', tertiaryHex: '#C084FC', outerSpeed: 0.5, midSpeed: -0.75 },
      1600
    );
    fx.addShockwave(fxCenter.x, fxCenter.y, '#34D399', 14, areaR * 1.04, 0, 880, 0.9);
    fx.spawnParticles(fxCenter.x, fxCenter.y, 10, ['#2E1F47', '#1B3B34'], {
      kind: 'smoke',
      speedMin: 12,
      speedMax: 44,
      spread: areaR * 0.55,
      sizeMin: 52,
      sizeMax: 90,
    });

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

    const vineWebG = new Graphics();
    vineWebG.blendMode = 'add';
    fx.addChild(vineWebG);

    const targetCoils = hitPoints.map((pt, idx) => {
      const coil = new Container();
      coil.position.set(pt.x, pt.y);
      coil.alpha = 0;

      const cg = new Graphics();
      cg.blendMode = 'add';
      drawStrokePath(cg, sampleSpiralPath(0, 0, 10, 38, 2.4, 0, 34), {
        colorHex: '#34D399',
        width: 5.4,
        alpha: 0.94,
      });
      drawStrokePath(cg, sampleSpiralPath(0, 0, 10, 36, 2.3, Math.PI, 32), {
        colorHex: '#C084FC',
        width: 3.6,
        alpha: 0.9,
      });
      coil.addChild(cg);
      fx.addChild(coil);

      fx.addBloom(createPixiFlower(pt.x, pt.y - 12, '#C084FC', '#F4DDA7', 1.0, 5), 110 + idx * 65, 1.12, 0.9);
      fx.spawnParticles(pt.x, pt.y, 18, ['#34D399', '#C084FC', '#979ABA', '#F4DDA7'], {
        kind: 'petal',
        delayBase: 90,
        sizeMin: 15,
        sizeMax: 25,
      });
      return { node: coil, delay: 90 + idx * 50 };
    });

    fx.addUpdater((mt) => {
      vineWebG.clear();
      if (mt <= 1580) {
        const growP = easeOutCubic(Math.min(1, mt / 380));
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
          drawThornyVinePixi(vineWebG, pts, {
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
      }

      for (const tc of targetCoils) {
        const lt = mt - tc.delay;
        if (lt < 0 || lt > 1450) {
          tc.node.alpha = 0;
          continue;
        }
        let sc = 1;
        if (lt < 240) {
          sc = 1.42 - easeOutExpo(lt / 240) * 0.56;
        } else if (lt < 440) {
          sc = 0.86 + Math.sin(((lt - 240) / 200) * Math.PI) * 0.1;
        } else {
          sc = 0.92;
        }
        tc.node.scale.set(sc);
        tc.node.rotation = (lt / 1000) * 1.7;
        const p = lt / 1450;
        tc.node.alpha = p < 0.7 ? 0.94 : Math.max(0, (1 - (p - 0.7) / 0.3) * 0.94);
      }
    });
  },

  // 4. ★ PATCH 3.10 UPGRADE: ปราการพฤกษา — โดมเถาวัลย์สานเป็นตาข่ายกลีบบัวโอบล้อมเพื่อนทุกคนในวง 3×3
  sylvan_shield(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1620);

    fx.addSigil(
      'nadia',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.94,
      { primaryHex: '#A4D0C1', secondaryHex: '#F4DDA7', tertiaryHex: '#6EE7B7', outerSpeed: 0.65, midSpeed: -0.9 },
      1500
    );

    // โดมตาข่ายเถาวัลย์สานกับกลีบบัว 6 แฉก
    const meshDome = new Container();
    meshDome.position.set(fxCenter.x, fxCenter.y);

    const domeR = areaR * 0.9;
    const domeGlow = new Sprite(getGlowTexture('#A4D0C1'));
    domeGlow.anchor.set(0.5);
    domeGlow.width = domeR * 2.3;
    domeGlow.height = domeR * 2.3;
    domeGlow.alpha = 0.36;
    domeGlow.blendMode = 'add';
    meshDome.addChild(domeGlow);

    const meshG = new Graphics();
    meshG.blendMode = 'add';
    // ขอบโดมนอก-ใน
    meshG.circle(0, 0, domeR).fill({ color: hexToInt('#34D399'), alpha: 0.1 });
    meshG.circle(0, 0, domeR).stroke({ width: 3.2, color: hexToInt('#A4D0C1'), alpha: 0.92 });
    meshG.circle(0, 0, domeR * 0.74).stroke({ width: 1.6, color: hexToInt('#F4DDA7'), alpha: 0.75 });

    // เส้นโค้งเถาวัลย์สานขัดกันเป็นตาข่ายโดม 6 คู่
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI * 2;
      const a1 = ((i + 2) / 6) * Math.PI * 2;
      const aMid = (a0 + a1) / 2;
      const p0x = Math.cos(a0) * domeR;
      const p0y = Math.sin(a0) * domeR;
      const p1x = Math.cos(a1) * domeR;
      const p1y = Math.sin(a1) * domeR;

      // โค้งเถาวัลย์เชื่อมข้ามเป็นตาข่าย
      meshG
        .moveTo(p0x, p0y)
        .quadraticCurveTo(Math.cos(aMid) * (domeR * 0.25), Math.sin(aMid) * (domeR * 0.25), p1x, p1y);
      meshG.stroke({ width: 2.6, color: i % 2 === 0 ? hexToInt('#6EE7B7') : hexToInt('#F4DDA7'), alpha: 0.84 });

      // ซี่กลีบบัวโค้งประดับขอบโดม
      const b0 = a0 - 0.22;
      const b1 = a0 + 0.22;
      meshG
        .moveTo(Math.cos(b0) * (domeR * 0.74), Math.sin(b0) * (domeR * 0.74))
        .quadraticCurveTo(Math.cos(a0) * (domeR * 1.12), Math.sin(a0) * (domeR * 1.12), Math.cos(b1) * (domeR * 0.74), Math.sin(b1) * (domeR * 0.74));
      meshG.stroke({ width: 2.2, color: hexToInt('#C084FC'), alpha: 0.8 });
    }
    meshDome.addChild(meshG);
    fx.addSpinner(meshDome, 0.55, 1, 1480);

    fx.addShockwave(fxCenter.x, fxCenter.y, '#A4D0C1', 16, domeR * 1.08, 0, 760, 0.92);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#F4DDA7', 12, domeR * 0.92, 110, 700, 0.82);

    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, '#A4D0C1', '#F4DDA7', 1.85, 6), 0, 1.16, 0.85);
    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, '#C084FC', '#FFFFFF', 1.24, 6), 80, 1.12, -1.15);

    // วงเกราะตาข่ายย่อยรอบเพื่อนแต่ละคนในวง
    for (const pt of hitPoints) {
      const allyCage = new Container();
      allyCage.position.set(pt.x, pt.y);
      const ag = new Graphics();
      ag.blendMode = 'add';
      ag.circle(0, 0, 36).stroke({ width: 2.4, color: hexToInt('#6EE7B7'), alpha: 0.88 });
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        ag.moveTo(Math.cos(ang) * 26, Math.sin(ang) * 26).lineTo(Math.cos(ang + 1.05) * 36, Math.sin(ang + 1.05) * 36);
        ag.stroke({ width: 1.6, color: hexToInt('#F4DDA7'), alpha: 0.8 });
      }
      allyCage.addChild(ag);
      fx.addSpinner(allyCage, -1.2, 1, 1320);

      fx.addGlowBurst(pt.x, pt.y, '#A4D0C1', 22, 102, 40, 620, 0.8);
      fx.addShockwave(pt.x, pt.y, '#F4DDA7', 10, 48, 40, 640, 0.86);
    }

    fx.spawnParticles(fxCenter.x, fxCenter.y, 22, ['#A4D0C1', '#F4DDA7', '#C084FC', '#6EE7B7'], {
      kind: 'shard',
      speedMin: 35,
      speedMax: 130,
      upDraft: 30,
      spread: areaR * 0.45,
      sizeMin: 12,
      sizeMax: 22,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 16, ['#A4D0C1', '#F4DDA7', '#6EE7B7'], {
      kind: 'petal',
      speedMin: 25,
      speedMax: 95,
      upDraft: 45,
      spread: areaR * 0.5,
      sizeMin: 14,
      sizeMax: 24,
    });
  },

  // 5. บุปผาการุณย์: สวนดอกไม้หลากสี + วงพฤกษา + ผีเสื้อภูตพราย 6 ตัวกระพือปีกโบยบิน
  blossom_of_benevolence(fx, { fxCenter, areaR, ts }) {
    fx.setDuration(1840);
    const springPalette = ['#F472B6', '#F4DDA7', '#A4D0C1', '#C084FC', '#FB923C', '#6EE7B7'];

    fx.addSigil(
      'nadia',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.92,
      { primaryHex: '#F472B6', secondaryHex: '#F4DDA7', tertiaryHex: '#6EE7B7', outerSpeed: 0.42, midSpeed: -0.6 },
      1700
    );
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#F472B6', 44, areaR * 2.0, 0, 880, 0.6);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#F472B6', 16, areaR * 1.05, 0, 960, 0.92);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#F4DDA7', 12, areaR * 0.9, 140, 920, 0.84);

    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, '#F472B6', '#FFFBEB', 1.72, 5), 0, 1.18, 0.55);

    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2 + rand(-0.2, 0.2);
      const dist = rand(ts * 0.52, areaR * 0.88);
      const fl = createPixiFlower(
        fxCenter.x + Math.cos(ang) * dist,
        fxCenter.y + Math.sin(ang) * dist,
        springPalette[i % springPalette.length],
        '#FFFBEB',
        rand(0.95, 1.45),
        i % 2 === 0 ? 5 : 6
      );
      fx.addBloom(fl, 50 + i * 45, 1.16, rand(-0.95, 0.95));
    }

    const butterflies = [];
    for (let i = 0; i < 6; i++) {
      const scaleBase = rand(0.92, 1.25);
      const bf = fx.addChild(
        createPixiButterfly(springPalette[i % springPalette.length], '#FFFBEB', scaleBase)
      );
      bf.alpha = 0;
      butterflies.push({
        node: bf,
        scaleBase,
        ang0: (i / 6) * Math.PI * 2,
        r0: rand(18, areaR * 0.55),
        speed: rand(1.3, 2.2) * (i % 2 === 0 ? 1 : -1),
        climb: rand(44, 82),
        phase: rand(0, Math.PI * 2),
        delay: 70 + i * 55,
      });
    }

    fx.addUpdater((mt) => {
      for (const b of butterflies) {
        const lt = mt - b.delay;
        if (lt < 0 || lt > 1480) {
          b.node.alpha = 0;
          continue;
        }
        const p = lt / 1480;
        const sec = lt / 1000;
        const a = b.ang0 + sec * b.speed;
        const r = b.r0 + p * (areaR * 0.42);
        b.node.position.set(
          fxCenter.x + Math.cos(a) * r,
          fxCenter.y + Math.sin(a) * r * 0.85 - p * b.climb
        );
        b.node.rotation = a + Math.PI / 2;
        const flap = (0.36 + Math.abs(Math.sin(lt * 0.025 + b.phase)) * 0.74) * b.scaleBase;
        b.node.scale.set(flap, b.scaleBase);
        b.node.alpha = p < 0.16 ? p / 0.16 : Math.pow(1 - (p - 0.16) / 0.84, 1.3);
      }
    });

    fx.spawnParticles(fxCenter.x, fxCenter.y, 38, springPalette, {
      kind: 'petal',
      speedMin: 35,
      speedMax: 155,
      upDraft: 48,
      spread: areaR * 0.45,
      sizeMin: 16,
      sizeMax: 28,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 22, ['#F4DDA7', '#F472B6', '#6EE7B7'], {
      kind: 'glow',
      speedMin: 15,
      speedMax: 58,
      upDraft: 75,
      spread: areaR * 0.65,
      sizeMin: 14,
      sizeMax: 26,
    });
  },

  // 6. ★ PATCH 3.10 UPGRADE: มหาพฤกษาพิพากษา (Burst โทนม่วงเวทมนตร์) — เงากิ่งก้านมหาพฤกษาพุ่งทะยาน + เถาวัลย์หนามม่วง 10 สาย + บัวอเมทิสต์
  wrath_of_the_ancient_tree(fx, { fxCenter, areaR }) {
    fx.setDuration(2120);
    const purpleArcanePalette = ['#A855F7', '#C084FC', '#E879F9', '#979ABA', '#F4DDA7'];

    fx.spawnParticles(fxCenter.x, fxCenter.y, 16, ['#3B0764', '#581C87', '#6B21A8'], {
      kind: 'smoke',
      speedMin: 16,
      speedMax: 68,
      spread: areaR * 0.65,
      sizeMin: 74,
      sizeMax: 132,
      lifeMin: 1150,
      lifeMax: 1950,
    });

    fx.addSigil(
      'nadia',
      fxCenter.x,
      fxCenter.y,
      areaR * 1.0,
      {
        primaryHex: '#C084FC',
        secondaryHex: '#F4DDA7',
        tertiaryHex: '#E879F9',
        intense: true,
        outerSpeed: 0.44,
        midSpeed: -0.68,
      },
      1960
    );
    fx.addSigil(
      'nadia',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.62,
      {
        primaryHex: '#E879F9',
        secondaryHex: '#979ABA',
        tertiaryHex: '#F4DDA7',
        outerSpeed: -0.72,
        midSpeed: 1.05,
      },
      1860
    );

    // เถาวัลย์หนามเวทมนตร์สีม่วง 10 สายเลื้อยแผ่เต็มพื้นที่ 5×5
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

    // สเปกกิ่งก้านมหาพฤกษา 7 กิ่งที่แตกช่อพุ่งขึ้นจากใจกลางวงเวท
    const treeHeight = Math.max(150, areaR * 1.15);
    const branchSpecs = [
      { ctrlX: -36, ctrlY: -treeHeight * 0.58, tipX: -88, tipY: -treeHeight * 0.82, w: 6.5, hex: '#C084FC' },
      { ctrlX: 38, ctrlY: -treeHeight * 0.62, tipX: 90, tipY: -treeHeight * 0.84, w: 6.5, hex: '#C084FC' },
      { ctrlX: -18, ctrlY: -treeHeight * 0.72, tipX: -54, tipY: -treeHeight * 1.04, w: 5.2, hex: '#E879F9' },
      { ctrlX: 20, ctrlY: -treeHeight * 0.74, tipX: 56, tipY: -treeHeight * 1.06, w: 5.2, hex: '#E879F9' },
      { ctrlX: -48, ctrlY: -treeHeight * 0.36, tipX: -108, tipY: -treeHeight * 0.5, w: 4.5, hex: '#A855F7' },
      { ctrlX: 48, ctrlY: -treeHeight * 0.38, tipX: 110, tipY: -treeHeight * 0.52, w: 4.5, hex: '#A855F7' },
      { ctrlX: 0, ctrlY: -treeHeight * 0.8, tipX: 0, tipY: -treeHeight * 1.16, w: 6.0, hex: '#F4DDA7' },
    ];

    // ดอกบัวอเมทิสต์ผลิบานตามปลายกิ่งมหาพฤกษา
    branchSpecs.forEach((b, idx) => {
      const canopyFl = createPixiFlower(
        fxCenter.x + b.tipX,
        fxCenter.y + b.tipY,
        purpleArcanePalette[idx % purpleArcanePalette.length],
        '#F4DDA7',
        idx === 6 ? 1.38 : 1.04,
        6
      );
      fx.addBloom(canopyFl, 280 + idx * 45, 1.15, idx % 2 === 0 ? 0.65 : -0.65, 1460);
    });

    const dynamicG = new Graphics();
    dynamicG.blendMode = 'add';
    fx.addChild(dynamicG);

    fx.addUpdater((mt) => {
      dynamicG.clear();
      if (mt > 1960) return;

      const growP = easeOutCubic(Math.min(1, mt / 460));
      const yank = mt >= 520 && mt < 780 ? Math.sin(((mt - 520) / 260) * Math.PI) : 0;
      const alpha = mt < 1420 ? 0.94 : Math.max(0, 0.94 * (1 - (mt - 1420) / 540));

      // 1. วาดเถาวัลย์หนามม่วง 10 สายบนพื้น
      for (const br of burstRoots) {
        const pts = sampleFlowingVinePoints(fxCenter, br.endPt, {
          bend: br.bend * (1 - yank * 0.45),
          waveAmp: br.waveAmp * (1 - yank * 0.35),
          waveCycles: 2.0,
          phase: br.phase + mt * 0.008,
          steps: 20,
          progress: growP,
        });
        drawThornyVinePixi(dynamicG, pts, {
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

      // 2. วาดลำต้นและกิ่งก้านมหาพฤกษาเรืองแสงพุ่งขึ้นจากใจกลางวงเวท
      const treeP = easeOutExpo(Math.min(1, mt / 520));
      const trunkTopY = fxCenter.y - treeHeight * 0.56 * treeP;

      // แสงฟุ้งลำต้น + ลำต้นหลัก + แกนทอง
      dynamicG.moveTo(fxCenter.x, fxCenter.y + 14).lineTo(fxCenter.x, trunkTopY);
      dynamicG.stroke({ width: 26, color: hexToInt('#A855F7'), alpha: 0.36 * alpha, cap: 'round' });
      dynamicG.moveTo(fxCenter.x, fxCenter.y + 14).lineTo(fxCenter.x, trunkTopY);
      dynamicG.stroke({ width: 12, color: hexToInt('#E879F9'), alpha: 0.82 * alpha, cap: 'round' });
      dynamicG.moveTo(fxCenter.x, fxCenter.y + 10).lineTo(fxCenter.x, trunkTopY);
      dynamicG.stroke({ width: 4, color: hexToInt('#F4DDA7'), alpha: 0.92 * alpha, cap: 'round' });

      // กิ่งก้าน 7 แขนงแตกออกเป็นทรงพุ่ม
      if (treeP > 0.25) {
        const bGrow = easeOutCubic((treeP - 0.25) / 0.75);
        for (const b of branchSpecs) {
          const sx = fxCenter.x;
          const sy = fxCenter.y - treeHeight * 0.28 * treeP;
          const cx = fxCenter.x + b.ctrlX * bGrow;
          const cy = fxCenter.y + b.ctrlY * bGrow;
          const tx = fxCenter.x + b.tipX * bGrow;
          const ty = fxCenter.y + b.tipY * bGrow;

          dynamicG.moveTo(sx, sy).quadraticCurveTo(cx, cy, tx, ty);
          dynamicG.stroke({ width: b.w * 2.1, color: hexToInt('#A855F7'), alpha: 0.32 * alpha, cap: 'round' });
          dynamicG.moveTo(sx, sy).quadraticCurveTo(cx, cy, tx, ty);
          dynamicG.stroke({ width: b.w, color: hexToInt(b.hex), alpha: 0.9 * alpha, cap: 'round' });
          dynamicG.moveTo(sx, sy).quadraticCurveTo(cx, cy, tx, ty);
          dynamicG.stroke({ width: Math.max(1.5, b.w * 0.32), color: 0xfffbeb, alpha: 0.85 * alpha, cap: 'round' });
        }
      }
    });

    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, '#A855F7', '#F4DDA7', 2.55, 8), 20, 1.24, -0.4, 1680);
    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, '#E879F9', '#FFFFFF', 1.65, 8), 70, 1.18, 0.62, 1600);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const fl = createPixiFlower(
        fxCenter.x + Math.cos(ang) * areaR * 0.82,
        fxCenter.y + Math.sin(ang) * areaR * 0.82,
        purpleArcanePalette[i % purpleArcanePalette.length],
        '#F4DDA7',
        1.32,
        6
      );
      fx.addBloom(fl, 90 + i * 48, 1.16, 0.8, 1520);
    }

    fx.addPillar(fxCenter.x, fxCenter.y + 24, '#C084FC', 84, 290, 0, 1180);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#E879F9', 58, areaR * 2.45, 0, 960, 0.86);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#C084FC', 20, areaR * 1.14, 0, 1120, 0.96);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#F4DDA7', 16, areaR * 1.24, 160, 1080, 0.88);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#E879F9', 12, areaR * 1.32, 300, 1040, 0.82);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 48, ['#A855F7', '#C084FC', '#E879F9', '#979ABA', '#F4DDA7'], {
      kind: 'petal',
      speedMin: 55,
      speedMax: 235,
      upDraft: 45,
      spread: areaR * 0.4,
      sizeMin: 18,
      sizeMax: 32,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 30, ['#E879F9', '#C084FC', '#F4DDA7', '#A4D0C1'], {
      kind: 'star',
      speedMin: 24,
      speedMax: 120,
      upDraft: 90,
      spread: areaR * 0.72,
      sizeMin: 14,
      sizeMax: 28,
    });
  },
};