import {
  playAirWhoosh,
  playBladeSlice,
  playCelestialGong,
  playCosmicWhooshSweep,
  playCosmosPad,
  playCrystalChime,
  playElectricCrack,
  playFilteredNoise,
  playFMVoice,
  playGlassHarmonica,
  playGravityWarp,
  playLaserZip,
  playPulsingBeam,
  playPunchBoom,
  playSparkleScatter,
  playSteelDraw,
  playSubImpact,
  playTeslaBuzz,
  playVacuumSuck,
  playVibratoPad,
} from './sfxCore.js';

export const SFX_MONSTER_HANDLERS = {
  // =========================================================================
  // หมวดเวทย์ (5 ท่า)
  // =========================================================================

  // เวทย์ 1: เวทย์ฟื้นฟูเดี่ยว (โทนมนต์อสูรทุ้มนุ่ม ไล่โน้ตขึ้นพร้อมประกายเวท 0–920ms)
  monster_magic_heal(engine) {
    playAirWhoosh(engine, {
      start: 0,
      duration: 0.42,
      startFreq: 260,
      peakFreq: 1350,
      endFreq: 520,
      q: 1.9,
      gain: 0.14,
      wet: 0.65,
      panStart: -0.25,
      panEnd: 0.25,
    });

    playCosmosPad(engine, {
      freq: 146.83, // D3
      endFreq: 220.0, // A3
      start: 0.04,
      duration: 0.96,
      attack: 0.14,
      gain: 0.11,
      wet: 0.85,
    });

    const notes = [293.66, 349.23, 440.0, 587.33]; // D4, F4, A4, D5
    notes.forEach((freq, i) => {
      playGlassHarmonica(engine, {
        freq,
        start: 0.08 + i * 0.11,
        duration: 0.72,
        attack: 0.05,
        gain: 0.075,
        wet: 0.88,
        pan: (i - 1.5) * 0.22,
      });
    });

    playCrystalChime(engine, {
      freq: 880,
      start: 0.22,
      duration: 0.78,
      gain: 0.08,
      wet: 0.88,
    });

    playSparkleScatter(engine, {
      start: 0.18,
      span: 0.62,
      count: 7,
      notes: [587.33, 698.46, 880, 1046.5, 1174.66],
      gain: 0.04,
      duration: 0.42,
      style: 'chime',
      wet: 0.82,
    });
  },

  // เวทย์ 2: ลำแสงพิฆาต (ชาร์จและพุ่ง 0–115ms -> ปะทะหนักและช็อตทมิฬที่ 120ms)
  monster_magic_beam(engine) {
    playVacuumSuck(engine, {
      start: 0,
      duration: 0.1,
      startFreq: 1700,
      endFreq: 160,
      gain: 0.18,
      wet: 0.28,
    });

    playLaserZip(engine, {
      start: 0.03,
      startFreq: 3400,
      endFreq: 240,
      duration: 0.24,
      gain: 0.17,
      wet: 0.65,
    });

    playTeslaBuzz(engine, {
      start: 0.05,
      duration: 0.42,
      startFreq: 138,
      endFreq: 76,
      chopHz: 48,
      gain: 0.15,
      wet: 0.48,
    });

    // จังหวะลำแสงกระแทกเป้าหมาย (120ms)
    playPunchBoom(engine, {
      start: 0.12,
      startFreq: 175,
      endFreq: 32,
      duration: 0.56,
      gain: 0.36,
      bodyGain: 0.18,
      wet: 0.52,
    });

    playElectricCrack(engine, {
      start: 0.12,
      duration: 0.42,
      gain: 0.28,
      pitch: 1.08,
      withThunder: false,
      wet: 0.58,
    });

    playFMVoice(engine, {
      freq: 620,
      endFreq: 120,
      ratio: 2.75,
      modIndex: 420,
      modDecay: 0.26,
      type: 'sawtooth',
      start: 0.13,
      duration: 0.36,
      attack: 0.005,
      gain: 0.13,
      wet: 0.56,
    });
  },

  // เวทย์ 3: เวทระเบิด 3×3 (ลูกพลังพุ่งโค้ง 0–340ms -> ระเบิดเบสหนักที่ 340ms)
  monster_magic_blast3x3(engine) {
    playAirWhoosh(engine, {
      start: 0,
      duration: 0.33,
      startFreq: 380,
      peakFreq: 1850,
      endFreq: 260,
      q: 2.1,
      gain: 0.22,
      wet: 0.55,
      panStart: -0.35,
      panEnd: 0.2,
    });

    playFMVoice(engine, {
      freq: 520,
      endFreq: 140,
      ratio: 1.5,
      modIndex: 180,
      modDecay: 0.28,
      type: 'triangle',
      start: 0.02,
      duration: 0.31,
      attack: 0.02,
      gain: 0.11,
      wet: 0.48,
    });

    // ดูดอากาศอัดตัวก่อนระเบิด
    playVacuumSuck(engine, {
      start: 0.21,
      duration: 0.13,
      startFreq: 1500,
      endFreq: 95,
      gain: 0.24,
      wet: 0.22,
    });

    // ระเบิด 3×3 เต็มแรงที่ 340ms
    playPunchBoom(engine, {
      start: 0.34,
      startFreq: 165,
      endFreq: 26,
      duration: 0.88,
      gain: 0.45,
      bodyGain: 0.26,
      wet: 0.68,
    });

    playFilteredNoise(engine, {
      filterType: 'lowpass',
      freq: 1450,
      endFreq: 110,
      q: 1.1,
      start: 0.34,
      duration: 0.78,
      attack: 0.008,
      gain: 0.3,
      wet: 0.72,
      soft: true,
    });

    playElectricCrack(engine, {
      start: 0.35,
      duration: 0.52,
      gain: 0.26,
      pitch: 0.86,
      withThunder: true,
      wet: 0.65,
    });

    // คลื่นกระแทกซ้อนระลอกสอง + เศษผลึกแตก
    playSubImpact(engine, {
      start: 0.43,
      startFreq: 110,
      endFreq: 28,
      duration: 0.55,
      gain: 0.24,
      wet: 0.48,
    });

    playSparkleScatter(engine, {
      start: 0.38,
      span: 0.48,
      count: 9,
      gain: 0.12,
      style: 'crackle',
    });
  },

  // เวทย์ 4: วาร์ประเบิด 3×3 (ฉีกมิติพุ่งวาร์ป 0–270ms -> ระเบิดห้วงมิติที่ 270ms)
  monster_magic_warp_blast3x3(engine) {
    playVacuumSuck(engine, {
      start: 0,
      duration: 0.14,
      startFreq: 2400,
      endFreq: 110,
      gain: 0.24,
      wet: 0.32,
    });

    playCosmicWhooshSweep(engine, {
      start: 0.03,
      duration: 0.25,
      startFreq: 520,
      peakFreq: 3800,
      endFreq: 240,
      whistleStart: 1650,
      whistlePeak: 2950,
      whistleEnd: 420,
      q: 3.4,
      gain: 0.2,
      wet: 0.75,
      panStart: -0.6,
      panEnd: 0.6,
    });

    playGravityWarp(engine, {
      start: 0.04,
      startFreq: 190,
      endFreq: 48,
      duration: 0.28,
      wobbleHz: 14,
      gain: 0.15,
      wet: 0.72,
    });

    // วาร์ปลงพื้นพร้อมระเบิด 3×3 ที่ 270ms
    playPunchBoom(engine, {
      start: 0.27,
      startFreq: 170,
      endFreq: 25,
      duration: 0.85,
      gain: 0.44,
      bodyGain: 0.24,
      wet: 0.68,
    });

    playCelestialGong(engine, {
      freq: 146.83,
      start: 0.27,
      duration: 1.15,
      gain: 0.12,
      wet: 0.84,
    });

    playElectricCrack(engine, {
      start: 0.28,
      duration: 0.48,
      gain: 0.28,
      pitch: 1.15,
      withThunder: false,
      wet: 0.64,
    });

    playFilteredNoise(engine, {
      filterType: 'bandpass',
      freq: 980,
      endFreq: 150,
      q: 1.4,
      start: 0.29,
      duration: 0.62,
      attack: 0.01,
      gain: 0.24,
      wet: 0.7,
      soft: true,
    });
  },

  // เวทย์ 5: ลำแสงใหญ่ 3 ช่องสุดขอบแมพ (ชาร์จบอส 0–220ms -> ยิงลำแสงหนักลากยาว 220–1650ms)
  monster_magic_mega_beam(engine) {
    // ช่วงชาร์จพลังบอส 0–220ms
    playVacuumSuck(engine, {
      start: 0,
      duration: 0.21,
      startFreq: 2200,
      endFreq: 75,
      gain: 0.28,
      wet: 0.35,
    });

    playGravityWarp(engine, {
      start: 0,
      startFreq: 95,
      endFreq: 220,
      duration: 0.22,
      wobbleHz: 12,
      gain: 0.18,
      wet: 0.72,
    });

    // จังหวะปลดปล่อยลำแสงใหญ่ (220ms)
    playPunchBoom(engine, {
      start: 0.22,
      startFreq: 162,
      endFreq: 24,
      duration: 1.15,
      gain: 0.48,
      bodyGain: 0.28,
      wet: 0.74,
    });

    playElectricCrack(engine, {
      start: 0.22,
      duration: 0.72,
      gain: 0.34,
      pitch: 0.78,
      withThunder: true,
      wet: 0.75,
    });

    // เนื้อลำแสงขนาดใหญ่สั่นสะเทือนลากยาวตลอดช่วง Hold
    playPulsingBeam(engine, {
      start: 0.23,
      duration: 1.42,
      baseFreq: 118,
      endFreq: 54,
      pulseHz: 20,
      gain: 0.22,
      wet: 0.8,
    });

    playTeslaBuzz(engine, {
      start: 0.25,
      duration: 1.28,
      startFreq: 92,
      endFreq: 58,
      chopHz: 34,
      gain: 0.17,
      wet: 0.58,
      pan: -0.25,
    });

    playTeslaBuzz(engine, {
      start: 0.28,
      duration: 1.24,
      startFreq: 96,
      endFreq: 61,
      chopHz: 38,
      gain: 0.15,
      wet: 0.58,
      pan: 0.25,
    });

    playFilteredNoise(engine, {
      filterType: 'bandpass',
      freq: 1350,
      endFreq: 180,
      q: 1.1,
      start: 0.24,
      duration: 1.48,
      attack: 0.04,
      gain: 0.26,
      wet: 0.78,
      soft: true,
    });

    playVibratoPad(engine, {
      freq: 73.42, // D2 sub drone
      endFreq: 49.0,
      type: 'sawtooth',
      start: 0.24,
      duration: 1.55,
      gain: 0.14,
      vibHz: 11,
      vibDepth: 8,
      wet: 0.65,
    });

    // เสียงประทุปลายลำแสงซ้ำกลางทาง
    playSubImpact(engine, {
      start: 0.58,
      startFreq: 115,
      endFreq: 28,
      duration: 0.62,
      gain: 0.26,
      wet: 0.55,
    });
  },

  // =========================================================================
  // หมวดกายภาพ (3 ท่า)
  // =========================================================================

  // กายภาพ 1: โจมตีต่อเนื่อง 2 ที (ฟาดจังหวะที่ 1 ที่ 30ms -> ฟาดไขว้จังหวะที่ 2 หนักกว่าที่ 240ms)
  monster_phys_double_hit(engine) {
    // จังหวะที่ 1: คมเร็ว (ซ้าย)
    playBladeSlice(engine, {
      start: 0.02,
      duration: 0.17,
      freq: 2150,
      endFreq: 460,
      gain: 0.2,
      wet: 0.28,
      pan: -0.35,
    });
    playSteelDraw(engine, {
      start: 0.03,
      duration: 0.18,
      baseFreq: 1750,
      gain: 0.12,
      wet: 0.22,
      pan: -0.3,
    });
    playSubImpact(engine, {
      start: 0.04,
      startFreq: 145,
      endFreq: 44,
      duration: 0.24,
      gain: 0.28,
      wet: 0.24,
      pan: -0.25,
    });

    // จังหวะที่ 2: ไขว้ฉีกซ้ำหนักแน่นกว่า (ขวา)
    playBladeSlice(engine, {
      start: 0.23,
      duration: 0.22,
      freq: 1850,
      endFreq: 340,
      gain: 0.24,
      wet: 0.34,
      pan: 0.35,
    });
    playSteelDraw(engine, {
      start: 0.24,
      duration: 0.24,
      baseFreq: 1420,
      gain: 0.15,
      wet: 0.28,
      pan: 0.3,
    });
    playPunchBoom(engine, {
      start: 0.25,
      startFreq: 160,
      endFreq: 34,
      duration: 0.42,
      gain: 0.36,
      bodyGain: 0.18,
      wet: 0.38,
      pan: 0.2,
    });
  },

  // กายภาพ 2: พุ่งทะลวงโจมตี (ถีบตัว 0ms -> แหวกลมพุ่ง 0–210ms -> ฟาดกระแทกหนักที่ 210ms)
  monster_phys_dash_strike(engine) {
    // แรงถีบจุดออกตัว
    playSubImpact(engine, {
      start: 0,
      startFreq: 118,
      endFreq: 42,
      duration: 0.18,
      gain: 0.24,
      wet: 0.22,
      pan: -0.45,
    });

    // แหวกลมพุ่งประชิดความเร็วสูง
    playAirWhoosh(engine, {
      start: 0.01,
      duration: 0.22,
      startFreq: 320,
      peakFreq: 3400,
      endFreq: 680,
      q: 2.2,
      gain: 0.28,
      soft: false,
      wet: 0.42,
      panStart: -0.55,
      panEnd: 0.45,
    });

    // ปะทะและตวัดกรงเล็บปลายทางที่ 210ms
    playPunchBoom(engine, {
      start: 0.2,
      startFreq: 175,
      endFreq: 30,
      duration: 0.54,
      gain: 0.42,
      bodyGain: 0.22,
      wet: 0.46,
    });

    playBladeSlice(engine, {
      start: 0.2,
      duration: 0.22,
      freq: 2050,
      endFreq: 360,
      gain: 0.23,
      wet: 0.32,
      pan: 0.2,
    });

    playSteelDraw(engine, {
      start: 0.23,
      duration: 0.26,
      baseFreq: 1580,
      gain: 0.14,
      wet: 0.3,
      pan: -0.15,
    });
  },

  // กายภาพ 3: ฟันกวาดด้านหน้า 2×2 (เหวี่ยงอาวุธหนักวงกว้าง 0–220ms -> กระแทกพื้นสั่น 75ms & 135ms)
  monster_phys_cleave2x2(engine) {
    // เสียงเหวี่ยงกวาดวงกว้างสเตอริโอซ้ายไปขวา
    playAirWhoosh(engine, {
      start: 0,
      duration: 0.3,
      startFreq: 220,
      peakFreq: 2100,
      endFreq: 280,
      q: 1.5,
      gain: 0.3,
      soft: false,
      wet: 0.48,
      panStart: -0.7,
      panEnd: 0.7,
    });

    playBladeSlice(engine, {
      start: 0.04,
      duration: 0.26,
      freq: 1480,
      endFreq: 240,
      gain: 0.24,
      wet: 0.38,
      pan: -0.2,
    });

    // แรงฟาดกระแทกหนักกวาด 2×2
    playPunchBoom(engine, {
      start: 0.07,
      startFreq: 152,
      endFreq: 26,
      duration: 0.68,
      gain: 0.44,
      bodyGain: 0.26,
      wet: 0.58,
    });

    playSteelDraw(engine, {
      start: 0.1,
      duration: 0.28,
      baseFreq: 1220,
      gain: 0.15,
      wet: 0.34,
      pan: 0.35,
    });

    // เสียงสะเทือนและเศษหินกระจายตามหลัง
    playFilteredNoise(engine, {
      filterType: 'lowpass',
      freq: 920,
      endFreq: 110,
      q: 1.2,
      start: 0.11,
      duration: 0.56,
      attack: 0.01,
      gain: 0.24,
      wet: 0.6,
      soft: true,
    });
  },

  // เวทย์ 6: คำสาปชิ่งวิญญาณ (Plague Chain)
  monster_magic_plague_chain(engine) {
    [0, 0.12, 0.24].forEach((t, i) => {
      playLaserZip(engine, {
        start: t,
        startFreq: 2100 + i * 320,
        endFreq: 260 + i * 60,
        duration: 0.18,
        gain: 0.14 - i * 0.015,
        wet: 0.58,
      });
      playTeslaBuzz(engine, {
        start: t + 0.03,
        duration: 0.24,
        startFreq: 160 + i * 24,
        endFreq: 84,
        chopHz: 52,
        gain: 0.12,
        wet: 0.5,
      });
    });
    playSparkleScatter(engine, {
      start: 0.18,
      span: 0.45,
      count: 6,
      notes: [392, 466.16, 587.33, 698.46],
      gain: 0.045,
      duration: 0.36,
      style: 'chime',
      wet: 0.78,
    });
  },

  // เวทย์ 7: อาณาเขตต้องสาป (Blight Zone)
  monster_magic_blight_zone(engine) {
    playAirWhoosh(engine, {
      start: 0,
      duration: 0.55,
      startFreq: 420,
      peakFreq: 1180,
      endFreq: 180,
      q: 1.5,
      gain: 0.2,
      wet: 0.68,
    });
    playCosmosPad(engine, {
      freq: 98.0,
      endFreq: 73.42,
      start: 0.05,
      duration: 1.05,
      attack: 0.12,
      gain: 0.14,
      wet: 0.85,
    });
    playTeslaBuzz(engine, {
      start: 0.08,
      duration: 0.65,
      startFreq: 112,
      endFreq: 54,
      chopHz: 26,
      gain: 0.14,
      wet: 0.6,
    });
    playSparkleScatter(engine, {
      start: 0.2,
      span: 0.7,
      count: 8,
      notes: [277.18, 311.13, 369.99, 415.3],
      gain: 0.04,
      duration: 0.34,
      style: 'chime',
      wet: 0.8,
    });
  },

  // เวทย์ 8: มนต์สูบชีวา (Soul Siphon)
  monster_magic_soul_siphon(engine) {
    playVacuumSuck(engine, {
      start: 0,
      duration: 0.48,
      startFreq: 1650,
      endFreq: 190,
      gain: 0.2,
      wet: 0.55,
    });
    playCosmosPad(engine, {
      freq: 185.0,
      endFreq: 293.66,
      start: 0.14,
      duration: 0.82,
      attack: 0.12,
      gain: 0.11,
      wet: 0.84,
    });
    playGlassHarmonica(engine, {
      freq: 440,
      start: 0.32,
      duration: 0.58,
      attack: 0.06,
      gain: 0.075,
      wet: 0.86,
    });
    playCrystalChime(engine, {
      freq: 659.25,
      start: 0.42,
      duration: 0.55,
      gain: 0.075,
      wet: 0.85,
    });
  },

  // กายภาพ 4: ศรพิฆาตระยะไกล (Piercing Shot)
  monster_phys_piercing_shot(engine) {
    playAirWhoosh(engine, {
      start: 0,
      duration: 0.18,
      startFreq: 2600,
      peakFreq: 4200,
      endFreq: 950,
      q: 2.2,
      gain: 0.22,
      wet: 0.34,
    });
    playLaserZip(engine, {
      start: 0.02,
      startFreq: 3100,
      endFreq: 480,
      duration: 0.16,
      gain: 0.14,
      wet: 0.35,
    });
    playTeslaBuzz(engine, {
      start: 0.14,
      duration: 0.16,
      startFreq: 155,
      endFreq: 52,
      chopHz: 60,
      gain: 0.18,
      wet: 0.32,
    });
  },

  // กายภาพ 5: โซ่กระชากเหยื่อ (Snaring Hook)
  monster_phys_snaring_hook(engine) {
    playAirWhoosh(engine, {
      start: 0,
      duration: 0.19,
      startFreq: 1200,
      peakFreq: 2600,
      endFreq: 520,
      q: 1.8,
      gain: 0.2,
      wet: 0.42,
    });
    playCrystalChime(engine, {
      freq: 1240,
      start: 0.13,
      duration: 0.22,
      gain: 0.11,
      wet: 0.42,
    });
    playVacuumSuck(engine, {
      start: 0.22,
      duration: 0.32,
      startFreq: 1400,
      endFreq: 210,
      gain: 0.2,
      wet: 0.45,
    });
    playTeslaBuzz(engine, {
      start: 0.16,
      duration: 0.32,
      startFreq: 195,
      endFreq: 78,
      chopHz: 42,
      gain: 0.13,
      wet: 0.4,
    });
  },

  // กายภาพ 6: กระทืบปฐพีสั่นสะเทือน (Earthshaker Slam)
  monster_phys_earthshaker(engine) {
    playAirWhoosh(engine, {
      start: 0,
      duration: 0.28,
      startFreq: 680,
      peakFreq: 260,
      endFreq: 70,
      q: 1.1,
      gain: 0.28,
      wet: 0.56,
    });
    playTeslaBuzz(engine, {
      start: 0.04,
      duration: 0.62,
      startFreq: 86,
      endFreq: 32,
      chopHz: 24,
      gain: 0.24,
      wet: 0.58,
    });
    playCosmosPad(engine, {
      freq: 65.41,
      endFreq: 41.2,
      start: 0.05,
      duration: 0.72,
      attack: 0.02,
      gain: 0.18,
      wet: 0.66,
    });
  },

  // ยุทธวิธี 1: เสียงคำรามสะท้านขวัญ (Dread Howl)
  monster_tact_dread_howl(engine) {
    playCosmosPad(engine, {
      freq: 138.59,
      endFreq: 69.3,
      start: 0,
      duration: 1.05,
      attack: 0.06,
      gain: 0.16,
      wet: 0.82,
    });
    playTeslaBuzz(engine, {
      start: 0.03,
      duration: 0.86,
      startFreq: 168,
      endFreq: 62,
      chopHz: 34,
      gain: 0.2,
      wet: 0.68,
    });
    playAirWhoosh(engine, {
      start: 0.06,
      duration: 0.72,
      startFreq: 380,
      peakFreq: 1650,
      endFreq: 220,
      q: 1.7,
      gain: 0.2,
      wet: 0.72,
    });
  },

  // ยุทธวิธี 2: เกราะอสูร (Abyssal Ward)
  monster_tact_abyssal_ward(engine) {
    playCosmosPad(engine, {
      freq: 196.0,
      endFreq: 293.66,
      start: 0,
      duration: 0.82,
      attack: 0.08,
      gain: 0.13,
      wet: 0.8,
    });
    [392.0, 493.88, 587.33].forEach((freq, i) => {
      playCrystalChime(engine, {
        freq,
        start: 0.05 + i * 0.07,
        duration: 0.62,
        gain: 0.085,
        wet: 0.84,
      });
    });
    playGlassHarmonica(engine, {
      freq: 783.99,
      start: 0.18,
      duration: 0.66,
      attack: 0.04,
      gain: 0.07,
      wet: 0.88,
    });
  },

  // ยุทธวิธี 3: ม่านเงาพรางตัว (Shadow Prowl)
  monster_tact_shadow_prowl(engine) {
    playVacuumSuck(engine, {
      start: 0,
      duration: 0.42,
      startFreq: 1900,
      endFreq: 220,
      gain: 0.18,
      wet: 0.68,
    });
    playAirWhoosh(engine, {
      start: 0.08,
      duration: 0.55,
      startFreq: 920,
      peakFreq: 420,
      endFreq: 140,
      q: 1.8,
      gain: 0.16,
      wet: 0.78,
    });
    playCosmosPad(engine, {
      freq: 123.47,
      endFreq: 92.5,
      start: 0.1,
      duration: 0.78,
      attack: 0.1,
      gain: 0.1,
      wet: 0.85,
    });
  },
};
