import {
  applyMasterGain,
  ensureAudioEngine,
  getSfxMuted,
  getSfxVolume,
  setSfxMuted,
  setSfxVolume,
  unlockAudio,
} from './sfx/sfxCore.js';
import { SFX_NADIA_HANDLERS } from './sfx/sfxNadia.js';
import { SFX_ELYSIA_HANDLERS } from './sfx/sfxElysia.js';
import { SFX_ELRANDO_HANDLERS } from './sfx/sfxElrando.js';
import { SFX_DEMIAN_HANDLERS } from './sfx/sfxDemian.js';
import { SFX_MAPLE_HANDLERS } from './sfx/sfxMaple.js';
import { SFX_MONSTER_HANDLERS } from './sfx/sfxMonster.js';
import { SFX_SYSTEM_HANDLERS } from './sfx/sfxSystem.js';

export {
  getSfxMuted,
  getSfxVolume,
  setSfxMuted,
  setSfxVolume,
  unlockAudio,
};

const SFX_REGISTRY = {
  ...SFX_NADIA_HANDLERS,
  ...SFX_ELYSIA_HANDLERS,
  ...SFX_ELRANDO_HANDLERS,
  ...SFX_DEMIAN_HANDLERS,
  ...SFX_MAPLE_HANDLERS,
  ...SFX_MONSTER_HANDLERS,
  ...SFX_SYSTEM_HANDLERS,
};

const SFX_ALIASES = {
  lightning: 'forked_lightning',
  heal: 'symphony_of_healing',
  shield: 'sylvan_shield',
  whip: 'thorn_whip',
  warp: 'blink_step',
  slash: 'razor_dash',
  burst: 'grand_finale',
};

export function playSfx(name) {
  if (getSfxMuted() || getSfxVolume() <= 0) return;
  try {
    const engine = ensureAudioEngine();
    if (!engine) return;
    applyMasterGain();

    const resolvedName = SFX_ALIASES[name] || name;
    const handler = SFX_REGISTRY[resolvedName] || SFX_SYSTEM_HANDLERS.magic;
    handler(engine);
  } catch {
    // ignore audio engine error
  }
}