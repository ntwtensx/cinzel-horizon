import {
  playAirWhoosh,
  playBladeSlice,
  playBowedString,
  playCelestialGong,
  playClockTick,
  playCrystalChime,
  playElectricCrack,
  playFilteredNoise,
  playFMVoice,
  playGravityWarp,
  playLaserZip,
  playLeafFlutter,
  playPluckString,
  playPunchBoom,
  playSoftHarp,
  playSparkleScatter,
  playSteelDraw,
  playTeslaBuzz,
  playTwigSnap,
  playVacuumSuck,
  playVibratoPad,
  playWaterDroplet,
  playWoodMarimba,
} from './sfxCore.js';

export const SFX_SYSTEM_HANDLERS = {
  // ==================== เสียงชาร์จประจำสายฮีโร่ทั้ง 5 คน (แทน cast_charge กลาง) ====================
  charge_nadia(engine) {
    // ป่าและพฤกษา: ใบไม้พัดวน + เคาะไม้ไผ่ 2 จังหวะ + หยดน้ำค้าง (ก้องน้อย อบอุ่น)
    playLeafFlutter(engine, { start: 0, span: 0.36, count: 5, gain: 0.085, wet: 0.3 });
    playWoodMarimba(engine, { freq: 349.23, start: 0.04, duration: 0.24, gain: 0.12, wet: 0.28, pan: -0.25 });
    playWoodMarimba(engine, { freq: 440.0, start: 0.18, duration: 0.28, gain: 0.13, wet: 0.32, pan: 0.25 });
    playWaterDroplet(engine, { startFreq: 520, start: 0.3, duration: 0.1, gain: 0.11, wet: 0.36 });
  },

  charge_elysia(engine) {
    // ดาราจักรไซไฟ: แรงโน้มถ่วงบิดต่ำ + เฟืองดาราคลิก 2 จังหวะ (ก้องลึกเวิ้งว้าง)
    playGravityWarp(engine, { start: 0, startFreq: 135, endFreq: 68, duration: 0.44, wobbleHz: 8, gain: 0.11, wet: 0.84 });
    playClockTick(engine, { start: 0.08, high: true, gain: 0.14, wet: 0.32, pan: -0.3 });
    playClockTick(engine, { start: 0.24, high: false, gain: 0.15, wet: 0.32, pan: 0.3 });
  },

  charge_elrando(engine) {
    // สายฟ้าดิบ: ขดลวดเทสลาเร่งความถี่ + ประจุช็อตเปรี๊ยะ (ไร้โน้ตดนตรี 100%)
    playTeslaBuzz(engine, { start: 0, duration: 0.4, startFreq: 98, endFreq: 172, chopHz: 46, gain: 0.11, wet: 0.32 });
    playSparkleScatter(engine, { start: 0.06, span: 0.32, count: 5, gain: 0.095, style: 'crackle' });
  },

  charge_demian(engine) {
    // ออร์เคสตร้าคลาสสิก: ไวโอลินสีไล่ขึ้นคีย์ D + ดีดสายฮาร์ปซิคอร์ด
    playBowedString(engine, { freq: 293.66, endFreq: 440.0, start: 0, duration: 0.44, attack: 0.1, gain: 0.085, brightness: 2600, wet: 0.78 });
    playPluckString(engine, { freq: 587.33, start: 0.22, duration: 0.36, gain: 0.08, brightness: 3400, wet: 0.72 });
  },

  charge_maple(engine) {
    // คมมีดม่านรัตติกาล: ดูดเงาแห้งสั้น + เสียงชักมีดเหล็กเย็น "ฉิ้ง!" (สั้น คม ก้องน้อย)
    playVacuumSuck(engine, { start: 0, duration: 0.18, startFreq: 1300, endFreq: 115, gain: 0.16, wet: 0.22 });
    playSteelDraw(engine, { start: 0.16, duration: 0.22, baseFreq: 2450, gain: 0.12, wet: 0.24 });
  },

  // ==================== เสียงเปิดตัวคัตอิน Burst ประจำสายฮีโร่ทั้ง 5 คน ====================
  burst_cutin_nadia(engine) {
    // มหาพฤกษา: รากไม้สั่นพื้น + กิ่งไม้แตก + ขลุ่ยไม้และไม้ไผ่รับจังหวะ
    playPunchBoom(engine, { start: 0, startFreq: 96, endFreq: 34, duration: 0.56, gain: 0.32, bodyGain: 0.2, wet: 0.44 });
    playTwigSnap(engine, { start: 0.06, freq: 1650, gain: 0.22, pan: -0.4 });
    playLeafFlutter(engine, { start: 0.08, span: 0.52, count: 8, gain: 0.1, wet: 0.4 });
    [349.23, 440.0, 587.33].forEach((f, i) => {
      playWoodMarimba(engine, { freq: f, start: 0.12 + i * 0.075, duration: 0.42, gain: 0.14, wet: 0.4, pan: (i - 1) * 0.3 });
    });
  },

  burst_cutin_elysia(engine) {
    // ดาราจักร: ฉีกแรงโน้มถ่วง + ฆ้องเหล็กอวกาศก้องลึก + เลเซอร์กวาดฟ้า
    playGravityWarp(engine, { start: 0, startFreq: 170, endFreq: 48, duration: 0.62, wobbleHz: 10, gain: 0.18, wet: 0.88 });
    playCelestialGong(engine, { freq: 220.0, start: 0.06, duration: 1.35, gain: 0.14, wet: 0.94 });
    playLaserZip(engine, { start: 0.16, startFreq: 3600, endFreq: 420, duration: 0.28, gain: 0.12, wet: 0.78 });
  },

  burst_cutin_elrando(engine) {
    // พายุอัสนี: ฟ้าผ่าเปิดฉาก + กระแสเทสลาแรงสูงคำราม
    playElectricCrack(engine, { start: 0.02, duration: 0.45, gain: 0.32, pitch: 1.05, withThunder: true });
    playTeslaBuzz(engine, { start: 0.14, duration: 0.52, startFreq: 112, endFreq: 185, chopHz: 54, gain: 0.12, wet: 0.44 });
  },

  burst_cutin_demian(engine) {
    // วาทยกรรัตติกาล: ทิมปานีฟาดเปิดม่าน + เครื่องสายออร์เคสตร้า D Major โหมขึ้น
    playPunchBoom(engine, { start: 0, startFreq: 146.83, endFreq: 55.0, duration: 0.48, gain: 0.32, bodyGain: 0.12, wet: 0.62 });
    [146.83, 293.66, 440.0, 587.33].forEach((f, i) => {
      playBowedString(engine, {
        freq: f,
        start: 0.04 + i * 0.045,
        duration: 0.72,
        attack: 0.09,
        gain: 0.085,
        brightness: 3000,
        wet: 0.84,
        pan: (i - 1.5) * 0.28,
      });
    });
  },

  burst_cutin_maple(engine) {
    // คราสเงา: สูญญากาศเงามืด + ชักมีดคู่ไขว้ + เฉือนอากาศแห้งคม
    playVacuumSuck(engine, { start: 0, duration: 0.24, startFreq: 1800, endFreq: 95, gain: 0.24, wet: 0.26 });
    playSteelDraw(engine, { start: 0.2, duration: 0.24, baseFreq: 2350, gain: 0.14, wet: 0.24, pan: -0.45 });
    playSteelDraw(engine, { start: 0.3, duration: 0.28, baseFreq: 2880, gain: 0.15, wet: 0.26, pan: 0.45 });
    playBladeSlice(engine, { start: 0.34, duration: 0.22, freq: 2450, endFreq: 380, gain: 0.19, wet: 0.28 });
  },

  // ==================== มอนสเตอร์ 2 โหมด ====================
  monster_growl(engine) {
    playPunchBoom(engine, { start: 0, startFreq: 82, endFreq: 40, duration: 0.4, gain: 0.26, bodyGain: 0.16, wet: 0.42 });
    playFMVoice(engine, {
      freq: 98,
      endFreq: 64,
      ratio: 1.48,
      modIndex: 200,
      type: 'sawtooth',
      start: 0,
      duration: 0.38,
      attack: 0.04,
      gain: 0.125,
      wet: 0.48,
    });
  },

  monster_dark_charge(engine) {
    playVibratoPad(engine, {
      freq: 132,
      endFreq: 310,
      type: 'sawtooth',
      start: 0,
      duration: 0.56,
      gain: 0.11,
      vibHz: 18,
      vibDepth: 16,
      wet: 0.7,
    });
    playAirWhoosh(engine, { start: 0.02, duration: 0.54, startFreq: 320, peakFreq: 1480, endFreq: 1800, q: 2.0, gain: 0.14, soft: true, wet: 0.68 });
  },

  monster_strike(engine) {
    playAirWhoosh(engine, { start: 0, duration: 0.16, startFreq: 1600, peakFreq: 2400, endFreq: 380, q: 1.3, gain: 0.24, soft: false, wet: 0.42 });
    playPunchBoom(engine, { start: 0.04, startFreq: 138, endFreq: 38, duration: 0.38, gain: 0.38, bodyGain: 0.2, wet: 0.45 });
    playFMVoice(engine, { freq: 148, endFreq: 58, ratio: 1.9, modIndex: 300, type: 'sawtooth', start: 0.02, duration: 0.26, gain: 0.14, wet: 0.48 });
  },

  monster_blast(engine) {
    playAirWhoosh(engine, { start: 0, duration: 0.22, startFreq: 540, peakFreq: 2300, endFreq: 620, q: 1.6, gain: 0.22, soft: true, wet: 0.54 });
    playFMVoice(engine, { freq: 410, endFreq: 140, ratio: 2.8, modIndex: 360, type: 'sawtooth', start: 0, duration: 0.22, gain: 0.125, wet: 0.55 });
    playPunchBoom(engine, { start: 0.21, startFreq: 142, endFreq: 26, duration: 0.6, gain: 0.42, bodyGain: 0.24, wet: 0.6 });
    playFMVoice(engine, { freq: 215, endFreq: 64, ratio: 3.14, modIndex: 460, type: 'sawtooth', start: 0.21, duration: 0.44, gain: 0.125, wet: 0.68 });
  },

  // ==================== เสียงลูกเต๋า & ระบบกลาง ====================
  roll_bonus(engine) {
    playCrystalChime(engine, { freq: 783.99, start: 0, duration: 0.32, gain: 0.085, wet: 0.72 });
    playSoftHarp(engine, { freq: 1046.5, start: 0.05, duration: 0.38, gain: 0.085, wet: 0.76 });
  },

  roll_burst(engine) {
    playPunchBoom(engine, { start: 0, startFreq: 130, endFreq: 56, duration: 0.32, gain: 0.24, bodyGain: 0.1, wet: 0.48 });
    playCrystalChime(engine, { freq: 659.25, start: 0, duration: 0.48, gain: 0.095, wet: 0.74 });
    playCrystalChime(engine, { freq: 987.77, start: 0.04, duration: 0.56, gain: 0.085, wet: 0.8 });
  },

  cast_charge(engine) {
    playAirWhoosh(engine, { start: 0, duration: 0.42, startFreq: 380, peakFreq: 2100, endFreq: 2600, q: 2.2, gain: 0.1, soft: true, wet: 0.72 });
    playFMVoice(engine, { freq: 280, endFreq: 760, ratio: 2.0, modIndex: 110, start: 0, duration: 0.42, attack: 0.08, gain: 0.085, wet: 0.74 });
  },

  fumble_fizzle(engine) {
    playAirWhoosh(engine, { start: 0, duration: 0.38, startFreq: 1500, peakFreq: 760, endFreq: 210, q: 1.5, gain: 0.2, soft: true, wet: 0.45 });
    playFMVoice(engine, { freq: 300, endFreq: 92, ratio: 2.75, modIndex: 260, type: 'sawtooth', start: 0, duration: 0.32, gain: 0.1, wet: 0.4 });
  },

  defeat(engine) {
    playPunchBoom(engine, { start: 0, startFreq: 96, endFreq: 24, duration: 0.72, gain: 0.38, bodyGain: 0.2, wet: 0.58 });
    playFMVoice(engine, { freq: 329.63, endFreq: 146.83, ratio: 2.0, modIndex: 110, type: 'triangle', start: 0.05, duration: 0.68, gain: 0.1, wet: 0.8 });
  },

  roll_success(engine) {
    playCrystalChime(engine, { freq: 659.25, start: 0, duration: 0.3, gain: 0.085, wet: 0.68 });
    playCrystalChime(engine, { freq: 987.77, start: 0.07, duration: 0.38, gain: 0.09, wet: 0.74 });
  },

  roll_fail(engine) {
    playFMVoice(engine, { freq: 245, endFreq: 160, ratio: 1.45, modIndex: 120, type: 'triangle', start: 0, duration: 0.28, gain: 0.095, wet: 0.44 });
  },

  dice(engine) {
    [0, 0.06, 0.13, 0.21].forEach((t, i) => {
      playFilteredNoise(engine, {
        filterType: 'bandpass',
        freq: 1450 + i * 240,
        q: 4.2,
        start: t,
        duration: 0.045,
        gain: 0.13 - i * 0.015,
        wet: 0.28,
        soft: false,
      });
    });
  },

  nat20(engine) {
    playPunchBoom(engine, { start: 0, startFreq: 142, endFreq: 66, duration: 0.46, gain: 0.26, bodyGain: 0.12, wet: 0.58 });
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      playCrystalChime(engine, { freq: f, start: i * 0.055, duration: 0.92, gain: 0.09, wet: 0.84, pan: (i - 2) * 0.24 });
    });
    playSparkleScatter(engine, { start: 0.25, span: 0.55, count: 7, gain: 0.036, style: 'chime' });
  },

  nat1(engine) {
    playPunchBoom(engine, { start: 0, startFreq: 118, endFreq: 34, duration: 0.58, gain: 0.34, bodyGain: 0.16, wet: 0.56 });
    playFMVoice(engine, { freq: 196, endFreq: 74, ratio: 1.41, modIndex: 250, type: 'sawtooth', start: 0, duration: 0.54, gain: 0.12, wet: 0.58 });
    playFMVoice(engine, { freq: 146.83, endFreq: 60, ratio: 1.5, modIndex: 180, type: 'triangle', start: 0.08, duration: 0.48, gain: 0.095, wet: 0.55 });
  },

  miss(engine) {
    playAirWhoosh(engine, { start: 0, duration: 0.18, startFreq: 1150, peakFreq: 780, endFreq: 320, q: 1.8, gain: 0.14, soft: true, wet: 0.36 });
  },

  turn(engine) {
    playCrystalChime(engine, { freq: 659.25, start: 0, duration: 0.48, gain: 0.095, wet: 0.74 });
    playCrystalChime(engine, { freq: 987.77, start: 0.11, duration: 0.65, gain: 0.1, wet: 0.82 });
  },

  reaction(engine) {
    playCrystalChime(engine, { freq: 783.99, start: 0, duration: 0.26, gain: 0.1, wet: 0.6 });
    playCrystalChime(engine, { freq: 1174.66, start: 0.11, duration: 0.38, gain: 0.11, wet: 0.7 });
  },

  magic(engine) {
    playPluckString(engine, { freq: 523.25, start: 0, duration: 0.42, gain: 0.1, wet: 0.72 });
    playCrystalChime(engine, { freq: 783.99, start: 0.06, duration: 0.48, gain: 0.08, wet: 0.78 });
  },
};