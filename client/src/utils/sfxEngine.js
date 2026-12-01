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
  const length = Math.floor(ctx.sampleRate * 0.9);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function playTone(
  ctx,
  {
    freq = 440,
    endFreq = null,
    type = 'sine',
    start = 0,
    duration = 0.2,
    gain = 0.14,
    vibratoHz = 0,
    vibratoDepth = 0,
  }
) {
  const now = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }

  if (vibratoHz > 0 && vibratoDepth > 0) {
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(vibratoHz, now);
    lfoGain.gain.setValueAtTime(vibratoDepth, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start(now);
    lfo.stop(now + duration + 0.04);
  }

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(gain, now + Math.min(0.02, duration * 0.22));
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

function playNoise(
  ctx,
  {
    filterType = 'bandpass',
    freq = 1200,
    endFreq = null,
    q = 1.5,
    start = 0,
    duration = 0.16,
    gain = 0.14,
  }
) {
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
  src.stop(now + duration + 0.03);
}

export function getSfxMuted() {
  return isMuted;
}

export function setSfxMuted(next) {
  isMuted = Boolean(next);
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, isMuted ? '1' : '0');
  } catch {
    // ข้ามเมื่อเบราว์เซอร์ปิด localStorage
  }
  return isMuted;
}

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
      // ==================== เดเมียน (Demian Maestro) ====================
      case 'vicious_chord': {
        // คอร์ดพิณเชือดเฉือน: ดีดสายคอร์ดบาดหู (Tritone) + หางเสียงแหลม
        playTone(ctx, { freq: 392, endFreq: 370, type: 'sawtooth', start: 0, duration: 0.26, gain: 0.1 });
        playTone(ctx, { freq: 554.37, endFreq: 520, type: 'triangle', start: 0.015, duration: 0.28, gain: 0.11 });
        playNoise(ctx, { filterType: 'highpass', freq: 2600, endFreq: 1100, q: 2, start: 0, duration: 0.1, gain: 0.12 });
        break;
      }

      case 'symphony_of_healing': {
        // ซิมโฟนีเยียวยา: พิณไล่โน้ตเมเจอร์ 9 อบอุ่นละมุน
        [392.0, 493.88, 587.33, 739.99, 880.0].forEach((f, i) => {
          playTone(ctx, { freq: f, type: 'sine', start: i * 0.06, duration: 0.44, gain: 0.1 });
        });
        break;
      }

      case 'ballad_of_valor': {
        // ลำนำผู้กล้า: เสียงแตรฮอร์นปลุกใจฮีโร่ 3 จังหวะ
        playTone(ctx, { freq: 261.63, type: 'sawtooth', start: 0, duration: 0.16, gain: 0.08 });
        playTone(ctx, { freq: 392.0, type: 'sawtooth', start: 0.11, duration: 0.18, gain: 0.09 });
        playTone(ctx, { freq: 523.25, type: 'triangle', start: 0.22, duration: 0.42, gain: 0.13 });
        playTone(ctx, { freq: 659.25, type: 'sine', start: 0.22, duration: 0.42, gain: 0.09 });
        break;
      }

      case 'melody_of_mesmerism': {
        // ท่วงทำนองต้องมนต์: เสียงกล่อมสั่นสะกดจิตหลอนเบาๆ
        playTone(ctx, { freq: 440, endFreq: 415, type: 'sine', start: 0, duration: 0.52, gain: 0.11, vibratoHz: 9, vibratoDepth: 16 });
        playTone(ctx, { freq: 622.25, endFreq: 587.33, type: 'triangle', start: 0.08, duration: 0.48, gain: 0.08, vibratoHz: 7, vibratoDepth: 12 });
        break;
      }

      case 'epic_tale_of_resilience': {
        // ตำนานแห่งความยืนหยัด: เชลโล่ทุ้มมั่นคง + กระดิ่งเกราะทอง
        playTone(ctx, { freq: 196.0, type: 'triangle', start: 0, duration: 0.45, gain: 0.13 });
        playTone(ctx, { freq: 293.66, type: 'sine', start: 0.04, duration: 0.42, gain: 0.11 });
        playTone(ctx, { freq: 783.99, endFreq: 987.77, type: 'sine', start: 0.07, duration: 0.34, gain: 0.09 });
        break;
      }

      case 'grand_finale': {
        // ปัจฉิมบทคีตกาล ★: ออเคสตราโหมโรง + รูดสายพิณทอง + เบสกระแทก
        playTone(ctx, { freq: 130.81, endFreq: 65.41, type: 'sine', start: 0, duration: 0.62, gain: 0.2 });
        playNoise(ctx, { filterType: 'bandpass', freq: 1400, endFreq: 420, q: 1.2, start: 0, duration: 0.35, gain: 0.16 });
        [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5].forEach((f, i) => {
          playTone(ctx, { freq: f, type: 'triangle', start: 0.06 + i * 0.045, duration: 0.55, gain: 0.095 });
        });
        break;
      }

      // ==================== นาเดีย (Nadia Flosarest) ====================
      case 'thorn_whip': {
        // แส้หนามพฤกษา: สะบัดแส้แหลมขึ้นแล้วฟาดควับ
        playNoise(ctx, { filterType: 'bandpass', freq: 700, endFreq: 3800, q: 2.8, start: 0, duration: 0.14, gain: 0.19 });
        playTone(ctx, { freq: 680, endFreq: 160, type: 'sawtooth', start: 0.07, duration: 0.1, gain: 0.1 });
        break;
      }

      case 'natures_wrath': {
        // พิโรธแห่งพงไพร: ลมพงไพรพุ่งทะลวง + ผลึกมรกตแตก
        playNoise(ctx, { filterType: 'bandpass', freq: 1800, endFreq: 520, q: 2.2, start: 0, duration: 0.24, gain: 0.16 });
        playTone(ctx, { freq: 880, endFreq: 330, type: 'triangle', start: 0.02, duration: 0.22, gain: 0.12 });
        playTone(ctx, { freq: 1320, endFreq: 660, type: 'sine', start: 0.08, duration: 0.2, gain: 0.08 });
        break;
      }

      case 'vine_ensnarement': {
        // เถาวัลย์พันธนาการ: เสียงพื้นสั่นไม้ลั่น + รากไม้รัด 3 จังหวะ
        playTone(ctx, { freq: 120, endFreq: 65, type: 'triangle', start: 0, duration: 0.34, gain: 0.16 });
        [0.05, 0.13, 0.21].forEach((t, i) => {
          playNoise(ctx, { filterType: 'bandpass', freq: 900 + i * 320, q: 3.5, start: t, duration: 0.08, gain: 0.13 });
        });
        break;
      }

      case 'sylvan_shield': {
        // ปราการพฤกษา: ผลึกเกราะดอกไม้หมุนใสกังวาน
        [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
          playTone(ctx, { freq: f, type: 'sine', start: i * 0.045, duration: 0.36, gain: 0.095 });
        });
        break;
      }

      case 'blossom_of_benevolence': {
        // บุปผาการุณย์: กระดิ่งลมภูตพรายเรียงโน้ตเพนทาโทนิก + ลมอ่อนๆ
        playNoise(ctx, { filterType: 'highpass', freq: 2400, endFreq: 1600, q: 1.5, start: 0, duration: 0.32, gain: 0.06 });
        [659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98].forEach((f, i) => {
          playTone(ctx, { freq: f, type: 'sine', start: i * 0.055, duration: 0.38, gain: 0.085 });
        });
        break;
      }

      case 'wrath_of_the_ancient_tree': {
        // มหาพฤกษาพิพากษา ★: แผ่นดินสะเทือน + ฆ้องโบราณ + ประสานเสียงไพร
        playTone(ctx, { freq: 110, endFreq: 48, type: 'sine', start: 0, duration: 0.72, gain: 0.22 });
        playNoise(ctx, { filterType: 'lowpass', freq: 900, endFreq: 180, q: 1.5, start: 0, duration: 0.55, gain: 0.17 });
        [293.66, 440, 587.33, 880, 1174.66].forEach((f, i) => {
          playTone(ctx, { freq: f, type: 'triangle', start: 0.08 + i * 0.06, duration: 0.62, gain: 0.085 });
        });
        break;
      }

      // ==================== เมเปิ้ล (Maple Nightshade) ====================
      case 'razor_dash': {
        // พุ่งคมมีดสายลม: แหวกอากาศพุ่งเร็ว + คมมีดฟันคู่ 2 จังหวะ
        playNoise(ctx, { filterType: 'bandpass', freq: 800, endFreq: 2600, q: 1.4, start: 0, duration: 0.14, gain: 0.15 });
        playNoise(ctx, { filterType: 'highpass', freq: 3200, endFreq: 1100, q: 1.5, start: 0.09, duration: 0.1, gain: 0.17 });
        playTone(ctx, { freq: 1550, endFreq: 480, type: 'sawtooth', start: 0.09, duration: 0.09, gain: 0.07 });
        playTone(ctx, { freq: 1850, endFreq: 620, type: 'sawtooth', start: 0.16, duration: 0.09, gain: 0.07 });
        break;
      }

      case 'vanish_strike': {
        // คมมีดเร้นเงา: เงาหายวับเสียงทุ้ม + แทงลอบสังหารแหลมเฉียบ
        playNoise(ctx, { filterType: 'lowpass', freq: 750, endFreq: 240, q: 2, start: 0, duration: 0.15, gain: 0.14 });
        playTone(ctx, { freq: 1760, endFreq: 310, type: 'sawtooth', start: 0.1, duration: 0.14, gain: 0.1 });
        playNoise(ctx, { filterType: 'highpass', freq: 3600, endFreq: 1400, q: 1.8, start: 0.1, duration: 0.11, gain: 0.16 });
        break;
      }

      case 'shadow_evasion': {
        // เงาเลือนหลบหลีก: ร่างเงาสลายฟุ่บ + เสียงถอยหลบพลิ้ว
        playNoise(ctx, { filterType: 'bandpass', freq: 1600, endFreq: 420, q: 2.5, start: 0, duration: 0.18, gain: 0.14 });
        playTone(ctx, { freq: 720, endFreq: 1240, type: 'sine', start: 0.03, duration: 0.16, gain: 0.09 });
        break;
      }

      case 'blink_step': {
        // ย่างก้าวพริบตา: ฉีกมิติวิ้ง-ป๊อปแบบแก้วน้ำแข็ง
        playTone(ctx, { freq: 340, endFreq: 1480, type: 'sine', start: 0, duration: 0.14, gain: 0.11 });
        playTone(ctx, { freq: 1567.98, endFreq: 2093, type: 'triangle', start: 0.11, duration: 0.18, gain: 0.1 });
        playNoise(ctx, { filterType: 'highpass', freq: 2800, endFreq: 900, q: 2, start: 0.08, duration: 0.12, gain: 0.1 });
        break;
      }

      case 'phantom_eclipse': {
        // คราสเงาสะบั้นชีพ ★: เบสคราส + คมมีดฟันไขว้รัว 5 จังหวะ
        playTone(ctx, { freq: 150, endFreq: 45, type: 'sine', start: 0, duration: 0.5, gain: 0.2 });
        [0.06, 0.13, 0.2, 0.27, 0.35].forEach((t, i) => {
          playNoise(ctx, { filterType: 'highpass', freq: 2800 + i * 240, endFreq: 900, q: 1.4, start: t, duration: 0.085, gain: 0.16 });
          playTone(ctx, { freq: 1300 + i * 160, endFreq: 380, type: 'sawtooth', start: t, duration: 0.08, gain: 0.075 });
        });
        break;
      }

      // ==================== เอลรันโด (Elrando Tempertia) ====================
      case 'luminous_bolt': {
        // กระสุนแห่งแสง: ยิงพลาสมาแสงแหลมคม + ปิ๊งประกายไฟ
        playTone(ctx, { freq: 1320, endFreq: 320, type: 'triangle', start: 0, duration: 0.18, gain: 0.12 });
        playTone(ctx, { freq: 1975, endFreq: 880, type: 'sine', start: 0.02, duration: 0.16, gain: 0.09 });
        playNoise(ctx, { filterType: 'highpass', freq: 2600, q: 2, start: 0, duration: 0.08, gain: 0.11 });
        break;
      }

      case 'forked_lightning': {
        // ง่ามสายฟ้า: สายฟ้าชิ่งเปรี๊ยะ 3 จังหวะไต่ระดับ
        [0, 0.09, 0.18].forEach((t, i) => {
          playNoise(ctx, { filterType: 'highpass', freq: 2100 + i * 450, endFreq: 600, q: 1.3, start: t, duration: 0.11, gain: 0.17 });
          playTone(ctx, { freq: 760 + i * 220, endFreq: 240, type: 'square', start: t, duration: 0.08, gain: 0.06 });
        });
        break;
      }

      case 'lightning_shackles': {
        // อัสนีจองจำ: โซ่เหล็กกระทบ + กระแสไฟหึ่งช็อต
        playTone(ctx, { freq: 1480, endFreq: 1120, type: 'triangle', start: 0, duration: 0.1, gain: 0.11 });
        playTone(ctx, { freq: 220, endFreq: 110, type: 'sawtooth', start: 0.04, duration: 0.34, gain: 0.1, vibratoHz: 32, vibratoDepth: 28 });
        playNoise(ctx, { filterType: 'bandpass', freq: 2600, q: 2.2, start: 0.04, duration: 0.24, gain: 0.14 });
        break;
      }

      case 'wrath_of_lightning': {
        // โทสะของสายฟ้า: ฟ้าผ่าเปรี้ยงดิ่งจากฟ้าฉับพลัน
        playNoise(ctx, { filterType: 'highpass', freq: 1600, endFreq: 260, q: 0.9, start: 0, duration: 0.34, gain: 0.23 });
        playTone(ctx, { freq: 165, endFreq: 38, type: 'sawtooth', start: 0, duration: 0.42, gain: 0.18 });
        playTone(ctx, { freq: 1180, endFreq: 220, type: 'square', start: 0, duration: 0.11, gain: 0.08 });
        break;
      }

      case 'cataclysmic_horizon': {
        // อัสนีบาตทลายนภา ★: ฟ้าร้องคำรามยาว + ฟ้าผ่ากระหน่ำ 4 ระลอก
        playTone(ctx, { freq: 115, endFreq: 34, type: 'sawtooth', start: 0, duration: 0.78, gain: 0.2 });
        [0, 0.12, 0.24, 0.38].forEach((t, i) => {
          playNoise(ctx, { filterType: 'highpass', freq: 1800 + i * 220, endFreq: 300, q: 1, start: t, duration: 0.2, gain: 0.19 });
          playTone(ctx, { freq: 920 - i * 110, endFreq: 180, type: 'square', start: t, duration: 0.09, gain: 0.065 });
        });
        break;
      }

      // ==================== มอนสเตอร์ ====================
      case 'monster_strike': {
        // กรงเล็บจู่โจม: คำรามต่ำ + กรงเล็บข่วนหนัก
        playTone(ctx, { freq: 145, endFreq: 68, type: 'sawtooth', start: 0, duration: 0.24, gain: 0.14 });
        playNoise(ctx, { filterType: 'bandpass', freq: 1500, endFreq: 380, q: 1.4, start: 0.04, duration: 0.18, gain: 0.18 });
        break;
      }

      // ==================== เสียงระบบทั่วไป ====================
      case 'dice': {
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
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          playTone(ctx, { freq: f, type: 'triangle', start: i * 0.07, duration: 0.42, gain: 0.13 });
        });
        break;
      }

      case 'nat1': {
        playTone(ctx, { freq: 210, endFreq: 92, type: 'sawtooth', start: 0, duration: 0.36, gain: 0.11 });
        playTone(ctx, { freq: 155, endFreq: 70, type: 'triangle', start: 0.08, duration: 0.34, gain: 0.11 });
        break;
      }

      case 'miss': {
        playNoise(ctx, { filterType: 'bandpass', freq: 1100, endFreq: 350, q: 2, start: 0, duration: 0.15, gain: 0.11 });
        break;
      }

      case 'turn': {
        playTone(ctx, { freq: 659.25, type: 'sine', start: 0, duration: 0.24, gain: 0.11 });
        playTone(ctx, { freq: 987.77, type: 'triangle', start: 0.11, duration: 0.34, gain: 0.11 });
        break;
      }

      case 'reaction': {
        playTone(ctx, { freq: 783.99, type: 'triangle', start: 0, duration: 0.12, gain: 0.11 });
        playTone(ctx, { freq: 1046.5, type: 'triangle', start: 0.13, duration: 0.18, gain: 0.12 });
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
        playTone(ctx, { freq: 480, endFreq: 760, type: 'triangle', start: 0, duration: 0.22, gain: 0.11 });
        playTone(ctx, { freq: 720, endFreq: 1080, type: 'sine', start: 0.04, duration: 0.24, gain: 0.08 });
        break;
      }
    }
  } catch {
    // ข้ามกรณี AudioContext ยังไม่พร้อม
  }
}