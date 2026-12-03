const MUTE_STORAGE_KEY = 'cinzel_horizon_sfx_muted_v1';
const VOLUME_STORAGE_KEY = 'cinzel_horizon_sfx_volume_v1';

let audioCtx = null;
let masterBus = null;
let masterGainNode = null;
let reverbSend = null;
let noiseBuffer = null;

function readInitialMute() {
  try {
    return localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function readInitialVolume() {
  try {
    const raw = localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw === null) return 0.75;
    const parsed = Number(raw);
    if (Number.isNaN(parsed)) return 0.75;
    return Math.max(0, Math.min(1, parsed));
  } catch {
    return 0.75;
  }
}

let isMuted = readInitialMute();
let sfxVolume = readInitialVolume();

function computeEffectiveGain() {
  if (isMuted || sfxVolume <= 0) return 0;
  return Math.pow(sfxVolume, 1.3) * 0.95;
}

function applyMasterGain() {
  if (!masterGainNode || !audioCtx) return;
  const target = computeEffectiveGain();
  masterGainNode.gain.setTargetAtTime(target, audioCtx.currentTime, 0.015);
}

function createCathedralImpulse(ctx, durationSec = 2.15, decay = 2.9) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * durationSec);
  const impulse = ctx.createBuffer(2, length, rate);

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const progress = i / length;
      const env = Math.pow(1 - progress, decay);
      const white = Math.random() * 2 - 1;
      const damp = 0.22 + (1 - progress) * 0.25;
      lp = lp + damp * (white - lp);
      data[i] = lp * env;
    }
  }
  return impulse;
}

function ensureAudioEngine() {
  if (typeof window === 'undefined') return null;

  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();

    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.knee.value = 18;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.22;

    const masterGain = audioCtx.createGain();
    masterGain.gain.value = computeEffectiveGain();

    const dryBus = audioCtx.createGain();
    dryBus.gain.value = 1.0;

    const wetInput = audioCtx.createGain();
    wetInput.gain.value = 0.55;

    const wetFilter = audioCtx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 3400;

    const convolver = audioCtx.createConvolver();
    convolver.buffer = createCathedralImpulse(audioCtx, 2.15, 2.85);

    dryBus.connect(compressor);
    wetInput.connect(convolver);
    convolver.connect(wetFilter);
    wetFilter.connect(compressor);

    compressor.connect(masterGain);
    masterGain.connect(audioCtx.destination);

    masterBus = dryBus;
    masterGainNode = masterGain;
    reverbSend = wetInput;
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }

  return { ctx: audioCtx, dry: masterBus, wet: reverbSend };
}

function getNoiseBuffer(ctx) {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 1.2);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function routeWithReverb(engine, node, wetAmount = 0.35) {
  node.connect(engine.dry);
  if (wetAmount > 0 && engine.wet) {
    const send = engine.ctx.createGain();
    send.gain.value = wetAmount;
    node.connect(send);
    send.connect(engine.wet);
  }
}

function jitterPitch(freq, pct = 0.025) {
  return freq * (1 + (Math.random() - 0.5) * 2 * pct);
}

function playSubImpact(
  engine,
  { startFreq = 115, endFreq = 38, start = 0, duration = 0.45, gain = 0.32, wet = 0.2 }
) {
  const { ctx } = engine;
  const now = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(Math.max(24, startFreq), now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(22, endFreq), now + duration);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(amp);
  routeWithReverb(engine, amp, wet);
  osc.start(now);
  osc.stop(now + duration + 0.04);
}

function playFMVoice(
  engine,
  {
    freq = 440,
    endFreq = null,
    ratio = 2.0,
    modIndex = 240,
    modDecay = 0.25,
    type = 'sine',
    modType = 'sine',
    start = 0,
    duration = 0.5,
    attack = 0.01,
    gain = 0.14,
    wet = 0.45,
  }
) {
  const { ctx } = engine;
  const now = ctx.currentTime + start;
  const baseF = jitterPitch(freq, 0.018);

  const carrier = ctx.createOscillator();
  const mod = ctx.createOscillator();
  const modGain = ctx.createGain();
  const amp = ctx.createGain();

  carrier.type = type;
  mod.type = modType;
  carrier.frequency.setValueAtTime(Math.max(25, baseF), now);
  if (endFreq !== null) {
    carrier.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);
  }

  mod.frequency.setValueAtTime(Math.max(20, baseF * ratio), now);
  modGain.gain.setValueAtTime(Math.max(1, modIndex), now);
  modGain.gain.exponentialRampToValueAtTime(0.5, now + Math.min(duration, modDecay));

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  mod.connect(modGain);
  modGain.connect(carrier.frequency);
  carrier.connect(amp);
  routeWithReverb(engine, amp, wet);

  carrier.start(now);
  mod.start(now);
  carrier.stop(now + duration + 0.05);
  mod.stop(now + duration + 0.05);
}

function playPluckString(
  engine,
  { freq = 330, start = 0, duration = 0.65, gain = 0.14, brightness = 2800, wet = 0.55 }
) {
  const { ctx } = engine;
  const now = ctx.currentTime + start;
  const baseF = jitterPitch(freq, 0.015);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  osc1.type = 'sawtooth';
  osc2.type = 'triangle';
  osc1.frequency.setValueAtTime(baseF, now);
  osc2.frequency.setValueAtTime(baseF * 1.003, now);

  filter.type = 'lowpass';
  filter.Q.value = 2.4;
  filter.frequency.setValueAtTime(brightness, now);
  filter.frequency.exponentialRampToValueAtTime(Math.max(180, baseF * 1.3), now + duration * 0.85);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(amp);
  routeWithReverb(engine, amp, wet);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + duration + 0.05);
  osc2.stop(now + duration + 0.05);
}

