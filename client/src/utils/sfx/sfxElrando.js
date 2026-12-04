import {
  playAirWhoosh,
  playCrystalChime,
  playElectricCrack,
  playFMVoice,
  playPunchBoom,
  playSparkleScatter,
  playUfoSpinHum,
  playVacuumSuck,
  playVibratoPad,
} from './sfxCore.js';

export const SFX_ELRANDO_HANDLERS = {
  // 1. กระสุนแห่งแสง: บอลหมุนเข้าที่ (0-0.23s) -> หยุดนิ่งล็อกเป้า (0.23-0.32s) -> แปลงเป็นลูกศรแหลม (0.32-0.45s) -> ปา 1, 2, 3 (0.47 / 0.64 / 0.81s)
  luminous_bolt(engine) {
    // บอล 3 ลูกหมุนเข้าประจำจุด
    playUfoSpinHum(engine, { start: 0, duration: 0.24, startFreq: 280, endFreq: 420, spinHz: 12, gain: 0.085, wet: 0.55 });

    // เสียง "กริ๊ง-วิ้ว" ตอนบีบแปลงร่างจากบอลกลมเป็นลูกศรคม (0.32–0.44s)
    playCrystalChime(engine, { freq: 1318.51, start: 0.32, duration: 0.2, gain: 0.07, shimmer: false, wet: 0.6 });
    playFMVoice(engine, {
      freq: 520,
      endFreq: 1680,
      ratio: 2.5,
      modIndex: 220,
      start: 0.32,
      duration: 0.13,
      gain: 0.095,
      wet: 0.52,
    });

    // ปาออกไปทีละดอก 1 → 2 → 3 (กระทบเป้าที่ 0.64s, 0.81s, 0.98s ตรง impactMs = 980ms)
    [0.47, 0.64, 0.81].forEach((fireT, i) => {
      const hitT = fireT + 0.17;
      const pitch = 1 + i * 0.14;
      const pan = (i - 1) * 0.3;

      // เสียงปาลูกศรแหวกอากาศคมกริบ
      playAirWhoosh(engine, {
        start: fireT,
        duration: 0.16,
        startFreq: 950 * pitch,
        peakFreq: 3800 * pitch,
        endFreq: 1100,
        q: 2.2,
        gain: 0.2,
        soft: false,
        wet: 0.45,
        panStart: pan - 0.2,
        panEnd: pan + 0.2,
      });
      playFMVoice(engine, {
        freq: 1450 * pitch,
        endFreq: 420 * pitch,
        ratio: 2.4,
        modIndex: 320,
        start: fireT,
        duration: 0.15,
        gain: 0.1,
        wet: 0.48,
        pan,
      });

      // ปะทะเป้าหมายทีละนัด (นัดที่ 3 หนักสุดพร้อมแฟลร์ปิดท้าย)
      playPunchBoom(engine, {
        start: hitT,
        startFreq: 142 + i * 16,
        endFreq: 44,
        duration: i === 2 ? 0.42 : 0.2,
        gain: i === 2 ? 0.34 : 0.2,
        bodyGain: i === 2 ? 0.16 : 0.09,
        wet: 0.45,
        pan,
      });
      playElectricCrack(engine, {
        start: hitT,
        duration: i === 2 ? 0.38 : 0.18,
        gain: i === 2 ? 0.24 : 0.15,
        pitch,
        withThunder: false,
        pan,
      });
    });
  },

  // 2. ง่ามสายฟ้า: ควบแน่นหอก (0-0.32s) -> ซัดแหวกอากาศ (0.32-0.58s) -> เสียบปะทุ (0.58s) -> สายฟ้าชิ่งทีละทอด
  forked_lightning(engine) {
    playVibratoPad(engine, { freq: 240, endFreq: 580, type: 'sawtooth', start: 0, duration: 0.3, gain: 0.085, vibHz: 28, vibDepth: 22, wet: 0.5 });
    playSparkleScatter(engine, { start: 0.04, span: 0.24, count: 4, gain: 0.09, style: 'crackle' });

    // ซัดหอกสายฟ้าฝ่าอากาศ
    playAirWhoosh(engine, {
      start: 0.32,
      duration: 0.26,
      startFreq: 680,
      peakFreq: 3600,
      endFreq: 900,
      q: 1.8,
      gain: 0.26,
      soft: false,
      wet: 0.52,
      panStart: -0.35,
      panEnd: 0.35,
    });

    // ปะทุเป้าแรก (0.58s) + สายฟ้าชิ่งต่อเป็นทอดๆ (0.68s, 0.81s)
    playElectricCrack(engine, { start: 0.58, duration: 0.48, gain: 0.3, pitch: 1.0, withThunder: true });
    [0.68, 0.81].forEach((t, i) => {
      playElectricCrack(engine, {
        start: t,
        duration: 0.26,
        gain: 0.22 - i * 0.03,
        pitch: 1.18 + i * 0.16,
        withThunder: false,
        pan: i % 2 === 0 ? 0.4 : -0.4,
      });
    });
  },

  // 3. อัสนีจองจำ: จานบินหมุนฮัมลอยนิ่งไปหาศัตรู (0-0.68s) -> กางวงเวท (0.68s) -> ซี่กรงสายฟ้า 6 เสาพุ่งขึ้น + ปิดล็อกกรง (0.76-1.00s)
  lightning_shackles(engine) {
    // เฟส 1: เสียงจานบินหมุนลอยนิ่ง (UFO Spin Hum) + ลมไฟฟ้าเบาๆ
    playUfoSpinHum(engine, {
      start: 0,
      duration: 0.67,
      startFreq: 220,
      endFreq: 490,
      spinHz: 11,
      gain: 0.12,
      wet: 0.62,
    });
    playAirWhoosh(engine, {
      start: 0.24,
      duration: 0.42,
      startFreq: 420,
      peakFreq: 1650,
      endFreq: 840,
      q: 2.0,
      gain: 0.14,
      soft: true,
      wet: 0.55,
      panStart: -0.35,
      panEnd: 0.35,
    });

    // เฟส 2 (0.68s): จานบินกางวงเวทออกใต้เท้าศัตรู
    playPunchBoom(engine, { start: 0.68, startFreq: 148, endFreq: 42, duration: 0.42, gain: 0.32, bodyGain: 0.16, wet: 0.55 });
    playCrystalChime(engine, { freq: 880, start: 0.68, duration: 0.55, gain: 0.08, wet: 0.78 });

    // เฟส 3 (0.76–0.96s): ซี่กรงสายฟ้า 6 เสาพุ่งขึ้นไล่จังหวะ + "แกร๊ก-เปรี้ยง!" ปิดวงแหวนล็อกด้านบน (0.97s)
    [0.76, 0.81, 0.86, 0.91].forEach((t, i) => {
      playFMVoice(engine, {
        freq: 460 + i * 160,
        endFreq: 980 + i * 180,
        ratio: 2.8,
        modIndex: 260,
        start: t,
        duration: 0.11,
        gain: 0.075,
        wet: 0.52,
        pan: (i - 1.5) * 0.3,
      });
    });
    playElectricCrack(engine, { start: 0.97, duration: 0.45, gain: 0.26, pitch: 1.15, withThunder: false });
    playSparkleScatter(engine, { start: 1.04, span: 0.68, count: 8, gain: 0.1, style: 'crackle' });
  },

  // 4. โทสะของสายฟ้า: เป้าเล็งชาร์จเร็ว -> วูบสั้น -> เปรี้ยง! ฟ้าผ่าฉีกอากาศ + ฟ้าร้องคำรามต่ำ
  wrath_of_lightning(engine) {
    playFMVoice(engine, { freq: 720, endFreq: 1680, ratio: 2.4, modIndex: 180, start: 0, duration: 0.2, gain: 0.085, wet: 0.55 });
    playVacuumSuck(engine, { start: 0.19, duration: 0.07, startFreq: 2000, endFreq: 180, gain: 0.18, wet: 0.15 });
    playElectricCrack(engine, { start: 0.26, duration: 0.62, gain: 0.36, pitch: 0.95, withThunder: true });
    playCrystalChime(engine, { freq: 1174.66, start: 0.27, duration: 0.68, gain: 0.06, wet: 0.8 });
  },

  // 5. ★ BURST อัสนีบาตทลายนภา: กางพายุ (0-0.5s) -> ฟ้าผ่าเสาเทสลา 6 มุม (0.51-1.15s) -> "วูบ—" (1.23-1.35s) -> มหาอัสนีทลายกระดาน! (1.35s)
  cataclysmic_horizon(engine) {
    // องก์ 1: ลมพายุและฟ้าร้องคำรามต่ำปูบรรยากาศ
    playPunchBoom(engine, { start: 0, startFreq: 92, endFreq: 32, duration: 0.65, gain: 0.3, bodyGain: 0.2, wet: 0.72 });
    playAirWhoosh(engine, { start: 0.05, duration: 0.65, startFreq: 220, peakFreq: 1100, endFreq: 420, gain: 0.2, soft: true, wet: 0.75 });

    // องก์ 2: ฟ้าผ่าลงเสาเทสลา 6 มุมไล่รอบวง
    [0.51, 0.626, 0.742, 0.858, 0.974, 1.09].forEach((t, i) => {
      playElectricCrack(engine, {
        start: t,
        duration: 0.24,
        gain: 0.2 + i * 0.015,
        pitch: 0.95 + i * 0.09,
        withThunder: false,
        pan: Math.sin((i / 6) * Math.PI * 2) * 0.65,
      });
    });

    // จังหวะ "วูบ—" บีบอัดดวงตาพายุกดเงียบก่อนมหาอัสนีฟาด (1.23–1.345s)
    playVacuumSuck(engine, { start: 1.23, duration: 0.115, startFreq: 2600, endFreq: 105, gain: 0.28, wet: 0.15 });

    // องก์ 3 (1.35s): มหาอัสนีบาตฟาดเต็มกำลัง!
    playElectricCrack(engine, { start: 1.35, duration: 0.85, gain: 0.42, pitch: 0.88, withThunder: true });
    playAirWhoosh(engine, {
      start: 1.35,
      duration: 0.85,
      startFreq: 3200,
      peakFreq: 1400,
      endFreq: 140,
      q: 0.8,
      gain: 0.32,
      soft: true,
      wet: 0.84,
    });
    playSparkleScatter(engine, { start: 1.55, span: 1.15, count: 14, gain: 0.12, style: 'crackle' });
  },
};