import { Container, Graphics, Sprite, Text } from 'pixi.js';
import {
  drawStrokePath,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  getBeamPillarTexture,
  getCrescentTexture,
  getGlowTexture,
  getStarTexture,
  hexToInt,
  rand,
  sampleSpiralPath,
} from './pixiPrimitives.js';

export const PIXI_DEMIAN_HANDLERS = {
  // 1. ★ REBURST: คอร์ดพิณเชือดเฉือน (Vicious Chord) — ไร้เส้นตรง! ดีดเงาพิณ 5 เส้น -> คลื่นเสียงโค้ง 3 ชั้นขนาดใหญ่ผ่าไปพร้อมหางริบบิ้นและโน้ตลอยตาม
  vicious_chord(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1960);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy) || 1;
    const rad = Math.atan2(dy, dx);
    const nx = -dy / dist;
    const ny = dx / dist;

    const launchAt = 260; // 0-260ms ดีดสายพิณ 5 เส้น
    const impactAt = 620; // 260-620ms คลื่นเสียงโค้งขนาดใหญ่ผ่าอากาศเข้าเป้า (ตรง impactMs = 620)
    const flightDur = impactAt - launchAt;

    fx.addGlowBurst(p1.x, p1.y, '#ECC35A', 20, 110, 0, 520, 0.86);
    fx.addShockwave(p1.x, p1.y, '#ECC35A', 10, 52, launchAt, 360, 0.84);

    // 1. เงาโครงพิณ 5 เส้นโปร่งแสงโผล่ตรงตัวเดเมียนและสั่นตอนดีดคอร์ด (0-560ms)
    const harpG = new Graphics();
    harpG.position.set(p1.x, p1.y);
    harpG.rotation = rad;
    harpG.blendMode = 'add';

    // 2. หางริบบิ้นคลื่นเสียงโค้งพริ้ว 3 เส้นลากตามหลังคลื่นจันทร์เสี้ยว (ไม่ใช่เส้นตรง)
    const ribbonG = new Graphics();
    ribbonG.blendMode = 'add';

    // 3. คลื่นเสียงจันทร์เสี้ยวขนาดใหญ่ 3 ชั้นซ้อนกันพุ่งผ่าออกไปข้างหน้า
    const waveHead = new Container();
    waveHead.position.set(p1.x, p1.y);
    waveHead.rotation = rad;
    waveHead.alpha = 0;

    const crestOuter = new Sprite(getCrescentTexture('#A855F7', '#F43F5E', 178));
    crestOuter.anchor.set(0.5);
    crestOuter.x = -8;
    crestOuter.width = 112;
    crestOuter.height = 128;
    crestOuter.blendMode = 'add';

    const crestMid = new Sprite(getCrescentTexture('#F43F5E', '#ECC35A', 165));
    crestMid.anchor.set(0.5);
    crestMid.x = 2;
    crestMid.width = 96;
    crestMid.height = 108;
    crestMid.blendMode = 'add';

    const crestCore = new Sprite(getCrescentTexture('#ECC35A', '#FFFFFF', 148));
    crestCore.anchor.set(0.5);
    crestCore.x = 10;
    crestCore.width = 74;
    crestCore.height = 84;
    crestCore.blendMode = 'add';

    const waveGlow = new Sprite(getGlowTexture('#ECC35A'));
    waveGlow.anchor.set(0.5);
    waveGlow.x = 6;
    waveGlow.width = 88;
    waveGlow.height = 88;
    waveGlow.alpha = 0.72;
    waveGlow.blendMode = 'add';

    waveHead.addChild(waveGlow, crestOuter, crestMid, crestCore);
    fx.addChild(ribbonG, harpG, waveHead);

    // 4. ละอองประกาย + โน้ตดนตรี 7 ตัวปลิวลากทิ้งไว้ตามเส้นทางที่คลื่นเสียงผ่าผ่าน
    const trailNotes = ['♪', '♫', '♯', '♬', '♪', '♫', '✦'].map((glyph, i) => {
      const ratio = 0.14 + (i / 6) * 0.78;
      const side = i % 2 === 0 ? 1 : -1;
      const lat = side * rand(16, 36);
      const basePos = {
        x: p1.x + dx * ratio + nx * lat,
        y: p1.y + dy * ratio + ny * lat,
      };
      const palette = ['#ECC35A', '#F43F5E', '#C084FC', '#FFFBEB'];
      const node = new Text({
        text: glyph,
        style: {
          fontFamily: 'Cinzel, Noto Sans Thai, serif',
          fontSize: Math.round(rand(16, 24)),
          fontWeight: 'bold',
          fill: palette[i % palette.length],
          stroke: { color: 0x090b12, width: 2.2 },
        },
      });
      node.anchor.set(0.5);
      node.position.set(basePos.x, basePos.y);
      node.alpha = 0;
      node.blendMode = 'add';
      fx.addChild(node);

      const spawnAt = launchAt + Math.round(ratio * flightDur);
      return { node, basePos, spawnAt, driftX: nx * side * rand(10, 24), driftY: rand(-26, -46), phase: i * 1.1 };
    });

    const trailHistory = [];
    const ribbonLanes = [
      { lat: -22, amp: 13, freq: 0.025, hex: '#A855F7', w: 5.0 },
      { lat: 0, amp: 11, freq: 0.032, hex: '#ECC35A', w: 6.4 },
      { lat: 22, amp: 13, freq: 0.028, hex: '#F43F5E', w: 5.0 },
    ];

    fx.addUpdater((mt) => {
      // เงาพิณ 5 เส้นสั่นตอนดีดคอร์ด (0-560ms)
      harpG.clear();
      if (mt < 560) {
        const hp = mt / 560;
        const hAlpha = hp < 0.16 ? hp / 0.16 : Math.max(0, 1 - (hp - 0.16) / 0.84);
        const sc = 0.6 + easeOutExpo(Math.min(1, hp / 0.24)) * 0.48;
        harpG.scale.set(sc);

        harpG.moveTo(-15, -36).quadraticCurveTo(20, -34, 26, 0).quadraticCurveTo(20, 34, -15, 36);
        harpG.stroke({ width: 3.0, color: hexToInt('#ECC35A'), alpha: hAlpha * 0.92, cap: 'round' });
        harpG.moveTo(-15, -36).lineTo(-15, 36);
        harpG.stroke({ width: 3.2, color: 0xfffbeb, alpha: hAlpha * 0.86, cap: 'round' });

        const strColors = ['#F43F5E', '#ECC35A', '#FFFBEB', '#ECC35A', '#A855F7'];
        for (let i = 0; i < 5; i++) {
          const yOff = -24 + i * 12;
          const xEnd = 22 - Math.abs(i - 2) * 3.8;
          const vib = Math.sin(mt * 0.095 + i * 1.35) * 6.5 * (1 - hp);
          harpG.moveTo(-14, yOff).quadraticCurveTo(3, yOff + vib, xEnd, yOff);
          harpG.stroke({ width: 1.9, color: hexToInt(strColors[i]), alpha: hAlpha * 0.95 });
        }
      }

      // คลื่นเสียงจันทร์เสี้ยว 3 ชั้นผ่าอากาศออกไปพร้อมหางริบบิ้นโค้งพริ้ว
      ribbonG.clear();
      if (mt >= launchAt && mt <= impactAt + 420) {
        const ft = mt - launchAt;
        const u = easeOutCubic(Math.min(1, ft / flightDur));
        const overRun = ft > flightDur ? ((ft - flightDur) / 420) * 34 : 0;
        const curX = p1.x + dx * u + Math.cos(rad) * overRun;
        const curY = p1.y + dy * u + Math.sin(rad) * overRun;

        const headFade = ft <= flightDur ? Math.min(1, ft / 60) : Math.max(0, 1 - (ft - flightDur) / 260);
        waveHead.position.set(curX, curY);
        waveHead.alpha = headFade;
        const sc = 0.62 + u * 0.62 + (ft > flightDur ? ((ft - flightDur) / 260) * 0.25 : 0);
        waveHead.scale.set(sc * 0.95, sc * 1.12);

        if (ft <= flightDur + 80) {
          trailHistory.push({ x: curX, y: curY, t: mt });
          if (trailHistory.length > 16) trailHistory.shift();
        }

        // วาดหางริบบิ้นคลื่นเสียงโค้งพริ้ว 3 เส้น (เรียวแหลมหายไปด้านหลัง)
        const ribbonFade = ft <= flightDur ? 1 : Math.max(0, 1 - (ft - flightDur) / 400);
        if (trailHistory.length >= 3 && ribbonFade > 0.02) {
          for (const lane of ribbonLanes) {
            const segCount = trailHistory.length - 1;
            for (let i = 0; i < segCount; i++) {
              const frac = (i + 1) / segCount;
              const a = trailHistory[i];
              const b = trailHistory[i + 1];
              const waveA = Math.sin(mt * lane.freq + i * 0.72) * lane.amp * (1 - frac * 0.35);
              const waveB = Math.sin(mt * lane.freq + (i + 1) * 0.72) * lane.amp * (1 - frac * 0.35);
              const ax = a.x + nx * (lane.lat * frac + waveA);
              const ay = a.y + ny * (lane.lat * frac + waveA);
              const bx = b.x + nx * (lane.lat * frac + waveB);
              const by = b.y + ny * (lane.lat * frac + waveB);

              ribbonG.moveTo(ax, ay).lineTo(bx, by);
              ribbonG.stroke({
                width: Math.max(1.2, lane.w * frac),
                color: hexToInt(lane.hex),
                alpha: frac * frac * 0.82 * ribbonFade,
                cap: 'round',
              });
            }
          }
        }
      } else {
        waveHead.alpha = 0;
      }

      // อัปเดตโน้ตดนตรีที่ปลิวลากตามทาง
      for (const tn of trailNotes) {
        const lt = mt - tn.spawnAt;
        if (lt < 0 || lt > 880) {
          tn.node.alpha = 0;
          continue;
        }
        const p = lt / 880;
        tn.node.position.set(
          tn.basePos.x + tn.driftX * p + Math.sin(p * 6 + tn.phase) * 7,
          tn.basePos.y + tn.driftY * p
        );
        tn.node.alpha = p < 0.16 ? p / 0.16 : Math.pow(1 - (p - 0.16) / 0.84, 1.35) * 0.94;
      }
    });

    // จังหวะปะทะปลายทาง (620ms): คลื่นเสียงผ่าสะท้อน 2 ชั้น + ช็อกเวฟ 3 สี + โน้ตแตกกระจาย
    const hitSlash = new Container();
    hitSlash.position.set(p2.x, p2.y);
    hitSlash.rotation = rad - 0.45;
    const sc1 = new Sprite(getCrescentTexture('#F43F5E', '#FFFBEB', 180));
    sc1.anchor.set(0.5);
    sc1.width = 132;
    sc1.height = 132;
    sc1.blendMode = 'add';
    const sc2 = new Sprite(getCrescentTexture('#ECC35A', '#FFFFFF', 155));
    sc2.anchor.set(0.5);
    sc2.width = 96;
    sc2.height = 96;
    sc2.blendMode = 'add';
    hitSlash.addChild(sc1, sc2);
    fx.addSlash(hitSlash, impactAt, 580, 2.2);

    fx.addGlowBurst(p2.x, p2.y, '#F43F5E', 28, 162, impactAt, 540, 0.96);
    fx.addShockwave(p2.x, p2.y, '#ECC35A', 12, 82, impactAt, 620, 0.96);
    fx.addShockwave(p2.x, p2.y, '#F43F5E', 10, 66, impactAt + 60, 560, 0.88);
    fx.addShockwave(p2.x, p2.y, '#A855F7', 8, 52, impactAt + 120, 520, 0.8);

    fx.spawnFloatGlyphs(p2.x, p2.y, ['♪', '♫', '♯', '♬'], ['#ECC35A', '#F43F5E', '#E879F9', '#FFFBEB'], 6, 48, impactAt);
    fx.spawnParticles(p2.x, p2.y, 26, ['#ECC35A', '#F43F5E', '#C084FC', '#FFFBEB'], {
      kind: 'spark',
      delayBase: impactAt,
      speedMin: 85,
      speedMax: 255,
    });
    fx.spawnParticles(p2.x, p2.y, 14, ['#ECC35A', '#F43F5E', '#FFFBEB'], {
      kind: 'star',
      delayBase: impactAt + 20,
      sizeMin: 12,
      sizeMax: 24,
    });
  },

  // 2. ★ REBURST: ซิมโฟนีเยียวยา (Symphony of Healing) — คลื่นริบบิ้นกุญแจซอลสีทองกวาดออกรอบวง (0-400ms) -> เสาแสงมรกตลอยขึ้นบนเพื่อน
  symphony_of_healing(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2060);
    const bloomAt = 380;

    fx.addSigil(
      'demian',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.96,
      {
        primaryHex: '#6EE7B7',
        secondaryHex: '#ECC35A',
        tertiaryHex: '#38BDF8',
        outerSpeed: 0.44,
        midSpeed: -0.68,
      },
      1920
    );

    // คลื่นริบบิ้นกุญแจซอลสีทอง + บรรทัด 5 เส้นค่อยๆ คลี่กวาดขยายออกรอบวง (0-420ms)
    const sweepG = new Graphics();
    sweepG.blendMode = 'add';

    const leadClef = new Text({
      text: '𝄞',
      style: {
        fontFamily: 'Cinzel, serif',
        fontSize: 34,
        fontWeight: 'bold',
        fill: '#ECC35A',
        stroke: { color: 0x090b12, width: 3 },
      },
    });
    leadClef.anchor.set(0.5);
    leadClef.alpha = 0;
    leadClef.blendMode = 'add';
    fx.addChild(sweepG, leadClef);

    const staffColors = ['#34D399', '#6EE7B7', '#ECC35A', '#38BDF8', '#FFFBEB'];

    fx.addUpdater((mt) => {
      sweepG.clear();
      if (mt > 1750) {
        leadClef.alpha = 0;
        return;
      }

      const openP = easeOutCubic(Math.min(1, mt / 460));
      const fade = mt < 1260 ? 0.9 : Math.max(0, 0.9 * (1 - (mt - 1260) / 490));
      const sweepRad = openP * Math.PI * 1.85;
      const baseRot = (mt / 1000) * 0.85;

      staffColors.forEach((hex, idx) => {
        const r = areaR * (0.48 + idx * 0.1) * (0.35 + openP * 0.65);
        const startA = baseRot + idx * 0.32;
        const endA = startA + Math.max(0.25, sweepRad);
        sweepG.moveTo(fxCenter.x + Math.cos(startA) * r, fxCenter.y + Math.sin(startA) * r);
        sweepG.arc(fxCenter.x, fxCenter.y, r, startA, endA);
        sweepG.stroke({ width: idx === 2 ? 4.2 : 2.8, color: hexToInt(hex), alpha: fade, cap: 'round' });
      });

      // กุญแจซอลสีทองวิ่งนำหน้าปลายริบบิ้นรอบวง
      const clefR = areaR * 0.72 * (0.35 + openP * 0.65);
      const clefA = baseRot + 0.64 + sweepRad;
      leadClef.position.set(fxCenter.x + Math.cos(clefA) * clefR, fxCenter.y + Math.sin(clefA) * clefR);
      leadClef.alpha = fade;
      leadClef.scale.set(0.65 + openP * 0.45);
    });

    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#6EE7B7', 40, areaR * 1.88, 120, 960, 0.62);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#ECC35A', 16, areaR * 1.04, 160, 920, 0.9);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#34D399', 14, areaR * 1.08, bloomAt, 940, 0.94);

    // เสาแสงมรกตและโน้ตเยียวยาค่อยๆ ลอยขึ้นบนตัวพันธมิตรแต่ละคนหลังริบบิ้นกวาดถึง
    hitPoints.forEach((pt, idx) => {
      const d = bloomAt + idx * 55;
      fx.addPillar(pt.x, pt.y + 18, '#6EE7B7', 34, 170, d, 1080);
      fx.addGlowBurst(pt.x, pt.y, '#ECC35A', 20, 104, d + 20, 720, 0.8);
      fx.addShockwave(pt.x, pt.y, '#6EE7B7', 10, 50, d + 20, 680, 0.88);
    });

    fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '𝄞', '♬'], ['#6EE7B7', '#ECC35A', '#38BDF8', '#FFFBEB'], 14, areaR * 0.86, 200);
    fx.spawnParticles(fxCenter.x, fxCenter.y, 34, ['#6EE7B7', '#ECC35A', '#38BDF8', '#FFFBEB'], {
      kind: 'glow',
      delayBase: 220,
      speedMin: 16,
      speedMax: 72,
      upDraft: 82,
      spread: areaR * 0.64,
      sizeMin: 14,
      sizeMax: 28,
    });
  },

  // 3. ★ REBURST: ลำนำผู้กล้า (Ballad of Valor) — คลื่นแตรศึก 3 ระลอก + มงกุฎทองก่อตัวกลางอากาศแล้วลดระดับสวมเหนือหัวเพื่อน
  ballad_of_valor(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2080);
    const crownLandAt = 500; // ตรง impactMs = 520ms

    const sunburst = new Container();
    sunburst.position.set(fxCenter.x, fxCenter.y);
    const sunG = new Graphics();
    sunG.blendMode = 'add';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const half = 0.095;
      const rayLen = i % 2 === 0 ? areaR * 0.98 : areaR * 0.74;
      sunG
        .moveTo(0, 0)
        .lineTo(Math.cos(a - half) * rayLen, Math.sin(a - half) * rayLen)
        .lineTo(Math.cos(a + half) * rayLen, Math.sin(a + half) * rayLen)
        .closePath();
      const fillHex = i % 3 === 0 ? '#F59E0B' : i % 2 === 0 ? '#ECC35A' : '#F43F5E';
      sunG.fill({ color: hexToInt(fillHex), alpha: i % 3 === 0 ? 0.34 : 0.4 });
    }
    sunburst.addChild(sunG);
    fx.addSpinner(sunburst, 0.58, 1, 1900);

    fx.addSigil(
      'demian',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.9,
      {
        primaryHex: '#ECC35A',
        secondaryHex: '#F59E0B',
        tertiaryHex: '#F43F5E',
        intense: true,
        outerSpeed: -0.52,
        midSpeed: 0.8,
      },
      1880
    );

    // คลื่นแตรศึก 3 ระลอกจังหวะปลุกใจ
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#F59E0B', 42, areaR * 1.76, 0, 920, 0.72);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#ECC35A', 16, areaR * 1.08, 0, 860, 0.96);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#F59E0B', 12, areaR * 0.98, 180, 840, 0.88);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#F43F5E', 10, areaR * 0.88, 360, 820, 0.82);

    // มงกุฎผู้กล้าก่อตัวกลางอากาศสูงเหนือหัว (180ms) แล้วค่อยๆ ลดระดับลงสวมที่ 500ms
    const crowns = hitPoints.map((pt, idx) => {
      const formAt = 170 + idx * 35;
      const landAt = crownLandAt + idx * 35;

      fx.addPillar(pt.x, pt.y + 20, '#ECC35A', 36, 195, landAt - 20, 1040);
      fx.addShockwave(pt.x, pt.y, '#ECC35A', 10, 62, landAt, 720, 0.94);
      fx.addGlowBurst(pt.x, pt.y - 26, '#FFFBEB', 16, 98, landAt, 520, 0.9);

      const crownWrap = new Container();
      crownWrap.position.set(pt.x, pt.y - 76);
      crownWrap.alpha = 0;

      const cg = new Graphics();
      cg.blendMode = 'add';
      cg.moveTo(-20, 7)
        .lineTo(-24, -11)
        .lineTo(-9, -2)
        .lineTo(0, -18)
        .lineTo(9, -2)
        .lineTo(24, -11)
        .lineTo(20, 7)
        .closePath();
      cg.fill({ color: hexToInt('#F59E0B'), alpha: 0.48 });
      cg.stroke({ width: 2.8, color: hexToInt('#FFFBEB'), alpha: 0.96, join: 'round' });

      // ริบบิ้นแตรศึกโค้งโอบสองข้าง
      cg.moveTo(-28, 13).quadraticCurveTo(-36, -4, -24, -18);
      cg.stroke({ width: 2.6, color: hexToInt('#ECC35A'), alpha: 0.9, cap: 'round' });
      cg.moveTo(28, 13).quadraticCurveTo(36, -4, 24, -18);
      cg.stroke({ width: 2.6, color: hexToInt('#ECC35A'), alpha: 0.9, cap: 'round' });

      const topStar = new Sprite(getStarTexture('#FFFBEB'));
      topStar.anchor.set(0.5);
      topStar.position.set(0, -19);
      topStar.width = 24;
      topStar.height = 24;
      topStar.blendMode = 'add';

      crownWrap.addChild(cg, topStar);
      fx.addChild(crownWrap);

      return { node: crownWrap, star: topStar, topY: pt.y - 76, restY: pt.y - 34, formAt, landAt };
    });

    fx.addUpdater((mt) => {
      for (const c of crowns) {
        if (mt < c.formAt || mt > c.landAt + 1200) {
          c.node.alpha = 0;
          continue;
        }
        if (mt < c.landAt) {
          // ก่อตัวกลางอากาศแล้วค่อยๆ ลดระดับลงมาสวมเหนือหัวเพื่อน
          const p = easeInOutCubic((mt - c.formAt) / (c.landAt - c.formAt));
          c.node.y = c.topY + (c.restY - c.topY) * p;
          c.node.scale.set(0.52 + p * 0.58);
          c.node.alpha = Math.min(0.96, p * 1.4);
        } else {
          // สวมเสร็จแล้วลอยเปล่งประกายนิ่งๆ ก่อนจาง
          const after = mt - c.landAt;
          const p = after / 1200;
          const pop = after < 160 ? 1.1 + Math.sin((after / 160) * Math.PI) * 0.14 : 1.06;
          c.node.y = c.restY + Math.sin(after * 0.008) * 3;
          c.node.scale.set(pop);
          c.node.alpha = p < 0.65 ? 0.96 : Math.max(0, (1 - (p - 0.65) / 0.35) * 0.96);
        }
        c.star.rotation = (mt / 1000) * 3.0;
      }
    });

    fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♫', '★', '𝄞'], ['#ECC35A', '#F59E0B', '#FFFBEB'], 12, areaR * 0.8, 120);
    fx.spawnParticles(fxCenter.x, fxCenter.y, 34, ['#ECC35A', '#F59E0B', '#F43F5E', '#FFFBEB'], {
      kind: 'star',
      delayBase: crownLandAt - 60,
      speedMin: 46,
      speedMax: 180,
      upDraft: 84,
      spread: areaR * 0.58,
      sizeMin: 14,
      sizeMax: 28,
    });
  },

  // 4. ★ REBURST: ท่วงทำนองต้องมนต์ (Melody of Mesmerism) — ก้นหอยหมุนเนิบๆ น่าหลงใหล + วงคลื่นลวงตากะพริบเป็นจังหวะรอบศัตรู
  melody_of_mesmerism(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2060);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 16, ['#4F374F', '#7C3B4F', '#3B0764'], {
      kind: 'smoke',
      speedMin: 12,
      speedMax: 46,
      spread: areaR * 0.58,
      sizeMin: 60,
      sizeMax: 112,
      lifeMin: 1250,
      lifeMax: 1920,
    });

    fx.addSigil(
      'demian',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.92,
      {
        primaryHex: '#EC4899',
        secondaryHex: '#A855F7',
        tertiaryHex: '#ECC35A',
        outerSpeed: 0.34,
        midSpeed: -0.56,
      },
      1900
    );

    // ก้นหอย 3 สีหมุนเนิบๆ สะกดจิต (-1.15 rad/s)
    const hypno = new Container();
    hypno.position.set(fxCenter.x, fxCenter.y);
    const hypG = new Graphics();
    hypG.blendMode = 'add';
    const spiralPalette = ['#EC4899', '#A855F7', '#ECC35A'];
    spiralPalette.forEach((hex, idx) => {
      const off = (idx * Math.PI * 2) / 3;
      drawStrokePath(hypG, sampleSpiralPath(0, 0, 8, areaR * 0.98, 3.0, off, 52), {
        colorHex: hex,
        width: idx === 0 ? 5.6 : 3.4,
        alpha: 0.9,
      });
    });
    hypno.addChild(hypG);
    fx.addSpinner(hypno, -1.15, 1, 1900);

    // วงคลื่นลวงตากะพริบเป็นจังหวะซ้อนกัน 3 ชั้นรอบศัตรูแต่ละตัว
    const pulseG = new Graphics();
    pulseG.blendMode = 'add';
    fx.addChild(pulseG);

    fx.addUpdater((mt) => {
      pulseG.clear();
      if (mt > 1750) return;
      const masterA = mt < 1300 ? Math.min(1, mt / 200) : Math.max(0, 1 - (mt - 1300) / 450);

      for (const pt of hitPoints) {
        for (let k = 0; k < 2; k++) {
          const cycle = ((mt + k * 340) % 680) / 680;
          const r = 46 - cycle * 34;
          const a = Math.sin(cycle * Math.PI) * 0.85 * masterA;
          pulseG.circle(pt.x, pt.y, Math.max(4, r)).stroke({
            width: 2.4,
            color: k === 0 ? hexToInt('#EC4899') : hexToInt('#A855F7'),
            alpha: a,
          });
        }
      }
    });

    for (const pt of hitPoints) {
      fx.addGlowBurst(pt.x, pt.y, '#EC4899', 22, 110, 240, 760, 0.78);
      fx.addShockwave(pt.x, pt.y, '#A855F7', 52, 10, 380, 720, 0.88);
      fx.spawnFloatGlyphs(pt.x, pt.y - 16, ['♪', '✦', '♫'], ['#EC4899', '#C084FC', '#ECC35A'], 5, 32, 240);
    }

    fx.spawnParticles(fxCenter.x, fxCenter.y, 28, ['#EC4899', '#A855F7', '#ECC35A', '#38BDF8'], {
      kind: 'glow',
      speedMin: 18,
      speedMax: 78,
      spread: areaR * 0.56,
    });
  },

  // 5. ★ REBURST: ตำนานแห่งความยืนหยัด (Epic Tale of Resilience) — กระจกสี 12 ช่องค่อยๆ สว่างไล่ตามเข็มนาฬิกาจนครบวงแล้วล็อกเป็นเกราะ (540ms)
  epic_tale_of_resilience(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2040);
    const lockAt = 540; // ตรง impactMs = 540ms

    const glassColors = ['#7C3B4F', '#ECC35A', '#6366F1', '#38BDF8', '#EC4899', '#F59E0B'];
    const rOuter = areaR * 0.94;

    // หน้าต่างกุหลาบกระจกสี 12 ช่องที่ค่อยๆ จุดไฟสว่างทีละช่องตามเข็มนาฬิกา (0-540ms)
    const roseG = new Graphics();
    roseG.position.set(fxCenter.x, fxCenter.y);
    roseG.blendMode = 'add';
    fx.addChild(roseG);

    fx.addSigil(
      'demian',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.98,
      {
        primaryHex: '#ECC35A',
        secondaryHex: '#38BDF8',
        tertiaryHex: '#EC4899',
        outerSpeed: -0.32,
        midSpeed: 0.52,
      },
      1880
    );

    fx.addUpdater((mt) => {
      roseG.clear();
      if (mt > 1860) return;

      const masterFade = mt < 1380 ? 1 : Math.max(0, 1 - (mt - 1380) / 480);
      roseG.rotation = (mt / 1000) * 0.28;

      const lockFlash = mt >= lockAt && mt < lockAt + 220 ? Math.sin(((mt - lockAt) / 220) * Math.PI) : 0;

      for (let i = 0; i < 12; i++) {
        const panelAt = i * 42; // ช่องที่ 0 -> 11 สว่างครบที่ ~500ms
        if (mt < panelAt) continue;

        const litP = easeOutExpo(Math.min(1, (mt - panelAt) / 140));
        const a0 = (i / 12) * Math.PI * 2 - Math.PI / 2;
        const a1 = ((i + 1) / 12) * Math.PI * 2 - Math.PI / 2 - 0.03;

        roseG.moveTo(0, 0).lineTo(Math.cos(a0) * rOuter, Math.sin(a0) * rOuter);
        roseG.arc(0, 0, rOuter, a0, a1);
        roseG.closePath();
        roseG.fill({
          color: hexToInt(glassColors[i % glassColors.length]),
          alpha: (0.28 + lockFlash * 0.24) * litP * masterFade,
        });
        roseG.stroke({
          width: 1.6 + lockFlash * 1.4,
          color: lockFlash > 0.3 ? 0xfffbeb : hexToInt('#ECC35A'),
          alpha: 0.88 * litP * masterFade,
        });
      }

      // ขอบวงนอกและวงในสว่างสมบูรณ์เมื่อครบวง
      const rimP = Math.min(1, mt / lockAt);
      roseG.circle(0, 0, rOuter + 2).stroke({
        width: 3.4 + lockFlash * 2,
        color: hexToInt('#ECC35A'),
        alpha: (0.45 + rimP * 0.5) * masterFade,
      });
      roseG.circle(0, 0, rOuter * 0.52).stroke({
        width: 2.0,
        color: 0xfffbeb,
        alpha: rimP * 0.9 * masterFade,
      });
    });

    // จังหวะล็อกเกราะวิหาร (540ms)
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#ECC35A', 30, areaR * 1.9, lockAt, 640, 0.82);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#ECC35A', 18, areaR * 1.12, lockAt, 820, 0.96);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#38BDF8', 14, areaR * 0.98, lockAt + 90, 760, 0.86);

    for (const pt of hitPoints) {
      const allySig = fx.addSigil(
        'demian',
        pt.x,
        pt.y,
        40,
        {
          primaryHex: '#ECC35A',
          secondaryHex: '#38BDF8',
          tertiaryHex: '#FFFBEB',
          outerSpeed: -0.9,
          midSpeed: 1.25,
        },
        1800
      );
      allySig.container.visible = false;
      fx.addUpdater((mt) => {
        if (mt >= lockAt) allySig.container.visible = true;
      });
      fx.addGlowBurst(pt.x, pt.y, '#ECC35A', 18, 98, lockAt, 580, 0.82);
      fx.addShockwave(pt.x, pt.y, '#38BDF8', 10, 50, lockAt + 20, 620, 0.88);
    }

    fx.spawnParticles(fxCenter.x, fxCenter.y, 32, ['#ECC35A', '#38BDF8', '#EC4899', '#FFFBEB'], {
      kind: 'star',
      delayBase: lockAt,
      speedMin: 28,
      speedMax: 120,
      upDraft: 54,
      spread: areaR * 0.58,
    });
  },

  // 6. ★ REBURST 3 องก์: ปัจฉิมบทคีตกาล (Grand Finale)
  // องก์ 1 (0-550ms): สปอตไลต์เวที 5 สีส่ายกวาดลงมาจากมุมบนบรรจบกลางเวที + บรรทัด 5 เส้นคลี่กางเป็นวง
  // องก์ 2 (550-1250ms): วง Equalizer เต้นกระแทก Crescendo 3 จังหวะ (640 / 870 / 1100ms) ส่งริบบิ้นทองและกุญแจซอลหมุนวนขึ้นฟ้า
  // องก์ 3 (1250-2980ms): ระเบิดม่านแสงทอง + พลุประกายดาวคอนเฟตติและคลื่นผลักศัตรู 4 สี
  grand_finale(fx, { fxCenter, areaR }) {
    fx.setDuration(2980);
    const climaxAt = 1250; // ตรง impactMs = 1260ms

    // สปอตไลต์เวที 5 สีที่ส่ายกวาดจากด้านนอกเข้าบรรจบกลางเวที (องก์ 1 -> ค้างสว่าง -> ระเบิดในองก์ 3)
    const beamSpecs = [
      { hex: '#F43F5E', width: 58, height: 320, startDeg: -68, endDeg: -22 },
      { hex: '#34D399', width: 46, height: 300, startDeg: -48, endDeg: -40 },
      { hex: '#ECC35A', width: 96, height: 345, startDeg: 0, endDeg: 0 },
      { hex: '#38BDF8', width: 46, height: 300, startDeg: 48, endDeg: 40 },
      { hex: '#A855F7', width: 58, height: 320, startDeg: 68, endDeg: 22 },
    ];

    const spotlightNodes = beamSpecs.map((b, idx) => {
      const sp = new Sprite(getBeamPillarTexture(b.hex));
      sp.anchor.set(0.5, 1);
      sp.position.set(fxCenter.x, fxCenter.y + 28);
      sp.width = b.width;
      sp.height = b.height;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return { ...b, node: sp, idx };
    });

    // วงแหวน Equalizer 2 ชั้นประจำเวที
    fx.addSigil(
      'demian',
      fxCenter.x,
      fxCenter.y,
      areaR * 1.04,
      {
        primaryHex: '#ECC35A',
        secondaryHex: '#F43F5E',
        tertiaryHex: '#6EE7B7',
        intense: true,
        outerSpeed: 0.52,
        midSpeed: -0.84,
      },
      2840
    );
    fx.addSigil(
      'demian',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.64,
      {
        primaryHex: '#38BDF8',
        secondaryHex: '#A855F7',
        tertiaryHex: '#FFFBEB',
        outerSpeed: -0.84,
        midSpeed: 1.24,
      },
      2760
    );

    // องก์ 1-2: ริบบิ้นบรรทัด 5 เส้น + กุญแจซอลหมุนวนลอยขึ้นฟ้า
    const stageRibbonG = new Graphics();
    stageRibbonG.blendMode = 'add';
    fx.addChild(stageRibbonG);

    const crescendoBeats = [640, 870, 1100];
    const beatColors = ['#ECC35A', '#F43F5E', '#38BDF8'];
    crescendoBeats.forEach((bt, idx) => {
      fx.addShockwave(fxCenter.x, fxCenter.y, beatColors[idx], 16, areaR * (0.68 + idx * 0.16), bt, 480, 0.9);
      fx.addGlowBurst(fxCenter.x, fxCenter.y, beatColors[idx], 26, areaR * (0.95 + idx * 0.2), bt, 360, 0.72);
      fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '𝄞'], [beatColors[idx], '#FFFBEB'], 5, areaR * 0.7, bt);
    });

    const risingClefs = Array.from({ length: 4 }).map((_, i) => {
      const node = new Text({
        text: i % 2 === 0 ? '𝄞' : '♫',
        style: {
          fontFamily: 'Cinzel, serif',
          fontSize: 28,
          fontWeight: 'bold',
          fill: i % 2 === 0 ? '#ECC35A' : '#FFFBEB',
          stroke: { color: 0x090b12, width: 2.5 },
        },
      });
      node.anchor.set(0.5);
      node.alpha = 0;
      node.blendMode = 'add';
      fx.addChild(node);
      return { node, phase: (i / 4) * Math.PI * 2 };
    });

    fx.addUpdater((mt) => {
      const sec = mt / 1000;

      // 1. สปอตไลต์ 5 สีส่ายกวาดลงมาบรรจบในองก์ 1 -> กระพริบตามจังหวะ Crescendo ในองก์ 2 -> บานเต็มเวทีในองก์ 3
      const sweepP = easeInOutCubic(Math.min(1, mt / 560));
      let beatBoost = 0;
      for (const bt of crescendoBeats) {
        if (mt >= bt && mt < bt + 200) {
          beatBoost = Math.max(beatBoost, Math.sin(((mt - bt) / 200) * Math.PI));
        }
      }
      const finaleBlast = mt >= climaxAt ? Math.max(0, 1 - (mt - climaxAt) / 1450) : 0;

      for (const b of spotlightNodes) {
        const sway = mt < climaxAt ? Math.sin(sec * 3.2 + b.idx * 1.1) * 6 : 0;
        const deg = b.startDeg + (b.endDeg - b.startDeg) * sweepP + sway;
        b.node.rotation = (deg * Math.PI) / 180;

        if (mt < climaxAt) {
          b.node.width = b.width * (0.72 + sweepP * 0.34 + beatBoost * 0.32);
          b.node.alpha = Math.min(0.84, (mt / 180) * 0.68 + beatBoost * 0.22);
        } else {
          b.node.width = b.width * (1.28 + (1 - finaleBlast) * 0.55);
          b.node.alpha = finaleBlast * 0.94;
        }
      }

      // 2. เส้นบรรทัด 5 เส้นคลี่กางเป็นวงและหมุนลอยขึ้นฟ้าตลอดองก์ 1-2
      stageRibbonG.clear();
      if (mt < climaxAt + 650) {
        const openP = easeOutCubic(Math.min(1, mt / 540));
        const fade = mt < climaxAt ? 0.85 : Math.max(0, 0.85 * (1 - (mt - climaxAt) / 650));
        const cols = ['#ECC35A', '#F43F5E', '#A855F7', '#34D399', '#38BDF8'];
        cols.forEach((hex, idx) => {
          const r = areaR * (0.42 + idx * 0.12) * (0.3 + openP * 0.7);
          const a0 = sec * (idx % 2 === 0 ? 1.1 : -0.95) + idx * 0.6;
          const span = Math.max(0.4, openP * Math.PI * 1.65);
          stageRibbonG.moveTo(fxCenter.x + Math.cos(a0) * r, fxCenter.y + Math.sin(a0) * r);
          stageRibbonG.arc(fxCenter.x, fxCenter.y, r, a0, a0 + span);
          stageRibbonG.stroke({ width: 2.8 + beatBoost * 2.2, color: hexToInt(hex), alpha: fade, cap: 'round' });
        });
      }

      // 3. กุญแจซอล 4 ตัวหมุนวนพุ่งขึ้นฟ้าในองก์ 2 (550-1250ms)
      for (const rc of risingClefs) {
        if (mt < 540 || mt > climaxAt + 220) {
          rc.node.alpha = 0;
          continue;
        }
        const p = (mt - 540) / (climaxAt + 220 - 540);
        const a = rc.phase + p * Math.PI * 2.4;
        const r = areaR * (0.72 - p * 0.45);
        rc.node.position.set(fxCenter.x + Math.cos(a) * r, fxCenter.y + Math.sin(a) * r * 0.7 - p * 86);
        rc.node.alpha = p < 0.15 ? p / 0.15 : Math.max(0, 1 - (p - 0.15) / 0.85);
      }
    });

    // องก์ 3 (1250ms ไคลแมกซ์): ระเบิดม่านแสงทองเต็มเวที + พลุคอนเฟตติดาว + คลื่นผลักศัตรู 4 สี
    fx.addPillar(fxCenter.x, fxCenter.y + 30, '#FFFBEB', 142, 360, climaxAt, 880, 0);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#FFFBEB', 54, areaR * 2.55, climaxAt, 940, 0.98);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#ECC35A', 22, areaR * 1.18, climaxAt, 1080, 0.98);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#F43F5E', 18, areaR * 1.28, climaxAt + 115, 1060, 0.94);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#A855F7', 14, areaR * 1.38, climaxAt + 220, 1040, 0.9);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#34D399', 16, areaR * 1.46, climaxAt + 320, 1020, 0.86);

    const finaleColors = ['#ECC35A', '#F43F5E', '#6EE7B7', '#C084FC', '#38BDF8', '#FFFBEB'];
    fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '♬', '𝄞', '★'], finaleColors, 18, areaR * 0.96, climaxAt + 20);
    fx.spawnParticles(fxCenter.x, fxCenter.y, 56, finaleColors, {
      kind: 'star',
      delayBase: climaxAt,
      speedMin: 85,
      speedMax: 320,
      sizeMin: 16,
      sizeMax: 36,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 32, finaleColors, {
      kind: 'spark',
      delayBase: climaxAt + 30,
      speedMin: 100,
      speedMax: 310,
      sizeMin: 14,
      sizeMax: 26,
    });
  },
};