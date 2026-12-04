import {
  playCelestialGong,
  playClockTick,
  playCosmicWhooshSweep,
  playCosmosPad,
  playGlassHarmonica,
  playGravityWarp,
  playLaserZip,
  playPulsingBeam,
  playPunchBoom,
  playSparkleScatter,
  playStarGlissando,
  playVacuumSuck,
} from './sfxCore.js';

const COSMIC_SHIMMER = [932.33, 1244.51, 1479.98, 1864.66, 2217.46];

export const SFX_ELYSIA_HANDLERS = {
  // 1. ศรดาราโปรยปราย: ดาวตกรัว "ปิ้ว-วุด-วาด!" แพนซ้าย-ขวา -> นัดปิดท้าย "วิ้ด-วึ้ง!" ลงพื้นระเบิดแสงที่ 0.52s
  starfall_bolts(engine) {
    // เสียงดาวตกโฉบผ่านอากาศไขว้ซ้าย-ขวา ("วุด-วาด!") คลอตลอดช่วงรัว
    playCosmicWhooshSweep(engine, {
      start: 0.04,
      duration: 0.24,
      startFreq: 520,
      peakFreq: 3800,
      endFreq: 420,
      whistleStart: 2200,
      whistlePeak: 3100,
      whistleEnd: 680,
      gain: 0.16,
      panStart: -0.7,
      panEnd: 0.5,
    });
    playCosmicWhooshSweep(engine, {
      start: 0.21,
      duration: 0.24,
      startFreq: 620,
      peakFreq: 4100,
      endFreq: 460,
      whistleStart: 2600,
      whistlePeak: 3500,
      whistleEnd: 740,
      gain: 0.17,
      panStart: 0.7,
      panEnd: -0.5,
    });

    // 9 ลูกร่วงรัวเร็วแบบ Laser Rain (ซิงค์ hitAt = 145 + idx * 38ms)
    for (let i = 0; i < 9; i++) {
      const hitT = 0.145 + i * 0.038;
      const flyT = Math.max(0, hitT - 0.12);
      const pan = Math.sin(i * 1.65) * 0.65;

      playLaserZip(engine, {
        start: flyT,
        startFreq: 2600 + (i % 4) * 520,
        endFreq: 320 + (i % 3) * 90,
        duration: 0.13,
        gain: 0.1,
        wet: 0.65,
        pan,
      });

      if (i % 2 === 0) {
        playPunchBoom(engine, {
          start: hitT,
          startFreq: 145,
          endFreq: 56,
          duration: 0.13,
          gain: 0.13,
          bodyGain: 0.05,
          wet: 0.42,
          pan,
        });
      }
    }

    // นัดปิดฉาก (0.52s): พุ่ง "วิ้ด-วึ้ง!" ลงพื้น -> ตุ้ม + ฆ้องดารา + ประกายแสง
    playStarGlissando(engine, {
      start: 0.34,
      duration: 0.22,
      startFreq: 2800,
      peakFreq: 1900,
      endFreq: 660,
      vibratoHz: 20,
      gain: 0.1,
      panStart: -0.35,
      panEnd: 0,
    });
    playLaserZip(engine, { start: 0.37, startFreq: 4200, endFreq: 260, duration: 0.16, gain: 0.16, wet: 0.72 });
    playPunchBoom(engine, { start: 0.51, startFreq: 164, endFreq: 36, duration: 0.48, gain: 0.36, bodyGain: 0.18, wet: 0.68 });
    playCelestialGong(engine, { freq: 466.16, start: 0.52, duration: 1.05, gain: 0.1, wet: 0.88 });
    playSparkleScatter(engine, { start: 0.58, span: 0.72, count: 8, notes: COSMIC_SHIMMER, gain: 0.036, style: 'chime' });
  },

  // 2. ม่านดารากาลพิทักษ์: เฟืองดาราล็อก 3 แกร๊ก + เสียงวงโคจรหมุน "วึ้ง-วุด!" 2 แกน -> กางโดมฆ้องอวกาศที่ 0.48s
  celestial_aegis_dome(engine) {
    playClockTick(engine, { start: 0.04, high: true, gain: 0.18, pan: -0.45 });
    playClockTick(engine, { start: 0.18, high: false, gain: 0.2, pan: 0.45 });
    playClockTick(engine, { start: 0.34, high: true, gain: 0.22, pan: 0 });

    // เสียงวงโคจรลองจิจูดวาดโค้ง 3 มิติ ("วึ้งง~ / วุด-วาด!")
    playStarGlissando(engine, {
      start: 0.06,
      duration: 0.44,
      startFreq: 520,
      peakFreq: 1680,
      endFreq: 987.77,
      vibratoHz: 15,
      gain: 0.085,
      panStart: -0.6,
      panEnd: 0.6,
    });
    playCosmicWhooshSweep(engine, {
      start: 0.32,
      duration: 0.36,
      startFreq: 420,
      peakFreq: 2900,
      endFreq: 560,
      whistleStart: 980,
      whistlePeak: 2200,
      whistleEnd: 830,
      gain: 0.16,
      panStart: 0.55,
      panEnd: -0.55,
    });

    // กางโดมแปดเหลี่ยมที่ 0.48s
    playPunchBoom(engine, { start: 0.47, startFreq: 118, endFreq: 48, duration: 0.48, gain: 0.26, bodyGain: 0.1, wet: 0.72 });
    playCelestialGong(engine, { freq: 329.63, start: 0.48, duration: 1.45, gain: 0.12, wet: 0.92 });
    playCosmosPad(engine, { freq: 164.81, endFreq: 164.81, start: 0.48, duration: 1.35, attack: 0.12, gain: 0.1, wet: 0.92 });
  },

  // 3. มหานวดาราปะทุ: แรงโน้มถ่วงดึงดิ่ง + เสียง "วุด-วาด-วิ้ด!" หมุนวนดูดเข้าแกน -> "วูบ—" เงียบ -> "ตู้ม!" + กาแล็กซี่หมุนวึ้ง
  supernova_detonation(engine) {
    // องก์ 1 (0–0.49s): แรงโน้มถ่วงบิดลง + วงโคจรหมุน "วุด-วาด-วิ้ด" เร่งเข้าจุดศูนย์กลาง
    playGravityWarp(engine, { start: 0, startFreq: 185, endFreq: 42, duration: 0.49, wobbleHz: 11, gain: 0.19, wet: 0.8 });
    playCosmicWhooshSweep(engine, {
      start: 0.02,
      duration: 0.24,
      startFreq: 480,
      peakFreq: 3200,
      endFreq: 680,
      whistleStart: 1200,
      whistlePeak: 2600,
      whistleEnd: 780,
      gain: 0.18,
      panStart: -0.7,
      panEnd: 0.65,
    });
    playCosmicWhooshSweep(engine, {
      start: 0.24,
      duration: 0.24,
      startFreq: 640,
      peakFreq: 3900,
      endFreq: 520,
      whistleStart: 1600,
      whistlePeak: 3400,
      whistleEnd: 620,
      gain: 0.2,
      panStart: 0.7,
      panEnd: -0.65,
    });

    // องก์ 2 (0.50–0.635s): "วูบ—" ดูดสูญญากาศตัดเงียบก่อนระเบิด
    playVacuumSuck(engine, { start: 0.5, duration: 0.135, startFreq: 2800, endFreq: 85, gain: 0.32, wet: 0.14 });

    // องก์ 3 (0.64s): "ตู้ม!" มหานวดาราระเบิด + แขนกาแล็กซี่หมุน "วึ้งงง~" + ฆ้องอวกาศ
    playPunchBoom(engine, { start: 0.64, startFreq: 192, endFreq: 22, duration: 1.12, gain: 0.52, bodyGain: 0.32, wet: 0.78 });
    playCosmicWhooshSweep(engine, {
      start: 0.64,
      duration: 0.62,
      startFreq: 3600,
      peakFreq: 2100,
      endFreq: 220,
      whistleStart: 2800,
      whistlePeak: 1480,
      whistleEnd: 440,
      q: 1.8,
      gain: 0.26,
      panStart: -0.5,
      panEnd: 0.5,
    });
    playStarGlissando(engine, {
      start: 0.66,
      duration: 0.85,
      startFreq: 659.25,
      peakFreq: 2217.46,
      endFreq: 1318.51,
      vibratoHz: 14,
      gain: 0.095,
      panStart: 0.5,
      panEnd: -0.5,
    });
    playCelestialGong(engine, { freq: 164.81, start: 0.64, duration: 1.95, gain: 0.16, wet: 0.94 });
    playCosmosPad(engine, { freq: 246.94, endFreq: 123.47, start: 0.68, duration: 1.75, attack: 0.22, gain: 0.1, wet: 0.94 });
    playSparkleScatter(engine, { start: 0.92, span: 1.25, count: 12, notes: COSMIC_SHIMMER, gain: 0.034, style: 'glass' });
  },

  // 4. หยาดแสงดารา: เกลียวแสงคู่ลอยขึ้นฟ้าด้วยเสียง "วิ้ด-วึ้ง~" สวนซ้าย-ขวา ผสานแก้วคริสตัล
  starlight_mend(engine) {
    playStarGlissando(engine, {
      start: 0.02,
      duration: 0.52,
      startFreq: 659.25,
      peakFreq: 1864.66,
      endFreq: 1318.51,
      vibratoHz: 16,
      gain: 0.09,
      panStart: -0.55,
      panEnd: 0.55,
    });
    playStarGlissando(engine, {
      start: 0.14,
      duration: 0.56,
      startFreq: 932.33,
      peakFreq: 2489.02,
      endFreq: 1479.98,
      vibratoHz: 18,
      gain: 0.08,
      panStart: 0.55,
      panEnd: -0.55,
    });
    playGlassHarmonica(engine, { freq: 932.33, start: 0.32, duration: 0.88, attack: 0.08, gain: 0.08, wet: 0.92, pan: -0.2 });
    playGlassHarmonica(engine, { freq: 1318.51, start: 0.34, duration: 0.92, attack: 0.08, gain: 0.075, wet: 0.92, pan: 0.2 });
  },

  // 5. ตราตรึงห้วงดารา: นาฬิกาเหล็กเดินช้าลง + เสียง "วุด!" บีบกรอบเพชร -> หยุดกึก! ฆ้องดารา + แรงโน้มถ่วงค้าง
  astral_stasis(engine) {
    playClockTick(engine, { start: 0.02, high: true, gain: 0.2, pan: -0.25 });
    playClockTick(engine, { start: 0.11, high: false, gain: 0.2, pan: 0.25 });
    playClockTick(engine, { start: 0.23, high: true, gain: 0.21, pan: -0.1 });
    playCosmicWhooshSweep(engine, {
      start: 0.26,
      duration: 0.16,
      startFreq: 2800,
      peakFreq: 1400,
      endFreq: 260,
      whistleStart: 2200,
      whistlePeak: 1200,
      whistleEnd: 380,
      gain: 0.16,
      panStart: -0.45,
      panEnd: 0,
    });
    playClockTick(engine, { start: 0.38, high: false, gain: 0.22, pan: 0 });

    // ล็อกหยุดเวลาที่ 0.42s
    playPunchBoom(engine, { start: 0.42, startFreq: 140, endFreq: 26, duration: 0.72, gain: 0.36, bodyGain: 0.14, wet: 0.74 });
    playCelestialGong(engine, { freq: 293.66, start: 0.42, duration: 1.75, gain: 0.15, wet: 0.94 });
    playGravityWarp(engine, { start: 0.44, startFreq: 95, endFreq: 48, duration: 0.85, wobbleHz: 4, gain: 0.11, wet: 0.88 });
  },

  // 6. ★ BURST ลมหายใจมังกรดารา: ประตูมิติ + เสียง "วิ้ด-วึ้ง-วุด-วาด!" ชาร์จพลัง -> วูบ -> ลำแสงพลาสมาพัลส์คำรามสุดแมพ!
  astral_dragons_breath(engine) {
    // องก์ 1 (0–0.55s): ฉีกเปิดประตูวงรีตั้งฉาก + วงแหวนแสงหมุนวึ้ง
    playGravityWarp(engine, { start: 0, startFreq: 140, endFreq: 68, duration: 0.56, wobbleHz: 7, gain: 0.16, wet: 0.86 });
    playCelestialGong(engine, { freq: 246.94, start: 0.04, duration: 1.2, gain: 0.11, wet: 0.92 });
    playStarGlissando(engine, {
      start: 0.08,
      duration: 0.52,
      startFreq: 554.37,
      peakFreq: 2217.46,
      endFreq: 1244.51,
      vibratoHz: 15,
      gain: 0.095,
      panStart: -0.6,
      panEnd: 0.6,
    });

    // องก์ 2 (0.52–1.18s): ชาร์จพลาสมา + เสียงดาววิ่งวน "วุด-วาด-วิ้ด!" เร่งจังหวะ
    playPulsingBeam(engine, { start: 0.52, duration: 0.66, baseFreq: 86, endFreq: 195, pulseHz: 14, gain: 0.12, wet: 0.76 });
    playCosmicWhooshSweep(engine, {
      start: 0.58,
      duration: 0.28,
      startFreq: 520,
      peakFreq: 3400,
      endFreq: 720,
      whistleStart: 1300,
      whistlePeak: 2900,
      whistleEnd: 920,
      gain: 0.18,
      panStart: 0.65,
      panEnd: -0.65,
    });
    playStarGlissando(engine, {
      start: 0.84,
      duration: 0.34,
      startFreq: 880,
      peakFreq: 3322.44,
      endFreq: 2489.02,
      vibratoHz: 22,
      gain: 0.095,
      panStart: -0.5,
      panEnd: 0.5,
    });

    // วูบดูดสูญญากาศสั้นๆ ก่อนยิง (1.18–1.30s)
    playVacuumSuck(engine, { start: 1.18, duration: 0.12, startFreq: 3200, endFreq: 110, gain: 0.28, wet: 0.16 });

    // องก์ 3 (1.30s): ลำแสงมังกรดารายิงสุดขอบแมพ ("ตุ้ม + วู้ด-วาด + พัลส์คำราม + วิ้ดวึ้งตามหาง")
    playPunchBoom(engine, { start: 1.3, startFreq: 185, endFreq: 22, duration: 1.45, gain: 0.52, bodyGain: 0.32, wet: 0.8 });
    playPulsingBeam(engine, { start: 1.3, duration: 1.35, baseFreq: 142, endFreq: 64, pulseHz: 20, gain: 0.22, wet: 0.82 });
    playCosmicWhooshSweep(engine, {
      start: 1.3,
      duration: 0.82,
      startFreq: 4200,
      peakFreq: 2200,
      endFreq: 260,
      whistleStart: 3600,
      whistlePeak: 1900,
      whistleEnd: 480,
      q: 1.6,
      gain: 0.28,
      panStart: -0.65,
      panEnd: 0.65,
    });
    playLaserZip(engine, { start: 1.3, startFreq: 4400, endFreq: 320, duration: 0.32, gain: 0.15, wet: 0.8 });
    playCelestialGong(engine, { freq: 185.0, start: 1.32, duration: 1.85, gain: 0.14, wet: 0.94 });

    // พรายดาวลอยตามลำแสงพร้อมเสียง "วึ้ง~" จางช้าๆ (1.72–2.95s)
    playStarGlissando(engine, {
      start: 1.72,
      duration: 0.72,
      startFreq: 1318.51,
      peakFreq: 2217.46,
      endFreq: 987.77,
      vibratoHz: 12,
      gain: 0.068,
      panStart: -0.4,
      panEnd: 0.4,
    });
    playSparkleScatter(engine, { start: 1.8, span: 1.18, count: 12, notes: COSMIC_SHIMMER, gain: 0.032, style: 'glass' });
  },
};