function playFilteredNoise(
  engine,
  {
    filterType = 'bandpass',
    freq = 1200,
    endFreq = null,
    q = 1.6,
    start = 0,
    duration = 0.22,
    attack = 0.01,
    gain = 0.18,
    wet = 0.4,
  }
) {
  const { ctx } = engine;
  const now = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(Math.max(60, freq), now);
  if (endFreq !== null) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), now + duration);
  }
  filter.Q.value = q;

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(filter);
  filter.connect(amp);
  routeWithReverb(engine, amp, wet);

  src.start(now);
  src.stop(now + duration + 0.05);
}

function playVibratoPad(
  engine,
  {
    freq = 330,
    endFreq = null,
    type = 'triangle',
    start = 0,
    duration = 0.7,
    gain = 0.12,
    vibHz = 6,
    vibDepth = 12,
    wet = 0.65,
  }
) {
  const { ctx } = engine;
  const now = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
  }

  lfo.frequency.setValueAtTime(vibHz, now);
  lfoGain.gain.setValueAtTime(vibDepth, now);
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1900, now);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.08);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(filter);
  filter.connect(amp);
  routeWithReverb(engine, amp, wet);

  osc.start(now);
  lfo.start(now);
  osc.stop(now + duration + 0.06);
  lfo.stop(now + duration + 0.06);
}

export function getSfxMuted() {
  return isMuted;
}

export function getSfxVolume() {
  return sfxVolume;
}

export function setSfxMuted(next) {
  isMuted = Boolean(next);
  if (!isMuted && sfxVolume <= 0) {
    sfxVolume = 0.6;
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(sfxVolume));
    } catch {
      // ignore storage error
    }
  }
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, isMuted ? '1' : '0');
  } catch {
    // ignore storage error
  }
  applyMasterGain();
  return isMuted;
}

export function setSfxVolume(nextVolume) {
  const clamped = Math.max(0, Math.min(1, Number(nextVolume) || 0));
  sfxVolume = Math.round(clamped * 100) / 100;

  if (sfxVolume > 0 && isMuted) {
    isMuted = false;
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, '0');
    } catch {
      // ignore storage error
    }
  }

  try {
    localStorage.setItem(VOLUME_STORAGE_KEY, String(sfxVolume));
  } catch {
    // ignore storage error
  }

  applyMasterGain();
  return sfxVolume;
}

export function unlockAudio() {
  try {
    ensureAudioEngine();
    applyMasterGain();
  } catch {
    // ignore unsupported audio context
  }
}

