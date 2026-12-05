import {
  getPinkNoiseBuffer,
  jitterPitch,
  playAirWhoosh,
  playBladeSlice,
  playBowedString,
  playCelestialGong,
  playCosmicWhooshSweep,
  playCrystalChime,
  playElectricCrack,
  playFilteredNoise,
  playFMVoice,
  playGlassHarmonica,
  playGravityWarp,
  playLaserZip,
  playLeafFlutter,
  playLushFloraPad,
  playPluckString,
  playPunchBoom,
  playSoftHarp,
  playSparkleScatter,
  playStarGlissando,
  playSteelDraw,
  playTeslaBuzz,
  playTwigSnap,
  playVacuumSuck,
  playVibratoPad,
  playWaterDroplet,
  playWoodFlute,
  playWoodMarimba,
  routeWithReverb,
} from './sfxCore.js';

// ==================== เครื่องยนต์สร้างเสียง "วงแหวนเวทมนตร์" (Rising Mana Swell + Accelerando Runes) ====================

function playMagicCircleSwell(
  engine,
  {
    freqs = [220, 329.63, 440],
    pitchRise = 1.06,
    start = 0,
    duration = 0.68,
    filterStart = 320,
    filterEnd = 3600,
    q = 2.6,
    type = 'triangle',
    gain = 0.11,
    airGain = 0.13,
    wet = 0.82,
  } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const count = Math.max(1, freqs.length);

  freqs.forEach((f, idx) => {
    const f0 = Math.max(40, jitterPitch(f, 0.006));
    const pan = count > 1 ? ((idx / (count - 1)) * 2 - 1) * 0.55 : 0;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc1.type = type;
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(f0, now);
    osc1.frequency.exponentialRampToValueAtTime(Math.max(40, f0 * pitchRise), now + duration);
    osc2.frequency.setValueAtTime(f0 * 2.003, now);
    osc2.frequency.exponentialRampToValueAtTime(Math.max(80, f0 * 2.003 * pitchRise), now + duration);

    const o2Gain = ctx.createGain();
    o2Gain.gain.setValueAtTime(0.28, now);
    o2Gain.gain.exponentialRampToValueAtTime(0.55, now + duration * 0.86);

    filter.type = 'lowpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(120, filterStart), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, filterEnd), now + duration * 0.88);

    const voiceGain = (gain / Math.sqrt(count)) * 0.92;
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0008, voiceGain * 0.45), now + duration * 0.22);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0008, voiceGain), now + duration * 0.86);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc1.connect(filter);
    osc2.connect(o2Gain);
    o2Gain.connect(filter);
    filter.connect(amp);
    routeWithReverb(engine, amp, wet, pan);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  });

  if (airGain > 0) {
    const src = ctx.createBufferSource();
    src.buffer = getPinkNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 2.4;
    bp.frequency.setValueAtTime(Math.max(140, filterStart * 1.1), now);
    bp.frequency.exponentialRampToValueAtTime(Math.min(5400, filterEnd * 1.15), now + duration * 0.88);

    const nAmp = ctx.createGain();
    nAmp.gain.setValueAtTime(0.0001, now);
    nAmp.gain.exponentialRampToValueAtTime(Math.max(0.001, airGain), now + duration * 0.82);
    nAmp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(bp);
    bp.connect(nAmp);
    routeWithReverb(engine, nAmp, wet * 0.85, 0);
    src.start(now, Math.random() * 0.7);
    src.stop(now + duration + 0.05);
  }
}

