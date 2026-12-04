import {
  playBowedString,
  playPluckString,
  playPunchBoom,
} from './sfxCore.js';

// คีย์ D Minor (โจมตี / สะกดจิต) และ D Major (เยียวยา / ฮึกเหิม / ปราการ / ปัจฉิมบท)
const D_MINOR_STAB = [293.66, 349.23, 440.0, 587.33]; // D4, F4, A4, D5
const D_MAJOR_CHORD = [146.83, 220.0, 293.66, 369.99, 440.0, 587.33, 739.99]; // D3..F#5

export const SFX_DEMIAN_HANDLERS = {
  // 1. คอร์ดพิณเชือดเฉือน: กรีดสาย D Minor คมเฉียบ -> ไวโอลินสีสไลด์ตึงเครียด -> ทิมปานีฟาด + คอร์ดปิดฉากที่ 0.62s
  vicious_chord(engine) {
    D_MINOR_STAB.forEach((f, i) => {
      playPluckString(engine, {
        freq: f,
        start: i * 0.032,
        duration: 0.58,
        gain: 0.115,
        brightness: 4200,
        wet: 0.68,
        pan: (i - 1.5) * 0.26,
      });
    });

    // ไวโอลินสีสไลด์ลงแบบตึงเครียด (Dissonant Bow Slash)
    playBowedString(engine, {
      freq: 880.0,
      endFreq: 554.37, // A5 -> C#5
      start: 0.22,
      duration: 0.38,
      attack: 0.045,
      gain: 0.095,
      brightness: 3200,
      wet: 0.72,
      pan: -0.25,
    });
    playBowedString(engine, {
      freq: 622.25,
      endFreq: 440.0, // Eb5 -> A4 (Tritone tension)
      start: 0.25,
      duration: 0.35,
      attack: 0.045,
      gain: 0.08,
      brightness: 2800,
      wet: 0.72,
      pan: 0.25,
    });

    // จังหวะปะทะ 0.61s: ทิมปานีฟาดหนัก + ดีดคอร์ด D Minor สูงคม
    playPunchBoom(engine, { start: 0.61, startFreq: 146.83, endFreq: 73.42, duration: 0.36, gain: 0.3, bodyGain: 0.1, wet: 0.56 });
    [587.33, 698.46, 880.0].forEach((f, i) => {
      playPluckString(engine, {
        freq: f,
        start: 0.61 + i * 0.018,
        duration: 0.68,
        gain: 0.1,
        brightness: 4400,
        wet: 0.76,
        pan: (i - 1) * 0.3,
      });
    });
  },

  // 2. ซิมโฟนีเยียวยา: เชลโล่ + ไวโอลินสีคอร์ด D Major อุ่นกังวานคู่พิณดีดสายอาร์เปจจิโอ (จุดอิ่มตัวที่ 0.42s)
  symphony_of_healing(engine) {
    // วงเครื่องสายสีประสานนุ่มลึก (Cello D3 + Viola A3 + Violin F#4)
    playBowedString(engine, { freq: 146.83, start: 0, duration: 1.45, attack: 0.16, gain: 0.095, brightness: 1600, wet: 0.86, pan: -0.3 });
    playBowedString(engine, { freq: 220.0, start: 0.08, duration: 1.38, attack: 0.16, gain: 0.085, brightness: 1900, wet: 0.86, pan: 0.3 });
    playBowedString(engine, { freq: 369.99, start: 0.18, duration: 1.28, attack: 0.18, gain: 0.08, brightness: 2200, wet: 0.88, pan: 0 });

    // โน้ตดีดสาย Pizzicato/Harpsichord ไล่ขึ้นอุ่นๆ
    [293.66, 369.99, 440.0, 587.33, 739.99, 880.0].forEach((f, i) => {
      playPluckString(engine, {
        freq: f,
        start: 0.04 + i * 0.072,
        duration: 0.95,
        gain: 0.085,
        brightness: 2600,
        wet: 0.84,
        pan: (i - 2.5) * 0.2,
      });
    });
  },

  // 3. ลำนำผู้กล้า: ทิมปานีจังหวะเดินทัพ + เครื่องสายสีโน้ตคู่ 5 ฮึกเหิม (D -> A -> D5 ที่ 0.52s)
  ballad_of_valor(engine) {
    // จังหวะเดินทัพ 3 ขั้น
    playPunchBoom(engine, { start: 0, startFreq: 146.83, endFreq: 73.42, duration: 0.32, gain: 0.24, bodyGain: 0.08, wet: 0.56 });
    playBowedString(engine, { freq: 293.66, start: 0, duration: 0.24, attack: 0.03, gain: 0.095, brightness: 2800, wet: 0.68, pan: -0.25 });

    playPunchBoom(engine, { start: 0.22, startFreq: 110.0, endFreq: 55.0, duration: 0.28, gain: 0.22, bodyGain: 0.08, wet: 0.56 });
    playBowedString(engine, { freq: 440.0, start: 0.22, duration: 0.26, attack: 0.03, gain: 0.1, brightness: 3000, wet: 0.7, pan: 0.25 });

    // ระเบิดคอร์ดผู้กล้า D Major เต็มวงที่ 0.50s
    playPunchBoom(engine, { start: 0.5, startFreq: 146.83, endFreq: 68.0, duration: 0.48, gain: 0.3, bodyGain: 0.1, wet: 0.62 });
    [293.66, 440.0, 587.33, 739.99].forEach((f, i) => {
      playBowedString(engine, {
        freq: f,
        start: 0.5 + i * 0.02,
        duration: 1.05,
        attack: 0.06,
        gain: 0.085,
        brightness: 3200,
        wet: 0.84,
        pan: (i - 1.5) * 0.28,
      });
    });
    playPluckString(engine, { freq: 880.0, start: 0.52, duration: 0.9, gain: 0.1, brightness: 3600, wet: 0.82 });
  },

  // 4. ท่วงทำนองต้องมนต์: เดี่ยวไวโอลิน D Minor สีโหยหวนล่องลอยคู่เชลโล่โดรน + ดีดสายก้องที่ 0.45s
  melody_of_mesmerism(engine) {
    playBowedString(engine, { freq: 146.83, start: 0, duration: 1.35, attack: 0.22, gain: 0.09, brightness: 1200, wet: 0.88, pan: -0.35 });
    playBowedString(engine, {
      freq: 587.33,
      endFreq: 554.37, // D5 -> C#5 ล่องลอยชวนฝัน
      start: 0.08,
      duration: 1.18,
      attack: 0.16,
      gain: 0.095,
      brightness: 2400,
      wet: 0.9,
      pan: 0.25,
    });
    playBowedString(engine, {
      freq: 440.0,
      endFreq: 466.16, // A4 -> Bb4
      start: 0.28,
      duration: 1.0,
      attack: 0.16,
      gain: 0.075,
      brightness: 2100,
      wet: 0.9,
      pan: -0.2,
    });
    [698.46, 587.33, 554.37].forEach((f, i) => {
      playPluckString(engine, {
        freq: f,
        start: 0.44 + i * 0.14,
        duration: 0.78,
        gain: 0.07,
        brightness: 2200,
        wet: 0.88,
        pan: (i - 1) * 0.35,
      });
    });
  },

  // 5. ตำนานแห่งความยืนหยัด (Reaction): ดีดสายไล่ขึ้นเร็ว -> เชลโล่+ทิมปานีตั้งรับมั่นคงที่ 0.54s
  epic_tale_of_resilience(engine) {
    [293.66, 369.99, 440.0, 587.33].forEach((f, i) => {
      playPluckString(engine, {
        freq: f,
        start: i * 0.095,
        duration: 0.48,
        gain: 0.09,
        brightness: 3000,
        wet: 0.76,
        pan: (i - 1.5) * 0.24,
      });
    });

    // จังหวะกางปราการเสียงที่ 0.53s
    playPunchBoom(engine, { start: 0.53, startFreq: 146.83, endFreq: 73.42, duration: 0.52, gain: 0.3, bodyGain: 0.1, wet: 0.62 });
    [146.83, 293.66, 440.0, 587.33].forEach((f, i) => {
      playBowedString(engine, {
        freq: f,
        start: 0.53 + i * 0.015,
        duration: 1.05,
        attack: 0.055,
        gain: 0.088,
        brightness: 2600,
        wet: 0.84,
        pan: (i - 1.5) * 0.26,
      });
    });
  },

  // 6. ★ BURST ปัจฉิมบทคีตกาล: โหมโรงวงเครื่องสาย (0-0.6s) -> ทิมปานี+สแตคคาโต้ 3 บีต (0.64/0.86/1.08s) -> ซิมโฟนี D Major เต็มวง! (1.26s)
  grand_finale(engine) {
    // องก์ 1: เครื่องสายโหมโรงเร่งความเข้มข้น
    playBowedString(engine, { freq: 146.83, endFreq: 220.0, start: 0, duration: 0.62, attack: 0.18, gain: 0.11, brightness: 2000, wet: 0.84, pan: -0.35 });
    playBowedString(engine, { freq: 293.66, endFreq: 440.0, start: 0.06, duration: 0.56, attack: 0.18, gain: 0.095, brightness: 2600, wet: 0.84, pan: 0.35 });

    // องก์ 2: 3 จังหวะเคาะบาตอง + กลองทิมปานี + คอร์ดเครื่องสายสั้นหนัก
    [
      { t: 0.64, bass: 146.83, lead: 440.0 },
      { t: 0.86, bass: 164.81, lead: 493.88 },
      { t: 1.08, bass: 185.0, lead: 554.37 },
    ].forEach((beat, i) => {
      playPunchBoom(engine, { start: beat.t, startFreq: beat.bass * 0.9, endFreq: beat.bass * 0.45, duration: 0.22, gain: 0.28, bodyGain: 0.09, wet: 0.56 });
      playBowedString(engine, { freq: beat.lead, start: beat.t, duration: 0.2, attack: 0.02, gain: 0.11, brightness: 3400, wet: 0.72, pan: (i - 1) * 0.3 });
      playPluckString(engine, { freq: beat.lead * 2, start: beat.t, duration: 0.35, gain: 0.09, brightness: 4000, wet: 0.76 });
    });

    // องก์ 3 (1.26s): คอร์ดปัจฉิมบท D Major ออร์เคสตร้าเต็มวง + ทิมปานีสนั่น + อาร์เปจจิโอฮาร์ปซิคอร์ด
    playPunchBoom(engine, { start: 1.26, startFreq: 146.83, endFreq: 36.71, duration: 1.1, gain: 0.46, bodyGain: 0.18, wet: 0.68 });
    [146.83, 293.66, 369.99, 587.33, 739.99].forEach((f, i) => {
      playBowedString(engine, {
        freq: f,
        start: 1.26 + i * 0.025,
        duration: 1.55,
        attack: 0.06,
        gain: 0.095,
        brightness: 3200,
        wet: 0.88,
        pan: (i - 2) * 0.28,
      });
    });
    D_MAJOR_CHORD.forEach((f, i) => {
      playPluckString(engine, {
        freq: f * 2,
        start: 1.28 + i * 0.048,
        duration: 1.15,
        gain: 0.082,
        brightness: 4200,
        wet: 0.86,
        pan: (i - 3) * 0.22,
      });
    });
  },
};