export function playSfx(name) {
  if (isMuted || sfxVolume <= 0) return;
  try {
    const engine = ensureAudioEngine();
    if (!engine) return;
    applyMasterGain();

    switch (name) {
      // ==================== เอลิเซีย (Elysia Almastella — ธีมดารา & แสงระยิบระยับ) ====================
      case 'starfall_bolts': {
        // ประกายดาวตกระยิบระยับ 4 นัดร่วงลงกลางวง 3×3
        [0.05, 0.17, 0.29, 0.42].forEach((t, i) => {
          playFMVoice(engine, {
            freq: 1480 + i * 210,
            endFreq: 520 + i * 70,
            ratio: 2.75,
            modIndex: 240,
            start: t,
            duration: 0.24,
            gain: 0.1,
            wet: 0.72,
          });
          playFilteredNoise(engine, {
            filterType: 'bandpass',
            freq: 2600 + i * 260,
            endFreq: 950,
            q: 2.0,
            start: t,
            duration: 0.16,
            gain: 0.11,
            wet: 0.62,
          });
        });
        playSubImpact(engine, { startFreq: 138, endFreq: 48, start: 0.5, duration: 0.34, gain: 0.28, wet: 0.48 });
        playFMVoice(engine, { freq: 1174.66, ratio: 2.0, modIndex: 130, start: 0.5, duration: 0.55, gain: 0.11, wet: 0.82 });
        break;
      }

      case 'celestial_aegis_dome': {
        // คอร์ดคริสตัลดารากางโดมพิทักษ์ 5×5
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
          playFMVoice(engine, {
            freq: f,
            ratio: 2.0,
            modIndex: 105,
            start: i * 0.075,
            duration: 0.92,
            gain: 0.095,
            wet: 0.84,
          });
        });
        playSubImpact(engine, { startFreq: 118, endFreq: 58, start: 0.46, duration: 0.46, gain: 0.24, wet: 0.6 });
        playPluckString(engine, { freq: 523.25, start: 0.46, duration: 1.0, gain: 0.13, brightness: 3400, wet: 0.82 });
        break;
      }

      case 'supernova_detonation': {
        // อัดพลังดาราเข้าจุดศูนย์กลาง -> ระเบิดมหานวดารา 5×5 ที่ 0.64s
        playVibratoPad(engine, {
          freq: 260,
          endFreq: 880,
          type: 'triangle',
          start: 0,
          duration: 0.58,
          gain: 0.11,
          vibHz: 18,
          vibDepth: 22,
          wet: 0.7,
        });
        playFilteredNoise(engine, {
          filterType: 'bandpass',
          freq: 560,
          endFreq: 3200,
          q: 2.2,
          start: 0.04,
          duration: 0.54,
          attack: 0.12,
          gain: 0.16,
          wet: 0.65,
        });
        playSubImpact(engine, { startFreq: 162, endFreq: 28, start: 0.62, duration: 0.78, gain: 0.44, wet: 0.6 });
        playFilteredNoise(engine, {
          filterType: 'lowpass',
          freq: 1900,
          endFreq: 170,
          q: 1.0,
          start: 0.62,
          duration: 0.66,
          gain: 0.3,
          wet: 0.72,
        });
        [987.77, 1318.51, 1567.98].forEach((f, i) => {
          playFMVoice(engine, { freq: f, ratio: 3.1, modIndex: 180, start: 0.63 + i * 0.045, duration: 0.72, gain: 0.095, wet: 0.84 });
        });
        break;
      }

      case 'starlight_mend': {
        // หยาดละอองดาวเยียวยาฉับพลัน
        [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => {
          playFMVoice(engine, {
            freq: f,
            ratio: 2.0,
            modIndex: 75,
            start: i * 0.065,
            duration: 0.72,
            gain: 0.09,
            wet: 0.84,
          });
        });
        break;
      }

      case 'astral_stasis': {
        // ระฆังหยุดเวลา + แรงหน่วงห้วงดาราตรึงเป้าหมายหยุดนิ่ง
        playFMVoice(engine, {
          freq: 1760,
          endFreq: 1750,
          ratio: 2.756,
          modIndex: 220,
          start: 0,
          duration: 0.9,
          gain: 0.12,
          wet: 0.86,
        });
        playSubImpact(engine, { startFreq: 128, endFreq: 32, start: 0.38, duration: 0.64, gain: 0.34, wet: 0.64 });
        playVibratoPad(engine, {
          freq: 440,
          endFreq: 185,
          type: 'sine',
          start: 0.12,
          duration: 0.75,
          gain: 0.11,
          vibHz: 11,
          vibDepth: 16,
          wet: 0.8,
        });
        break;
      }

      case 'astral_dragons_breath': {
        // องก์ 1 (0–0.58s): วงแหวนดาราขนาดยักษ์กางประกายระยิบระยับ
        [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
          playFMVoice(engine, {
            freq: f,
            ratio: 2.0,
            modIndex: 115,
            start: i * 0.08,
            duration: 0.82,
            gain: 0.09,
            wet: 0.85,
          });
        });
        // องก์ 2 (0.55–1.25s): พลังเวทดาราหมุนวนก่อตัวเป็นมังกร
        playVibratoPad(engine, {
          freq: 196,
          endFreq: 680,
          type: 'sawtooth',
          start: 0.52,
          duration: 0.74,
          gain: 0.11,
          vibHz: 16,
          vibDepth: 24,
          wet: 0.74,
        });
        playFilteredNoise(engine, {
          filterType: 'bandpass',
          freq: 420,
          endFreq: 3600,
          q: 1.8,
          start: 0.58,
          duration: 0.68,
          attack: 0.14,
          gain: 0.18,
          wet: 0.72,
        });
        // องก์ 3 (1.30s): ลำแสงมังกรดาราคำรามพุ่งสุดขอบแมพ!
        playSubImpact(engine, { startFreq: 155, endFreq: 24, start: 1.3, duration: 1.25, gain: 0.48, wet: 0.68 });
        playFMVoice(engine, {
          freq: 220,
          endFreq: 98,
          ratio: 2.45,
          modIndex: 520,
          modDecay: 0.85,
          type: 'sawtooth',
          start: 1.3,
          duration: 1.15,
          gain: 0.16,
          wet: 0.78,
        });
        playFilteredNoise(engine, {
          filterType: 'highpass',
          freq: 2200,
          endFreq: 260,
          q: 0.85,
          start: 1.3,
          duration: 0.95,
          gain: 0.32,
          wet: 0.78,
        });
        [1046.5, 1318.51, 1567.98, 2093.0].forEach((f, i) => {
          playPluckString(engine, {
            freq: f,
            start: 1.32 + i * 0.05,
            duration: 1.1,
            gain: 0.1,
            brightness: 4200,
            wet: 0.88,
          });
        });
        break;
      }

      // ==================== เดเมียน (Demian Maestro — ReBurst Pacing) ====================
      case 'vicious_chord': {
        [293.66, 369.99, 440.0, 587.33].forEach((f, i) => {
          playPluckString(engine, {
            freq: f,
            start: i * 0.032,
            duration: 0.65,
            gain: 0.115,
            brightness: 3600,
            wet: 0.64,
          });
        });
        playFilteredNoise(engine, {
          filterType: 'bandpass',
          freq: 760,
          endFreq: 2800,
          q: 2.0,
          start: 0.25,
          duration: 0.36,
          gain: 0.19,
          wet: 0.58,
        });
        playFMVoice(engine, {
          freq: 830.6,
          endFreq: 493.88,
          ratio: 2.75,
          modIndex: 290,
          start: 0.26,
          duration: 0.4,
          gain: 0.11,
          wet: 0.62,
        });
        playSubImpact(engine, { startFreq: 135, endFreq: 48, start: 0.61, duration: 0.3, gain: 0.26, wet: 0.4 });
        playPluckString(engine, { freq: 659.25, start: 0.61, duration: 0.58, gain: 0.13, brightness: 4000, wet: 0.7 });
        break;
      }

      case 'symphony_of_healing': {
        [293.66, 369.99, 440.0, 587.33, 739.99, 880.0].forEach((f, i) => {
          playPluckString(engine, {
            freq: f,
            start: i * 0.068,
            duration: 0.95,
            gain: 0.11,
            brightness: 2600,
            wet: 0.74,
          });
        });
        playFMVoice(engine, { freq: 880, ratio: 2.0, modIndex: 90, start: 0.38, duration: 1.0, gain: 0.09, wet: 0.8 });
        break;
      }

      case 'ballad_of_valor': {
        playSubImpact(engine, { startFreq: 105, endFreq: 45, start: 0, duration: 0.38, gain: 0.24 });
        playFMVoice(engine, { freq: 261.63, ratio: 1.0, modIndex: 180, type: 'sawtooth', start: 0, duration: 0.28, gain: 0.11, wet: 0.58 });
        playFMVoice(engine, { freq: 392.0, ratio: 1.0, modIndex: 210, type: 'sawtooth', start: 0.18, duration: 0.34, gain: 0.12, wet: 0.62 });
        playFMVoice(engine, { freq: 523.25, ratio: 1.5, modIndex: 160, type: 'triangle', start: 0.44, duration: 0.88, gain: 0.15, wet: 0.75 });
        playPluckString(engine, { freq: 659.25, start: 0.5, duration: 0.82, gain: 0.11, wet: 0.74 });
        break;
      }

      case 'melody_of_mesmerism': {
        playVibratoPad(engine, { freq: 311.13, endFreq: 277.18, type: 'sine', start: 0, duration: 1.15, gain: 0.14, vibHz: 6.5, vibDepth: 15, wet: 0.82 });
        playVibratoPad(engine, { freq: 466.16, endFreq: 415.3, type: 'triangle', start: 0.14, duration: 1.05, gain: 0.09, vibHz: 5.5, vibDepth: 12, wet: 0.82 });
        playFMVoice(engine, { freq: 932.33, ratio: 3.14, modIndex: 120, start: 0.42, duration: 0.82, gain: 0.075, wet: 0.86 });
        break;
      }

      case 'epic_tale_of_resilience': {
        [392.0, 493.88, 587.33, 739.99, 880.0].forEach((f, i) => {
          playFMVoice(engine, { freq: f, ratio: 2.0, modIndex: 95, start: i * 0.095, duration: 0.42, gain: 0.08, wet: 0.72 });
        });
        playSubImpact(engine, { startFreq: 112, endFreq: 54, start: 0.52, duration: 0.48, gain: 0.26, wet: 0.5 });
        playPluckString(engine, { freq: 196.0, start: 0.52, duration: 0.9, gain: 0.15, brightness: 1800, wet: 0.68 });
        playFMVoice(engine, { freq: 587.33, ratio: 2.756, modIndex: 280, start: 0.54, duration: 0.82, gain: 0.13, wet: 0.76 });
        break;
      }

      case 'grand_finale': {
        playFilteredNoise(engine, { filterType: 'bandpass', freq: 420, endFreq: 1800, q: 1.4, start: 0, duration: 0.55, attack: 0.12, gain: 0.15, wet: 0.72 });
        [
          { t: 0.64, f: 261.63 },
          { t: 0.87, f: 329.63 },
          { t: 1.1, f: 392.0 },
        ].forEach((beat) => {
          playSubImpact(engine, { startFreq: 115, endFreq: 48, start: beat.t, duration: 0.22, gain: 0.24, wet: 0.45 });
          playPluckString(engine, { freq: beat.f, start: beat.t, duration: 0.55, gain: 0.12, brightness: 3400, wet: 0.74 });
        });
        playSubImpact(engine, { startFreq: 128, endFreq: 32, start: 1.25, duration: 0.96, gain: 0.42, wet: 0.5 });
        [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          playPluckString(engine, { freq: f, start: 1.25 + i * 0.036, duration: 1.15, gain: 0.11, brightness: 3800, wet: 0.84 });
        });
        playFMVoice(engine, { freq: 523.25, ratio: 2.0, modIndex: 230, start: 1.26, duration: 1.2, gain: 0.14, wet: 0.85 });
        break;
      }

      // ==================== นาเดีย (Nadia Flosarest — ReBurst Pacing) ====================
      case 'thorn_whip': {
        playFilteredNoise(engine, { filterType: 'bandpass', freq: 620, endFreq: 3800, q: 2.2, start: 0.04, duration: 0.22, gain: 0.22, wet: 0.38 });
        playFMVoice(engine, { freq: 440, endFreq: 210, ratio: 2.8, modIndex: 260, start: 0.28, duration: 0.18, gain: 0.1, wet: 0.45 });
        playSubImpact(engine, { startFreq: 158, endFreq: 52, start: 0.54, duration: 0.26, gain: 0.28, wet: 0.38 });
        playFilteredNoise(engine, { filterType: 'bandpass', freq: 1100, endFreq: 4400, q: 2.8, start: 0.52, duration: 0.16, gain: 0.26, wet: 0.4 });
        playFMVoice(engine, { freq: 560, endFreq: 145, ratio: 3.4, modIndex: 420, start: 0.54, duration: 0.18, gain: 0.13, wet: 0.45 });
        break;
      }

      case 'natures_wrath': {
        playFMVoice(engine, { freq: 523.25, endFreq: 987.77, ratio: 2.0, modIndex: 120, start: 0, duration: 0.24, attack: 0.04, gain: 0.1, wet: 0.68 });
        playFilteredNoise(engine, { filterType: 'bandpass', freq: 2400, endFreq: 480, q: 1.7, start: 0.24, duration: 0.36, gain: 0.22, wet: 0.58 });
        playFMVoice(engine, { freq: 760, endFreq: 270, ratio: 2.5, modIndex: 310, start: 0.24, duration: 0.36, gain: 0.13, wet: 0.62 });
        playSubImpact(engine, { startFreq: 138, endFreq: 46, start: 0.47, duration: 0.4, gain: 0.3, wet: 0.4 });
        playFMVoice(engine, { freq: 1174.66, ratio: 3.1, modIndex: 180, start: 0.48, duration: 0.52, gain: 0.1, wet: 0.74 });
        break;
      }

      case 'vine_ensnarement': {
        [0.04, 0.18, 0.32].forEach((t, i) => {
          playFilteredNoise(engine, { filterType: 'bandpass', freq: 680 + i * 260, endFreq: 340, q: 3.0, start: t, duration: 0.16, gain: 0.18, wet: 0.48 });
          playFMVoice(engine, { freq: 170 + i * 50, endFreq: 95, ratio: 2.3, modIndex: 220, start: t, duration: 0.18, gain: 0.1, wet: 0.5 });
        });
        playSubImpact(engine, { startFreq: 105, endFreq: 38, start: 0.5, duration: 0.52, gain: 0.34, wet: 0.4 });
        break;
      }

      case 'sylvan_shield': {
        playSubImpact(engine, { startFreq: 120, endFreq: 68, start: 0.36, duration: 0.32, gain: 0.2, wet: 0.55 });
        [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
          playFMVoice(engine, { freq: f, ratio: 2.756, modIndex: 140, start: i * 0.095, duration: 0.85, gain: 0.095, wet: 0.8 });
        });
        break;
      }

      case 'blossom_of_benevolence': {
        playFilteredNoise(engine, { filterType: 'bandpass', freq: 1700, endFreq: 3300, q: 1.4, start: 0, duration: 0.72, attack: 0.1, gain: 0.1, wet: 0.78 });
        [523.25, 659.25, 783.99, 987.77, 1318.51, 1567.98].forEach((f, i) => {
          playFMVoice(engine, { freq: f, ratio: 2.0, modIndex: 85, start: i * 0.08, duration: 0.98, gain: 0.09, wet: 0.84 });
        });
        break;
      }

      case 'wrath_of_the_ancient_tree': {
        playSubImpact(engine, { startFreq: 86, endFreq: 34, start: 0, duration: 0.6, gain: 0.32, wet: 0.5 });
        playFilteredNoise(engine, { filterType: 'lowpass', freq: 640, endFreq: 160, q: 1.5, start: 0.06, duration: 0.72, gain: 0.22, wet: 0.62 });
        [293.66, 369.99, 440.0, 587.33, 739.99, 880.0].forEach((f, i) => {
          playPluckString(engine, { freq: f, start: 0.48 + i * 0.105, duration: 0.95, gain: 0.095, brightness: 2800, wet: 0.82 });
        });
        playSubImpact(engine, { startFreq: 108, endFreq: 28, start: 1.18, duration: 1.05, gain: 0.45, wet: 0.55 });
        playFMVoice(engine, { freq: 146.83, ratio: 2.756, modIndex: 380, modDecay: 0.75, start: 1.18, duration: 1.35, gain: 0.18, wet: 0.86 });
        break;
      }

      // ==================== เมเปิ้ล (Maple Nightshade — ReBurst Pacing) ====================
      case 'razor_dash': {
        playFilteredNoise(engine, { filterType: 'bandpass', freq: 580, endFreq: 3200, q: 1.2, start: 0, duration: 0.26, gain: 0.2, wet: 0.4 });
        playFMVoice(engine, { freq: 1520, endFreq: 420, ratio: 3.7, modIndex: 620, start: 0.31, duration: 0.2, gain: 0.12, wet: 0.48 });
        playSubImpact(engine, { startFreq: 145, endFreq: 52, start: 0.44, duration: 0.22, gain: 0.26, wet: 0.36 });
        playFMVoice(engine, { freq: 1920, endFreq: 520, ratio: 4.1, modIndex: 560, start: 0.45, duration: 0.24, gain: 0.13, wet: 0.52 });
        break;
      }

      case 'vanish_strike': {
        playFilteredNoise(engine, { filterType: 'lowpass', freq: 620, endFreq: 160, q: 1.8, start: 0, duration: 0.22, gain: 0.2, wet: 0.55 });
        playFMVoice(engine, { freq: 1180, ratio: 2.5, modIndex: 140, start: 0.22, duration: 0.16, gain: 0.08, wet: 0.55 });
        playFilteredNoise(engine, { filterType: 'highpass', freq: 2400, endFreq: 900, q: 1.5, start: 0.42, duration: 0.2, gain: 0.2, wet: 0.45 });
        playFMVoice(engine, { freq: 2800, endFreq: 2100, ratio: 3.2, modIndex: 280, start: 0.76, duration: 0.055, gain: 0.1, wet: 0.4 });
        playSubImpact(engine, { startFreq: 170, endFreq: 42, start: 0.8, duration: 0.34, gain: 0.34, wet: 0.45 });
        playFMVoice(engine, { freq: 2040, endFreq: 320, ratio: 4.3, modIndex: 740, start: 0.8, duration: 0.32, gain: 0.15, wet: 0.58 });
        break;
      }

      case 'shadow_evasion': {
        playFMVoice(engine, { freq: 1650, endFreq: 1920, ratio: 3.6, modIndex: 210, start: 0.02, duration: 0.18, gain: 0.08, wet: 0.55 });
        playFilteredNoise(engine, { filterType: 'highpass', freq: 2800, endFreq: 800, q: 1.6, start: 0.24, duration: 0.26, gain: 0.22, wet: 0.66 });
        playFMVoice(engine, { freq: 920, endFreq: 1580, ratio: 2.7, modIndex: 220, start: 0.24, duration: 0.3, gain: 0.11, wet: 0.72 });
        break;
      }

      case 'blink_step': {
        playSubImpact(engine, { startFreq: 95, endFreq: 175, start: 0, duration: 0.22, gain: 0.2 });
        playFMVoice(engine, { freq: 380, endFreq: 1680, ratio: 2.9, modIndex: 320, start: 0.04, duration: 0.26, gain: 0.12, wet: 0.68 });
        playFMVoice(engine, { freq: 1567.98, ratio: 3.5, modIndex: 240, start: 0.34, duration: 0.46, gain: 0.12, wet: 0.8 });
        break;
      }

      case 'phantom_eclipse': {
        playSubImpact(engine, { startFreq: 92, endFreq: 34, start: 0, duration: 0.56, gain: 0.34, wet: 0.52 });
        [0.55, 0.68, 0.81, 0.94, 1.07, 1.2].forEach((t, i) => {
          playFilteredNoise(engine, {
            filterType: 'highpass',
            freq: 2500 + i * 240,
            endFreq: 760,
            q: 1.5,
            start: t,
            duration: 0.11,
            gain: 0.19,
            wet: 0.48,
          });
          playFMVoice(engine, {
            freq: 1220 + i * 160,
            endFreq: 380,
            ratio: 3.9,
            modIndex: 560,
            start: t,
            duration: 0.15,
            gain: 0.11,
            wet: 0.56,
          });
        });
        playFMVoice(engine, { freq: 2950, endFreq: 2200, ratio: 3.1, modIndex: 260, start: 1.49, duration: 0.055, gain: 0.11, wet: 0.45 });
        playSubImpact(engine, { startFreq: 148, endFreq: 28, start: 1.55, duration: 0.72, gain: 0.44, wet: 0.55 });
        playFilteredNoise(engine, { filterType: 'highpass', freq: 3200, endFreq: 650, q: 1.1, start: 1.55, duration: 0.46, gain: 0.28, wet: 0.7 });
        playFMVoice(engine, { freq: 1860, endFreq: 240, ratio: 4.2, modIndex: 780, start: 1.55, duration: 0.42, gain: 0.15, wet: 0.65 });
        break;
      }

      // ==================== เอลรันโด (Elrando Tempertia — ReBurst Pacing) ====================
      case 'luminous_bolt': {
        playVibratoPad(engine, {
          freq: 360,
          endFreq: 760,
          type: 'triangle',
          start: 0,
          duration: 0.46,
          gain: 0.09,
          vibHz: 22,
          vibDepth: 28,
          wet: 0.6,
        });
        [0.46, 0.61, 0.76].forEach((t, i) => {
          const pitchBoost = 1 + i * 0.15;
          playFMVoice(engine, {
            freq: 1380 * pitchBoost,
            endFreq: 360 * pitchBoost,
            ratio: 2.5,
            modIndex: 440,
            start: t,
            duration: 0.2,
            gain: 0.12,
            wet: 0.5,
          });
          playFilteredNoise(engine, {
            filterType: 'highpass',
            freq: 2700 + i * 380,
            endFreq: 880,
            q: 1.6,
            start: t,
            duration: 0.14,
            gain: 0.14,
            wet: 0.45,
          });
          playSubImpact(engine, {
            startFreq: 150 + i * 18,
            endFreq: 46,
            start: t + 0.23,
            duration: i === 2 ? 0.32 : 0.18,
            gain: i === 2 ? 0.3 : 0.19,
            wet: 0.38,
          });
        });
        break;
      }

      case 'forked_lightning': {
        playVibratoPad(engine, {
          freq: 290,
          endFreq: 620,
          type: 'sawtooth',
          start: 0,
          duration: 0.3,
          gain: 0.095,
          vibHz: 32,
          vibDepth: 24,
          wet: 0.5,
        });
        playFilteredNoise(engine, {
          filterType: 'bandpass',
          freq: 920,
          endFreq: 3400,
          q: 1.6,
          start: 0.3,
          duration: 0.25,
          gain: 0.22,
          wet: 0.5,
        });
        playSubImpact(engine, { startFreq: 145, endFreq: 38, start: 0.56, duration: 0.46, gain: 0.34, wet: 0.52 });
        [0.56, 0.66, 0.78].forEach((t, i) => {
          playFilteredNoise(engine, {
            filterType: 'highpass',
            freq: 2000 + i * 380,
            endFreq: 420,
            q: 1.1,
            start: t,
            duration: 0.18,
            gain: 0.24 - i * 0.03,
            wet: 0.58,
          });
          playFMVoice(engine, {
            freq: 740 + i * 240,
            endFreq: 170,
            ratio: 3.3,
            modIndex: 540,
            type: 'sawtooth',
            start: t,
            duration: 0.16,
            gain: 0.11,
            wet: 0.52,
          });
        });
        break;
      }

      case 'lightning_shackles': {
        playVibratoPad(engine, {
          freq: 195,
          endFreq: 490,
          type: 'sawtooth',
          start: 0,
          duration: 0.36,
          gain: 0.105,
          vibHz: 36,
          vibDepth: 26,
          wet: 0.48,
        });
        playFilteredNoise(engine, {
          filterType: 'bandpass',
          freq: 720,
          endFreq: 3100,
          q: 1.8,
          start: 0.36,
          duration: 0.3,
          gain: 0.2,
          wet: 0.5,
        });
        playSubImpact(engine, { startFreq: 152, endFreq: 40, start: 0.67, duration: 0.42, gain: 0.34, wet: 0.48 });
        playFMVoice(engine, {
          freq: 1460,
          endFreq: 270,
          ratio: 3.85,
          modIndex: 680,
          start: 0.67,
          duration: 0.3,
          gain: 0.145,
          wet: 0.64,
        });
        playVibratoPad(engine, {
          freq: 185,
          endFreq: 105,
          type: 'sawtooth',
          start: 0.72,
          duration: 0.58,
          gain: 0.1,
          vibHz: 44,
          vibDepth: 32,
          wet: 0.48,
        });
        break;
      }

      case 'wrath_of_lightning': {
        playFMVoice(engine, { freq: 880, endFreq: 1760, ratio: 2.5, modIndex: 220, start: 0, duration: 0.24, gain: 0.095, wet: 0.55 });
        playSubImpact(engine, { startFreq: 150, endFreq: 30, start: 0.26, duration: 0.76, gain: 0.44, wet: 0.58 });
        playFilteredNoise(engine, { filterType: 'highpass', freq: 2400, endFreq: 220, q: 0.85, start: 0.26, duration: 0.48, gain: 0.32, wet: 0.68 });
        playFilteredNoise(engine, { filterType: 'lowpass', freq: 420, endFreq: 110, q: 1.2, start: 0.3, duration: 0.8, gain: 0.28, wet: 0.74 });
        playFMVoice(engine, { freq: 1200, endFreq: 185, ratio: 3.7, modIndex: 760, start: 0.26, duration: 0.26, gain: 0.14, wet: 0.58 });
        break;
      }

      case 'cataclysmic_horizon': {
        playSubImpact(engine, { startFreq: 96, endFreq: 34, start: 0, duration: 0.6, gain: 0.32, wet: 0.62 });
        [0.55, 0.68, 0.81, 0.94, 1.07, 1.2].forEach((t, i) => {
          playFilteredNoise(engine, {
            filterType: 'highpass',
            freq: 2050 + i * 180,
            endFreq: 320,
            q: 1.0,
            start: t,
            duration: 0.16,
            gain: 0.2,
            wet: 0.58,
          });
          playFMVoice(engine, {
            freq: 820 + i * 90,
            endFreq: 210,
            ratio: 3.4,
            modIndex: 560,
            start: t,
            duration: 0.14,
            gain: 0.095,
            wet: 0.52,
          });
        });
        playSubImpact(engine, { startFreq: 132, endFreq: 26, start: 1.35, duration: 1.18, gain: 0.48, wet: 0.65 });
        playFilteredNoise(engine, { filterType: 'highpass', freq: 2600, endFreq: 180, q: 0.8, start: 1.35, duration: 0.56, gain: 0.34, wet: 0.72 });
        playFilteredNoise(engine, { filterType: 'lowpass', freq: 520, endFreq: 90, q: 1.1, start: 1.38, duration: 1.08, gain: 0.32, wet: 0.82 });
        playFMVoice(engine, { freq: 1120, endFreq: 165, ratio: 3.6, modIndex: 740, start: 1.35, duration: 0.32, gain: 0.15, wet: 0.62 });
        break;
      }

      // ==================== มอนสเตอร์ 2 โหมด ====================
      case 'monster_growl': {
        playSubImpact(engine, { startFreq: 78, endFreq: 42, duration: 0.38, gain: 0.26, wet: 0.38 });
        playFMVoice(engine, {
          freq: 98,
          endFreq: 66,
          ratio: 1.48,
          modIndex: 210,
          type: 'sawtooth',
          start: 0,
          duration: 0.36,
          attack: 0.04,
          gain: 0.13,
          wet: 0.46,
        });
        playFilteredNoise(engine, {
          filterType: 'lowpass',
          freq: 460,
          endFreq: 190,
          q: 1.6,
          start: 0.02,
          duration: 0.34,
          attack: 0.05,
          gain: 0.16,
          wet: 0.45,
        });
        break;
      }

      case 'monster_dark_charge': {
        playVibratoPad(engine, {
          freq: 135,
          endFreq: 310,
          type: 'sawtooth',
          start: 0,
          duration: 0.58,
          gain: 0.11,
          vibHz: 18,
          vibDepth: 16,
          wet: 0.68,
        });
        playFilteredNoise(engine, {
          filterType: 'bandpass',
          freq: 340,
          endFreq: 1550,
          q: 2.2,
          start: 0.02,
          duration: 0.54,
          attack: 0.09,
          gain: 0.13,
          wet: 0.65,
        });
        break;
      }

      case 'monster_strike': {
        playSubImpact(engine, { startFreq: 132, endFreq: 40, duration: 0.36, gain: 0.36, wet: 0.4 });
        playFMVoice(engine, { freq: 150, endFreq: 62, ratio: 1.9, modIndex: 310, type: 'sawtooth', start: 0, duration: 0.28, gain: 0.15, wet: 0.48 });
        playFilteredNoise(engine, { filterType: 'bandpass', freq: 1950, endFreq: 380, q: 1.3, start: 0.03, duration: 0.24, gain: 0.26, wet: 0.4 });
        break;
      }

      case 'monster_blast': {
        playFilteredNoise(engine, {
          filterType: 'bandpass',
          freq: 620,
          endFreq: 2400,
          q: 1.6,
          start: 0,
          duration: 0.2,
          gain: 0.22,
          wet: 0.52,
        });
        playFMVoice(engine, {
          freq: 420,
          endFreq: 145,
          ratio: 2.85,
          modIndex: 390,
          type: 'sawtooth',
          start: 0,
          duration: 0.22,
          gain: 0.13,
          wet: 0.55,
        });
        playSubImpact(engine, { startFreq: 138, endFreq: 28, start: 0.21, duration: 0.56, gain: 0.4, wet: 0.55 });
        playFilteredNoise(engine, {
          filterType: 'lowpass',
          freq: 1400,
          endFreq: 180,
          q: 1.1,
          start: 0.21,
          duration: 0.48,
          gain: 0.28,
          wet: 0.65,
        });
        playFMVoice(engine, {
          freq: 220,
          endFreq: 68,
          ratio: 3.14,
          modIndex: 480,
          type: 'sawtooth',
          start: 0.21,
          duration: 0.42,
          gain: 0.13,
          wet: 0.68,
        });
        break;
      }

      // ==================== เสียงลูกเต๋า 3 จังหวะ & ระบบทั่วไป ====================
      case 'roll_bonus': {
        playFMVoice(engine, {
          freq: 523.25,
          endFreq: 1046.5,
          ratio: 2.0,
          modIndex: 110,
          start: 0,
          duration: 0.24,
          attack: 0.015,
          gain: 0.11,
          wet: 0.68,
        });
        playPluckString(engine, {
          freq: 783.99,
          start: 0.05,
          duration: 0.34,
          gain: 0.09,
          brightness: 3400,
          wet: 0.72,
        });
        break;
      }

      case 'roll_burst': {
        playSubImpact(engine, { startFreq: 130, endFreq: 56, start: 0, duration: 0.32, gain: 0.24, wet: 0.48 });
        playFMVoice(engine, { freq: 659.25, ratio: 2.0, modIndex: 140, start: 0, duration: 0.45, gain: 0.11, wet: 0.72 });
        playFMVoice(engine, { freq: 987.77, ratio: 2.0, modIndex: 110, start: 0.04, duration: 0.52, gain: 0.095, wet: 0.78 });
        break;
      }

      case 'cast_charge': {
        playFMVoice(engine, {
          freq: 260,
          endFreq: 780,
          ratio: 2.0,
          modIndex: 140,
          start: 0,
          duration: 0.44,
          attack: 0.08,
          gain: 0.1,
          wet: 0.72,
        });
        playFilteredNoise(engine, {
          filterType: 'bandpass',
          freq: 520,
          endFreq: 2600,
          q: 2.4,
          start: 0,
          duration: 0.42,
          attack: 0.09,
          gain: 0.09,
          wet: 0.68,
        });
        break;
      }

      case 'fumble_fizzle': {
        playFilteredNoise(engine, {
          filterType: 'bandpass',
          freq: 1400,
          endFreq: 220,
          q: 1.4,
          start: 0,
          duration: 0.38,
          gain: 0.2,
          wet: 0.45,
        });
        playFMVoice(engine, {
          freq: 310,
          endFreq: 95,
          ratio: 2.75,
          modIndex: 280,
          type: 'sawtooth',
          start: 0,
          duration: 0.32,
          gain: 0.11,
          wet: 0.4,
        });
        break;
      }

      case 'defeat': {
        playSubImpact(engine, { startFreq: 92, endFreq: 26, duration: 0.68, gain: 0.36, wet: 0.55 });
        playFilteredNoise(engine, {
          filterType: 'lowpass',
          freq: 920,
          endFreq: 160,
          q: 1.2,
          start: 0.02,
          duration: 0.56,
          gain: 0.2,
          wet: 0.65,
        });
        playFMVoice(engine, {
          freq: 329.63,
          endFreq: 146.83,
          ratio: 2.0,
          modIndex: 120,
          type: 'triangle',
          start: 0.05,
          duration: 0.65,
          gain: 0.11,
          wet: 0.78,
        });
        break;
      }

      case 'roll_success': {
        playFMVoice(engine, { freq: 659.25, ratio: 2.0, modIndex: 85, start: 0, duration: 0.28, gain: 0.095, wet: 0.65 });
        playFMVoice(engine, { freq: 987.77, ratio: 2.0, modIndex: 95, start: 0.07, duration: 0.34, gain: 0.1, wet: 0.7 });
        break;
      }

      case 'roll_fail': {
        playFMVoice(engine, { freq: 245, endFreq: 165, ratio: 1.45, modIndex: 130, type: 'triangle', start: 0, duration: 0.28, gain: 0.1, wet: 0.42 });
        break;
      }

      case 'dice': {
        [0, 0.06, 0.13, 0.21].forEach((t, i) => {
          playFilteredNoise(engine, {
            filterType: 'bandpass',
            freq: 1450 + i * 240,
            q: 4.2,
            start: t,
            duration: 0.045,
            gain: 0.14 - i * 0.015,
            wet: 0.28,
          });
        });
        break;
      }

      case 'nat20': {
        playSubImpact(engine, { startFreq: 140, endFreq: 68, duration: 0.44, gain: 0.26, wet: 0.55 });
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
          playFMVoice(engine, { freq: f, ratio: 2.0, modIndex: 135, start: i * 0.055, duration: 0.82, gain: 0.115, wet: 0.78 });
        });
        break;
      }

      case 'nat1': {
        playSubImpact(engine, { startFreq: 118, endFreq: 36, duration: 0.56, gain: 0.34, wet: 0.55 });
        playFMVoice(engine, { freq: 196, endFreq: 76, ratio: 1.41, modIndex: 260, type: 'sawtooth', start: 0, duration: 0.54, gain: 0.13, wet: 0.58 });
        playFMVoice(engine, { freq: 146.83, endFreq: 62, ratio: 1.5, modIndex: 190, type: 'triangle', start: 0.08, duration: 0.48, gain: 0.1, wet: 0.55 });
        break;
      }

      case 'miss': {
        playFilteredNoise(engine, { filterType: 'bandpass', freq: 1150, endFreq: 340, q: 1.8, start: 0, duration: 0.18, gain: 0.14, wet: 0.35 });
        break;
      }

      case 'turn': {
        playFMVoice(engine, { freq: 659.25, ratio: 2.0, modIndex: 90, start: 0, duration: 0.45, gain: 0.11, wet: 0.7 });
        playFMVoice(engine, { freq: 987.77, ratio: 2.0, modIndex: 110, start: 0.11, duration: 0.62, gain: 0.12, wet: 0.78 });
        break;
      }

      case 'reaction': {
        playFMVoice(engine, { freq: 783.99, ratio: 2.75, modIndex: 160, start: 0, duration: 0.24, gain: 0.12, wet: 0.55 });
        playFMVoice(engine, { freq: 1174.66, ratio: 2.0, modIndex: 140, start: 0.12, duration: 0.36, gain: 0.13, wet: 0.65 });
        break;
      }

      case 'lightning':
        return playSfx('forked_lightning');
      case 'heal':
        return playSfx('symphony_of_healing');
      case 'shield':
        return playSfx('sylvan_shield');
      case 'whip':
        return playSfx('thorn_whip');
      case 'warp':
        return playSfx('blink_step');
      case 'slash':
        return playSfx('razor_dash');
      case 'burst':
        return playSfx('grand_finale');
      case 'magic':
      default: {
        playFMVoice(engine, { freq: 520, endFreq: 780, ratio: 2.0, modIndex: 160, start: 0, duration: 0.38, gain: 0.12, wet: 0.65 });
        break;
      }
    }
  } catch {
    // ignore audio engine error
  }
}