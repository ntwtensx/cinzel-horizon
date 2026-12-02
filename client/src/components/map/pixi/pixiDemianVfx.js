import { Container, Graphics, Sprite } from 'pixi.js';
import {
  drawStrokePath,
  easeOutExpo,
  getCrescentTexture,
  getGlowTexture,
  getStarTexture,
  hexToInt,
  sampleSineWavePath,
  sampleSpiralPath,
} from './pixiPrimitives.js';

export const PIXI_DEMIAN_HANDLERS = {
  // 1. ★ PATCH 3.10 UPGRADE: คอร์ดพิณเชือดเฉือน — เงาสายพิณ 5 เส้นโผล่ดีดตรงตัวเดเมียน + คลื่นเสียง 4 ความถี่ + คมดาบเสี้ยวคู่
  vicious_chord(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1450);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const rad = Math.atan2(dy, dx);

    fx.addGlowBurst(p1.x, p1.y, '#ECC35A', 20, 102, 0, 440, 0.85);

    // เงาโครงพิณ 5 เส้นโปร่งแสงโผล่ตรงตัวเดเมียนและสั่นตอนดีดคอร์ด (0 -> 460ms)
    const harpG = new Graphics();
    harpG.position.set(p1.x, p1.y);
    harpG.rotation = rad;
    harpG.blendMode = 'add';
    fx.addChild(harpG);

    // สายคลื่นเสียง 4 เส้นแยกความถี่วิ่งจาก p1 -> p2
    const waveG = new Graphics();
    waveG.blendMode = 'add';
    fx.addChild(waveG);

    const waveSpecs = [
      { color: '#F43F5E', width: 9.5, cycles: 2.5, amp: 20, speed: 0.044, phase: 0 },
      { color: '#ECC35A', width: 5.2, cycles: 3.5, amp: 15, speed: 0.054, phase: 2.1 },
      { color: '#A855F7', width: 3.6, cycles: 4.5, amp: 12, speed: 0.066, phase: 4.2 },
      { color: '#FFFBEB', width: 2.0, cycles: 3.0, amp: 8, speed: 0.058, phase: 1.0 },
    ];

    // คลื่นเสี้ยวเสียง 2 ระลอกพุ่งตามสายพิณเข้าปะทะ
    const pulse1 = new Sprite(getCrescentTexture('#ECC35A', '#FFFBEB', 130));
    pulse1.anchor.set(0.5);
    pulse1.width = 64;
    pulse1.height = 64;
    pulse1.rotation = rad;
    pulse1.blendMode = 'add';
    fx.addProjectile(pulse1, p1, p2, 165, 0);

    const pulse2 = new Sprite(getCrescentTexture('#F43F5E', '#FFFFFF', 120));
    pulse2.anchor.set(0.5);
    pulse2.width = 54;
    pulse2.height = 54;
    pulse2.rotation = rad;
    pulse2.blendMode = 'add';
    fx.addProjectile(pulse2, p1, p2, 180, 75);

    fx.addUpdater((mt) => {
      // อัปเดตเงาสายพิณ 5 เส้นสั่นตรงตัวผู้ร่าย
      harpG.clear();
      if (mt < 480) {
        const hp = mt / 480;
        const hAlpha = hp < 0.18 ? hp / 0.18 : Math.max(0, 1 - (hp - 0.18) / 0.82);
        const sc = 0.65 + easeOutExpo(Math.min(1, hp / 0.25)) * 0.42;
        harpG.scale.set(sc);

        // โค้งกรอบพิณซ้าย-ขวา
        harpG.moveTo(-14, -34).quadraticCurveTo(18, -32, 24, 0).quadraticCurveTo(18, 32, -14, 34);
        harpG.stroke({ width: 2.8, color: hexToInt('#ECC35A'), alpha: hAlpha * 0.9, cap: 'round' });
        harpG.moveTo(-14, -34).lineTo(-14, 34);
        harpG.stroke({ width: 3.2, color: 0xfffbeb, alpha: hAlpha * 0.85, cap: 'round' });

        // สายพิณ 5 เส้นสั่นตามแรงดีด
        const strColors = ['#F43F5E', '#ECC35A', '#FFFBEB', '#ECC35A', '#A855F7'];
        for (let i = 0; i < 5; i++) {
          const yOff = -22 + i * 11;
          const xEnd = 20 - Math.abs(i - 2) * 3.5;
          const vib = Math.sin(mt * 0.085 + i * 1.4) * 5.5 * (1 - hp);
          harpG.moveTo(-13, yOff).quadraticCurveTo(2, yOff + vib, xEnd, yOff);
          harpG.stroke({ width: 1.7, color: hexToInt(strColors[i]), alpha: hAlpha * 0.95 });
        }
      }

      // อัปเดตคลื่นเสียง 4 เส้นพุ่งถึงเป้าหมาย
      waveG.clear();
      const reach = easeOutExpo(Math.min(1, mt / 145));
      const tip = { x: p1.x + dx * reach, y: p1.y + dy * reach };
      const damp = Math.pow(1 - Math.min(1, mt / 860), 1.3);
      const alpha = mt < 560 ? 0.96 : Math.max(0, 1 - (mt - 560) / 380);

      if (alpha > 0.01) {
        for (const s of waveSpecs) {
          const pts = sampleSineWavePath(p1, tip, s.cycles, s.amp * damp, mt * s.speed + s.phase, 30);
          drawStrokePath(waveG, pts, { colorHex: s.color, width: s.width, alpha });
        }
      }
    });

    const slashWrap = new Container();
    slashWrap.position.set(p2.x, p2.y);
    slashWrap.rotation = rad - 0.56;
    const sc1 = new Sprite(getCrescentTexture('#F43F5E', '#FFFBEB', 170));
    sc1.anchor.set(0.5);
    sc1.width = 112;
    sc1.height = 112;
    sc1.blendMode = 'add';
    const sc2 = new Sprite(getCrescentTexture('#ECC35A', '#FFFFFF', 145));
    sc2.anchor.set(0.5);
    sc2.width = 80;
    sc2.height = 80;
    sc2.blendMode = 'add';
    slashWrap.addChild(sc1, sc2);
    fx.addSlash(slashWrap, 120, 520, 2.3);

    fx.addGlowBurst(p2.x, p2.y, '#F43F5E', 24, 140, 120, 480, 0.92);
    fx.addShockwave(p2.x, p2.y, '#ECC35A', 10, 64, 120, 520, 0.92);
    fx.addShockwave(p2.x, p2.y, '#F43F5E', 8, 48, 165, 480, 0.8);
    fx.spawnFloatGlyphs(p2.x, p2.y, ['♪', '♫', '♯', '♬'], ['#ECC35A', '#F43F5E', '#E879F9', '#FFFBEB'], 6, 42, 110);
    fx.spawnParticles(p2.x, p2.y, 22, ['#ECC35A', '#F43F5E', '#C084FC', '#FFFBEB'], {
      kind: 'spark',
      delayBase: 120,
    });
  },

  // 2. ซิมโฟนีเยียวยา: วง Equalizer โทนมรกต-ทอง-ฟ้า + ริบบิ้นบรรทัด 5 เส้นหมุนวน + เสาแสงเยียวยาบนเพื่อน
  symphony_of_healing(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1700);

    fx.addSigil(
      'demian',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.94,
      {
        primaryHex: '#6EE7B7',
        secondaryHex: '#ECC35A',
        tertiaryHex: '#38BDF8',
        outerSpeed: 0.52,
        midSpeed: -0.78,
      },
      1580
    );

    // ริบบิ้นบรรทัด 5 เส้นโค้งหมุนรอบพื้นที่รักษา
    const staffSpin = new Container();
    staffSpin.position.set(fxCenter.x, fxCenter.y);
    const staffG = new Graphics();
    staffG.blendMode = 'add';
    const staffColors = ['#34D399', '#6EE7B7', '#ECC35A', '#38BDF8', '#FFFBEB'];
    staffColors.forEach((hex, idx) => {
      const r = areaR * (0.56 + idx * 0.088);
      const startA = idx * 0.78;
      const endA = startA + Math.PI * 1.45;
      staffG.moveTo(Math.cos(startA) * r, Math.sin(startA) * r);
      staffG.arc(0, 0, r, startA, endA);
      staffG.stroke({ width: 3.2, color: hexToInt(hex), alpha: 0.86, cap: 'round' });
    });
    staffSpin.addChild(staffG);
    fx.addSpinner(staffSpin, 1.15, 1, 1520);

    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#6EE7B7', 44, areaR * 1.8, 0, 840, 0.58);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#34D399', 16, areaR * 1.04, 0, 880, 0.92);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#38BDF8', 12, areaR * 0.92, 160, 860, 0.82);

    for (const pt of hitPoints) {
      fx.addPillar(pt.x, pt.y + 18, '#6EE7B7', 30, 155, 50, 920);
      fx.addGlowBurst(pt.x, pt.y, '#ECC35A', 18, 96, 70, 640, 0.76);
      fx.addShockwave(pt.x, pt.y, '#6EE7B7', 10, 46, 70, 620, 0.86);
    }

    fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '𝄞', '♬'], ['#6EE7B7', '#ECC35A', '#38BDF8', '#FFFBEB'], 12, areaR * 0.84);
    fx.spawnParticles(fxCenter.x, fxCenter.y, 32, ['#6EE7B7', '#ECC35A', '#38BDF8', '#FFFBEB'], {
      kind: 'glow',
      speedMin: 18,
      speedMax: 76,
      upDraft: 84,
      spread: areaR * 0.62,
      sizeMin: 14,
      sizeMax: 28,
    });
  },

  // 3. ★ PATCH 3.10 UPGRADE: ลำนำผู้กล้า — คลื่นแตรศึก + รัศมีตะวันทอง + แฉกมงกุฎและริบบิ้นทองพุ่งขึ้นเหนือหัวเพื่อนทุกคน!
  ballad_of_valor(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1720);

    // รัศมีตะวันทอง-อำพัน-คริมสัน 12 แฉก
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
      sunG.fill({ color: hexToInt(fillHex), alpha: i % 3 === 0 ? 0.36 : 0.42 });
    }
    sunburst.addChild(sunG);
    fx.addSpinner(sunburst, 0.78, 1, 1540);

    fx.addSigil(
      'demian',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.88,
      {
        primaryHex: '#ECC35A',
        secondaryHex: '#F59E0B',
        tertiaryHex: '#F43F5E',
        intense: true,
        outerSpeed: -0.62,
        midSpeed: 0.96,
      },
      1520
    );

    // คลื่นแตรศึก 3 ระลอกขยายปลุกใจทั่ววง
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#F59E0B', 42, areaR * 1.72, 0, 780, 0.72);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#ECC35A', 16, areaR * 1.06, 0, 820, 0.96);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#F59E0B', 12, areaR * 0.94, 130, 780, 0.88);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#F43F5E', 10, areaR * 0.8, 240, 720, 0.8);

    // แฉกมงกุฎผู้กล้า + ริบบิ้นทองพุ่งวนขึ้นเหนือหัวพันธมิตรแต่ละคน (แยกภาพจากท่าฮีลชัดเจน)
    const crowns = hitPoints.map((pt, idx) => {
      fx.addPillar(pt.x, pt.y + 20, '#ECC35A', 34, 185, 45, 920);
      fx.addShockwave(pt.x, pt.y, '#ECC35A', 10, 56, 55, 660, 0.9);

      const crownWrap = new Container();
      crownWrap.position.set(pt.x, pt.y - 34);
      crownWrap.alpha = 0;

      const cg = new Graphics();
      cg.blendMode = 'add';
      // รูปทรงมงกุฎ 3 แฉกสีทองขอบขาว
      cg.moveTo(-18, 6)
        .lineTo(-22, -10)
        .lineTo(-8, -2)
        .lineTo(0, -16)
        .lineTo(8, -2)
        .lineTo(22, -10)
        .lineTo(18, 6)
        .closePath();
      cg.fill({ color: hexToInt('#F59E0B'), alpha: 0.45 });
      cg.stroke({ width: 2.6, color: hexToInt('#FFFBEB'), alpha: 0.96, join: 'round' });

      // ริบบิ้นแตรศึกโค้งโอบสองข้างมงกุฎ
      cg.moveTo(-26, 12).quadraticCurveTo(-34, -4, -22, -16);
      cg.stroke({ width: 2.4, color: hexToInt('#ECC35A'), alpha: 0.88, cap: 'round' });
      cg.moveTo(26, 12).quadraticCurveTo(34, -4, 22, -16);
      cg.stroke({ width: 2.4, color: hexToInt('#ECC35A'), alpha: 0.88, cap: 'round' });

      const topStar = new Sprite(getStarTexture('#FFFBEB'));
      topStar.anchor.set(0.5);
      topStar.position.set(0, -17);
      topStar.width = 22;
      topStar.height = 22;
      topStar.blendMode = 'add';

      crownWrap.addChild(cg, topStar);
      fx.addChild(crownWrap);

      return { node: crownWrap, star: topStar, baseY: pt.y - 30, delay: 75 + idx * 40 };
    });

    fx.addUpdater((mt) => {
      for (const c of crowns) {
        const lt = mt - c.delay;
        if (lt < 0 || lt > 1250) {
          c.node.alpha = 0;
          continue;
        }
        const p = lt / 1250;
        const rise = easeOutExpo(Math.min(1, p / 0.35));
        c.node.y = c.baseY - rise * 22 - p * 10;
        const sc = 0.45 + rise * 0.65;
        c.node.scale.set(sc);
        c.star.rotation = (lt / 1000) * 3.2;
        c.node.alpha = p < 0.16 ? p / 0.16 : p < 0.68 ? 0.96 : Math.max(0, (1 - (p - 0.68) / 0.32) * 0.96);
      }
    });

    fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♫', '★', '𝄞'], ['#ECC35A', '#F59E0B', '#FFFBEB'], 10, areaR * 0.78, 65);
    fx.spawnParticles(fxCenter.x, fxCenter.y, 32, ['#ECC35A', '#F59E0B', '#F43F5E', '#FFFBEB'], {
      kind: 'star',
      speedMin: 48,
      speedMax: 175,
      upDraft: 82,
      spread: areaR * 0.56,
      sizeMin: 14,
      sizeMax: 28,
    });
  },

  // 4. ท่วงทำนองต้องมนต์: หมอกมนตรา + วง Equalizer สะกดจิต + ก้นหอย 3 สีหมุนวน + คลื่นดูดจิตศัตรู
  melody_of_mesmerism(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1700);
    fx.spawnParticles(fxCenter.x, fxCenter.y, 14, ['#4F374F', '#7C3B4F', '#3B0764'], {
      kind: 'smoke',
      speedMin: 14,
      speedMax: 54,
      spread: areaR * 0.55,
      sizeMin: 58,
      sizeMax: 106,
      lifeMin: 980,
      lifeMax: 1580,
    });

    fx.addSigil(
      'demian',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.9,
      {
        primaryHex: '#EC4899',
        secondaryHex: '#A855F7',
        tertiaryHex: '#ECC35A',
        outerSpeed: 0.56,
        midSpeed: -0.9,
      },
      1540
    );

    const hypno = new Container();
    hypno.position.set(fxCenter.x, fxCenter.y);
    const hypG = new Graphics();
    hypG.blendMode = 'add';
    const spiralPalette = ['#EC4899', '#A855F7', '#ECC35A'];
    spiralPalette.forEach((hex, idx) => {
      const off = (idx * Math.PI * 2) / 3;
      drawStrokePath(hypG, sampleSpiralPath(0, 0, 8, areaR * 0.96, 2.9, off, 48), {
        colorHex: hex,
        width: idx === 0 ? 5.6 : 3.4,
        alpha: 0.9,
      });
    });
    hypno.addChild(hypG);
    fx.addSpinner(hypno, -2.2, 1, 1540);

    for (const pt of hitPoints) {
      fx.addGlowBurst(pt.x, pt.y, '#EC4899', 22, 102, 90, 660, 0.76);
      fx.addShockwave(pt.x, pt.y, '#A855F7', 48, 10, 90, 640, 0.88);
      fx.spawnFloatGlyphs(pt.x, pt.y - 16, ['♪', '✦', '♫'], ['#EC4899', '#C084FC', '#ECC35A'], 4, 28, 105);
    }

    fx.spawnParticles(fxCenter.x, fxCenter.y, 26, ['#EC4899', '#A855F7', '#ECC35A', '#38BDF8'], {
      kind: 'glow',
      speedMin: 22,
      speedMax: 92,
      spread: areaR * 0.54,
    });
  },

  // 5. ตำนานแห่งความยืนหยัด: หน้าต่างกุหลาบกระจกสีวิหารโกธิก 12 แฉก + ตราคุ้มกันเดเมียนรอบเพื่อนทุกคน
  epic_tale_of_resilience(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1620);

    const roseWindow = new Container();
    roseWindow.position.set(fxCenter.x, fxCenter.y);
    const rwG = new Graphics();
    rwG.blendMode = 'add';
    const glassColors = ['#7C3B4F', '#ECC35A', '#6366F1', '#38BDF8', '#EC4899', '#F59E0B'];
    const rOuter = areaR * 0.92;

    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI * 2;
      const a1 = ((i + 1) / 12) * Math.PI * 2 - 0.03;
      rwG.moveTo(0, 0).lineTo(Math.cos(a0) * rOuter, Math.sin(a0) * rOuter);
      rwG.arc(0, 0, rOuter, a0, a1);
      rwG.closePath();
      rwG.fill({ color: hexToInt(glassColors[i % glassColors.length]), alpha: 0.25 });
      rwG.stroke({ width: 1.5, color: hexToInt('#ECC35A'), alpha: 0.8 });
    }
    rwG.circle(0, 0, areaR * 0.94).stroke({ width: 3.6, color: hexToInt('#ECC35A'), alpha: 0.94 });
    rwG.circle(0, 0, areaR * 0.52).stroke({ width: 2.0, color: 0xfffbeb, alpha: 0.9 });
    roseWindow.addChild(rwG);
    fx.addSpinner(roseWindow, 0.46, 1, 1480);

    fx.addSigil(
      'demian',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.96,
      {
        primaryHex: '#ECC35A',
        secondaryHex: '#38BDF8',
        tertiaryHex: '#EC4899',
        outerSpeed: -0.36,
        midSpeed: 0.6,
      },
      1460
    );

    fx.addShockwave(fxCenter.x, fxCenter.y, '#ECC35A', 16, areaR * 1.06, 0, 780, 0.94);

    for (const pt of hitPoints) {
      fx.addSigil(
        'demian',
        pt.x,
        pt.y,
        38,
        {
          primaryHex: '#ECC35A',
          secondaryHex: '#38BDF8',
          tertiaryHex: '#FFFBEB',
          outerSpeed: -0.95,
          midSpeed: 1.35,
        },
        1300
      );
      fx.addGlowBurst(pt.x, pt.y, '#ECC35A', 18, 92, 40, 560, 0.76);
      fx.addShockwave(pt.x, pt.y, '#38BDF8', 10, 46, 55, 560, 0.85);
    }

    fx.spawnParticles(fxCenter.x, fxCenter.y, 28, ['#ECC35A', '#38BDF8', '#EC4899', '#FFFBEB'], {
      kind: 'star',
      speedMin: 26,
      speedMax: 105,
      upDraft: 48,
      spread: areaR * 0.56,
    });
  },

  // 6. ★ ปัจฉิมบทคีตกาล (Burst): สปอตไลต์เวที 5 สีเฉียงส่องบรรจบ + วงเวท Equalizer 2 ชั้น + ช็อกเวฟ 3 ชั้น 4 สี + พายุโน้ต
  grand_finale(fx, { fxCenter, areaR }) {
    fx.setDuration(2060);

    fx.addPillar(fxCenter.x, fxCenter.y + 28, '#ECC35A', 88, 310, 0, 1260, 0);
    fx.addPillar(fxCenter.x, fxCenter.y + 24, '#F43F5E', 50, 285, 45, 1160, -24);
    fx.addPillar(fxCenter.x, fxCenter.y + 24, '#A855F7', 50, 285, 45, 1160, 24);
    fx.addPillar(fxCenter.x, fxCenter.y + 22, '#34D399', 38, 265, 100, 1040, -42);
    fx.addPillar(fxCenter.x, fxCenter.y + 22, '#38BDF8', 38, 265, 100, 1040, 42);

    fx.addSigil(
      'demian',
      fxCenter.x,
      fxCenter.y,
      areaR * 1.0,
      {
        primaryHex: '#ECC35A',
        secondaryHex: '#F43F5E',
        tertiaryHex: '#6EE7B7',
        intense: true,
        outerSpeed: 0.56,
        midSpeed: -0.88,
      },
      1920
    );
    fx.addSigil(
      'demian',
      fxCenter.x,
      fxCenter.y,
      areaR * 0.62,
      {
        primaryHex: '#38BDF8',
        secondaryHex: '#A855F7',
        tertiaryHex: '#FFFBEB',
        outerSpeed: -0.88,
        midSpeed: 1.28,
      },
      1840
    );

    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#FFFBEB', 50, areaR * 2.35, 20, 880, 0.92);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#ECC35A', 18, areaR * 1.1, 0, 980, 0.96);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#F43F5E', 14, areaR * 1.18, 110, 1000, 0.92);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#A855F7', 12, areaR * 1.26, 210, 1020, 0.88);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#34D399', 16, areaR * 1.34, 300, 1020, 0.84);

    const finaleColors = ['#ECC35A', '#F43F5E', '#6EE7B7', '#C084FC', '#38BDF8', '#FFFBEB'];
    fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '♬', '𝄞', '★'], finaleColors, 18, areaR * 0.94, 40);
    fx.spawnParticles(fxCenter.x, fxCenter.y, 48, finaleColors, {
      kind: 'star',
      speedMin: 85,
      speedMax: 290,
      sizeMin: 16,
      sizeMax: 34,
    });
  },
};