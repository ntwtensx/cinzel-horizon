import { Container, Graphics, Sprite } from 'pixi.js';
import {
  drawStrokePath,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  getGlowTexture,
  getSparkTexture,
  getStarTexture,
  getTaperedCutTexture,
  hexToInt,
  rand,
  sampleSineWavePath,
} from './pixiPrimitives.js';

const EMERALD = '#3BAD82';
const GOLD = '#EAB37B';
const MINT = '#A7F3D0';
const STAR_WHITE = '#FFFBEB';

export const PIXI_ELYSIA_HANDLERS = {
  // 1. ศรดาราโปรยปราย (Starfall Bolts) — กระสุนดาวตก 5 นัดพุ่งเฉียงจากฟากฟ้าถล่มวง 3×3
  starfall_bolts(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1850);
    const center = fxCenter;

    // วงแหวนดาราเล็งพื้นที่ 3×3
    fx.addAstrolabe(
      center.x,
      center.y,
      areaR * 0.92,
      {
        primaryHex: EMERALD,
        secondaryHex: GOLD,
        tertiaryHex: MINT,
        outerSpeed: 1.2,
        midSpeed: -1.7,
        arcInterval: 120,
      },
      1500
    );

    // จุดตกของดาวตก 5 นัด (กระจายทั่ว 3×3 + เน้นจุดเป้าหมาย)
    const impactPts = [
      hitPoints[0] || center,
      { x: center.x - areaR * 0.45, y: center.y - areaR * 0.32 },
      { x: center.x + areaR * 0.44, y: center.y - areaR * 0.25 },
      { x: center.x - areaR * 0.34, y: center.y + areaR * 0.4 },
      { x: center.x + areaR * 0.36, y: center.y + areaR * 0.34 },
    ];

    const trailG = new Graphics();
    trailG.blendMode = 'add';
    fx.addChild(trailG);

    const meteors = impactPts.map((pt, idx) => {
      const startAt = idx * 85;
      const flightDur = 230;
      const hitAt = startAt + flightDur;
      const skyPt = { x: pt.x - 125 + rand(-22, 22), y: pt.y - 260 + rand(-20, 20) };
      const mainHex = idx % 2 === 0 ? EMERALD : GOLD;

      const node = new Container();
      node.alpha = 0;

      const head = new Sprite(getTaperedCutTexture(mainHex, '#FFFFFF'));
      head.anchor.set(0.5);
      head.width = 74;
      head.height = 22;
      head.blendMode = 'add';

      const star = new Sprite(getStarTexture(STAR_WHITE));
      star.anchor.set(0.5);
      star.x = 20;
      star.width = 30;
      star.height = 30;
      star.blendMode = 'add';

      node.addChild(head, star);
      fx.addChild(node);

      fx.addGlowBurst(pt.x, pt.y, mainHex, 20, 140, hitAt, 460, 0.94);
      fx.addShockwave(pt.x, pt.y, mainHex, 8, 66, hitAt, 520, 0.9);
      fx.spawnParticles(pt.x, pt.y, 12, [EMERALD, GOLD, MINT, STAR_WHITE], {
        kind: 'star',
        delayBase: hitAt,
        speedMin: 60,
        speedMax: 195,
        sizeMin: 12,
        sizeMax: 24,
      });

      return { skyPt, pt, startAt, flightDur, hitAt, mainHex, node, star };
    });

    // ระลอกแสงปิดท้ายตรงจุดศูนย์กลาง (impactMs = 520ms)
    fx.addShockwave(center.x, center.y, GOLD, 16, areaR * 1.05, 520, 620, 0.92);
    fx.spawnParticles(center.x, center.y, 18, [EMERALD, GOLD, STAR_WHITE], {
      kind: 'spark',
      delayBase: 510,
      speedMin: 80,
      speedMax: 240,
      sizeMin: 12,
      sizeMax: 24,
    });

    fx.addUpdater((mt) => {
      trailG.clear();
      for (const m of meteors) {
        const lt = mt - m.startAt;
        if (lt < 0 || lt > m.flightDur) {
          m.node.alpha = 0;
          continue;
        }
        const p = easeOutCubic(lt / m.flightDur);
        const curX = m.skyPt.x + (m.pt.x - m.skyPt.x) * p;
        const curY = m.skyPt.y + (m.pt.y - m.skyPt.y) * p;
        const ang = Math.atan2(m.pt.y - m.skyPt.y, m.pt.x - m.skyPt.x);

        m.node.alpha = 1;
        m.node.position.set(curX, curY);
        m.node.rotation = ang;
        m.star.rotation = mt * 0.025;

        const tailP = Math.max(0, p - 0.52);
        const tailX = m.skyPt.x + (m.pt.x - m.skyPt.x) * tailP;
        const tailY = m.skyPt.y + (m.pt.y - m.skyPt.y) * tailP;
        trailG.moveTo(tailX, tailY).lineTo(curX, curY);
        trailG.stroke({ width: 7, color: hexToInt(m.mainHex), alpha: 0.72, cap: 'round' });
        trailG.moveTo(tailX, tailY).lineTo(curX, curY);
        trailG.stroke({ width: 2.5, color: 0xffffff, alpha: 0.95, cap: 'round' });
      }
    });
  },

  // 2. ม่านดารากาลพิทักษ์ (Celestial Aegis Dome) — คลื่นโดมคริสตัล 5×5 แผ่กางออกรอบตัวเอลิเซีย
  celestial_aegis_dome(fx, { fxOrigin, areaR }) {
    fx.setDuration(1950);
    const expandAt = 480;

    fx.addAstrolabe(
      fxOrigin.x,
      fxOrigin.y,
      areaR * 1.02,
      {
        primaryHex: EMERALD,
        secondaryHex: GOLD,
        tertiaryHex: MINT,
        intense: true,
        outerSpeed: 0.95,
        midSpeed: -1.35,
        arcInterval: 110,
      },
      1800
    );

    fx.addPillar(fxOrigin.x, fxOrigin.y + 18, EMERALD, 64, 240, 0, 560);
    fx.addGlowBurst(fxOrigin.x, fxOrigin.y, EMERALD, 36, areaR * 2.1, expandAt, 760, 0.88);
    fx.addShockwave(fxOrigin.x, fxOrigin.y, EMERALD, 18, areaR * 1.08, expandAt, 780, 0.96);
    fx.addShockwave(fxOrigin.x, fxOrigin.y, GOLD, 12, areaR * 1.02, expandAt + 110, 740, 0.9);

    fx.spawnParticles(fxOrigin.x, fxOrigin.y, 34, [EMERALD, GOLD, MINT, STAR_WHITE], {
      kind: 'star',
      delayBase: expandAt,
      speedMin: 55,
      speedMax: 215,
      upDraft: 24,
      sizeMin: 14,
      sizeMax: 30,
    });
  },

  // 3. มหานวดาราปะทุ (Supernova Detonation) — อัดแสงดาวเข้าจุดศูนย์กลาง -> ระเบิดมหานวดารา 5×5
  supernova_detonation(fx, { fxCenter, areaR }) {
    fx.setDuration(2200);
    const boomAt = 640;

    const coreG = new Graphics();
    coreG.blendMode = 'add';
    fx.addChild(coreG);

    fx.addAstrolabe(
      fxCenter.x,
      fxCenter.y,
      areaR * 0.95,
      {
        primaryHex: GOLD,
        secondaryHex: EMERALD,
        tertiaryHex: STAR_WHITE,
        intense: true,
        outerSpeed: 1.5,
        midSpeed: -2.2,
        arcInterval: 80,
      },
      1900
    );

    fx.addUpdater((mt) => {
      coreG.clear();
      if (mt < boomAt) {
        const p = easeInOutCubic(mt / boomAt);
        const r = Math.max(4, areaR * 0.78 * (1 - p * 0.86));
        coreG.circle(fxCenter.x, fxCenter.y, r).stroke({
          width: 3 + p * 4,
          color: hexToInt(GOLD),
          alpha: 0.4 + p * 0.58,
        });
        coreG.circle(fxCenter.x, fxCenter.y, 6 + p * 24).fill({
          color: 0xffffff,
          alpha: 0.45 + p * 0.55,
        });
      }
    });

    // จังหวะระเบิด 640ms
    fx.addGlowBurst(fxCenter.x, fxCenter.y, STAR_WHITE, 40, areaR * 2.45, boomAt, 720, 0.98);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, EMERALD, 30, areaR * 2.25, boomAt + 60, 820, 0.92);
    fx.addShockwave(fxCenter.x, fxCenter.y, GOLD, 20, areaR * 1.15, boomAt, 860, 0.98);
    fx.addShockwave(fxCenter.x, fxCenter.y, EMERALD, 14, areaR * 1.24, boomAt + 110, 840, 0.92);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 38, [GOLD, EMERALD, MINT, STAR_WHITE], {
      kind: 'star',
      delayBase: boomAt,
      speedMin: 90,
      speedMax: 310,
      sizeMin: 14,
      sizeMax: 32,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 32, [GOLD, EMERALD, STAR_WHITE], {
      kind: 'spark',
      delayBase: boomAt,
      speedMin: 120,
      speedMax: 340,
      sizeMin: 14,
      sizeMax: 28,
    });
  },

  // 4. หยาดแสงดารา (Starlight Mend) — เสาแสงและละอองดาวเยียวยาเป้าหมายเดี่ยวฉับพลัน
  starlight_mend(fx, { fxCenter, hitPoints }) {
    fx.setDuration(1450);
    const pt = hitPoints[0] || fxCenter;

    fx.addPillar(pt.x, pt.y + 18, MINT, 44, 195, 0, 760);
    fx.addGlowBurst(pt.x, pt.y, EMERALD, 18, 130, 80, 620, 0.9);
    fx.addShockwave(pt.x, pt.y, MINT, 8, 62, 160, 560, 0.88);
    fx.addShockwave(pt.x, pt.y, GOLD, 6, 48, 280, 520, 0.82);

    fx.spawnParticles(pt.x, pt.y, 22, [MINT, EMERALD, GOLD, STAR_WHITE], {
      kind: 'star',
      delayBase: 40,
      speedMin: 25,
      speedMax: 115,
      upDraft: 65,
      sizeMin: 12,
      sizeMax: 24,
    });
  },

  // 5. ตราตรึงห้วงดารา (Astral Stasis) — วงแหวนนาฬิกาดาราบีบล็อกเป้าหมายให้หยุดนิ่งทันที
  astral_stasis(fx, { fxCenter, hitPoints }) {
    fx.setDuration(1750);
    const pt = hitPoints[0] || fxCenter;
    const lockAt = 420;

    fx.addAstrolabe(
      pt.x,
      pt.y,
      58,
      {
        primaryHex: GOLD,
        secondaryHex: EMERALD,
        tertiaryHex: STAR_WHITE,
        intense: true,
        outerSpeed: 1.6,
        midSpeed: -2.2,
        arcInterval: 95,
      },
      1600
    );

    const lockG = new Graphics();
    lockG.blendMode = 'add';
    fx.addChild(lockG);

    fx.addUpdater((mt) => {
      lockG.clear();
      if (mt > 1350) return;
      const p = Math.min(1, mt / lockAt);
      const fade = mt < 980 ? 1 : Math.max(0, 1 - (mt - 980) / 370);
      const r = 74 - easeOutExpo(p) * 34;

      lockG.circle(pt.x, pt.y, r).stroke({ width: 3.2, color: hexToInt(GOLD), alpha: 0.94 * fade });
      lockG.circle(pt.x, pt.y, r * 0.72).stroke({ width: 2, color: hexToInt(EMERALD), alpha: 0.88 * fade });

      // เข็มตรึงกาลเวลา 4 ทิศ
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + (1 - p) * 0.9;
        lockG
          .moveTo(pt.x + Math.cos(a) * (r - 10), pt.y + Math.sin(a) * (r - 10))
          .lineTo(pt.x + Math.cos(a) * (r + 14), pt.y + Math.sin(a) * (r + 14));
        lockG.stroke({ width: 2.8, color: 0xffffff, alpha: fade });
      }
    });

    fx.addGlowBurst(pt.x, pt.y, GOLD, 22, 145, lockAt, 520, 0.94);
    fx.addShockwave(pt.x, pt.y, GOLD, 12, 76, lockAt, 620, 0.95);
    fx.spawnParticles(pt.x, pt.y, 20, [GOLD, EMERALD, STAR_WHITE], {
      kind: 'star',
      delayBase: lockAt,
      speedMin: 40,
      speedMax: 165,
      sizeMin: 12,
      sizeMax: 24,
    });
  },

  // 6. ★ BURST 3 องก์: ลมหายใจมังกรดารา (Astral Dragon's Breath)
  // องก์ 1 (0–620ms): วงแหวนดาราขนาดยักษ์ประกายระยิบระยับใต้เท้า
  // องก์ 2 (620–1300ms): พลังดาราหมุนวนรวมตัวเป็นแกนพลังงานสีมรกต-ทองที่ตัว
  // องก์ 3 (1300ms+): ยิงลำแสงมังกรดารากว้าง 3 ช่องพาดยาวสุดขอบแมพ!
  astral_dragons_breath(fx, { fxOrigin, fxDest, fxCenter, hitPoints, ts }) {
    fx.setDuration(3200);
    const p1 = fxOrigin;
    const rawP2 = fxDest || fxCenter;
    const dx = rawP2.x - p1.x;
    const dy = rawP2.y - p1.y;
    const rawDist = Math.hypot(dx, dy);
    const ang = rawDist > 4 ? Math.atan2(dy, dx) : 0;
    const beamLen = Math.max(ts * 8, rawDist + ts * 1.2);
    const p2 = {
      x: p1.x + Math.cos(ang) * beamLen,
      y: p1.y + Math.sin(ang) * beamLen,
    };

    const fireAt = 1300; // ตรงกับ impactMs = 1320ms
    const beamWidthPx = ts * 2.85; // กว้างครอบคลุม 3 ช่องกริดเต็มๆ

    // องก์ 1: วงแหวนดาราขนาดยักษ์ใต้เท้าเอลิเซีย
    fx.addAstrolabe(
      p1.x,
      p1.y,
      ts * 1.95,
      {
        primaryHex: EMERALD,
        secondaryHex: GOLD,
        tertiaryHex: MINT,
        intense: true,
        outerSpeed: 0.9,
        midSpeed: -1.45,
        arcInterval: 65,
      },
      2950
    );

    // ละอองดาวระยิบระยับลอยรอบวงแหวนใต้เท้าตั้งแต่ต้น
    fx.spawnParticles(p1.x, p1.y, 34, [EMERALD, GOLD, MINT, STAR_WHITE], {
      kind: 'star',
      delayBase: 40,
      spread: ts * 1.35,
      speedMin: 18,
      speedMax: 78,
      upDraft: 32,
      sizeMin: 14,
      sizeMax: 30,
      lifeMin: 900,
      lifeMax: 1650,
    });

    // องก์ 2 & 3: แกนพลังรวมตัว -> ลำแสงมังกรดารา 3 ชั้น + เกลียวคลื่นดาราคู่
    const beamG = new Graphics();
    beamG.blendMode = 'add';
    fx.addChild(beamG);

    const coreGlow = new Sprite(getGlowTexture(EMERALD));
    coreGlow.anchor.set(0.5);
    coreGlow.position.set(p1.x, p1.y);
    coreGlow.alpha = 0;
    coreGlow.blendMode = 'add';
    fx.addChild(coreGlow);

    // แรงระเบิดปากกระบอกตอนยิงลำแสงออก
    fx.addGlowBurst(p1.x, p1.y, STAR_WHITE, 46, 260, fireAt, 680, 0.98);
    fx.addShockwave(p1.x, p1.y, GOLD, 22, ts * 2.2, fireAt, 820, 0.98);
    fx.addShockwave(p1.x, p1.y, EMERALD, 16, ts * 2.5, fireAt + 110, 860, 0.92);

    // โปรยประกายดาวตามแนวลำแสงและเป้าหมายที่โดนทุกตัว
    const stepCount = Math.max(4, Math.min(10, Math.round(beamLen / (ts * 2.2))));
    for (let i = 1; i <= stepCount; i++) {
      const frac = i / stepCount;
      const sx = p1.x + Math.cos(ang) * beamLen * frac;
      const sy = p1.y + Math.sin(ang) * beamLen * frac;
      const d = fireAt + i * 35;
      fx.addShockwave(sx, sy, i % 2 === 0 ? GOLD : EMERALD, 10, ts * 1.15, d, 560, 0.72);
      fx.spawnParticles(sx, sy, 8, [EMERALD, GOLD, MINT, STAR_WHITE], {
        kind: 'star',
        delayBase: d,
        spread: ts * 0.75,
        speedMin: 45,
        speedMax: 175,
        sizeMin: 13,
        sizeMax: 28,
      });
    }

    hitPoints.forEach((pt, idx) => {
      const d = fireAt + 40 + idx * 35;
      fx.addGlowBurst(pt.x, pt.y, GOLD, 32, 185, d, 620, 0.96);
      fx.addShockwave(pt.x, pt.y, EMERALD, 12, 92, d, 680, 0.94);
      fx.spawnParticles(pt.x, pt.y, 18, [EMERALD, GOLD, STAR_WHITE], {
        kind: 'spark',
        delayBase: d,
        speedMin: 110,
        speedMax: 290,
        sizeMin: 14,
        sizeMax: 28,
      });
    });

    fx.addUpdater((mt) => {
      beamG.clear();

      if (mt < fireAt) {
        // องก์ 1-2: รวมพลังเป็นลูกแก้วดาราที่ตัวเอลิเซีย
        const p = easeInOutCubic(mt / fireAt);
        const sz = 36 + p * 175 + Math.sin(mt * 0.04) * 10;
        coreGlow.width = sz;
        coreGlow.height = sz;
        coreGlow.alpha = 0.25 + p * 0.72;

        // เส้นเล็งดาราบางๆ บอกทิศทางก่อนลำแสงระเบิด
        if (mt > 520) {
          const aimP = (mt - 520) / (fireAt - 520);
          beamG.moveTo(p1.x, p1.y).lineTo(p2.x, p2.y);
          beamG.stroke({
            width: 3 + aimP * 14,
            color: hexToInt(EMERALD),
            alpha: aimP * 0.42,
            cap: 'round',
          });
          beamG.moveTo(p1.x, p1.y).lineTo(p2.x, p2.y);
          beamG.stroke({
            width: 1.5 + aimP * 4,
            color: hexToInt(GOLD),
            alpha: aimP * 0.72,
            cap: 'round',
          });
        }

        // แกนลูกแก้วสีขาวทองใจกลาง
        beamG.circle(p1.x, p1.y, 8 + p * 26).fill({ color: 0xffffff, alpha: 0.4 + p * 0.6 });
        beamG.circle(p1.x, p1.y, 12 + p * 34).stroke({
          width: 3.5,
          color: hexToInt(GOLD),
          alpha: 0.5 + p * 0.5,
        });
        return;
      }

      // องก์ 3: ลำแสงมังกรดาราพุ่งสุดขอบแมพ (1300–3100ms)
      const bt = mt - fireAt;
      const beamDur = 1750;
      if (bt > beamDur) {
        coreGlow.alpha = 0;
        return;
      }

      const bp = bt / beamDur;
      const extendP = easeOutExpo(Math.min(1, bt / 150));
      const fade = bp < 0.58 ? 1 : Math.max(0, 1 - (bp - 0.58) / 0.42);
      const pulse = 0.92 + Math.sin(bt * 0.038) * 0.1;

      const curEnd = {
        x: p1.x + Math.cos(ang) * beamLen * extendP,
        y: p1.y + Math.sin(ang) * beamLen * extendP,
      };

      coreGlow.width = 210 * pulse;
      coreGlow.height = 210 * pulse;
      coreGlow.alpha = fade * 0.9;

      // ชั้นนอกสุด (มรกตดารากว้างเต็ม 3 ช่อง)
      beamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
      beamG.stroke({
        width: beamWidthPx * pulse * (0.45 + fade * 0.55),
        color: hexToInt(EMERALD),
        alpha: 0.38 * fade,
        cap: 'round',
      });

      // ชั้นกลาง (ทองดารา)
      beamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
      beamG.stroke({
        width: beamWidthPx * 0.58 * pulse * (0.45 + fade * 0.55),
        color: hexToInt(GOLD),
        alpha: 0.68 * fade,
        cap: 'round',
      });

      // แกนขาวสว่างจ้าตรงกลางลำแสง
      beamG.moveTo(p1.x, p1.y).lineTo(curEnd.x, curEnd.y);
      beamG.stroke({
        width: beamWidthPx * 0.24 * pulse * (0.45 + fade * 0.55),
        color: 0xffffff,
        alpha: 0.96 * fade,
        cap: 'round',
      });

      // เกลียวคลื่นพลังมังกร 2 สายพันรอบลำแสง
      const wave1 = sampleSineWavePath(p1, curEnd, 4.5, beamWidthPx * 0.38, -bt * 0.018, 36);
      const wave2 = sampleSineWavePath(p1, curEnd, 4.5, beamWidthPx * 0.38, -bt * 0.018 + Math.PI, 36);
      drawStrokePath(beamG, wave1, { colorHex: MINT, width: 6.5 * fade, alpha: 0.85 * fade });
      drawStrokePath(beamG, wave2, { colorHex: GOLD, width: 6.5 * fade, alpha: 0.85 * fade });
    });
  },
};