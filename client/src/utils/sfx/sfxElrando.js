import {
  playAirWhoosh,
  playElectricCrack,
  playFMVoice,
  playPunchBoom,
  playSparkleScatter,
  playTeslaBuzz,
  playUfoSpinHum,
  playVacuumSuck,
} from './sfxCore.js';

export const SFX_ELRANDO_HANDLERS = {
  // 1. กระสุนแห่งแสง: บอลประจุหมุนเข้าแถว (0-0.23s) -> หยุดล็อกชาร์จ (0.23-0.32s) -> แปลงเป็นลูกศรไฟฟ้า (0.32-0.45s) -> ปา 1-2-3 (0.47 / 0.64 / 0.81s)
  luminous_bolt(engine) {
    // บอลสายฟ้า 3 ลูกหมุนเข้าประจำจุด
    playUfoSpinHum(engine, {
      start: 0,
      duration: 0.24,
      startFreq: 210,
      endFreq: 360,
      spinHz: 14,
      gain: 0.095,
      wet: 0.35,
    });
    playTeslaBuzz(engine, {
      start: 0.22,
      duration: 0.12,
      startFreq: 115,
      endFreq: 135,
      chopHz: 48,
      gain: 0.085,
      wet: 0.28,
    });

    // จังหวะบีบแปลงร่างจากบอล -> ลูกศรปลายแหลม (Capacitor Whine คมดิบไร้เสียงกระดิ่ง)
    playFMVoice(engine, {
      freq: 420,
      endFreq: 1950,
      ratio: 3.15,
      modIndex: 360,
      modDecay: 0.12,
      type: 'sawtooth',
      start: 0.32,
      duration: 0.13,
      attack: 0.006,
      gain: 0.095,
      wet: 0.35,
    });
    playSparkleScatter(engine, { start: 0.34, span: 0.11, count: 3, gain: 0.11, style: 'crackle' });

    // ปาออกไปทีละดอก 1 -> 2 -> 3 (กระทบเป้า 0.64s, 0.81s, 0.98s ตรง impactMs = 980ms)
    [0.47, 0.64, 0.81].forEach((fireT, i) => {
      const hitT = fireT + 0.17;
      const pitch = 1 + i * 0.14;
      const pan = (i - 1) * 0.32;

      // ลูกศรไฟฟ้าฉีกอากาศพุ่งออก
      playAirWhoosh(engine, {
        start: fireT,
        duration: 0.15,
        startFreq: 1100 * pitch,
        peakFreq: 4200 * pitch,
        endFreq: 1200,
        q: 2.3,
        gain: 0.21,
        soft: false,
        wet: 0.35,
        panStart: pan - 0.22,
        panEnd: pan + 0.22,
      });
      playFMVoice(engine, {
        freq: 1480 * pitch,
        endFreq: 380 * pitch,
        ratio: 3.4,
        modIndex: 420,
        type: 'sawtooth',
        start: fireT,
        duration: 0.14,
        attack: 0.003,
        gain: 0.09,
        wet: 0.36,
        pan,
      });

      // ปะทะเป้าหมายทีละนัด (นัดที่ 3 หนักสุด + ช็อตเปรี๊ยะตามหลัง)
      playPunchBoom(engine, {
        start: hitT,
        startFreq: 146 + i * 16,
        endFreq: 42,
        duration: i === 2 ? 0.44 : 0.2,
        gain: i === 2 ? 0.36 : 0.22,
        bodyGain: i === 2 ? 0.18 : 0.09,
        wet: 0.38,
        pan,
      });
      playElectricCrack(engine, {
        start: hitT,
        duration: i === 2 ? 0.42 : 0.18,
        gain: i === 2 ? 0.28 : 0.17,
        pitch,
        withThunder: false,
        wet: 0.45,
        pan,
      });
    });
  },

  // 2. ง่ามสายฟ้า: ควบแน่นหอกด้วยขดลวดเทสลา (0-0.32s) -> ซัดแหวกอากาศ (0.32-0.58s) -> เสียบปะทุ + สายฟ้าชิ่งแรงสูง
  forked_lightning(engine) {
    playTeslaBuzz(engine, {
      start: 0,
      duration: 0.31,
      startFreq: 110,
      endFreq: 185,
      chopHz: 46,
      gain: 0.13,
      wet: 0.34,
    });
    playSparkleScatter(engine, { start: 0.03, span: 0.26, count: 5, gain: 0.1, style: 'crackle' });

    // ซัดหอกสายฟ้าฝ่าอากาศ
    playAirWhoosh(engine, {
      start: 0.32,
      duration: 0.25,
      startFreq: 760,
      peakFreq: 3900,
      endFreq: 960,
      q: 1.9,
      gain: 0.26,
      soft: false,
      wet: 0.42,
      panStart: -0.35,
      panEnd: 0.35,
    });

    // ปะทุเป้าแรก (0.58s) + สายฟ้าชิ่งต่อเป็นทอดๆ (0.68s, 0.81s)
    playElectricCrack(engine, { start: 0.58, duration: 0.5, gain: 0.32, pitch: 1.0, withThunder: true });
    [0.68, 0.81].forEach((t, i) => {
      playElectricCrack(engine, {
        start: t,
        duration: 0.28,
        gain: 0.24 - i * 0.03,
        pitch: 1.2 + i * 0.16,
        withThunder: false,
        pan: i % 2 === 0 ? 0.42 : -0.42,
      });
    });
  },

  // 3. อัสนีจองจำ: จานบินหมุนฮัม (0-0.68s) -> กางวงเวทไฟฟ้า (0.68s) -> เสาซี่กรง 6 ต้นพุ่งขึ้น (0.76-0.96s) -> ปิดล็อกกรงช็อตแรงสูง (0.97s+)
  lightning_shackles(engine) {
    // เฟส 1: เสียงจานบินหมุนลอยนิ่ง + กระแสไฟแรงสูงอ่อนๆ
    playUfoSpinHum(engine, {
      start: 0,
      duration: 0.67,
      startFreq: 205,
      endFreq: 480,
      spinHz: 11,
      gain: 0.13,
      wet: 0.46,
    });
    playTeslaBuzz(engine, {
      start: 0.04,
      duration: 0.62,
      startFreq: 108,
      endFreq: 142,
      chopHz: 32,
      gain: 0.075,
      wet: 0.32,
    });

    // เฟส 2 (0.68s): จานบินแตกตัวกางวงเวทใต้เท้าศัตรู (ตุ้ม + ช็อตไฟฟ้า ไม่มีเสียงกระดิ่ง)
    playPunchBoom(engine, { start: 0.68, startFreq: 152, endFreq: 38, duration: 0.42, gain: 0.34, bodyGain: 0.18, wet: 0.48 });
    playElectricCrack(engine, { start: 0.68, duration: 0.24, gain: 0.22, pitch: 1.05, withThunder: false });

    // เฟส 3 (0.76–0.94s): เสาซี่กรงสายฟ้าพุ่งขึ้นทีละคู่ด้วยเสียง Tesla Pulse
    [0.76, 0.82, 0.88, 0.93].forEach((t, i) => {
      playTeslaBuzz(engine, {
        start: t,
        duration: 0.09,
        startFreq: 145 + i * 32,
        endFreq: 220 + i * 40,
        chopHz: 54,
        gain: 0.1,
        wet: 0.34,
        pan: (i - 1.5) * 0.35,
      });
    });

    // ปิดวงแหวนล็อกกรงด้านบน (0.97s) + เสียงกรงไฟฟ้าแรงสูงทำงานต่อเนื่อง
    playElectricCrack(engine, { start: 0.97, duration: 0.46, gain: 0.28, pitch: 1.18, withThunder: false });
    playTeslaBuzz(engine, {
      start: 1.0,
      duration: 0.72,
      startFreq: 120,
      endFreq: 112,
      chopHz: 60,
      gain: 0.095,
      wet: 0.38,
    });
    playSparkleScatter(engine, { start: 1.05, span: 0.72, count: 9, gain: 0.11, style: 'crackle' });
  },

  // 4. โทสะของสายฟ้า: ประจุชาร์จแหลมเร็ว -> วูบสั้น -> เปรี้ยง! ฟ้าผ่าฉีกอากาศ + ฟ้าร้องคำรามต่ำ + ไฟค้างบนพื้น
  wrath_of_lightning(engine) {
    playFMVoice(engine, {
      freq: 520,
      endFreq: 2200,
      ratio: 3.3,
      modIndex: 310,
      type: 'sawtooth',
      start: 0,
      duration: 0.2,
      attack: 0.005,
      gain: 0.085,
      wet: 0.38,
    });
    playVacuumSuck(engine, { start: 0.19, duration: 0.07, startFreq: 2200, endFreq: 160, gain: 0.2, wet: 0.12 });
    playElectricCrack(engine, { start: 0.26, duration: 0.65, gain: 0.38, pitch: 0.94, withThunder: true });
    playTeslaBuzz(engine, {
      start: 0.32,
      duration: 0.56,
      startFreq: 126,
      endFreq: 96,
      chopHz: 52,
      gain: 0.09,
      wet: 0.42,
    });
  },

  // 5. ★ BURST อัสนีบาตทลายนภา: พายุตั้งเค้า + เสาเทสลา 6 มุม (0.51-1.09s) -> "วูบ—" (1.23-1.345s) -> มหาอัสนีทลายกระดาน! (1.35s)
  cataclysmic_horizon(engine) {
    // องก์ 1: ลมพายุคำราม + สนามแม่เหล็กไฟฟ้าตั้งเค้า
    playPunchBoom(engine, { start: 0, startFreq: 92, endFreq: 30, duration: 0.65, gain: 0.32, bodyGain: 0.22, wet: 0.68 });
    playTeslaBuzz(engine, { start: 0.08, duration: 0.46, startFreq: 98, endFreq: 145, chopHz: 38, gain: 0.11, wet: 0.46 });
    playAirWhoosh(engine, { start: 0.05, duration: 0.65, startFreq: 200, peakFreq: 1100, endFreq: 420, gain: 0.2, soft: true, wet: 0.72 });

    // องก์ 2: ฟ้าผ่าลงเสาเทสลา 6 มุมไล่รอบวง
    [0.51, 0.626, 0.742, 0.858, 0.974, 1.09].forEach((t, i) => {
      playElectricCrack(engine, {
        start: t,
        duration: 0.24,
        gain: 0.22 + i * 0.015,
        pitch: 0.95 + i * 0.09,
        withThunder: false,
        pan: Math.sin((i / 6) * Math.PI * 2) * 0.65,
      });
    });

    // จังหวะ "วูบ—" บีบอัดดวงตาพายุกดเงียบก่อนมหาอัสนีฟาด (1.23–1.345s)
    playVacuumSuck(engine, { start: 1.23, duration: 0.115, startFreq: 2800, endFreq: 98, gain: 0.3, wet: 0.14 });

    // องก์ 3 (1.35s): มหาอัสนีบาตฟาดเต็มกำลัง + สนามไฟแรงสูงแผ่ทั่วกระดาน
    playElectricCrack(engine, { start: 1.35, duration: 0.88, gain: 0.44, pitch: 0.86, withThunder: true });
    playTeslaBuzz(engine, { start: 1.36, duration: 0.95, startFreq: 138, endFreq: 86, chopHz: 58, gain: 0.13, wet: 0.56 });
    playAirWhoosh(engine, {
      start: 1.35,
      duration: 0.88,
      startFreq: 3400,
      peakFreq: 1450,
      endFreq: 130,
      q: 0.8,
      gain: 0.32,
      soft: true,
      wet: 0.8,
    });
    playSparkleScatter(engine, { start: 1.55, span: 1.2, count: 16, gain: 0.13, style: 'crackle' });
  },
};