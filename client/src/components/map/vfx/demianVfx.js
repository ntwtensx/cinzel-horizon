import Konva from 'konva';
import {
  buildSineWavePoints,
  buildSpiralPoints,
  createTaperedCrescentNode,
  rand,
  rgba,
} from './vfxPrimitives.js';

export const DEMIAN_VFX_HANDLERS = {
  // 1. คอร์ดพิณเชือดเฉือน: สายพิณ 3 เส้น (ไวน์แดง, ทอง, โรสชมพู) สั่นแยกความถี่ + คมดาบเสียงเสี้ยวพระจันทร์
  vicious_chord(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1300);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;

    const strings = [
      { color: '#F43F5E', width: 7.5, cycles: 2.5, amp: 18, speed: 0.042, phase: 0 },
      { color: '#ECC35A', width: 4.5, cycles: 3.5, amp: 14, speed: 0.052, phase: 2.1 },
      { color: '#A855F7', width: 3.0, cycles: 4.5, amp: 11, speed: 0.064, phase: 4.2 },
    ].map((cfg) => ({
      ...cfg,
      line: fx.addNode(
        new Konva.Line({
          points: buildSineWavePoints(p1, p2, cfg.cycles, cfg.amp, cfg.phase),
          stroke: cfg.color,
          strokeWidth: cfg.width,
          lineCap: 'round',
          globalCompositeOperation: 'lighter',
        })
      ),
    }));

    fx.addUpdater((mt) => {
      const damp = Math.pow(1 - Math.min(1, mt / 780), 1.35);
      const alpha = mt < 520 ? 0.95 : Math.max(0, 1 - (mt - 520) / 360);
      for (const s of strings) {
        s.line.points(buildSineWavePoints(p1, p2, s.cycles, s.amp * damp, mt * s.speed + s.phase));
        s.line.opacity(alpha);
      }
    });

    const angle = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;
    const slashG = new Konva.Group({ x: p2.x, y: p2.y, rotation: angle - 26, scaleX: 0.25, scaleY: 0.25, opacity: 0 });
    slashG.add(
      createTaperedCrescentNode(36, Math.PI * 0.9, 12, '#F43F5E', '#FFFBEB'),
      createTaperedCrescentNode(24, Math.PI * 0.75, 7, '#ECC35A', '#FFFFFF')
    );
    fx.addSlash(slashG, 65, 500, 118);

    fx.addGlowBurst(p2.x, p2.y, '#F43F5E', 22, 118, 65, 480, 0.88);
    fx.spawnFloatGlyphs(p2.x, p2.y, ['♪', '♫', '♯', '♬'], ['#ECC35A', '#F43F5E', '#E879F9', '#FFFBEB'], 5, 36, 55);
    fx.spawnSprites(p2.x, p2.y, 18, ['#ECC35A', '#F43F5E', '#C084FC', '#FFFBEB'], { kind: 'spark', delayBase: 65 });
  },

  // 2. ซิมโฟนีเยียวยา: ริบบิ้นบรรทัด 5 เส้นโค้งพริ้วหลากสี (มรกต, ทอง, ฟ้าอมเขียว) + เสาแสงเยียวยา
  symphony_of_healing(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1620);

    // ริบบิ้นบรรทัด 5 เส้นโค้งหมุนพริ้วรอบตัวเดเมียน
    const staffGroup = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    const staffColors = ['#34D399', '#6EE7B7', '#ECC35A', '#38BDF8', '#FFFBEB'];
    staffColors.forEach((hex, idx) => {
      const r = areaR * (0.58 + idx * 0.085);
      staffGroup.add(
        new Konva.Arc({
          innerRadius: r - 1.5,
          outerRadius: r + 1.5,
          angle: 260,
          rotation: idx * 45,
          fill: hex,
          opacity: 0.85,
          globalCompositeOperation: 'lighter',
        })
      );
    });
    fx.addSpinner(staffGroup, 62, 1, 1480);

    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#6EE7B7', 40, areaR * 1.65, 0, 820, 0.54);
    fx.addRing(fxCenter.x, fxCenter.y, '#34D399', 16, areaR, 3.8, 0, 880);
    fx.addRing(fxCenter.x, fxCenter.y, '#38BDF8', 12, areaR * 0.9, 2.5, 160, 860, [8, 6]);

    for (const pt of hitPoints) {
      fx.addPillar(pt.x, pt.y + 18, '#6EE7B7', 26, 136, 60, 880);
      fx.addGlowBurst(pt.x, pt.y, '#ECC35A', 18, 86, 80, 620, 0.7);
    }
    fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '𝄞', '♬'], ['#6EE7B7', '#ECC35A', '#38BDF8', '#FFFBEB'], 10, areaR * 0.78);
    fx.spawnSprites(fxCenter.x, fxCenter.y, 28, ['#6EE7B7', '#ECC35A', '#38BDF8', '#FFFBEB'], {
      kind: 'bokeh',
      speedMin: 18,
      speedMax: 72,
      upDraft: 78,
      spread: areaR * 0.6,
      sizeMin: 14,
      sizeMax: 28,
    });
  },

  // 3. ลำนำผู้กล้า: รัศมีตะวันทอง-ส้มเพลิง 12 แฉกหมุนปลุกใจ + เสาแสงวีรบุรุษบนตัวเพื่อน
  ballad_of_valor(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1560);

    // รัศมีแฉกตะวัน 12 ลำแสงสีทอง-ส้มอำพัน-แดงกุหลาบ
    const sunburst = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    for (let i = 0; i < 12; i++) {
      const deg = i * 30;
      const rayLen = i % 2 === 0 ? areaR * 0.98 : areaR * 0.74;
      sunburst.add(
        new Konva.Wedge({
          radius: rayLen,
          angle: 11,
          rotation: deg - 5.5,
          fill: i % 3 === 0 ? rgba('#F59E0B', 0.45) : i % 2 === 0 ? rgba('#ECC35A', 0.5) : rgba('#F43F5E', 0.32),
          globalCompositeOperation: 'lighter',
        })
      );
    }
    fx.addSpinner(sunburst, 44, 1, 1440);
    fx.addArcaneCircle(fxCenter.x, fxCenter.y, areaR * 0.78, '#ECC35A', '#F59E0B', 8, -32, 54, 1400);

    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#F59E0B', 38, areaR * 1.6, 0, 740, 0.65);
    for (const pt of hitPoints) {
      fx.addPillar(pt.x, pt.y + 20, '#ECC35A', 34, 185, 45, 920);
      fx.addPillar(pt.x, pt.y + 18, '#F59E0B', 16, 155, 75, 840);
      fx.addRing(pt.x, pt.y, '#ECC35A', 10, 50, 3.4, 50, 640);
    }
    fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♫', '★', '𝄞'], ['#ECC35A', '#F59E0B', '#FFFBEB'], 8, areaR * 0.74, 70);
    fx.spawnSprites(fxCenter.x, fxCenter.y, 26, ['#ECC35A', '#F59E0B', '#F43F5E', '#FFFBEB'], {
      kind: 'star',
      speedMin: 45,
      speedMax: 160,
      upDraft: 72,
      spread: areaR * 0.52,
      sizeMin: 14,
      sizeMax: 26,
    });
  },

  // 4. ท่วงทำนองต้องมนต์: ก้นหอยสะกดจิต 3 สี (บานเย็น, ม่วงคราม, ทอง) + ลูกแก้วมายาหมุนรอบหัวศัตรู
  melody_of_mesmerism(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1620);
    fx.spawnSprites(fxCenter.x, fxCenter.y, 12, ['#4F374F', '#7C3B4F', '#3B0764'], {
      kind: 'smoke',
      speedMin: 14,
      speedMax: 52,
      spread: areaR * 0.55,
      sizeMin: 56,
      sizeMax: 98,
      lifeMin: 950,
      lifeMax: 1500,
    });

    const hypno = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    const spiralPalette = ['#EC4899', '#A855F7', '#ECC35A'];
    spiralPalette.forEach((hex, idx) => {
      const off = (idx * Math.PI * 2) / 3;
      hypno.add(
        new Konva.Line({
          points: buildSpiralPoints(0, 0, 8, areaR * 0.94, 2.8, off, 46),
          tension: 0.48,
          stroke: hex,
          strokeWidth: idx === 0 ? 5.5 : 3.2,
          lineCap: 'round',
          globalCompositeOperation: 'lighter',
        })
      );
    });
    fx.addSpinner(hypno, -118, 1, 1480);

    for (const pt of hitPoints) {
      fx.addGlowBurst(pt.x, pt.y, '#EC4899', 20, 92, 95, 640, 0.7);
      fx.addRing(pt.x, pt.y, '#A855F7', 10, 46, 2.8, 100, 700, [6, 5]);
      fx.spawnFloatGlyphs(pt.x, pt.y - 16, ['♪', '✦', '♫'], ['#EC4899', '#C084FC', '#ECC35A'], 4, 26, 105);
    }
    fx.spawnSprites(fxCenter.x, fxCenter.y, 20, ['#EC4899', '#A855F7', '#ECC35A', '#38BDF8'], {
      kind: 'bokeh',
      speedMin: 22,
      speedMax: 84,
      spread: areaR * 0.5,
    });
  },

  // 5. ตำนานแห่งความยืนหยัด: โดมกระจกสีหน้าต่างกุหลาบวิหารโกธิก (เบอร์กันดี-ทอง-ฟ้าคราม-ม่วง)
  epic_tale_of_resilience(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(1520);
    const roseWindow = new Konva.Group({ x: fxCenter.x, y: fxCenter.y, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    const glassColors = ['#7C3B4F', '#ECC35A', '#6366F1', '#38BDF8', '#EC4899', '#F59E0B'];

    for (let i = 0; i < 12; i++) {
      roseWindow.add(
        new Konva.Wedge({
          radius: areaR * 0.9,
          angle: 28,
          rotation: i * 30,
          fill: rgba(glassColors[i % glassColors.length], 0.24),
          stroke: '#ECC35A',
          strokeWidth: 1.5,
          globalCompositeOperation: 'lighter',
        })
      );
    }
    roseWindow.add(
      new Konva.Circle({
        radius: areaR * 0.92,
        stroke: '#ECC35A',
        strokeWidth: 3.5,
        globalCompositeOperation: 'lighter',
      }),
      new Konva.Circle({
        radius: areaR * 0.52,
        stroke: '#FFFBEB',
        strokeWidth: 2,
        globalCompositeOperation: 'lighter',
      })
    );
    fx.addSpinner(roseWindow, 26, 1, 1400);

    fx.addRing(fxCenter.x, fxCenter.y, '#ECC35A', 16, areaR, 4, 0, 760);
    for (const pt of hitPoints) {
      fx.addArcaneCircle(pt.x, pt.y, 35, '#ECC35A', '#38BDF8', 6, -55, 76, 1200);
    }
    fx.spawnSprites(fxCenter.x, fxCenter.y, 22, ['#ECC35A', '#38BDF8', '#EC4899', '#FFFBEB'], {
      kind: 'star',
      speedMin: 26,
      speedMax: 95,
      upDraft: 42,
      spread: areaR * 0.55,
    });
  },

  // 6. ★ ปัจฉิมบทคีตกาล: สปอตไลต์เวที 5 สีเฉียงส่องบรรจบ + วงเวทซิมโฟนี + ช็อกเวฟปริซึม + พายุโน้ตหลากสี
  grand_finale(fx, { fxCenter, areaR }) {
    fx.setDuration(1900);

    // สปอตไลต์เวที 5 สีส่องเฉียงลงบรรจบตรงกลาง
    fx.addPillar(fxCenter.x, fxCenter.y + 28, '#ECC35A', 82, 290, 0, 1180, true, 0);
    fx.addPillar(fxCenter.x, fxCenter.y + 24, '#F43F5E', 46, 270, 50, 1080, true, -24);
    fx.addPillar(fxCenter.x, fxCenter.y + 24, '#A855F7', 46, 270, 50, 1080, true, 24);
    fx.addPillar(fxCenter.x, fxCenter.y + 22, '#34D399', 34, 250, 110, 980, true, -42);
    fx.addPillar(fxCenter.x, fxCenter.y + 22, '#38BDF8', 34, 250, 110, 980, true, 42);

    fx.addArcaneCircle(fxCenter.x, fxCenter.y, areaR * 0.98, '#ECC35A', '#F43F5E', 8, 34, -52, 1780);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#FFFBEB', 44, areaR * 2.2, 20, 820, 0.88);
    fx.addRing(fxCenter.x, fxCenter.y, '#ECC35A', 18, areaR * 1.06, 6.5, 0, 940);
    fx.addRing(fxCenter.x, fxCenter.y, '#F43F5E', 14, areaR * 1.14, 5.2, 120, 960);
    fx.addRing(fxCenter.x, fxCenter.y, '#A855F7', 12, areaR * 1.22, 4.0, 220, 980);
    fx.addRing(fxCenter.x, fxCenter.y, '#34D399', 16, areaR * 1.28, 2.8, 310, 980, [14, 8]);

    const finaleColors = ['#ECC35A', '#F43F5E', '#6EE7B7', '#C084FC', '#38BDF8', '#FFFBEB'];
    fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '♬', '𝄞', '★'], finaleColors, 16, areaR * 0.9, 45);
    fx.spawnSprites(fxCenter.x, fxCenter.y, 42, finaleColors, {
      kind: 'star',
      speedMin: 80,
      speedMax: 270,
      sizeMin: 16,
      sizeMax: 34,
    });
  },
};