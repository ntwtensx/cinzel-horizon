const MUTE_STORAGE_KEY = 'cinzel_horizon_sfx_muted_v1';

let audioCtx = null;
let noiseBuffer = null;

function readInitialMute() {
  try {
    return localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

let isMuted = readInitialMute();

function getContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx) {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.6);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function playTone(ctx, { freq = 440, endFreq = null, type = 'sine', start = 0, duration = 0.2, gain = 0.14 }) {
  const now = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(gain, now + Math.min(0.02, duration * 0.25));
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playNoise(ctx, { filterType = 'bandpass', freq = 1200, endFreq = null, q = 1.5, start = 0, duration = 0.16, gain = 0.14 }) {
  const now = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(freq, now);
  if (endFreq !== null) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), now + duration);
  }
  filter.Q.value = q;

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(gain, now + Math.min(0.015, duration * 0.2));
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(filter);
  filter.connect(amp);
  amp.connect(ctx.destination);
  src.start(now);
  src.stop(now + duration + 0.02);
}

export function getSfxMuted() {
  return isMuted;
}

export function setSfxMuted(next) {
  isMuted = Boolean(next);
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, isMuted ? '1' : '0');
  } catch {
    // ข้ามเมื่อปิดการใช้งาน localStorage
  }
  return isMuted;
}

// ปลดล็อกเสียงบนมือถือ (เรียกครั้งแรกเมื่อผู้ใช้แตะหน้าจอ)
export function unlockAudio() {
  try {
    getContext();
  } catch {
    // ข้ามกรณีอุปกรณ์ไม่รองรับ Web Audio
  }
}

export function playSfx(name) {
  if (isMuted) return;
  try {
    const ctx = getContext();
    if (!ctx) return;

    switch (name) {
      case 'dice': {
        // เสียงลูกเต๋าไม้/งาช้างกลิ้งกระทบโต๊ะ 4 จังหวะ
        [0, 0.06, 0.13, 0.21].forEach((t, i) => {
          playNoise(ctx, {
            filterType: 'bandpass',
            freq: 1400 + i * 260,
            q: 4,
            start: t,
            duration: 0.045,
            gain: 0.11 - i * 0.015,
          });
        });
        break;
      }

      case 'nat20': {
        // คอร์ดสีทองสว่างไสวเมื่อได้ Critical Nat 20
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          playTone(ctx, { freq: f, type: 'triangle', start: i * 0.07, duration: 0.42, gain: 0.13 });
        });
        break;
      }

      case 'nat1': {
        // เสียงทุ้มตกฮวบเมื่อได้ Critical Fail Nat 1
        playTone(ctx, { freq: 210, endFreq: 92, type: 'sawtooth', start: 0, duration: 0.36, gain: 0.11 });
        playTone(ctx, { freq: 155, endFreq: 70, type: 'triangle', start: 0.08, duration: 0.34, gain: 0.11 });
        break;
      }

      case 'slash': {
        // เสียงคมมีดตวัดเฉือนอากาศ + ประกายโลหะ
        playNoise(ctx, { filterType: 'highpass', freq: 2400, endFreq: 600, q: 1.2, start: 0, duration: 0.16, gain: 0.18 });
        playTone(ctx, { freq: 1180, endFreq: 320, type: 'sawtooth', start: 0.02, duration: 0.12, gain: 0.08 });
        break;
      }

      case 'whip': {
        // เสียงแส้หนามฟาดตวัดแหลมคม
        playNoise(ctx, { filterType: 'bandpass', freq: 900, endFreq: 3400, q: 2.5, start: 0, duration: 0.14, gain: 0.17 });
        playTone(ctx, { freq: 620, endFreq: 190, type: 'triangle', start: 0.08, duration: 0.11, gain: 0.12 });
        break;
      }

      case 'lightning': {
        // เสียงฟ้าผ่าแปร๊บ + เสียงคำรามต่ำ
        playNoise(ctx, { filterType: 'highpass', freq: 1900, endFreq: 420, q: 1, start: 0, duration: 0.24, gain: 0.2 });
        playTone(ctx, { freq: 140, endFreq: 48, type: 'sawtooth', start: 0.02, duration: 0.32, gain: 0.14 });
        playTone(ctx, { freq: 880, endFreq: 260, type: 'square', start: 0, duration: 0.1, gain: 0.06 });
        break;
      }

      case 'heal': {
        // เสียงพิณอุ่นนุ่มนวลสายเยียวยา
        [440, 554.37, 659.25, 880].forEach((f, i) => {
          playTone(ctx, { freq: f, type: 'sine', start: i * 0.065, duration: 0.36, gain: 0.11 });
        });
        break;
      }

      case 'shield': {
        // เสียงผลึกเกราะก้องกังวาน
        playTone(ctx, { freq: 587.33, endFreq: 880, type: 'triangle', start: 0, duration: 0.28, gain: 0.13 });
        playTone(ctx, { freq: 1174.66, type: 'sine', start: 0.05, duration: 0.32, gain: 0.08 });
        break;
      }

      case 'warp': {
        // เสียงวาร์ปเงาพริบตา
        playNoise(ctx, { filterType: 'bandpass', freq: 600, endFreq: 2800, q: 3, start: 0, duration: 0.2, gain: 0.14 });
        playTone(ctx, { freq: 340, endFreq: 960, type: 'sine', start: 0, duration: 0.22, gain: 0.1 });
        break;
      }

      case 'burst': {
        // เสียงระเบิดพลังท่าไม้ตาย Burst 100%
        playTone(ctx, { freq: 160, endFreq: 42, type: 'sine', start: 0, duration: 0.55, gain: 0.22 });
        playNoise(ctx, { filterType: 'lowpass', freq: 1800, endFreq: 260, q: 1.4, start: 0, duration: 0.45, gain: 0.2 });
        [523.25, 659.25, 987.77].forEach((f, i) => {
          playTone(ctx, { freq: f, type: 'triangle', start: 0.08 + i * 0.06, duration: 0.46, gain: 0.1 });
        });
        break;
      }

      case 'miss': {
        // เสียงวืดแผ่วเบาเมื่อหลบพ้น
        playNoise(ctx, { filterType: 'bandpass', freq: 1100, endFreq: 350, q: 2, start: 0, duration: 0.14, gain: 0.1 });
        break;
      }

      case 'turn': {
        // เสียงกระดิ่งอบอุ่นเตือนเมื่อถึงเทิร์นตัวเอง
        playTone(ctx, { freq: 659.25, type: 'sine', start: 0, duration: 0.24, gain: 0.11 });
        playTone(ctx, { freq: 987.77, type: 'triangle', start: 0.11, duration: 0.34, gain: 0.11 });
        break;
      }

      case 'reaction': {
        // เสียงสัญญาณจังหวะสวนกลับ Reaction
        playTone(ctx, { freq: 783.99, type: 'triangle', start: 0, duration: 0.12, gain: 0.11 });
        playTone(ctx, { freq: 1046.5, type: 'triangle', start: 0.13, duration: 0.18, gain: 0.12 });
        break;
      }

      case 'magic':
      default: {
        // เสียงร่ายเวทอาร์เคนทั่วไป
        playTone(ctx, { freq: 480, endFreq: 760, type: 'triangle', start: 0, duration: 0.22, gain: 0.11 });
        playTone(ctx, { freq: 720, endFreq: 1080, type: 'sine', start: 0.04, duration: 0.24, gain: 0.08 });
        break;
      }
    }
  } catch {
    // ข้ามกรณี AudioContext ยังไม่พร้อม
  }
}