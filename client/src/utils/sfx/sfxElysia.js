import {
  playCelestialGong,
  playClockTick,
  playCosmosPad,
  playGlassHarmonica,
  playGravityWarp,
  playLaserZip,
  playPulsingBeam,
  playPunchBoom,
  playSparkleScatter,
  playVacuumSuck,
} from './sfxCore.js';

const COSMIC_SHIMMER = [932.33, 1244.51, 1479.98, 1864.66, 2217.46];

export const SFX_ELYSIA_HANDLERS = {
  // 1. ศรดาราโปรยปราย — [รัวเลเซอร์ดาวตกทันทีไม่มีช่วงชาร์จยาว -> ปิดฉากคลื่นกระแทก + ฆ้องดาราสูงที่ 0.52s]
  starfall_bolts(engine) {
    // 9 ลูกร่วงรัวเร็วแบบ Laser Rain ไม่สม่ำเสมอ (ซิงค์ hitAt = 145 + idx * 38ms)
    for (let i = 0; i < 9; i++) {
      const hitT = 0.145 + i * 0.038;
      const flyT = Math.max(0, hitT - 0.12);
      const pan = Math.sin(i * 1.65) * 0.65;

      playLaserZip(engine, {
        start: flyT,
        startFreq: 2600 + (i % 4) * 520,
        endFreq: 320 + (i % 3) * 90,
        duration: 0.13,
        gain: 0.11,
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

    // 2 นัดปิดฉากลงเป้าหลัก (0.485s และ 0.52s)
    playLaserZip(engine, { start: 0.36, startFreq: 4200, endFreq: 260, duration: 0.17, gain: 0.17, wet: 0.72 });
    playPunchBoom(engine, { start: 0.51, startFreq: 164, endFreq: 36, duration: 0.48, gain: 0.36, bodyGain: 0.18, wet: 0.68 });
    playCelestialGong(engine, { freq: 466.16, start: 0.52, duration: 1.05, gain: 0.1, wet: 0.88 });
    playSparkleScatter(engine, { start: 0.58, span: 0.7, count: 7, notes: COSMIC_SHIMMER, gain: 0.036, style: 'chime' });
  },

  // 2. ม่านดารากาลพิทักษ์ — [เฟืองลูกโลกดาราศาสตร์ล็อก 3 แกร๊ก -> สนามพลังอวกาศกางนิ่งที่ 0.48s]
  celestial_aegis_dome(engine) {
    // เสียงกลไกดาราศาสตร์ล็อกเข้าแกน 3 จังหวะชัดเจน
    playClockTick(engine, { start: 0.04, high: true, gain: 0.18, pan: -0.45 });
    playClockTick(engine, { start: 0.18, high: false, gain: 0.2, pan: 0.45 });
    playClockTick(engine, { start: 0.34, high: true, gain: 0.22, pan: 0 });

    // กางโดมแปดเหลี่ยมที่ 0.48s: ฆ้องดารา + สนามพลังอวกาศกว้างลึก
    playPunchBoom(engine, { start: 0.47, startFreq: 118, endFreq: 48, duration: 0.48, gain: 0.26, bodyGain: 0.1, wet: 0.72 });
    playCelestialGong(engine, { freq: 329.63, start: 0.48, duration: 1.45, gain: 0.12, wet: 0.92 });
    playCosmosPad(engine, { freq: 164.81, endFreq: 164.81, start: 0.48, duration: 1.35, attack: 0.12, gain: 0.1, wet: 0.92 });
  },

  // 3. มหานวดาราปะทุ — [แรงโน้มถ่วงดึงพิตช์ดิ่งลง (0-0.49s) -> ดูดเงียบวูบ (0.50-0.635s) -> ระเบิดฉีกอวกาศ + กาแล็กซี่ก้อง (0.64s+)]
  supernova_detonation(engine) {
    // องก์ 1: แรงโน้มถ่วงบิดดิ่งลงต่ำ (สวนทางกับการชาร์จปกติที่ไล่ขึ้น!)
    playGravityWarp(engine, { start: 0, startFreq: 185, endFreq: 42, duration: 0.49, wobbleHz: 11, gain: 0.2, wet: 0.8 });
    playLaserZip(engine, { start: 0.12, startFreq: 1800, endFreq: 240, duration: 0.32, gain: 0.085, wet: 0.76, pan: -0.4 });
    playLaserZip(engine, { start: 0.24, startFreq: 2200, endFreq: 220, duration: 0.24, gain: 0.085, wet: 0.76, pan: 0.4 });

    // องก์ 2 (0.50–0.635s): "วูบ—" ดูดสูญญากาศตัดเงียบก่อนระเบิด
    playVacuumSuck(engine, { start: 0.5, duration: 0.135, startFreq: 2800, endFreq: 85, gain: 0.32, wet: 0.14 });

    // องก์ 3 (0.64s): "ตู้ม!" มหานวดาราระเบิดฉีกอวกาศ + ฆ้องดาราต่ำกังวาน + แผ่นอวกาศกาแล็กซี่
    playPunchBoom(engine, { start: 0.64, startFreq: 192, endFreq: 22, duration: 1.12, gain: 0.52, bodyGain: 0.32, wet: 0.78 });
    playCelestialGong(engine, { freq: 164.81, start: 0.64, duration: 1.95, gain: 0.16, wet: 0.94 });
    playCosmosPad(engine, { freq: 246.94, endFreq: 123.47, start: 0.68, duration: 1.75, attack: 0.22, gain: 0.11, wet: 0.94 });
    playSparkleScatter(engine, { start: 0.92, span: 1.25, count: 12, notes: COSMIC_SHIMMER, gain: 0.034, style: 'glass' });
  },

  // 4. หยาดแสงดารา — [ชีพจรแสงคู่ 2 จังหวะเรียบหรู สั้นกระชับ ไม่รัวโน้ต]
  starlight_mend(engine) {
    // จังหวะหายใจแสงที่ 1 (0.02s)
    playGlassHarmonica(engine, { freq: 659.25, start: 0.02, duration: 0.55, attack: 0.09, gain: 0.085, wet: 0.9, pan: -0.35 });
    playGlassHarmonica(engine, { freq: 987.77, start: 0.02, duration: 0.55, attack: 0.09, gain: 0.075, wet: 0.9, pan: 0.35 });

    // จังหวะหายใจแสงที่ 2 ปิดท้ายที่ 0.34s (ซิงค์ impactMs = 340ms)
    playGlassHarmonica(engine, { freq: 932.33, start: 0.33, duration: 0.85, attack: 0.07, gain: 0.09, wet: 0.92, pan: -0.25 });
    playGlassHarmonica(engine, { freq: 1318.51, start: 0.33, duration: 0.9, attack: 0.07, gain: 0.085, wet: 0.92, pan: 0.25 });
  },

  // 5. ตราตรึงห้วงดารา — [เข็มนาฬิกาเหล็กเดินช้าลง (ติ๊ก-ต็อก-ติ๊ก...) -> หยุดกึก! ฟาดฆ้องเหล็กก้องค้าง (0.42s)]
  astral_stasis(engine) {
    // จังหวะเข็มนาฬิกาหน่วงช้าลงเรื่อยๆ ก่อนหยุดสนิท
    playClockTick(engine, { start: 0.02, high: true, gain: 0.2, pan: -0.2 });
    playClockTick(engine, { start: 0.11, high: false, gain: 0.2, pan: 0.2 });
    playClockTick(engine, { start: 0.23, high: true, gain: 0.21, pan: -0.1 });
    playClockTick(engine, { start: 0.38, high: false, gain: 0.22, pan: 0 });

    // จังหวะล็อกหยุดเวลา (0.42s): แรงอัดต่ำ + ฆ้องเหล็กดารา "หง่าง!" ก้องค้างยาว
    playPunchBoom(engine, { start: 0.42, startFreq: 140, endFreq: 26, duration: 0.72, gain: 0.36, bodyGain: 0.14, wet: 0.74 });
    playCelestialGong(engine, { freq: 293.66, start: 0.42, duration: 1.75, gain: 0.15, wet: 0.94 });
    playGravityWarp(engine, { start: 0.44, startFreq: 95, endFreq: 48, duration: 0.85, wobbleHz: 4, gain: 0.11, wet: 0.88 });
  },

  // 6. ★ BURST ลมหายใจมังกรดารา — [ฉีกประตูมิติต่ำ (0-0.5s) -> ชาร์จพลาสมาดารา (0.5-1.18s) -> วูบ (1.18-1.30s) -> ลำแสงพลาสมาพัลส์คำรามสุดแมพ! (1.30s)]
  astral_dragons_breath(engine) {
    // องก์ 1: ฉีกเปิดประตูวงรีตั้งฉากกลางอวกาศ
    playGravityWarp(engine, { start: 0, startFreq: 140, endFreq: 68, duration: 0.56, wobbleHz: 7, gain: 0.17, wet: 0.86 });
    playCelestialGong(engine, { freq: 246.94, start: 0.04, duration: 1.2, gain: 0.11, wet: 0.92 });
    playClockTick(engine, { start: 0.22, high: true, gain: 0.16, pan: -0.4 });
    playClockTick(engine, { start: 0.36, high: false, gain: 0.18, pan: 0.4 });

    // องก์ 2: ชาร์จพลังงานพลาสมาเข้าแกนดาว 4 แฉก
    playPulsingBeam(engine, { start: 0.52, duration: 0.66, baseFreq: 86, endFreq: 195, pulseHz: 14, gain: 0.12, wet: 0.76 });

    // วูบดูดสูญญากาศสั้นๆ ก่อนยิง (1.18–1.30s)
    playVacuumSuck(engine, { start: 1.18, duration: 0.12, startFreq: 3200, endFreq: 110, gain: 0.28, wet: 0.16 });

    // องก์ 3 (1.30s): ลำแสงพลาสมามังกรดารายิงยาวแบบมีจังหวะพัลส์คำราม + แรงกระแทกต่ำลึก
    playPunchBoom(engine, { start: 1.3, startFreq: 185, endFreq: 22, duration: 1.45, gain: 0.52, bodyGain: 0.32, wet: 0.8 });
    playPulsingBeam(engine, { start: 1.3, duration: 1.35, baseFreq: 142, endFreq: 64, pulseHz: 20, gain: 0.22, wet: 0.82 });
    playLaserZip(engine, { start: 1.3, startFreq: 4200, endFreq: 320, duration: 0.34, gain: 0.16, wet: 0.8 });
    playCelestialGong(engine, { freq: 185.0, start: 1.32, duration: 1.85, gain: 0.14, wet: 0.94 });

    // พรายดาวอวกาศค้างหางลำแสง (1.75–2.95s)
    playSparkleScatter(engine, { start: 1.75, span: 1.2, count: 12, notes: COSMIC_SHIMMER, gain: 0.032, style: 'glass' });
  },
};