import Konva from 'konva';
import {
  buildSineWavePoints,
  buildSpiralPoints,
  createTaperedCrescentNode,
  easeOutExpo,
  rand,
  rgba,
} from './vfxPrimitives.js';

export const DEMIAN_VFX_HANDLERS = {
  // 1. คอร์ดพิณเชือดเฉือน: สายพิณ 4 เส้นสั่นแยกความถี่ + คลื่นเสียงวิ่งพุ่ง + คมดาบเสี้ยวคู่
  vicious_chord(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1400);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;

    fx.addGlowBurst(p1.x, p1.y, '#ECC35A', 18, 92, 0, 420, 0.82);

    const strings = [
      { color: '#F43F5E', width: 9.5, cycles: 2.5, amp: 20, speed: 0.044, phase: 0 },
      { color: '#ECC35A', width: 5.2, cycles: 3.5, amp: 15, speed: 0.054, phase: 2.1 },
      { color: '#A855F7', width: 3.6, cycles: 4.5, amp: 12, speed: 0.066, phase: 4.2 },
      { color: '#FFFBEB', width: 1.8, cycles: 3.0, amp: 8, speed: 0.058, phase: 1.0 },
    ].map((cfg) => ({
      ...cfg,
      line: fx.addNode(
        new Konva.Line({
          points: [p1.x, p1.y, p1.x, p1.y],
          stroke: cfg.color,
          strokeWidth: cfg.width,
          lineCap: 'round',
          globalCompositeOperation: 'lighter',
        })
      ),
    }));

    // คลื่นโน้ตเสียง 2 ระลอกวิ่งพุ่งตามสายพิณจากผู้ร่ายสู่เป้าหมาย
    const pulseWave1 = new Konva.Group({ x: p1.x, y: p1.y, rotation: angle });
    pulseWave1.add(createTaperedCrescentNode(24, Math.PI * 0.72, 8, '#ECC35A', '#FFFBEB'));
    fx.addProjectile(pulseWave1, p1, p2, 165, 0);

    const pulseWave2 = new Konva.Group({ x: p1.x, y: p1.y, rotation: angle });
    pulseWave2.add(createTaperedCrescentNode(20, Math.PI * 0.68, 7, '#F43F5E', '#FFFFFF'));
    fx.addProjectile(pulseWave2, p1, p2, 180, 75);

    fx.addUpdater((mt) => {
      const reach = easeOutExpo(Math.min(1, mt / 145));
      const tip = { x: p1.x + dx * reach, y: p1.y + dy * reach };
      const damp = Math.pow(1 - Math.min(1, mt / 860), 1.3);
      const alpha = mt < 560 ? 0.96 : Math.max(0, 1 - (mt - 560) / 380);
      for (const s of strings) {
        s.line.points(buildSineWavePoints(p1, tip, s.cycles, s.amp * damp, mt * s.speed + s.phase, 30));
        s.line.opacity(alpha);
      }
    });

    const slashG = new Konva.Group({ x: p2.x, y: p2.y, rotation: angle - 32, scaleX: 0.25, scaleY: 0.25, opacity: 0 });
    slashG.add(
      createTaperedCrescentNode(40, Math.PI * 0.95, 13, '#F43F5E', '#FFFBEB'),
      createTaperedCrescentNode(28, Math.PI * 0.8, 8, '#ECC35A', '#FFFFFF')
    );
    fx.addSlash(slashG, 120, 520, 130);

    fx.addGlowBurst(p2.x, p2.y, '#F43F5E', 24, 132, 120, 480, 0.9);
    fx.addRing(p2.x, p2.y, '#ECC35A', 10, 58, 3.4, 120, 520);
    fx.spawnFloatGlyphs(p2.x, p2.y, ['♪', '♫', '♯', '♬'], ['#ECC35A', '#F43F5E', '#E879F9', '#FFFBEB'], 6, 40, 110);
    fx.spawnSprites(p2.x, p2.y, 20, ['#ECC35A', '#F43F5E', '#C084FC', '#FFFBEB'], { kind: 'spark', delayBase: 120 });
  },

  // 2. ซิมโฟนีเยียวยา: วงเวทบรรทัด 5 เส้นเฉพาะตัวเดเมียน + ริบบิ้นดนตรีมรกต-ทอง-ฟ้า + เสาแสงเยียวยา
  symphony_of_healing(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1680);

    fx.addCharacterSigil('demian', fxCenter.x, fxCenter.y, areaR * 0.92, '#6EE7B7', '#ECC35A', 26, -40, 1560);

    const staffGroup = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    const staffColors = ['#34D399', '#6EE7B7', '#ECC35A', '#38BDF8', '#FFFBEB'];
    staffColors.forEach((hex, idx) => {
      const r = areaR * (0.56 + idx * 0.088);
      staffGroup.add(
        new Konva.Arc({
          innerRadius: r - 1.6,
          outerRadius: r + 1.6,
          angle: 265,
          rotation: idx * 45,
          fill: hex,
          opacity: 0.85,
          globalCompositeOperation: 'lighter',
        })
      );
    });
    fx.addSpinner(staffGroup, 64, 1, 1520);

    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#6EE7B7', 42, areaR * 1.72, 0, 840, 0.56);
    fx.addRing(fxCenter.x, fxCenter.y, '#34D399', 16, areaR, 3.8, 0, 880);
    fx.addRing(fxCenter.x, fxCenter.y, '#38BDF8', 12, areaR * 0.9, 2.5, 160, 860, [8, 6]);

    for (const pt of hitPoints) {
      fx.addPillar(pt.x, pt.y + 18, '#6EE7B7', 28, 145, 50, 920);
      fx.addGlowBurst(pt.x, pt.y, '#ECC35A', 18, 92, 70, 640, 0.72);
      fx.addRing(pt.x, pt.y, '#6EE7B7', 10, 42, 2.4, 70, 600);
    }
    fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '𝄞', '♬'], ['#6EE7B7', '#ECC35A', '#38BDF8', '#FFFBEB'], 11, areaR * 0.82);
    fx.spawnSprites(fxCenter.x, fxCenter.y, 30, ['#6EE7B7', '#ECC35A', '#38BDF8', '#FFFBEB'], {
      kind: 'bokeh',
      speedMin: 18,
      speedMax: 74,
      upDraft: 80,
      spread: areaR * 0.62,
      sizeMin: 14,
      sizeMax: 28,
    });
  },

  // 3. ลำนำผู้กล้า: ตราซิมโฟนีเดเมียน + รัศมีตะวันทอง-อำพัน 12 แฉก + เสาแสงวีรบุรุษคู่
  ballad_of_valor(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1620);

    const sunburst = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    for (let i = 0; i < 12; i++) {
      const deg = i * 30;
      const rayLen = i % 2 === 0 ? areaR * 0.98 : areaR * 0.74;
      sunburst.add(
        new Konva.Wedge({
          radius: rayLen,
          angle: 11,
          rotation: deg - 5.5,
          fill: i % 3 === 0 ? rgba('#F59E0B', 0.48) : i % 2 === 0 ? rgba('#ECC35A', 0.52) : rgba('#F43F5E', 0.34),
          globalCompositeOperation: 'lighter',
        })
      );
    }
    fx.addSpinner(sunburst, 44, 1, 1480);
    fx.addCharacterSigil('demian', fxCenter.x, fxCenter.y, areaR * 0.86, '#ECC35A', '#F59E0B', -34, 54, 1460);

    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#F59E0B', 40, areaR * 1.65, 0, 760, 0.68);
    fx.addRing(fxCenter.x, fxCenter.y, '#ECC35A', 16, areaR * 1.02, 4.2, 0, 820);
    fx.addRing(fxCenter.x, fxCenter.y, '#F59E0B', 10, areaR * 0.86, 2.5, 130, 760, [8, 6]);

    for (const pt of hitPoints) {
      fx.addPillar(pt.x, pt.y + 20, '#ECC35A', 36, 195, 45, 940);
      fx.addPillar(pt.x, pt.y + 18, '#F59E0B', 16, 165, 75, 860);
      fx.addRing(pt.x, pt.y, '#ECC35A', 10, 52, 3.4, 50, 660);
    }
    fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♫', '★', '𝄞'], ['#ECC35A', '#F59E0B', '#FFFBEB'], 9, areaR * 0.76, 65);
    fx.spawnSprites(fxCenter.x, fxCenter.y, 28, ['#ECC35A', '#F59E0B', '#F43F5E', '#FFFBEB'], {
      kind: 'star',
      speedMin: 45,
      speedMax: 165,
      upDraft: 75,
      spread: areaR * 0.54,
      sizeMin: 14,
      sizeMax: 28,
    });
  },

  // 4. ท่วงทำนองต้องมนต์: หมอกมนตรา + วงซิมโฟนีสะกดจิต + ก้นหอย 3 สีหมุนวน + ดาวมึนงงรอบศัตรู
  melody_of_mesmerism(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1680);
    fx.spawnSprites(fxCenter.x, fxCenter.y, 14, ['#4F374F', '#7C3B4F', '#3B0764'], {
      kind: 'smoke',
      speedMin: 14,
      speedMax: 54,
      spread: areaR * 0.55,
      sizeMin: 58,
      sizeMax: 102,
      lifeMin: 980,
      lifeMax: 1550,
    });

    fx.addCharacterSigil('demian', fxCenter.x, fxCenter.y, areaR * 0.88, '#EC4899', '#A855F7', 30, -48, 1520);

    const hypno = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    const spiralPalette = ['#EC4899', '#A855F7', '#ECC35A'];
    spiralPalette.forEach((hex, idx) => {
      const off = (idx * Math.PI * 2) / 3;
      hypno.add(
        new Konva.Line({
          points: buildSpiralPoints(0, 0, 8, areaR * 0.96, 2.9, off, 48),
          tension: 0.48,
          stroke: hex,
          strokeWidth: idx === 0 ? 5.6 : 3.2,
          lineCap: 'round',
          globalCompositeOperation: 'lighter',
        })
      );
    });
    fx.addSpinner(hypno, -124, 1, 1520);

    for (const pt of hitPoints) {
      fx.addGlowBurst(pt.x, pt.y, '#EC4899', 22, 98, 90, 660, 0.72);
      fx.addRing(pt.x, pt.y, '#A855F7', 42, 10, 2.8, 90, 640, [6, 5]);
      fx.spawnFloatGlyphs(pt.x, pt.y - 16, ['♪', '✦', '♫'], ['#EC4899', '#C084FC', '#ECC35A'], 4, 28, 105);
    }
    fx.spawnSprites(fxCenter.x, fxCenter.y, 24, ['#EC4899', '#A855F7', '#ECC35A', '#38BDF8'], {
      kind: 'bokeh',
      speedMin: 22,
      speedMax: 88,
      spread: areaR * 0.52,
    });
  },

  // 5. ตำนานแห่งความยืนหยัด: หน้าต่างกุหลาบกระจกสีวิหารโกธิก 12 แฉก + ตราคุ้มกันเดเมียนรอบเพื่อนทุกคน
  epic_tale_of_resilience(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1580);
    const roseWindow = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    const glassColors = ['#7C3B4F', '#ECC35A', '#6366F1', '#38BDF8', '#EC4899', '#F59E0B'];

    for (let i = 0; i < 12; i++) {
      roseWindow.add(
        new Konva.Wedge({
          radius: areaR * 0.92,
          angle: 28,
          rotation: i * 30,
          fill: rgba(glassColors[i % glassColors.length], 0.26),
          stroke: '#ECC35A',
          strokeWidth: 1.5,
          globalCompositeOperation: 'lighter',
        })
      );
    }
    roseWindow.add(
      new Konva.Circle({
        radius: areaR * 0.94,
        stroke: '#ECC35A',
        strokeWidth: 3.6,
        globalCompositeOperation: 'lighter',
      }),
      new Konva.Circle({
        radius: areaR * 0.52,
        stroke: '#FFFBEB',
        strokeWidth: 2,
        globalCompositeOperation: 'lighter',
      })
    );
    fx.addSpinner(roseWindow, 26, 1, 1460);
    fx.addCharacterSigil('demian', fxCenter.x, fxCenter.y, areaR * 0.96, '#ECC35A', '#38BDF8', -20, 34, 1440);

    fx.addRing(fxCenter.x, fxCenter.y, '#ECC35A', 16, areaR * 1.02, 4, 0, 780);
    for (const pt of hitPoints) {
      fx.addCharacterSigil('demian', pt.x, pt.y, 38, '#ECC35A', '#38BDF8', -54, 78, 1260);
      fx.addGlowBurst(pt.x, pt.y, '#ECC35A', 18, 86, 40, 560, 0.7);
    }
    fx.spawnSprites(fxCenter.x, fxCenter.y, 26, ['#ECC35A', '#38BDF8', '#EC4899', '#FFFBEB'], {
      kind: 'star',
      speedMin: 26,
      speedMax: 100,
      upDraft: 46,
      spread: areaR * 0.56,
    });
  },

  // 6. ★ ปัจฉิมบทคีตกาล: สปอตไลต์เวที 5 สีเฉียงส่องบรรจบ + วงเวทซิมโฟนีเดเมียน 2 ชั้น + ช็อกเวฟ 4 ชั้น + พายุโน้ต
  grand_finale(fx, { fxCenter, areaR }) {
    fx.setDuration(1980);

    fx.addPillar(fxCenter.x, fxCenter.y + 28, '#ECC35A', 86, 300, 0, 1240, true, 0);
    fx.addPillar(fxCenter.x, fxCenter.y + 24, '#F43F5E', 48, 280, 45, 1140, true, -24);
    fx.addPillar(fxCenter.x, fxCenter.y + 24, '#A855F7', 48, 280, 45, 1140, true, 24);
    fx.addPillar(fxCenter.x, fxCenter.y + 22, '#34D399', 36, 260, 100, 1020, true, -42);
    fx.addPillar(fxCenter.x, fxCenter.y + 22, '#38BDF8', 36, 260, 100, 1020, true, 42);

    fx.addCharacterSigil('demian', fxCenter.x, fxCenter.y, areaR * 0.98, '#ECC35A', '#F43F5E', 30, -48, 1860);
    fx.addCharacterSigil('demian', fxCenter.x, fxCenter.y, areaR * 0.62, '#38BDF8', '#FFFBEB', -48, 72, 1780);

    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#FFFBEB', 48, areaR * 2.3, 20, 860, 0.9);
    fx.addRing(fxCenter.x, fxCenter.y, '#ECC35A', 18, areaR * 1.08, 6.8, 0, 960);
    fx.addRing(fxCenter.x, fxCenter.y, '#F43F5E', 14, areaR * 1.16, 5.4, 110, 980);
    fx.addRing(fxCenter.x, fxCenter.y, '#A855F7', 12, areaR * 1.24, 4.2, 210, 1000);
    fx.addRing(fxCenter.x, fxCenter.y, '#34D399', 16, areaR * 1.32, 3.0, 300, 1000, [14, 8]);

    const finaleColors = ['#ECC35A', '#F43F5E', '#6EE7B7', '#C084FC', '#38BDF8', '#FFFBEB'];
    fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '♬', '𝄞', '★'], finaleColors, 18, areaR * 0.92, 40);
    fx.spawnSprites(fxCenter.x, fxCenter.y, 46, finaleColors, {
      kind: 'star',
      speedMin: 85,
      speedMax: 280,
      sizeMin: 16,
      sizeMax: 34,
    });
  },
};