function playAccelerandoRunes(
  engine,
  {
    notes = [659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98, 1975.53],
    times = [0.02, 0.13, 0.23, 0.32, 0.4, 0.47, 0.53],
    mode = 'astral',
    gain = 0.068,
    wet = 0.85,
  } = {}
) {
  times.forEach((t, i) => {
    const f = notes[i % notes.length];
    const pan = Math.sin(i * 1.35) * 0.65;
    const stepGain = gain * (0.72 + (i / Math.max(1, times.length - 1)) * 0.45);

    if (mode === 'storm') {
      playFMVoice(engine, {
        freq: f,
        endFreq: f * 1.14,
        ratio: 2.75,
        modIndex: 220 + i * 35,
        modDecay: 0.09,
        type: 'triangle',
        start: t,
        duration: 0.18,
        attack: 0.004,
        gain: stepGain,
        wet: 0.66,
        pan,
      });
      if (i % 2 === 1) {
        playFilteredNoise(engine, {
          filterType: 'highpass',
          freq: 3400 + i * 260,
          q: 1.8,
          start: t,
          duration: 0.032,
          attack: 0.002,
          gain: 0.075,
          wet: 0.42,
          pan,
          soft: false,
        });
      }
    } else if (mode === 'floral') {
      playSoftHarp(engine, {
        freq: f,
        start: t,
        duration: 0.46,
        gain: stepGain * 1.15,
        wet: 0.72,
        pan,
      });
      if (i % 2 === 0) {
        playWaterDroplet(engine, {
          startFreq: f * 0.85,
          start: t + 0.01,
          duration: 0.085,
          gain: stepGain * 0.85,
          wet: 0.48,
          pan: -pan * 0.5,
        });
      }
    } else if (mode === 'harmonic') {
      playPluckString(engine, {
        freq: f,
        start: t,
        duration: 0.42,
        gain: stepGain * 1.15,
        brightness: 3400 + i * 200,
        wet: 0.78,
        pan,
      });
    } else if (mode === 'eclipse') {
      playSteelDraw(engine, {
        start: t,
        duration: 0.12,
        baseFreq: f,
        gain: stepGain * 1.15,
        wet: 0.34,
        pan,
      });
    } else {
      playCrystalChime(engine, {
        freq: f,
        start: t,
        duration: 0.42,
        gain: stepGain,
        shimmer: i >= times.length - 3,
        wet,
        pan,
      });
    }
  });
}

function playArcaneLockFlash(engine, { start = 0.58, freqs = [1318.51, 1975.53], gain = 0.085, wet = 0.88 } = {}) {
  freqs.forEach((f, i) => {
    playCrystalChime(engine, {
      freq: f,
      start: start + i * 0.014,
      duration: 0.38,
      gain: gain * (i === 0 ? 1 : 0.78),
      shimmer: true,
      wet,
      pan: i === 0 ? -0.25 : 0.25,
    });
  });
}

// เสียงเหรียญทอง Cincoin 1 เหรียญกระทบกัน (โลหะแหลมใส กังวานสั้นแบบเหรียญจริง)
function playSingleGoldCoin(engine, { freq = 2637.02, start = 0, gain = 0.08, pan = 0 } = {}) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const f0 = jitterPitch(freq, 0.025);

  // สเปกตรัมเหรียญทอง (Fundamental + อินฮาร์มอนิกโลหะ 2.41x)
  [
    { r: 1.0, w: 1.0, d: 0.26 },
    { r: 2.41, w: 0.48, d: 0.14 },
    { r: 3.18, w: 0.22, d: 0.08 },
  ].forEach((p) => {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0 * p.r, now);

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0005, gain * p.w), now + 0.003);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + p.d);

    osc.connect(amp);
    routeWithReverb(engine, amp, 0.36, pan);
    osc.start(now);
    osc.stop(now + p.d + 0.03);
  });
}

