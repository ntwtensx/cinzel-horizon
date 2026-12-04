import {
  playAirWhoosh,
  playLeafFlutter,
  playPunchBoom,
  playSoftHarp,
  playSparkleScatter,
  playVacuumSuck,
  playWoodFlute,
} from './sfxCore.js';

// คีย์ F Major Pentatonic (F, G, A, C, D) — อบอุ่น นุ่มนวล ธรรมชาติ
const F_PENTA_MID = [349.23, 392.0, 440.0, 523.25, 587.33, 698.46];
const F_PENTA_HIGH = [698.46, 783.99, 880.0, 1046.5, 1174.66];

export const SFX_NADIA_HANDLERS = {
  // 1. แส้หนามพฤกษา: ลมพริ้วตวัดเถา + เสียงใบไม้เสียดสี -> เกี่ยวรัด (0.28s) -> กระชากแน่น (0.56s)
  thorn_whip(engine) {
    playAirWhoosh(engine, {
      start: 0.02,
      duration: 0.25,
      startFreq: 360,
      peakFreq: 2100,
      endFreq: 680,
      q: 1.8,
      gain: 0.24,
      soft: true,
      wet: 0.48,
    });
    playLeafFlutter(engine, { start: 0.05, span: 0.24, count: 4, gain: 0.095, wet: 0.5 });

    // เกี่ยวรัดเป้าหมายที่ 0.28s
    playSoftHarp(engine, { freq: 349.23, start: 0.28, duration: 0.42, gain: 0.095, wet: 0.62 });
    playPunchBoom(engine, { start: 0.28, startFreq: 112, endFreq: 56, duration: 0.16, gain: 0.16, bodyGain: 0.08, wet: 0.35 });

    // กระชากกลับ + กลีบดอกไม้ฟุ้งที่ 0.55s (ซิงค์ impactMs = 580ms)
    playAirWhoosh(engine, {
      start: 0.49,
      duration: 0.19,
      startFreq: 580,
      peakFreq: 2800,
      endFreq: 860,
      q: 2.1,
      gain: 0.24,
      soft: false,
      wet: 0.45,
      panStart: 0.35,
      panEnd: -0.35,
    });
    playPunchBoom(engine, { start: 0.55, startFreq: 136, endFreq: 44, duration: 0.36, gain: 0.3, bodyGain: 0.16, wet: 0.48 });
    playWoodFlute(engine, { freq: 698.46, endFreq: 880.0, start: 0.55, duration: 0.38, attack: 0.03, gain: 0.085, wet: 0.72 });
    playLeafFlutter(engine, { start: 0.56, span: 0.48, count: 6, gain: 0.09, wet: 0.62 });
  },

  // 2. พิโรธแห่งพงไพร: เปิดประตูวงรีบุปผาด้วยขลุ่ยไม้+พิณ (0-0.24s) -> ยิงลำแสงลมพฤกษานุ่มแน่น (0.24s) -> ตุ้มบุปผา + กลีบพริ้ว (0.48s)
  natures_wrath(engine) {
    // เปิดประตูวงรีบุปผาหน้าผู้ร่าย
    [349.23, 440.0, 523.25, 698.46].forEach((f, i) => {
      playSoftHarp(engine, { freq: f, start: i * 0.044, duration: 0.62, gain: 0.095, wet: 0.78, pan: (i - 1.5) * 0.22 });
    });
    playWoodFlute(engine, { freq: 698.46, endFreq: 880.0, start: 0.04, duration: 0.26, attack: 0.045, gain: 0.09, wet: 0.76 });

    // ยิงลำแสงออกจากประตู (0.24s)
    playPunchBoom(engine, { start: 0.24, startFreq: 118, endFreq: 50, duration: 0.3, gain: 0.22, bodyGain: 0.14, wet: 0.52 });
    playAirWhoosh(engine, {
      start: 0.23,
      duration: 0.4,
      startFreq: 380,
      peakFreq: 2100,
      endFreq: 560,
      q: 1.35,
      gain: 0.27,
      soft: true,
      wet: 0.66,
      panStart: -0.35,
      panEnd: 0.35,
    });
    playLeafFlutter(engine, { start: 0.25, span: 0.32, count: 5, gain: 0.085, wet: 0.6 });

    // ปะทะเป้าหมายที่ 0.48s: ตุ้มนุ่มแน่น + เสียงขลุ่ยไม้คู่ประสาน + กลีบดอกไม้และผีเสื้อพริ้ว
    playPunchBoom(engine, { start: 0.47, startFreq: 132, endFreq: 42, duration: 0.48, gain: 0.33, bodyGain: 0.18, wet: 0.55 });
    playWoodFlute(engine, { freq: 880.0, start: 0.48, duration: 0.75, attack: 0.04, gain: 0.095, wet: 0.82, pan: -0.2 });
    playWoodFlute(engine, { freq: 1046.5, start: 0.52, duration: 0.72, attack: 0.05, gain: 0.075, wet: 0.84, pan: 0.22 });
    playLeafFlutter(engine, { start: 0.5, span: 0.78, count: 9, gain: 0.095, wet: 0.7 });
    playSparkleScatter(engine, { start: 0.52, span: 0.78, count: 7, notes: F_PENTA_HIGH, gain: 0.048, style: 'harp', wet: 0.82 });
  },

  // 3. เถาวัลย์พันธนาการ: เถาเลื้อยและใบไม้เสียดสีรอบวง -> รัดล็อกเป้าหมาย (0.52s) + พิณไม้ละมุน
  vine_ensnarement(engine) {
    playLeafFlutter(engine, { start: 0.02, span: 0.48, count: 9, gain: 0.11, wet: 0.6 });
    [0.04, 0.18, 0.32].forEach((t, i) => {
      playSoftHarp(engine, { freq: F_PENTA_MID[i], start: t, duration: 0.52, gain: 0.085, wet: 0.72, pan: (i - 1) * 0.35 });
    });

    // จังหวะเถาวัลย์รัดล็อกเป้าหมายที่ 0.52s
    playPunchBoom(engine, { start: 0.5, startFreq: 108, endFreq: 38, duration: 0.52, gain: 0.32, bodyGain: 0.18, wet: 0.52 });
    playWoodFlute(engine, { freq: 523.25, endFreq: 440.0, start: 0.52, duration: 0.55, attack: 0.04, gain: 0.09, wet: 0.78 });
    playSparkleScatter(engine, { start: 0.55, span: 0.7, count: 6, notes: F_PENTA_MID, gain: 0.05, style: 'harp', wet: 0.78 });
  },

  // 4. ปราการพฤกษา: ลมใบไม้หมุนถักทอโดม + ขลุ่ยไม้ประสานคอร์ด Fmaj อุ่นๆ (ล็อกที่ 0.42s)
  sylvan_shield(engine) {
    playAirWhoosh(engine, { start: 0.02, duration: 0.52, startFreq: 320, peakFreq: 1450, endFreq: 620, q: 1.4, gain: 0.15, soft: true, wet: 0.78 });
    playLeafFlutter(engine, { start: 0.04, span: 0.55, count: 8, gain: 0.09, wet: 0.72 });

    [349.23, 523.25, 698.46, 880.0].forEach((f, i) => {
      playWoodFlute(engine, {
        freq: f,
        start: 0.08 + i * 0.075,
        duration: 0.95,
        attack: 0.08,
        gain: 0.075,
        breathGain: 0.035,
        wet: 0.85,
        pan: (i - 1.5) * 0.25,
      });
    });

    playPunchBoom(engine, { start: 0.41, startFreq: 112, endFreq: 54, duration: 0.45, gain: 0.22, bodyGain: 0.1, wet: 0.62 });
    playSoftHarp(engine, { freq: 698.46, start: 0.42, duration: 1.0, gain: 0.11, wet: 0.84 });
  },

  // 5. บุปผาการุณย์: สายลมฤดูใบไม้ผลิ + ทำนองขลุ่ยไม้เยียวยา (F5 -> G5 -> A5 -> C6) คู่พิณไนลอน
  blossom_of_benevolence(engine) {
    playAirWhoosh(engine, { start: 0, duration: 0.88, startFreq: 420, peakFreq: 1700, endFreq: 760, q: 1.25, gain: 0.14, soft: true, wet: 0.84 });
    playLeafFlutter(engine, { start: 0.06, span: 1.05, count: 11, gain: 0.085, wet: 0.76 });

    // ทำนองขลุ่ยไม้พริ้วละมุน
    [
      { t: 0.05, f: 698.46, d: 0.52 },
      { t: 0.22, f: 783.99, d: 0.52 },
      { t: 0.39, f: 880.0, d: 0.68 },
      { t: 0.58, f: 1046.5, d: 0.95 },
    ].forEach((n, i) => {
      playWoodFlute(engine, { freq: n.f, start: n.t, duration: n.d, attack: 0.06, gain: 0.095, wet: 0.86, pan: (i - 1.5) * 0.2 });
    });

    F_PENTA_MID.forEach((f, i) => {
      playSoftHarp(engine, { freq: f, start: 0.04 + i * 0.082, duration: 1.25, gain: 0.09, wet: 0.86, pan: (i - 2.5) * 0.18 });
    });
  },

  // 6. ★ BURST พิโรธแห่งมหาพฤกษา: เปิดวงเวท (0-0.24s) -> กลีบใหญ่ 3 ชั้น + กลีบ 36 กลีบพัดวน (0.22-1.18s) -> หุบดูดลม (1.22-1.46s) -> ตู้มมหาพฤกษา (1.48s) -> ทุ่งดอกไม้กระเพื่อมน้ำ
  wrath_of_the_ancient_tree(engine) {
    // องก์ 1: ลมป่าพัดวน + ขลุ่ยไม้เสียงต่ำกังวาน
    playAirWhoosh(engine, { start: 0, duration: 0.62, startFreq: 240, peakFreq: 1250, endFreq: 480, gain: 0.18, soft: true, wet: 0.78 });
    playWoodFlute(engine, { freq: 349.23, start: 0.04, duration: 0.88, attack: 0.1, gain: 0.11, wet: 0.84 });
    [174.61, 261.63, 349.23].forEach((f, i) => {
      playSoftHarp(engine, { freq: f, start: i * 0.08, duration: 1.05, gain: 0.1, wet: 0.84 });
    });

    // องก์ 2: กลีบดอกไม้ใหญ่ผลิทีละกลีบ + กลีบ 36 กลีบลอยหมุนวนรอบๆ
    playLeafFlutter(engine, { start: 0.22, span: 0.96, count: 14, gain: 0.095, wet: 0.74 });
    [349.23, 392.0, 440.0, 523.25, 587.33, 698.46, 783.99, 880.0, 1046.5].forEach((f, i) => {
      playSoftHarp(engine, {
        freq: f,
        start: 0.24 + i * 0.095,
        duration: 0.84,
        gain: 0.085,
        wet: 0.84,
        pan: Math.sin(i * 1.1) * 0.45,
      });
    });

    // องก์ 2.5 (1.22–1.46s): ดอกไม้หุบสูดลมรวมพลัง ("วูบ—")
    playVacuumSuck(engine, { start: 1.24, duration: 0.22, startFreq: 1900, endFreq: 150, gain: 0.24, wet: 0.32 });

    // องก์ 3 (1.48s): ระเบิดมหาพฤกษาอลังการ (ตุ้มป่าลึก + ลมบุปผา + คอร์ดขลุ่ยไม้ประสานเต็มอ็อกเทฟ)
    playPunchBoom(engine, { start: 1.48, startFreq: 128, endFreq: 28, duration: 1.12, gain: 0.45, bodyGain: 0.24, wet: 0.68 });
    playAirWhoosh(engine, { start: 1.48, duration: 0.75, startFreq: 320, peakFreq: 2600, endFreq: 460, q: 1.05, gain: 0.28, soft: true, wet: 0.82 });
    [349.23, 523.25, 698.46, 880.0, 1046.5].forEach((f, i) => {
      playWoodFlute(engine, {
        freq: f,
        start: 1.48 + i * 0.04,
        duration: 1.35,
        attack: 0.08,
        gain: 0.085,
        breathGain: 0.03,
        wet: 0.88,
        pan: (i - 2) * 0.26,
      });
    });

    // องก์ 4 (1.60–2.90s): ทุ่งดอกไม้กระเพื่อมน้ำ — พิณไนลอนประปราย + ลมกลีบดอกไม้อุ่นๆ
    playLeafFlutter(engine, { start: 1.62, span: 1.25, count: 14, gain: 0.08, wet: 0.78 });
    playSparkleScatter(engine, {
      start: 1.65,
      span: 1.25,
      count: 14,
      notes: F_PENTA_HIGH,
      gain: 0.046,
      duration: 0.78,
      style: 'harp',
      wet: 0.86,
    });
  },
};