import {
  playAirWhoosh,
  playCrystalChime,
  playFilteredNoise,
  playPunchBoom,
  playSoftHarp,
  playSparkleScatter,
  playVacuumSuck,
} from './sfxCore.js';

const SPRING_CHORD = [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51];
const BLOSSOM_HIGH = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0];

export const SFX_NADIA_HANDLERS = {
  // 1. แส้หนามพฤกษา: เสียงเถาวัลย์ตวัดแหวกอากาศ -> รัดพัน -> กระชากแน่นพร้อมกลีบดอกไม้กระจาย
  thorn_whip(engine) {
    playAirWhoosh(engine, {
      start: 0.02,
      duration: 0.26,
      startFreq: 420,
      peakFreq: 2500,
      endFreq: 760,
      q: 1.9,
      gain: 0.24,
      soft: true,
      wet: 0.45,
    });
    // จังหวะเกี่ยวรัดที่ 0.28s
    playSoftHarp(engine, { freq: 587.33, start: 0.27, duration: 0.35, gain: 0.09, wet: 0.65 });
    playFilteredNoise(engine, {
      filterType: 'bandpass',
      freq: 920,
      endFreq: 460,
      q: 2.2,
      start: 0.28,
      duration: 0.16,
      gain: 0.14,
      wet: 0.48,
    });
    // จังหวะกระชาก + ดอกไม้บานที่ 0.56s (ซิงค์ impactMs = 580ms)
    playAirWhoosh(engine, {
      start: 0.49,
      duration: 0.18,
      startFreq: 680,
      peakFreq: 3100,
      endFreq: 950,
      q: 2.2,
      gain: 0.24,
      soft: false,
      wet: 0.45,
      panStart: 0.3,
      panEnd: -0.3,
    });
    playPunchBoom(engine, { start: 0.55, startFreq: 138, endFreq: 46, duration: 0.34, gain: 0.28, bodyGain: 0.14, wet: 0.48 });
    playSparkleScatter(engine, {
      start: 0.57,
      span: 0.45,
      count: 6,
      notes: BLOSSOM_HIGH,
      gain: 0.045,
      style: 'harp',
    });
  },

  // 2. พิโรธแห่งพงไพร: กางประตูวงรีบุปผาใสๆ (0-0.24s) -> ยิงลำแสงแหวกอากาศนุ่มแน่น (0.24s) -> ตุ้มบุปผา + กลีบโปรยปราย (0.48s)
  natures_wrath(engine) {
    // เปิดประตูวงรีบุปผาตั้งฉากหน้าผู้ร่าย
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      playSoftHarp(engine, { freq: f, start: i * 0.042, duration: 0.55, gain: 0.085, wet: 0.8, pan: (i - 1.5) * 0.2 });
    });

    // จังหวะยิงลำแสงออกจากประตู (0.24s): ตุ้มปากกระบอกนุ่มๆ + ลำแสงฝ่าอากาศพริ้วแน่น
    playPunchBoom(engine, { start: 0.24, startFreq: 122, endFreq: 52, duration: 0.28, gain: 0.22, bodyGain: 0.12, wet: 0.52 });
    playAirWhoosh(engine, {
      start: 0.23,
      duration: 0.38,
      startFreq: 480,
      peakFreq: 2400,
      endFreq: 640,
      q: 1.4,
      gain: 0.26,
      soft: true,
      wet: 0.65,
      panStart: -0.35,
      panEnd: 0.35,
    });
    playCrystalChime(engine, { freq: 987.77, start: 0.25, duration: 0.55, gain: 0.065, wet: 0.82 });

    // ปะทะเป้าหมายที่ 0.48s: แรงปะทะนุ่มแน่น + ทุ่งดอกไม้และกลีบโปรยปราย
    playPunchBoom(engine, { start: 0.47, startFreq: 136, endFreq: 44, duration: 0.44, gain: 0.32, bodyGain: 0.16, wet: 0.55 });
    playCrystalChime(engine, { freq: 1318.51, start: 0.48, duration: 0.85, gain: 0.08, wet: 0.88 });
    playSoftHarp(engine, { freq: 783.99, start: 0.49, duration: 0.9, gain: 0.1, wet: 0.84 });
    playSparkleScatter(engine, {
      start: 0.52,
      span: 0.85,
      count: 10,
      notes: BLOSSOM_HIGH,
      gain: 0.042,
      style: 'chime',
    });
  },

  // 3. เถาวัลย์พันธนาการ: เสียงเถาเลื้อยพริ้วรอบวง -> พันรัดล็อกเป้าหมาย (0.52s) + ดอกไม้ผลิประปราย
  vine_ensnarement(engine) {
    [0.03, 0.16, 0.29].forEach((t, i) => {
      playAirWhoosh(engine, {
        start: t,
        duration: 0.22,
        startFreq: 320 + i * 140,
        peakFreq: 1200 + i * 220,
        endFreq: 360,
        q: 2.2,
        gain: 0.16,
        soft: true,
        wet: 0.58,
        panStart: i % 2 === 0 ? -0.4 : 0.4,
        panEnd: i % 2 === 0 ? 0.3 : -0.3,
      });
      playSoftHarp(engine, { freq: 392 + i * 98, start: t + 0.02, duration: 0.45, gain: 0.075, wet: 0.72 });
    });

    // จังหวะรัดล็อกเป้าหมายที่ 0.52s
    playPunchBoom(engine, { start: 0.5, startFreq: 112, endFreq: 40, duration: 0.48, gain: 0.3, bodyGain: 0.15, wet: 0.5 });
    playSparkleScatter(engine, {
      start: 0.54,
      span: 0.75,
      count: 8,
      notes: SPRING_CHORD,
      gain: 0.045,
      style: 'harp',
    });
  },

  // 4. ปราการพฤกษา: เสียงถักทอกลีบและลมละมุน -> กางโดมพิทักษ์ใสกังวาน (0.42s)
  sylvan_shield(engine) {
    playAirWhoosh(engine, {
      start: 0.02,
      duration: 0.48,
      startFreq: 380,
      peakFreq: 1650,
      endFreq: 720,
      q: 1.5,
      gain: 0.14,
      soft: true,
      wet: 0.78,
    });
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      playCrystalChime(engine, { freq: f, start: 0.06 + i * 0.075, duration: 0.95, gain: 0.072, wet: 0.88, pan: (i - 1.5) * 0.25 });
    });
    playPunchBoom(engine, { start: 0.41, startFreq: 115, endFreq: 56, duration: 0.42, gain: 0.2, bodyGain: 0.09, wet: 0.62 });
    playSparkleScatter(engine, {
      start: 0.46,
      span: 0.85,
      count: 9,
      notes: BLOSSOM_HIGH,
      gain: 0.038,
      style: 'chime',
    });
  },

  // 5. บุปผาการุณย์: สายลมฤดูใบไม้ผลิพัดละมุน + พิณโปรยโน้ตเยียวยาและเสียงพรายดอกไม้
  blossom_of_benevolence(engine) {
    playAirWhoosh(engine, {
      start: 0,
      duration: 0.85,
      startFreq: 520,
      peakFreq: 1950,
      endFreq: 880,
      q: 1.3,
      gain: 0.13,
      soft: true,
      wet: 0.85,
    });
    SPRING_CHORD.forEach((f, i) => {
      playSoftHarp(engine, { freq: f, start: 0.04 + i * 0.075, duration: 1.25, gain: 0.09, wet: 0.88, pan: (i - 2.5) * 0.18 });
    });
    playCrystalChime(engine, { freq: 1567.98, start: 0.42, duration: 1.2, gain: 0.075, wet: 0.9 });
    playSparkleScatter(engine, {
      start: 0.45,
      span: 1.15,
      count: 12,
      notes: BLOSSOM_HIGH,
      gain: 0.036,
      style: 'chime',
    });
  },

  // 6. ★ BURST พิโรธแห่งมหาพฤกษา: วงเวท 3 ชั้น (0-0.24s) -> กลีบผลิทีละกลีบ (0.22-1.15s) -> หุบดูดพลัง (1.19-1.46s) -> ตู้มบุปผา (1.48s) -> ทุ่งดอกไม้กระเพื่อมน้ำ (1.58s+)
  wrath_of_the_ancient_tree(engine) {
    // องก์ 1: เปิดวงแหวนเวท 3 ชั้นนุ่มขลัง
    [261.63, 392.0, 523.25].forEach((f, i) => {
      playSoftHarp(engine, { freq: f, start: i * 0.08, duration: 0.95, gain: 0.1, wet: 0.85 });
    });
    playAirWhoosh(engine, { start: 0.04, duration: 0.55, startFreq: 260, peakFreq: 1400, endFreq: 520, gain: 0.16, soft: true, wet: 0.78 });

    // องก์ 2: กลีบดอกไม้ใหญ่ผลิบานทีละกลีบพร้อมกลีบลอยวนรอบๆ
    const bloomNotes = [523.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5, 1174.66, 1318.51];
    bloomNotes.forEach((f, i) => {
      playSoftHarp(engine, {
        freq: f,
        start: 0.24 + i * 0.095,
        duration: 0.78,
        gain: 0.078,
        wet: 0.86,
        pan: Math.sin(i * 1.1) * 0.45,
      });
    });

    // องก์ 2.5 (1.20–1.46s): ดอกไม้หุบดูดลมรวมพลัง ("วูบ—")
    playVacuumSuck(engine, { start: 1.24, duration: 0.22, startFreq: 2200, endFreq: 160, gain: 0.22, wet: 0.35 });

    // องก์ 3 (1.48s): ระเบิดแสงบุปผาอลังการ (ตุ้มนุ่มแน่น + คอร์ดพิณแก้วใหญ่ + ผีเสื้อและกลีบกระจาย)
    playPunchBoom(engine, { start: 1.48, startFreq: 132, endFreq: 29, duration: 1.05, gain: 0.44, bodyGain: 0.22, wet: 0.68 });
    playAirWhoosh(engine, { start: 1.48, duration: 0.68, startFreq: 380, peakFreq: 2900, endFreq: 520, q: 1.1, gain: 0.28, soft: true, wet: 0.82 });
    [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
      playCrystalChime(engine, {
        freq: f,
        start: 1.48 + i * 0.028,
        duration: 1.35,
        gain: 0.068,
        wet: 0.9,
        pan: (i - 3) * 0.2,
      });
    });

    // องก์ 4 (1.60–2.85s): ทุ่งดอกไม้กระเพื่อมน้ำและละอองแสงระยิบระยับประปราย
    playSparkleScatter(engine, {
      start: 1.62,
      span: 1.25,
      count: 16,
      notes: BLOSSOM_HIGH,
      gain: 0.036,
      duration: 0.68,
      style: 'chime',
    });
  },
};