export const SFX_SYSTEM_HANDLERS = {
  // ==================== ระบบกระเป๋า เศรษฐกิจ & การค้า (Inventory & Economy) ====================

  // 1. เปิดหีบ / ค้นตัวศัตรู (สลักไม้คลิก + ถุงผ้าเสียดสีนุ่ม)
  loot_open(engine) {
    playTwigSnap(engine, { start: 0, freq: 1450, gain: 0.14, wet: 0.24, pan: -0.15 });
    playWoodMarimba(engine, { freq: 246.94, start: 0.02, duration: 0.16, gain: 0.11, wet: 0.28 });
    playFilteredNoise(engine, {
      filterType: 'bandpass',
      freq: 920,
      endFreq: 1850,
      q: 1.4,
      start: 0.04,
      duration: 0.22,
      attack: 0.03,
      gain: 0.13,
      wet: 0.34,
      soft: true,
    });
    playSoftHarp(engine, { freq: 587.33, start: 0.11, duration: 0.36, gain: 0.065, wet: 0.56, pan: 0.18 });
  },

  // 2. เหรียญทอง Cincoin กระทบกันกรุ๊งกริ๊ง (เก็บเงิน / แบ่งเงิน / โอนซินคอยน์)
  coin_clink(engine) {
    const drops = [
      { t: 0, f: 2489.02, p: -0.3, g: 0.082 },
      { t: 0.055, f: 3135.96, p: 0.25, g: 0.075 },
      { t: 0.115, f: 2793.83, p: -0.1, g: 0.068 },
      { t: 0.165, f: 3520.0, p: 0.32, g: 0.062 },
    ];
    drops.forEach((d) => {
      playSingleGoldCoin(engine, { freq: d.f, start: d.t, gain: d.g, pan: d.p });
    });
  },

  // 3. หยิบไอเทมเข้ากระเป๋า / โชว์ไอเทม (ป๊อปจับต้องได้ + ประกายใส)
  item_grab(engine) {
    playAirWhoosh(engine, {
      start: 0,
      duration: 0.12,
      startFreq: 680,
      peakFreq: 2100,
      endFreq: 950,
      q: 1.8,
      gain: 0.12,
      soft: true,
      wet: 0.35,
      panStart: -0.25,
      panEnd: 0.25,
    });
    playWoodMarimba(engine, { freq: 440.0, start: 0.02, duration: 0.16, gain: 0.11, wet: 0.32 });
    playCrystalChime(engine, { freq: 880.0, start: 0.045, duration: 0.32, gain: 0.068, shimmer: false, wet: 0.62, pan: -0.2 });
    playCrystalChime(engine, { freq: 1318.51, start: 0.1, duration: 0.42, gain: 0.072, shimmer: true, wet: 0.72, pan: 0.2 });
  },

  // 4. กระดิ่งหน้าร้านทองเหลืองเตือน GM เมื่อมีผู้เล่นมาขอแลกเปลี่ยน ("กริ๊ง~ กริ๊ง~")
  trade_alert(engine) {
    playCrystalChime(engine, { freq: 1318.51, start: 0, duration: 0.62, gain: 0.095, shimmer: true, wet: 0.78, pan: -0.22 });
    playCrystalChime(engine, { freq: 1661.22, start: 0.14, duration: 0.78, gain: 0.1, shimmer: true, wet: 0.84, pan: 0.22 });
    playSoftHarp(engine, { freq: 659.25, start: 0.02, duration: 0.58, gain: 0.065, wet: 0.68 });
  },

  // 5. ประทับตราปิดดีลการค้าสำเร็จ ("ปึ๊ก! กรุ๊งกริ๊ง~")
  trade_seal(engine) {
    // เสียงประทับตราครั่งลงบนสัญญา
    playPunchBoom(engine, {
      start: 0,
      startFreq: 135,
      endFreq: 52,
      duration: 0.24,
      gain: 0.28,
      bodyGain: 0.12,
      wet: 0.38,
    });
    playWoodMarimba(engine, { freq: 293.66, start: 0.01, duration: 0.22, gain: 0.13, wet: 0.36 });

    // เสียงเหรียญทองซินคอยน์โปรยรับดีล
    [
      { t: 0.08, f: 2349.32, p: -0.4 },
      { t: 0.13, f: 2959.96, p: 0.35 },
      { t: 0.185, f: 3520.0, p: -0.2 },
      { t: 0.24, f: 3951.07, p: 0.3 },
    ].forEach((c) => {
      playSingleGoldCoin(engine, { freq: c.f, start: c.t, gain: 0.075, pan: c.p });
    });

    // คอร์ดปิดการค้าอุ่นหรู (D Major Gold)
    [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
      playSoftHarp(engine, {
        freq: f,
        start: 0.1 + i * 0.045,
        duration: 0.72,
        gain: 0.075,
        wet: 0.76,
        pan: (i - 1.5) * 0.22,
      });
    });
  },

  // ==================== เสียงสร้างวงแหวนเวทมนตร์ประจำสายทั้ง 5 คน ====================

  charge_elysia(engine) {
    playMagicCircleSwell(engine, {
      freqs: [329.63, 466.16, 493.88],
      pitchRise: 1.08,
      start: 0,
      duration: 0.68,
      filterStart: 380,
      filterEnd: 4200,
      q: 2.8,
      type: 'triangle',
      gain: 0.105,
      airGain: 0.12,
      wet: 0.9,
    });
    playAccelerandoRunes(engine, {
      notes: [659.25, 739.99, 830.61, 932.33, 987.77, 1244.51, 1479.98],
      times: [0.02, 0.13, 0.23, 0.32, 0.4, 0.47, 0.53],
      mode: 'astral',
      gain: 0.068,
      wet: 0.9,
    });
    playStarGlissando(engine, {
      start: 0.24,
      duration: 0.38,
      startFreq: 739.99,
      peakFreq: 2489.02,
      endFreq: 1975.53,
      vibratoHz: 18,
      gain: 0.085,
      wet: 0.9,
      panStart: -0.55,
      panEnd: 0.55,
    });
    playArcaneLockFlash(engine, {
      start: 0.58,
      freqs: [1318.51, 1864.66, 2637.02],
      gain: 0.078,
      wet: 0.92,
    });
  },

  charge_elrando(engine) {
    playMagicCircleSwell(engine, {
      freqs: [220.0, 329.63, 440.0],
      pitchRise: 1.18,
      start: 0,
      duration: 0.68,
      filterStart: 420,
      filterEnd: 4600,
      q: 3.1,
      type: 'sawtooth',
      gain: 0.095,
      airGain: 0.14,
      wet: 0.72,
    });
    playTeslaBuzz(engine, {
      start: 0.08,
      duration: 0.56,
      startFreq: 105,
      endFreq: 210,
      chopHz: 48,
      gain: 0.075,
      wet: 0.42,
    });
    playAccelerandoRunes(engine, {
      notes: [587.33, 659.25, 783.99, 880.0, 1046.5, 1318.51, 1567.98],
      times: [0.02, 0.13, 0.23, 0.32, 0.4, 0.47, 0.53],
      mode: 'storm',
      gain: 0.072,
    });
    playElectricCrack(engine, { start: 0.58, duration: 0.16, gain: 0.16, pitch: 1.35, withThunder: false, wet: 0.58 });
    playFMVoice(engine, {
      freq: 1318.51,
      endFreq: 2093.0,
      ratio: 2.5,
      modIndex: 280,
      start: 0.57,
      duration: 0.14,
      attack: 0.005,
      gain: 0.085,
      wet: 0.74,
    });
  },

  charge_nadia(engine) {
    playMagicCircleSwell(engine, {
      freqs: [261.63, 349.23, 440.0],
      pitchRise: 1.04,
      start: 0,
      duration: 0.68,
      filterStart: 300,
      filterEnd: 2600,
      q: 1.8,
      type: 'triangle',
      gain: 0.105,
      airGain: 0.11,
      wet: 0.74,
    });
    playLeafFlutter(engine, { start: 0.02, span: 0.54, count: 7, gain: 0.08, wet: 0.46 });
    playAccelerandoRunes(engine, {
      notes: [349.23, 392.0, 440.0, 523.25, 587.33, 698.46, 880.0],
      times: [0.02, 0.13, 0.23, 0.32, 0.4, 0.47, 0.53],
      mode: 'floral',
      gain: 0.078,
    });
    playWoodFlute(engine, {
      freq: 698.46,
      endFreq: 1046.5,
      start: 0.44,
      duration: 0.26,
      attack: 0.05,
      gain: 0.08,
      breathGain: 0.03,
      wet: 0.74,
    });
    playSoftHarp(engine, { freq: 1046.5, start: 0.58, duration: 0.42, gain: 0.1, wet: 0.78 });
    playWaterDroplet(engine, { startFreq: 680, start: 0.58, duration: 0.1, gain: 0.11, wet: 0.52 });
  },

  charge_demian(engine) {
    playMagicCircleSwell(engine, {
      freqs: [293.66, 369.99, 440.0],
      pitchRise: 1.05,
      start: 0,
      duration: 0.68,
      filterStart: 360,
      filterEnd: 3200,
      q: 2.0,
      type: 'sawtooth',
      gain: 0.085,
      airGain: 0.08,
      wet: 0.82,
    });
    playBowedString(engine, {
      freq: 293.66,
      endFreq: 587.33,
      start: 0.04,
      duration: 0.62,
      attack: 0.12,
      gain: 0.085,
      brightness: 3000,
      wet: 0.82,
    });
    playAccelerandoRunes(engine, {
      notes: [293.66, 369.99, 440.0, 587.33, 739.99, 880.0, 1174.66],
      times: [0.04, 0.14, 0.24, 0.33, 0.41, 0.48, 0.54],
      mode: 'harmonic',
      gain: 0.072,
    });
    playArcaneLockFlash(engine, { start: 0.58, freqs: [1174.66, 1760.0], gain: 0.075, wet: 0.84 });
  },

  charge_maple(engine) {
    playMagicCircleSwell(engine, {
      freqs: [185.0, 277.18],
      pitchRise: 1.15,
      start: 0,
      duration: 0.46,
      filterStart: 280,
      filterEnd: 2900,
      q: 3.0,
      type: 'triangle',
      gain: 0.095,
      airGain: 0.12,
      wet: 0.42,
    });
    playAccelerandoRunes(engine, {
      notes: [1950, 2320, 2750],
      times: [0.06, 0.19, 0.3],
      mode: 'eclipse',
      gain: 0.085,
    });
    playVacuumSuck(engine, { start: 0.24, duration: 0.14, startFreq: 1800, endFreq: 120, gain: 0.16, wet: 0.22 });
    playSteelDraw(engine, { start: 0.36, duration: 0.18, baseFreq: 2680, gain: 0.13, wet: 0.28 });
  },

  // ==================== เสียงเปิดตัวคัตอิน Burst ประจำสายฮีโร่ทั้ง 5 คน ====================
  burst_cutin_nadia(engine) {
    playPunchBoom(engine, { start: 0, startFreq: 96, endFreq: 34, duration: 0.56, gain: 0.32, bodyGain: 0.2, wet: 0.48 });
    playLushFloraPad(engine, { freqs: [261.63, 349.23, 440.0, 523.25], start: 0.02, duration: 0.88, attack: 0.12, gain: 0.1, wet: 0.72 });
    playTwigSnap(engine, { start: 0.05, freq: 1650, gain: 0.2, pan: -0.4 });
    playLeafFlutter(engine, { start: 0.06, span: 0.56, count: 8, gain: 0.1, wet: 0.48 });
    [349.23, 440.0, 523.25, 698.46, 880.0].forEach((f, i) => {
      playSoftHarp(engine, { freq: f, start: 0.08 + i * 0.06, duration: 0.58, gain: 0.09, wet: 0.76, pan: (i - 2) * 0.25 });
    });
    playWoodMarimba(engine, { freq: 523.25, start: 0.18, duration: 0.36, gain: 0.13, wet: 0.4 });
  },

  burst_cutin_elysia(engine) {
    playGravityWarp(engine, { start: 0, startFreq: 170, endFreq: 54, duration: 0.58, wobbleHz: 9, gain: 0.16, wet: 0.88 });
    playCelestialGong(engine, { freq: 220.0, start: 0.04, duration: 1.35, gain: 0.14, wet: 0.94 });
    playStarGlissando(engine, {
      start: 0.08,
      duration: 0.52,
      startFreq: 659.25,
      peakFreq: 2637.02,
      endFreq: 1975.53,
      vibratoHz: 20,
      gain: 0.1,
      wet: 0.92,
      panStart: -0.6,
      panEnd: 0.6,
    });
    playLaserZip(engine, { start: 0.22, startFreq: 3800, endFreq: 460, duration: 0.24, gain: 0.11, wet: 0.78 });
  },

  burst_cutin_elrando(engine) {
    playElectricCrack(engine, { start: 0.02, duration: 0.45, gain: 0.32, pitch: 1.05, withThunder: true });
    playMagicCircleSwell(engine, {
      freqs: [220.0, 329.63, 440.0],
      pitchRise: 1.25,
      start: 0.08,
      duration: 0.65,
      filterStart: 480,
      filterEnd: 4800,
      type: 'sawtooth',
      gain: 0.1,
      airGain: 0.12,
      wet: 0.74,
    });
    playTeslaBuzz(engine, { start: 0.14, duration: 0.52, startFreq: 112, endFreq: 185, chopHz: 54, gain: 0.11, wet: 0.44 });
  },

  burst_cutin_demian(engine) {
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
    playMagicCircleSwell(engine, {
      freqs: [261.63, 392.0, 523.25],
      pitchRise: 1.08,
      start: 0,
      duration: 0.66,
      filterStart: 360,
      filterEnd: 3600,
      gain: 0.1,
      airGain: 0.12,
      wet: 0.82,
    });
    playAccelerandoRunes(engine, {
      notes: [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98],
      times: [0.03, 0.15, 0.26, 0.36, 0.45, 0.53],
      mode: 'astral',
      gain: 0.06,
    });
    playArcaneLockFlash(engine, { start: 0.58, freqs: [1046.5, 1567.98], gain: 0.075 });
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

  // คัตซีนวาร์ปตราประทับภารกิจโทนเขียว (0-3.5s วงแหวนหลายชั้นเร่งพลัง -> 3.65s เพลิงเขียวปะทุ -> 4.2s ถึงฉากใหม่)
  scene_seal_warp(engine) {
    // ช่วง 0.0 - 2.0s: ปลุกตราประทับและลมเพลิงเขียวรอบขอบจอ
    playMagicCircleSwell(engine, {
      freqs: [146.83, 220.0, 293.66],
      pitchRise: 1.12,
      start: 0.02,
      duration: 2.1,
      filterStart: 220,
      filterEnd: 1750,
      gain: 0.11,
      airGain: 0.13,
      wet: 0.86,
    });
    playAirWhoosh(engine, {
      start: 0.15,
      duration: 1.65,
      startFreq: 180,
      peakFreq: 680,
      endFreq: 340,
      q: 1.4,
      gain: 0.14,
      soft: true,
      wet: 0.78,
    });
    playCrystalChime(engine, { freq: 587.33, start: 0.36, duration: 0.9, gain: 0.065, wet: 0.85, pan: -0.25 });
    playCrystalChime(engine, { freq: 739.99, start: 1.05, duration: 0.9, gain: 0.07, wet: 0.85, pan: 0.25 });

    // ช่วง 1.6 - 3.55s: วงแหวนชั้นในซ้อนกัน หมุนเร็วและเรืองแสงไต่ระดับ
    playMagicCircleSwell(engine, {
      freqs: [220.0, 329.63, 440.0, 587.33],
      pitchRise: 1.2,
      start: 1.65,
      duration: 1.9,
      filterStart: 420,
      filterEnd: 4400,
      gain: 0.125,
      airGain: 0.16,
      wet: 0.88,
    });
    playAccelerandoRunes(engine, {
      notes: [293.66, 349.23, 440.0, 523.25, 587.33, 698.46, 880.0, 1174.66],
      times: [1.72, 2.04, 2.33, 2.59, 2.82, 3.02, 3.19, 3.33],
      mode: 'astral',
      gain: 0.065,
    });
    playAirWhoosh(engine, {
      start: 2.15,
      duration: 1.4,
      startFreq: 340,
      peakFreq: 1950,
      endFreq: 2700,
      q: 1.7,
      gain: 0.18,
      soft: true,
      wet: 0.72,
    });

    // จังหวะ 3.48s: ล็อกตราประทับรวมแสง
    playArcaneLockFlash(engine, { start: 3.48, freqs: [880, 1174.66, 1760], gain: 0.095 });

    // ช่วง 3.65 - 4.4s: เพลิงเขียวเวทมนตร์ระเบิดขยายสุดขอบจอ
    playPunchBoom(engine, {
      start: 3.65,
      startFreq: 136,
      endFreq: 26,
      duration: 0.88,
      gain: 0.42,
      bodyGain: 0.24,
      wet: 0.66,
    });
    playAirWhoosh(engine, {
      start: 3.62,
      duration: 1.12,
      startFreq: 280,
      peakFreq: 2900,
      endFreq: 340,
      q: 1.15,
      gain: 0.28,
      soft: false,
      wet: 0.68,
    });
    playFMVoice(engine, {
      freq: 293.66,
      endFreq: 146.83,
      ratio: 2.4,
      modIndex: 320,
      type: 'sawtooth',
      start: 3.66,
      duration: 0.74,
      gain: 0.125,
      wet: 0.72,
    });

    // ช่วง 4.15 - 5.1s: ฉากใหม่เผยตัวพร้อมประกายละอองเพลิงจางหาย
    [587.33, 739.99, 880.0, 1174.66].forEach((freq, i) => {
      playSoftHarp(engine, {
        freq,
        start: 4.15 + i * 0.08,
        duration: 0.95,
        gain: 0.07,
        wet: 0.88,
        pan: (i - 1.5) * 0.22,
      });
    });
    playSparkleScatter(engine, {
      start: 4.12,
      span: 0.85,
      count: 10,
      gain: 0.04,
      style: 'chime',
    });
  },

  // เสียงคัตเปลี่ยนฉากธรรมดาแบบนุ่มและกระชับสำหรับแมพที่เชื่อมกัน
  scene_quick_cut(engine) {
    playAirWhoosh(engine, {
      start: 0,
      duration: 0.42,
      startFreq: 320,
      peakFreq: 760,
      endFreq: 240,
      q: 1.5,
      gain: 0.11,
      soft: true,
      wet: 0.58,
    });
    playSoftHarp(engine, {
      freq: 523.25,
      start: 0.34,
      duration: 0.52,
      gain: 0.055,
      wet: 0.72,
    });
  },

  // เสียงคลี่กระดาษ/เปิดเอกสารและสิ่งของตัวอย่างขึ้นหน้าจอ
  handout_open(engine) {
    playFilteredNoise(engine, {
      filterType: 'bandpass',
      freq: 2200,
      q: 1.8,
      start: 0,
      duration: 0.16,
      gain: 0.12,
      wet: 0.35,
      soft: true,
    });
    playAirWhoosh(engine, {
      start: 0.02,
      duration: 0.24,
      startFreq: 720,
      peakFreq: 2100,
      endFreq: 950,
      q: 1.6,
      gain: 0.09,
      soft: true,
      wet: 0.52,
    });
    playSoftHarp(engine, {
      freq: 587.33,
      start: 0.08,
      duration: 0.56,
      gain: 0.075,
      wet: 0.78,
    });
    playCrystalChime(engine, {
      freq: 880,
      start: 0.16,
      duration: 0.52,
      gain: 0.055,
      wet: 0.82,
    });
  },
};