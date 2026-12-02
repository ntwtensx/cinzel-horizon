import { Container, Graphics, Sprite } from 'pixi.js';
import {
  createPixiButterfly,
  createPixiFlower,
  drawStrokePath,
  drawThornyVinePixi,
  easeInOutCubic,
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
  // 1. ★ REBURST: แส้หนามพฤกษา (Thorn Whip) — ฟาดคล้อง (0-280ms) -> รัดตึง (280-480ms) -> กระชากกลับแรงๆ (480-780ms, พีค 580ms)
  thorn_whip(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1880);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;

    const latchAt = 280;
    const yankStart = 480;
    const yankPeak = 580; // ตรง impactMs = 580ms

    const whipG = new Graphics();
    whipG.blendMode = 'add';
    fx.addChild(whipG);

    // วงเถาวัลย์หนามรัดรอบตัวศัตรู (คล้องที่ 280ms -> รัดแน่น -> กระชากดึงเข้าหาตัวที่ 580ms)
    const gripCoil = new Container();
    gripCoil.position.set(p2.x, p2.y);
    gripCoil.alpha = 0;

    const coilG = new Graphics();
    coilG.blendMode = 'add';
    drawStrokePath(coilG, sampleSpiralPath(0, 0, 12, 36, 2.2, 0, 34), {
      colorHex: '#34D399',
      width: 5.2,
      alpha: 0.94,
    });
    drawStrokePath(coilG, sampleSpiralPath(0, 0, 10, 32, 2.0, Math.PI, 30), {
      colorHex: '#F472B6',
      width: 3.0,
      alpha: 0.9,
    });
    gripCoil.addChild(coilG);
    fx.addChild(gripCoil);

    fx.addUpdater((mt) => {
      whipG.clear();
      if (mt <= 1260) {
        let progress = 1;
        let bend = 0;
        let waveAmp = 0;
        const phase = mt * 0.022;
        let alpha = 1;
        let endPt = p2;

        if (mt < latchAt) {
          // 0-280ms: สะบัดแส้หนามพุ่งโค้งออกไปคล้องเป้าหมาย
          const p = easeOutCubic(mt / latchAt);
          progress = p;
          bend = Math.min(76, len * 0.44) * Math.sin(p * Math.PI * 0.88);
          waveAmp = 15 * (1 - p * 0.25);
        } else if (mt < yankStart) {
          // 280-480ms: รัดตึง (แส้ค่อยๆ ขึงตรงเกร็งแรงก่อนกระชาก)
          const p = (mt - latchAt) / (yankStart - latchAt);
          bend = Math.min(34, len * 0.2) * (1 - p);
          waveAmp = 7 * (1 - p * 0.75) + Math.sin(mt * 0.14) * 2.5 * p;
        } else if (mt < 800) {
          // 480-800ms: กระชากกลับแรงๆ (พีคดึงเข้าหาตัวตรง 580ms)
          const p = (mt - yankStart) / (800 - yankStart);
          const pullCurve = Math.sin(Math.min(1, p * 1.15) * Math.PI);
          const yankBack = pullCurve * Math.min(40, len * 0.38);
          endPt = { x: p2.x - ux * yankBack, y: p2.y - uy * yankBack };
          bend = Math.sin(mt * 0.1) * 7 * (1 - p);
          waveAmp = Math.sin(mt * 0.13) * 4.5 * (1 - p);
        } else {
          // 800-1260ms: ค่อยๆ สลายกลีบและเถาวัลย์
          const p = (mt - 800) / 460;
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
          width: 6.6,
          vineHex: '#34D399',
          glowHex: '#A4D0C1',
          thornHex: '#F472B6',
          coreHex: '#F4DDA7',
          thornEvery: 3,
          thornLen: 12.5,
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
          width: 3.4,
          vineHex: '#A4D0C1',
          glowHex: '#34D399',
          thornHex: '#F4DDA7',
          coreHex: '#FFFFFF',
          thornEvery: 4,
          thornLen: 8.5,
          alpha: alpha * 0.86,
          leafTips: false,
        });
      }

      // วงรัดรอบตัวศัตรู: รัดแน่นขึ้นช่วง 280-480ms แล้วถูกกระชากดึงเข้าหาตัวนาเดียช่วง 480-820ms
      if (mt >= latchAt - 20 && mt < 1040) {
        const lt = mt - (latchAt - 20);
        let sc = 1;
        let pullShift = 0;

        if (mt < yankStart) {
          const p = (mt - (latchAt - 20)) / (yankStart - (latchAt - 20));
          sc = 1.38 - easeOutExpo(p) * 0.42;
        } else if (mt < 820) {
          const p = (mt - yankStart) / (820 - yankStart);
          sc = 0.96 - Math.sin(p * Math.PI) * 0.24;
          pullShift = easeOutExpo(Math.min(1, (mt - yankStart) / 220)) * Math.min(34, len * 0.34);
        } else {
          sc = 0.82;
          pullShift = Math.min(34, len * 0.34);
        }

        gripCoil.position.set(p2.x - ux * pullShift, p2.y - uy * pullShift);
        gripCoil.scale.set(sc);
        gripCoil.rotation = (lt / 1000) * 2.2;
        gripCoil.alpha = mt < 760 ? 0.94 : Math.max(0, 0.94 * (1 - (mt - 760) / 280));
      } else {
        gripCoil.alpha = 0;
      }
    });

    // จังหวะคล้อง (280ms)
    fx.addGlowBurst(p2.x, p2.y, '#34D399', 18, 104, latchAt, 380, 0.84);
    fx.addShockwave(p2.x, p2.y, '#34D399', 12, 54, latchAt, 400, 0.84);

    // จังหวะกระชากกลับ (580ms — Impact)
    fx.addGlowBurst(p2.x, p2.y, '#F472B6', 26, 152, yankPeak, 520, 0.94);
    fx.addShockwave(p2.x, p2.y, '#F472B6', 62, 10, yankPeak - 30, 440, 0.94);
    fx.addShockwave(p2.x, p2.y, '#34D399', 14, 72, yankPeak, 520, 0.9);
    fx.spawnParticles(p2.x, p2.y, 26, ['#34D399', '#F472B6', '#F4DDA7', '#A4D0C1'], {
      kind: 'petal',
      speedMin: 55,
      speedMax: 205,
      upDraft: 36,
      delayBase: yankPeak - 20,
      sizeMin: 16,
      sizeMax: 28,
    });
    fx.spawnParticles(p2.x, p2.y, 18, ['#F472B6', '#F4DDA7', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 85,
      speedMax: 245,
      delayBase: yankPeak,
    });
  },

  // 2. ★ REBURST: พิโรธแห่งพงไพร (Nature's Wrath) — กลีบดอก 8 กลีบรวบตัวเป็นปากกระบอกบุปผา (0-240ms) -> ลำแสง 4 ชั้น (240-480ms) -> ระเบิดบุปผาคู่
  natures_wrath(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1980);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const len = Math.hypot(dx, dy) || 1;
    const rad = Math.atan2(dy, dx);
    const nx = -dy / len;
    const ny = dx / len;

    const fireAt = 240;    // 0-240ms รวบกลีบเป็นปากกระบอกบุปผา
    const impactAt = 480;  // 240-480ms ลำแสงพุ่งทะลวงถึงเป้า (ตรง impactMs = 480ms)
    const beamTravel = impactAt - fireAt;

    // ปากกระบอกบุปผาด้านหน้านาเดีย (กลีบ 8 กลีบรวบหมุนเข้าหากันแล้วกางบานตอนยิง)
    const muzzlePt = {
      x: p1.x + Math.cos(rad) * Math.min(26, len * 0.25),
      y: p1.y + Math.sin(rad) * Math.min(26, len * 0.25),
    };
    const muzzleGroup = new Container();
    muzzleGroup.position.set(muzzlePt.x, muzzlePt.y);

    const muzzleGlow = new Sprite(getGlowTexture('#34D399'));
    muzzleGlow.anchor.set(0.5);
    muzzleGlow.width = 76;
    muzzleGlow.height = 76;
    muzzleGlow.alpha = 0;
    muzzleGlow.blendMode = 'add';
    muzzleGroup.addChild(muzzleGlow);

    const muzzlePetals = Array.from({ length: 8 }).map((_, i) => {
      const hex = i % 2 === 0 ? '#34D399' : '#C084FC';
      const sp = new Sprite(getPetalTexture(hex, '#FFFBEB'));
      sp.anchor.set(0.2, 0.5);
      sp.width = 26;
      sp.height = 15;
      sp.alpha = 0;
      sp.blendMode = 'add';
      muzzleGroup.addChild(sp);
      return { node: sp, baseAng: (i / 8) * Math.PI * 2 };
    });

    const beamG = new Graphics();
    beamG.blendMode = 'add';
    fx.addChild(beamG, muzzleGroup);

    // กลีบดอกไม้และดาวแสง 14 ดวงไหลตามแนวลำแสง
    const streamNodes = [];
    const streamColors = ['#A4D0C1', '#C084FC', '#F4DDA7', '#34D399', '#E879F9'];
    for (let i = 0; i < 14; i++) {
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
        delay: fireAt + i * 26,
        dur: rand(280, 440),
        swirlAmp: rand(10, 22),
        swirlPhase: rand(0, Math.PI * 2),
      });
    }

    // หัวหอกแสงพุ่งนำหน้าลำแสง (240 -> 480ms)
    const lance = new Container();
    lance.rotation = rad;
    const l1 = new Sprite(getTaperedCutTexture('#34D399', '#FFFBEB'));
    l1.anchor.set(0.5);
    l1.width = 92;
    l1.height = 32;
    l1.blendMode = 'add';
    const l2 = new Sprite(getTaperedCutTexture('#C084FC', '#FFFFFF'));
    l2.anchor.set(0.5);
    l2.width = 62;
    l2.height = 18;
    l2.blendMode = 'add';
    lance.addChild(l1, l2);
    fx.addProjectile(lance, muzzlePt, p2, beamTravel, fireAt);

    fx.addGlowBurst(muzzlePt.x, muzzlePt.y, '#A4D0C1', 22, 128, fireAt, 480, 0.92);
    fx.addShockwave(muzzlePt.x, muzzlePt.y, '#F4DDA7', 10, 58, fireAt, 460, 0.88);

    fx.addUpdater((mt) => {
      beamG.clear();

      // 0-240ms: กลีบดอก 8 กลีบหมุนรวบเข้าหาปากกระบอก -> 240-620ms: กางบานปล่อยลำแสงแล้วจาง
      if (mt < 660) {
        const isCharging = mt < fireAt;
        if (isCharging) {
          const cp = easeOutCubic(mt / fireAt);
          muzzleGlow.alpha = cp * 0.88;
          muzzleGlow.scale.set(0.5 + cp * 0.7);
          for (const mp of muzzlePetals) {
            const r = 34 * (1 - cp * 0.66);
            const a = mp.baseAng + cp * 1.9;
            mp.node.position.set(Math.cos(a) * r, Math.sin(a) * r);
            mp.node.rotation = a + Math.PI;
            mp.node.alpha = Math.min(0.95, cp * 1.4);
          }
        } else {
          const rp = (mt - fireAt) / 420;
          const fade = Math.max(0, 1 - rp);
          muzzleGlow.alpha = fade * 0.85;
          muzzleGlow.scale.set(1.2 + rp * 0.5);
          for (const mp of muzzlePetals) {
            const r = 12 + easeOutExpo(rp) * 28;
            const a = mp.baseAng + 1.9 + rp * 1.1;
            mp.node.position.set(Math.cos(a) * r, Math.sin(a) * r);
            mp.node.rotation = a;
            mp.node.alpha = fade * 0.9;
          }
        }
      } else {
        muzzleGlow.alpha = 0;
        for (const mp of muzzlePetals) mp.node.alpha = 0;
      }

      // 240ms เป็นต้นไป: วาดลำแสง 4 ชั้น + เกลียวคู่ลาเวนเดอร์/ทอง
      if (mt >= fireAt) {
        const bt = mt - fireAt;
        const reach = easeOutExpo(Math.min(1, bt / beamTravel));
        const tip = {
          x: muzzlePt.x + (p2.x - muzzlePt.x) * reach,
          y: muzzlePt.y + (p2.y - muzzlePt.y) * reach,
        };
        const fade = bt < 520 ? 1 : Math.max(0, 1 - (bt - 520) / 520);

        if (fade > 0.01) {
          const pulse = 1 + Math.sin(bt * 0.042) * 0.16;
          const wScale = pulse * (0.45 + fade * 0.55);

          beamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(tip.x, tip.y);
          beamG.stroke({ width: 32 * wScale, color: hexToInt('#34D399'), alpha: fade * 0.45, cap: 'round' });
          beamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(tip.x, tip.y);
          beamG.stroke({ width: 16 * wScale, color: hexToInt('#A4D0C1'), alpha: fade * 0.9, cap: 'round' });
          beamG.moveTo(muzzlePt.x, muzzlePt.y).lineTo(tip.x, tip.y);
          beamG.stroke({ width: 5.8 * fade, color: 0xfffbeb, alpha: fade, cap: 'round' });

          const cycles = Math.max(2.4, len / 78);
          const amp = 19 * (0.55 + fade * 0.45);
          const phase = -bt * 0.035;
          drawStrokePath(beamG, sampleSineWavePath(muzzlePt, tip, cycles, amp, phase, 30), {
            colorHex: '#C084FC',
            width: 5.8,
            alpha: fade * 0.92,
          });
          drawStrokePath(beamG, sampleSineWavePath(muzzlePt, tip, cycles, amp * 0.85, phase + Math.PI, 30), {
            colorHex: '#F4DDA7',
            width: 4.4,
            alpha: fade * 0.9,
          });
        }
      }

      for (const st of streamNodes) {
        const lt = mt - st.delay;
        if (lt < 0 || lt > st.dur) {
          st.node.alpha = 0;
          continue;
        }
        const sp = lt / st.dur;
        const off = Math.sin(sp * Math.PI * 3 + st.swirlPhase) * st.swirlAmp * Math.sin(sp * Math.PI);
        st.node.position.set(
          muzzlePt.x + (p2.x - muzzlePt.x) * sp + nx * off,
          muzzlePt.y + (p2.y - muzzlePt.y) * sp + ny * off
        );
        st.node.rotation = rad + sp * 4.5;
        st.node.alpha = Math.sin(sp * Math.PI) * 0.95;
      }
    });

    // จังหวะปะทะ (480ms): ระเบิดบุปผาคู่ + ช็อกเวฟ 3 สี
    fx.addGlowBurst(p2.x, p2.y, '#FFFFFF', 36, 198, impactAt, 600, 0.98);
    fx.addGlowBurst(p2.x, p2.y, '#C084FC', 28, 172, impactAt + 30, 660, 0.88);
    fx.addShockwave(p2.x, p2.y, '#34D399', 14, 92, impactAt, 700, 0.96);
    fx.addShockwave(p2.x, p2.y, '#C084FC', 12, 76, impactAt + 55, 660, 0.9);
    fx.addShockwave(p2.x, p2.y, '#F4DDA7', 10, 62, impactAt + 115, 600, 0.84);

    fx.addBloom(createPixiFlower(p2.x, p2.y, '#34D399', '#FFFBEB', 1.48, 6), impactAt, 1.26, 1.2);
    fx.addBloom(createPixiFlower(p2.x, p2.y, '#C084FC', '#F4DDA7', 1.08, 6), impactAt + 40, 1.2, -1.4);

    fx.spawnParticles(p2.x, p2.y, 34, ['#34D399', '#A4D0C1', '#C084FC', '#F4DDA7', '#E879F9'], {
      kind: 'petal',
      delayBase: impactAt,
      speedMin: 75,
      speedMax: 250,
      sizeMin: 16,
      sizeMax: 28,
    });
    fx.spawnParticles(p2.x, p2.y, 22, ['#F4DDA7', '#A4D0C1', '#E879F9', '#FFFFFF'], {
      kind: 'star',
      delayBase: impactAt,
      speedMin: 60,
      speedMax: 220,
      sizeMin: 14,
      sizeMax: 26,
    });
  },

  // 3. ★ REBURST: เถาวัลย์พันธนาการ (Vine Ensnarement) — เถาวัลย์หนาม 8 สายเลื้อยแผ่ไล่ลำดับ (0-520ms) -> กระชากรัดข้อเท้าศัตรูทีละตัว
  vine_ensnarement(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2120);
    const snapAt = 520; // ตรง impactMs = 520ms

    fx.addSigil(
      'nadia',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.96,
      { primaryHex: '#34D399', secondaryHex: '#F4DDA7', tertiaryHex: '#C084FC', outerSpeed: 0.42, midSpeed: -0.65 },
      1960
    );
    fx.addShockwave(fxCenter.x, fxCenter.y, '#34D399', 14, areaR * 1.04, 60, 960, 0.9);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#C084FC', 16, areaR * 1.08, snapAt, 820, 0.92);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 12, ['#2E1F47', '#1B3B34'], {
      kind: 'smoke',
      speedMin: 12,
      speedMax: 44,
      spread: areaR * 0.56,
      sizeMin: 52,
      sizeMax: 92,
    });

    // เถาวัลย์หนาม 8 สายเลื้อยแผ่ไล่ลำดับทีละเส้น (delay 0 -> 210ms)
    const rootConfigs = Array.from({ length: 8 }).map((_, i) => {
      const ang = (i / 8) * Math.PI * 2 + rand(-0.14, 0.14);
      return {
        endPt: {
          x: fxCenter.x + Math.cos(ang) * areaR * 0.98,
          y: fxCenter.y + Math.sin(ang) * areaR * 0.98,
        },
        delay: i * 28,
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

    // กรงหนามรัดข้อเท้าศัตรูแต่ละตัวไล่ลำดับหลังเถาวัลย์เลื้อยถึง (500ms+)
    const targetCoils = hitPoints.map((pt, idx) => {
      const coil = new Container();
      coil.position.set(pt.x, pt.y);
      coil.alpha = 0;

      const cg = new Graphics();
      cg.blendMode = 'add';
      drawStrokePath(cg, sampleSpiralPath(0, 0, 10, 40, 2.5, 0, 36), {
        colorHex: '#34D399',
        width: 5.4,
        alpha: 0.94,
      });
      drawStrokePath(cg, sampleSpiralPath(0, 0, 10, 38, 2.4, Math.PI, 34), {
        colorHex: '#C084FC',
        width: 3.8,
        alpha: 0.9,
      });
      coil.addChild(cg);
      fx.addChild(coil);

      const lockT = snapAt + idx * 75;
      fx.addShockwave(pt.x, pt.y, '#34D399', 54, 10, lockT, 480, 0.9);
      fx.addGlowBurst(pt.x, pt.y, '#C084FC', 18, 108, lockT, 520, 0.85);
      fx.addBloom(createPixiFlower(pt.x, pt.y - 12, '#C084FC', '#F4DDA7', 1.04, 5), lockT + 20, 1.14, 0.85);
      fx.spawnParticles(pt.x, pt.y, 18, ['#34D399', '#C084FC', '#979ABA', '#F4DDA7'], {
        kind: 'petal',
        delayBase: lockT,
        sizeMin: 15,
        sizeMax: 25,
      });
      return { node: coil, delay: lockT - 30 };
    });

    fx.addUpdater((mt) => {
      vineWebG.clear();
      if (mt <= 1940) {
        const yank = mt >= snapAt && mt < snapAt + 260 ? Math.sin(((mt - snapAt) / 260) * Math.PI) : 0;
        const alpha = mt < 1420 ? 0.94 : Math.max(0, 0.94 * (1 - (mt - 1420) / 520));

        for (const rc of rootConfigs) {
          const lt = mt - rc.delay;
          if (lt < 0) continue;
          const growP = easeOutCubic(Math.min(1, lt / 360));
          const pts = sampleFlowingVinePoints(fxCenter, rc.endPt, {
            bend: rc.bend * (1 - yank * 0.48),
            waveAmp: rc.waveAmp * (1 - yank * 0.42) + yank * 4,
            waveCycles: 1.6,
            phase: rc.phase + mt * 0.008,
            steps: 18,
            progress: growP,
          });
          drawThornyVinePixi(vineWebG, pts, {
            width: 5.4,
            vineHex: rc.vineHex,
            glowHex: '#A4D0C1',
            thornHex: rc.thornHex,
            coreHex: '#F4DDA7',
            thornEvery: 3,
            thornLen: 10.5,
            alpha,
            leafTips: true,
          });
        }
      }

      for (const tc of targetCoils) {
        const lt = mt - tc.delay;
        if (lt < 0 || lt > 1420) {
          tc.node.alpha = 0;
          continue;
        }
        let sc = 1;
        if (lt < 240) {
          sc = 1.48 - easeOutExpo(lt / 240) * 0.62;
        } else if (lt < 440) {
          sc = 0.86 + Math.sin(((lt - 240) / 200) * Math.PI) * 0.1;
        } else {
          sc = 0.92;
        }
        tc.node.scale.set(sc);
        tc.node.rotation = (lt / 1000) * 1.5;
        const p = lt / 1420;
        tc.node.alpha = p < 0.7 ? 0.94 : Math.max(0, (1 - (p - 0.7) / 0.3) * 0.94);
      }
    });
  },

  // 4. ★ REBURST: ปราการพฤกษา (Sylvan Shield) — ค่อยๆ สานโดมเถาวัลย์ตาข่ายกลีบบัวทีละเส้น (0-420ms) -> ล็อกเกราะรอบพันธมิตร
  sylvan_shield(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2040);
    const lockAt = 420; // ตรง impactMs = 420ms
    const domeR = areaR * 0.92;

    fx.addSigil(
      'nadia',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.95,
      { primaryHex: '#A4D0C1', secondaryHex: '#F4DDA7', tertiaryHex: '#6EE7B7', outerSpeed: 0.48, midSpeed: -0.72 },
      1880
    );

    const domeGlow = new Sprite(getGlowTexture('#A4D0C1'));
    domeGlow.anchor.set(0.5);
    domeGlow.position.set(fxCenter.x, fxCenter.y);
    domeGlow.width = domeR * 2.3;
    domeGlow.height = domeR * 2.3;
    domeGlow.alpha = 0;
    domeGlow.blendMode = 'add';

    // โดมตาข่ายเถาวัลย์สานค่อยๆ ก่อตัวทีละคู่เส้น (0-420ms) แล้วเรืองแสงล็อกเกราะ
    const weaveG = new Graphics();
    weaveG.position.set(fxCenter.x, fxCenter.y);
    weaveG.blendMode = 'add';
    fx.addChild(domeGlow, weaveG);

    fx.addUpdater((mt) => {
      weaveG.clear();
      if (mt > 1880) {
        domeGlow.alpha = 0;
        return;
      }

      const masterFade = mt < 1400 ? 1 : Math.max(0, 1 - (mt - 1400) / 480);
      const lockFlash = mt >= lockAt && mt < lockAt + 220 ? Math.sin(((mt - lockAt) / 220) * Math.PI) : 0;
      const openP = easeOutCubic(Math.min(1, mt / lockAt));

      weaveG.rotation = (mt / 1000) * 0.36;
      domeGlow.alpha = (0.14 + openP * 0.24 + lockFlash * 0.22) * masterFade;

      // ขอบโดมค่อยๆ ขยายและหนาขึ้นจนล็อกสมบูรณ์
      weaveG.circle(0, 0, domeR * (0.4 + openP * 0.6)).fill({
        color: hexToInt('#34D399'),
        alpha: (0.08 + lockFlash * 0.08) * masterFade,
      });
      weaveG.circle(0, 0, domeR * (0.4 + openP * 0.6)).stroke({
        width: 3.2 + lockFlash * 1.8,
        color: hexToInt('#A4D0C1'),
        alpha: 0.92 * masterFade,
      });
      weaveG.circle(0, 0, domeR * 0.74 * (0.4 + openP * 0.6)).stroke({
        width: 1.6,
        color: hexToInt('#F4DDA7'),
        alpha: 0.78 * openP * masterFade,
      });

      // เส้นโค้งเถาวัลย์ 6 คู่ค่อยๆ สานทีละเส้นตามเวลา (0 -> 360ms)
      for (let i = 0; i < 6; i++) {
        const strandAt = i * 56;
        if (mt < strandAt) continue;
        const sp = easeOutCubic(Math.min(1, (mt - strandAt) / 180));
        const rCur = domeR * (0.4 + openP * 0.6);

        const a0 = (i / 6) * Math.PI * 2;
        const a1 = ((i + 2) / 6) * Math.PI * 2;
        const aMid = (a0 + a1) / 2;
        const p0x = Math.cos(a0) * rCur;
        const p0y = Math.sin(a0) * rCur;
        const p1x = Math.cos(a1) * rCur;
        const p1y = Math.sin(a1) * rCur;
        const tx = p0x + (p1x - p0x) * sp;
        const ty = p0y + (p1y - p0y) * sp;
        const cx = Math.cos(aMid) * (rCur * 0.25) * sp + p0x * (1 - sp);
        const cy = Math.sin(aMid) * (rCur * 0.25) * sp + p0y * (1 - sp);

        weaveG.moveTo(p0x, p0y).quadraticCurveTo(cx, cy, tx, ty);
        weaveG.stroke({
          width: 2.8 + lockFlash * 1.4,
          color: i % 2 === 0 ? hexToInt('#6EE7B7') : hexToInt('#F4DDA7'),
          alpha: 0.88 * masterFade,
          cap: 'round',
        });

        // ซี่กลีบบัวโค้งประดับขอบโดม
        if (sp > 0.45) {
          const b0 = a0 - 0.22;
          const b1 = a0 + 0.22;
          const bp = (sp - 0.45) / 0.55;
          weaveG
            .moveTo(Math.cos(b0) * (rCur * 0.74), Math.sin(b0) * (rCur * 0.74))
            .quadraticCurveTo(
              Math.cos(a0) * (rCur * (0.74 + 0.38 * bp)),
              Math.sin(a0) * (rCur * (0.74 + 0.38 * bp)),
              Math.cos(b1) * (rCur * 0.74),
              Math.sin(b1) * (rCur * 0.74)
            );
          weaveG.stroke({ width: 2.2, color: hexToInt('#C084FC'), alpha: 0.82 * bp * masterFade });
        }
      }
    });

    fx.addShockwave(fxCenter.x, fxCenter.y, '#A4D0C1', 16, domeR * 1.1, lockAt, 820, 0.94);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#F4DDA7', 12, domeR * 0.96, lockAt + 110, 760, 0.85);

    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, '#A4D0C1', '#F4DDA7', 1.88, 6), 140, 1.18, 0.62, 1620);
    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, '#C084FC', '#FFFFFF', 1.26, 6), lockAt, 1.14, -0.85, 1480);

    // วงเกราะตาข่ายย่อยรอบเพื่อนแต่ละคนล็อกพร้อมกันที่ 420ms
    for (const pt of hitPoints) {
      const allyCage = new Container();
      allyCage.position.set(pt.x, pt.y);
      const ag = new Graphics();
      ag.blendMode = 'add';
      ag.circle(0, 0, 38).stroke({ width: 2.4, color: hexToInt('#6EE7B7'), alpha: 0.9 });
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        ag.moveTo(Math.cos(ang) * 26, Math.sin(ang) * 26).lineTo(Math.cos(ang + 1.05) * 38, Math.sin(ang + 1.05) * 38);
        ag.stroke({ width: 1.6, color: hexToInt('#F4DDA7'), alpha: 0.82 });
      }
      allyCage.addChild(ag);
      allyCage.visible = false;
      fx.addSpinner(allyCage, -0.95, 1, 1820);
      fx.addUpdater((mt) => {
        if (mt >= lockAt) allyCage.visible = true;
      });

      fx.addGlowBurst(pt.x, pt.y, '#A4D0C1', 22, 108, lockAt, 660, 0.84);
      fx.addShockwave(pt.x, pt.y, '#F4DDA7', 10, 52, lockAt, 680, 0.88);
    }

    fx.spawnParticles(fxCenter.x, fxCenter.y, 24, ['#A4D0C1', '#F4DDA7', '#C084FC', '#6EE7B7'], {
      kind: 'shard',
      delayBase: lockAt,
      speedMin: 35,
      speedMax: 135,
      upDraft: 32,
      spread: areaR * 0.45,
      sizeMin: 12,
      sizeMax: 22,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 18, ['#A4D0C1', '#F4DDA7', '#6EE7B7'], {
      kind: 'petal',
      delayBase: lockAt - 40,
      speedMin: 24,
      speedMax: 92,
      upDraft: 48,
      spread: areaR * 0.5,
      sizeMin: 14,
      sizeMax: 24,
    });
  },

  // 5. ★ REBURST: บุปผาการุณย์ (Blossom of Benevolence) — สวนดอกไม้หลากสีผลิบานละมุน + ผีเสื้อภูตพราย 6 ตัวโบยบินอ้อยอิ่งนานขึ้น (+350ms)
  blossom_of_benevolence(fx, { fxCenter, areaR, ts }) {
    fx.setDuration(2240);
    const springPalette = ['#F472B6', '#F4DDA7', '#A4D0C1', '#C084FC', '#FB923C', '#6EE7B7'];

    fx.addSigil(
      'nadia',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.94,
      { primaryHex: '#F472B6', secondaryHex: '#F4DDA7', tertiaryHex: '#6EE7B7', outerSpeed: 0.34, midSpeed: -0.48 },
      2080
    );
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#F472B6', 44, areaR * 2.05, 80, 1080, 0.62);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#F472B6', 16, areaR * 1.06, 120, 1080, 0.92);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#F4DDA7', 12, areaR * 0.94, 340, 1040, 0.86);

    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, '#F472B6', '#FFFBEB', 1.76, 5), 60, 1.2, 0.42, 1820);

    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2 + rand(-0.2, 0.2);
      const dist = rand(ts * 0.52, areaR * 0.88);
      const fl = createPixiFlower(
        fxCenter.x + Math.cos(ang) * dist,
        fxCenter.y + Math.sin(ang) * dist,
        springPalette[i % springPalette.length],
        '#FFFBEB',
        rand(0.96, 1.48),
        i % 2 === 0 ? 5 : 6
      );
      fx.addBloom(fl, 100 + i * 62, 1.18, rand(-0.72, 0.72), 1640);
    }

    // ผีเสื้อภูตพราย 6 ตัวโบยบินอ้อยอิ่งนานขึ้น (1850ms) ด้วยจังหวะกระพือปีกนุ่มนวล
    const butterflies = [];
    for (let i = 0; i < 6; i++) {
      const scaleBase = rand(0.96, 1.3);
      const bf = fx.addChild(
        createPixiButterfly(springPalette[i % springPalette.length], '#FFFBEB', scaleBase)
      );
      bf.alpha = 0;
      butterflies.push({
        node: bf,
        scaleBase,
        ang0: (i / 6) * Math.PI * 2,
        r0: rand(22, areaR * 0.55),
        speed: rand(1.15, 1.85) * (i % 2 === 0 ? 1 : -1),
        climb: rand(56, 98),
        phase: rand(0, Math.PI * 2),
        delay: 110 + i * 70,
        life: 1850,
      });
    }

    fx.addUpdater((mt) => {
      for (const b of butterflies) {
        const lt = mt - b.delay;
        if (lt < 0 || lt > b.life) {
          b.node.alpha = 0;
          continue;
        }
        const p = lt / b.life;
        const sec = lt / 1000;
        const a = b.ang0 + sec * b.speed;
        const r = b.r0 + easeOutCubic(p) * (areaR * 0.48);
        const bob = Math.sin(sec * 5.2 + b.phase) * 8;
        b.node.position.set(
          fxCenter.x + Math.cos(a) * r,
          fxCenter.y + Math.sin(a) * r * 0.85 - p * b.climb + bob
        );
        b.node.rotation = a + Math.PI / 2;
        const flap = (0.34 + Math.abs(Math.sin(lt * 0.022 + b.phase)) * 0.76) * b.scaleBase;
        b.node.scale.set(flap, b.scaleBase);
        b.node.alpha = p < 0.14 ? p / 0.14 : Math.pow(1 - (p - 0.14) / 0.86, 1.25);
      }
    });

    fx.spawnParticles(fxCenter.x, fxCenter.y, 40, springPalette, {
      kind: 'petal',
      delayBase: 140,
      speedMin: 30,
      speedMax: 140,
      upDraft: 46,
      spread: areaR * 0.48,
      lifeMin: 900,
      lifeMax: 1650,
      sizeMin: 16,
      sizeMax: 28,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 26, ['#F4DDA7', '#F472B6', '#6EE7B7'], {
      kind: 'glow',
      delayBase: 160,
      speedMin: 14,
      speedMax: 52,
      upDraft: 72,
      spread: areaR * 0.66,
      lifeMin: 900,
      lifeMax: 1600,
      sizeMin: 14,
      sizeMax: 26,
    });
  },

  // 6. ★ REBURST 3 องก์: มหาพฤกษาพิพากษา (Wrath of the Ancient Tree — โทนม่วงเวทมนตร์)
  // องก์ 1 (0-550ms): รอยแยกพลังงานสีม่วง-ทองแผ่ออกจากใจกลาง + เถาวัลย์หนาม 10 สายเลื้อยช้าๆ ให้เห็นหนามผลิออก
  // องก์ 2 (480-1200ms): ลำต้นมหาพฤกษาอเมทิสต์พุ่งสูง แตกกิ่ง 7 แขนงพร้อมม่านเถาวัลย์เรืองแสงห้อยระย้า และดอกบัวบานทีละปลายกิ่ง
  // องก์ 3 (1180-2980ms): คลื่นพลังพฤกษา 3 ชั้นกวาดพื้น + พายุกลีบดอกไม้ + หิ่งห้อยวิญญาณโปรยปราย
  wrath_of_the_ancient_tree(fx, { fxCenter, areaR }) {
    fx.setDuration(2980);
    const purpleArcanePalette = ['#A855F7', '#C084FC', '#E879F9', '#979ABA', '#F4DDA7'];
    const act2Start = 480;
    const climaxAt = 1180; // ตรง impactMs = 1200ms

    // องก์ 1: หมอกอเมทิสต์หนาทึบ + วงแหวนพฤกษา 2 ชั้น
    fx.spawnParticles(fxCenter.x, fxCenter.y, 18, ['#3B0764', '#581C87', '#6B21A8'], {
      kind: 'smoke',
      speedMin: 14,
      speedMax: 62,
      spread: areaR * 0.66,
      sizeMin: 78,
      sizeMax: 138,
      lifeMin: 1550,
      lifeMax: 2750,
    });

    fx.addSigil(
      'nadia',
      fxCenter.x,
      fxCenter.y,
      areaR * 1.02,
      {
        primaryHex: '#C084FC',
        secondaryHex: '#F4DDA7',
        tertiaryHex: '#E879F9',
        intense: true,
        outerSpeed: 0.36,
        midSpeed: -0.56,
      },
      2840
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
        outerSpeed: -0.62,
        midSpeed: 0.9,
      },
      2740
    );

    // รอยแยกพลังงาน 6 แฉกแผ่ออกบนพื้นในองก์ 1
    const fissureAngles = Array.from({ length: 6 }).map((_, i) => (i / 6) * Math.PI * 2 + rand(-0.15, 0.15));

    // เถาวัลย์หนาม 10 สายเลื้อยช้าๆ ในองก์ 1 (0 -> 580ms)
    const burstRoots = Array.from({ length: 10 }).map((_, i) => {
      const ang = (i / 10) * Math.PI * 2 + rand(-0.1, 0.1);
      return {
        endPt: {
          x: fxCenter.x + Math.cos(ang) * areaR * 1.0,
          y: fxCenter.y + Math.sin(ang) * areaR * 1.0,
        },
        delay: i * 26,
        bend: (i % 2 === 0 ? 1 : -1) * rand(20, 38),
        waveAmp: rand(10, 18),
        phase: rand(0, Math.PI * 2),
        vineHex: i % 3 === 0 ? '#E879F9' : i % 2 === 0 ? '#A855F7' : '#979ABA',
        thornHex: i % 2 === 0 ? '#F4DDA7' : '#F472B6',
      };
    });

    // องก์ 2: กิ่งก้านมหาพฤกษา 7 แขนง + ม่านเถาวัลย์เรืองแสงห้อยระย้าจากแต่ละกิ่ง
    const treeHeight = Math.max(162, areaR * 1.22);
    const branchSpecs = [
      { ctrlX: -38, ctrlY: -treeHeight * 0.58, tipX: -94, tipY: -treeHeight * 0.82, w: 6.8, hex: '#C084FC', drapeLen: 54 },
      { ctrlX: 40, ctrlY: -treeHeight * 0.62, tipX: 96, tipY: -treeHeight * 0.84, w: 6.8, hex: '#C084FC', drapeLen: 56 },
      { ctrlX: -20, ctrlY: -treeHeight * 0.74, tipX: -58, tipY: -treeHeight * 1.06, w: 5.4, hex: '#E879F9', drapeLen: 46 },
      { ctrlX: 22, ctrlY: -treeHeight * 0.76, tipX: 60, tipY: -treeHeight * 1.08, w: 5.4, hex: '#E879F9', drapeLen: 48 },
      { ctrlX: -52, ctrlY: -treeHeight * 0.36, tipX: -114, tipY: -treeHeight * 0.5, w: 4.8, hex: '#A855F7', drapeLen: 44 },
      { ctrlX: 52, ctrlY: -treeHeight * 0.38, tipX: 116, tipY: -treeHeight * 0.52, w: 4.8, hex: '#A855F7', drapeLen: 42 },
      { ctrlX: 0, ctrlY: -treeHeight * 0.82, tipX: 0, tipY: -treeHeight * 1.18, w: 6.2, hex: '#F4DDA7', drapeLen: 36 },
    ];

    // ดอกบัวอเมทิสต์ผลิบานไล่ทีละปลายกิ่งในองก์ 2 (760 -> 1140ms)
    branchSpecs.forEach((b, idx) => {
      const canopyFl = createPixiFlower(
        fxCenter.x + b.tipX,
        fxCenter.y + b.tipY,
        purpleArcanePalette[idx % purpleArcanePalette.length],
        '#F4DDA7',
        idx === 6 ? 1.44 : 1.08,
        6
      );
      fx.addBloom(canopyFl, 760 + idx * 60, 1.18, idx % 2 === 0 ? 0.55 : -0.55, 1980);
    });

    // ดอกบัวบนพื้นรอบวงบานตอนองก์ 3 กวาดพื้น (1180ms+)
    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, '#A855F7', '#F4DDA7', 2.55, 8), act2Start, 1.24, -0.35, 2240);
    fx.addBloom(createPixiFlower(fxCenter.x, fxCenter.y, '#E879F9', '#FFFFFF', 1.68, 8), climaxAt, 1.2, 0.52, 1680);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const fl = createPixiFlower(
        fxCenter.x + Math.cos(ang) * areaR * 0.82,
        fxCenter.y + Math.sin(ang) * areaR * 0.82,
        purpleArcanePalette[i % purpleArcanePalette.length],
        '#F4DDA7',
        1.34,
        6
      );
      fx.addBloom(fl, climaxAt + i * 48, 1.16, 0.65, 1640);
    }

    const dynamicG = new Graphics();
    dynamicG.blendMode = 'add';
    fx.addChild(dynamicG);

    fx.addUpdater((mt) => {
      dynamicG.clear();
      if (mt > 2820) return;

      const masterFade = mt < 2260 ? 0.95 : Math.max(0, 0.95 * (1 - (mt - 2260) / 560));

      // 1. องก์ 1: รอยแยกพลังงานสีม่วง-ทองแผ่ออกจากใจกลางบนพื้น
      const fisP = easeOutCubic(Math.min(1, mt / 440));
      const fisFade = mt < climaxAt ? 0.92 : Math.max(0, 0.92 * (1 - (mt - climaxAt) / 900));
      if (fisFade > 0.02) {
        for (let i = 0; i < fissureAngles.length; i++) {
          const a = fissureAngles[i];
          const rMax = areaR * 0.84 * fisP;
          const midR = rMax * 0.52;
          const mx = fxCenter.x + Math.cos(a + 0.12) * midR;
          const my = fxCenter.y + Math.sin(a + 0.12) * midR;
          const ex = fxCenter.x + Math.cos(a) * rMax;
          const ey = fxCenter.y + Math.sin(a) * rMax;

          dynamicG.moveTo(fxCenter.x, fxCenter.y).lineTo(mx, my).lineTo(ex, ey);
          dynamicG.stroke({ width: 7.5, color: hexToInt('#A855F7'), alpha: 0.45 * fisFade, cap: 'round', join: 'round' });
          dynamicG.moveTo(fxCenter.x, fxCenter.y).lineTo(mx, my).lineTo(ex, ey);
          dynamicG.stroke({ width: 2.6, color: hexToInt('#F4DDA7'), alpha: 0.9 * fisFade, cap: 'round', join: 'round' });
        }
      }

      // 2. องก์ 1 -> 3: เถาวัลย์หนาม 10 สายเลื้อยช้าๆ จากใจกลางแผ่เต็ม 5×5
      const yank = mt >= climaxAt && mt < climaxAt + 280 ? Math.sin(((mt - climaxAt) / 280) * Math.PI) : 0;
      for (const br of burstRoots) {
        const lt = mt - br.delay;
        if (lt < 0) continue;
        const growP = easeOutCubic(Math.min(1, lt / 520));
        const pts = sampleFlowingVinePoints(fxCenter, br.endPt, {
          bend: br.bend * (1 - yank * 0.42),
          waveAmp: br.waveAmp * (1 - yank * 0.35),
          waveCycles: 2.0,
          phase: br.phase + mt * 0.007,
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
          alpha: masterFade,
          leafTips: true,
        });
      }

      // 3. องก์ 2 (480ms เป็นต้นไป): ลำต้นมหาพฤกษาค่อยๆ พุ่งสูงขึ้น + กิ่ง 7 แขนง + ม่านเถาวัลย์เรืองแสงห้อยระย้า
      if (mt >= act2Start) {
        const tt = mt - act2Start;
        const treeP = easeInOutCubic(Math.min(1, tt / 640));
        const trunkTopY = fxCenter.y - treeHeight * 0.58 * treeP;

        dynamicG.moveTo(fxCenter.x, fxCenter.y + 14).lineTo(fxCenter.x, trunkTopY);
        dynamicG.stroke({ width: 28, color: hexToInt('#A855F7'), alpha: 0.38 * masterFade, cap: 'round' });
        dynamicG.moveTo(fxCenter.x, fxCenter.y + 14).lineTo(fxCenter.x, trunkTopY);
        dynamicG.stroke({ width: 13, color: hexToInt('#E879F9'), alpha: 0.84 * masterFade, cap: 'round' });
        dynamicG.moveTo(fxCenter.x, fxCenter.y + 10).lineTo(fxCenter.x, trunkTopY);
        dynamicG.stroke({ width: 4.2, color: hexToInt('#F4DDA7'), alpha: 0.94 * masterFade, cap: 'round' });

        if (treeP > 0.28) {
          const bGrow = easeOutCubic((treeP - 0.28) / 0.72);
          branchSpecs.forEach((b, idx) => {
            const sx = fxCenter.x;
            const sy = fxCenter.y - treeHeight * 0.3 * treeP;
            const cx = fxCenter.x + b.ctrlX * bGrow;
            const cy = fxCenter.y + b.ctrlY * bGrow;
            const tx = fxCenter.x + b.tipX * bGrow;
            const ty = fxCenter.y + b.tipY * bGrow;

            dynamicG.moveTo(sx, sy).quadraticCurveTo(cx, cy, tx, ty);
            dynamicG.stroke({ width: b.w * 2.1, color: hexToInt('#A855F7'), alpha: 0.32 * masterFade, cap: 'round' });
            dynamicG.moveTo(sx, sy).quadraticCurveTo(cx, cy, tx, ty);
            dynamicG.stroke({ width: b.w, color: hexToInt(b.hex), alpha: 0.92 * masterFade, cap: 'round' });
            dynamicG.moveTo(sx, sy).quadraticCurveTo(cx, cy, tx, ty);
            dynamicG.stroke({ width: Math.max(1.5, b.w * 0.32), color: 0xfffbeb, alpha: 0.86 * masterFade, cap: 'round' });

            // ม่านเถาวัลย์เรืองแสงห้อยระย้าพริ้วไหวใต้ปลายกิ่ง (เมื่อกิ่งแตกเกิน 60%)
            if (bGrow > 0.6) {
              const drapeP = easeOutCubic((bGrow - 0.6) / 0.4);
              const sway = Math.sin(mt * 0.0045 + idx * 1.3) * 8;
              const dLen = b.drapeLen * drapeP;
              for (const offset of [-0.18, 0]) {
                const bx = fxCenter.x + (b.tipX * (1 + offset)) * bGrow;
                const by = fxCenter.y + (b.tipY * (1 + offset * 0.5)) * bGrow;
                const hang = dLen * (offset === 0 ? 1 : 0.72);
                dynamicG
                  .moveTo(bx, by)
                  .quadraticCurveTo(bx + sway * 0.6, by + hang * 0.55, bx + sway, by + hang);
                dynamicG.stroke({
                  width: offset === 0 ? 2.6 : 1.7,
                  color: offset === 0 ? hexToInt('#E879F9') : hexToInt('#F4DDA7'),
                  alpha: 0.78 * drapeP * masterFade,
                  cap: 'round',
                });
              }
            }
          });
        }
      }
    });

    // องก์ 3 (1180ms ไคลแมกซ์): คลื่นพลังพฤกษา 3 ชั้นกวาดพื้น + พายุกลีบดอกไม้ + หิ่งห้อยวิญญาณ
    fx.addPillar(fxCenter.x, fxCenter.y + 24, '#C084FC', 96, 320, climaxAt, 1320);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#E879F9', 58, areaR * 2.55, climaxAt, 1080, 0.9);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#C084FC', 22, areaR * 1.18, climaxAt, 1180, 0.98);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#F4DDA7', 18, areaR * 1.28, climaxAt + 150, 1140, 0.9);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#E879F9', 14, areaR * 1.38, climaxAt + 300, 1100, 0.84);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 52, ['#A855F7', '#C084FC', '#E879F9', '#979ABA', '#F4DDA7'], {
      kind: 'petal',
      delayBase: climaxAt,
      speedMin: 55,
      speedMax: 245,
      upDraft: 48,
      spread: areaR * 0.44,
      lifeMin: 950,
      lifeMax: 1680,
      sizeMin: 18,
      sizeMax: 32,
    });
    // หิ่งห้อยวิญญาณสีทอง-ม่วง-มรกตลอยอ้อยอิ่งขึ้นฟ้า
    fx.spawnParticles(fxCenter.x, fxCenter.y, 34, ['#F4DDA7', '#E879F9', '#C084FC', '#A4D0C1'], {
      kind: 'glow',
      delayBase: climaxAt - 120,
      speedMin: 14,
      speedMax: 68,
      upDraft: 86,
      spread: areaR * 0.78,
      lifeMin: 1050,
      lifeMax: 1750,
      sizeMin: 12,
      sizeMax: 24,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 26, ['#E879F9', '#C084FC', '#F4DDA7'], {
      kind: 'star',
      delayBase: climaxAt + 30,
      speedMin: 28,
      speedMax: 135,
      upDraft: 92,
      spread: areaR * 0.72,
      sizeMin: 14,
      sizeMax: 28,
    });
  },
};