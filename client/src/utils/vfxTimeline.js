export const BURST_STYLES = new Set([
  'grand_finale',
  'wrath_of_the_ancient_tree',
  'phantom_eclipse',
  'cataclysmic_horizon',
  'astral_dragons_breath',
]);

export const HEAVY_STYLES = new Set([
  'wrath_of_lightning',
  'forked_lightning',
  'lightning_shackles',
  'vanish_strike',
  'natures_wrath',
  'blossom_of_benevolence',
  'supernova_detonation',
  'celestial_aegis_dome',
  'astral_stasis',
  'monster_strike',
  'monster_blast',
  'monster_magic_beam',
  'monster_magic_blast3x3',
  'monster_magic_warp_blast3x3',
  'monster_magic_mega_beam',
  'monster_phys_double_hit',
  'monster_phys_dash_strike',
  'monster_phys_cleave2x2',
  'monster_magic_plague_chain',
  'monster_magic_blight_zone',
  'monster_magic_soul_siphon',
  'monster_phys_piercing_shot',
  'monster_phys_snaring_hook',
  'monster_phys_earthshaker',
  'monster_tact_dread_howl',
]);

const FAST_CHARGE_STYLES = new Set([
  'blink_step',
  'shadow_evasion',
  'razor_dash',
  'starlight_mend',
  'monster_magic_heal',
  'monster_phys_double_hit',
  'monster_phys_dash_strike',
  'monster_phys_cleave2x2',
  'monster_phys_piercing_shot',
  'monster_phys_snaring_hook',
  'monster_tact_abyssal_ward',
  'monster_tact_shadow_prowl',
]);

export function resolveRollOutcome(vfx) {
  const roll = vfx?.casterRoll;
  if (!roll || roll.auto) return 'auto';
  if (roll.outcome) return roll.outcome;
  if (roll.isNat20) return 'crit';
  if (roll.isNat1) return 'fumble';
  if (vfx?.missed) return 'failed';
  if ((vfx?.targets || []).length > 0) {
    const allMiss = vfx.targets.every((t) => t.kind === 'miss');
    return allMiss ? 'failed' : 'success';
  }
  return null;
}

function getImpactOffsetMs(style, outcome) {
  if (outcome === 'fumble' || (style === 'monster_magic_mega_beam' && outcome === 'failed')) return 80;

  switch (style) {
    case 'phantom_eclipse':
      return 1560;
    case 'wrath_of_the_ancient_tree':
      return 1500;
    case 'cataclysmic_horizon':
      return 1360;
    case 'astral_dragons_breath':
      return 1320;
    case 'grand_finale':
      return 1260;

    case 'starfall_bolts':
      return 520;
    case 'celestial_aegis_dome':
      return 480;
    case 'supernova_detonation':
      return 640;
    case 'starlight_mend':
      return 340;
    case 'astral_stasis':
      return 420;

    case 'luminous_bolt':
      return 980;
    case 'lightning_shackles':
      return 680;
    case 'forked_lightning':
      return 580;
    case 'wrath_of_lightning':
      return 280;

    case 'vanish_strike':
      return 800;
    case 'razor_dash':
      return 450;
    case 'blink_step':
      return 360;
    case 'shadow_evasion':
      return 260;

    case 'vicious_chord':
      return 620;
    case 'epic_tale_of_resilience':
      return 540;
    case 'ballad_of_valor':
      return 520;
    case 'melody_of_mesmerism':
      return 450;
    case 'symphony_of_healing':
      return 420;

    case 'thorn_whip':
      return 580;
    case 'vine_ensnarement':
      return 520;
    case 'natures_wrath':
      return 480;
    case 'sylvan_shield':
    case 'blossom_of_benevolence':
      return 420;

    // มอนสเตอร์ทั้งหมด (2 ท่าพื้นฐาน + 8 ท่าปรับแต่ง)
    case 'monster_blast':
      return 220;
    case 'monster_strike':
      return 60;
    case 'monster_magic_heal':
      return 280;
    case 'monster_magic_beam':
      return 150;
    case 'monster_magic_blast3x3':
      return 360;
    case 'monster_magic_warp_blast3x3':
      return 300;
    case 'monster_magic_mega_beam':
      return 420;
    case 'monster_phys_double_hit':
      return 260;
    case 'monster_phys_dash_strike':
      return 230;
    case 'monster_phys_cleave2x2':
      return 140;
    case 'monster_magic_plague_chain':
      return 240;
    case 'monster_magic_blight_zone':
      return 280;
    case 'monster_magic_soul_siphon':
      return 220;
    case 'monster_phys_piercing_shot':
      return 170;
    case 'monster_phys_snaring_hook':
      return 210;
    case 'monster_phys_earthshaker':
      return 160;
    case 'monster_tact_dread_howl':
      return 200;
    case 'monster_tact_abyssal_ward':
      return 220;
    case 'monster_tact_shadow_prowl':
      return 180;

    default:
      return 220;
  }
}

function getCleanupDurationMs(style, isBurst, isFumble, outcome) {
  if (isFumble || (style === 'monster_magic_mega_beam' && outcome === 'failed')) return 1450;
  if (style === 'wrath_of_the_ancient_tree') return 4200;
  if (style === 'astral_dragons_breath') return 3550;
  if (style === 'monster_magic_mega_beam') return 3100;
  if (isBurst) return 3350;
  return 2650;
}

export function getVfxTimeline(vfx) {
  const style =
    vfx?.style && vfx.style !== 'none'
      ? vfx.style
      : vfx?.abilityId || 'none';
  const hasSkillVfx = Boolean(style && style !== 'none');
  const isBurst = BURST_STYLES.has(style);
  const hasRoll = Boolean(vfx?.casterRoll && !vfx.casterRoll.auto);
  const outcome = resolveRollOutcome(vfx);
  const isFumble = outcome === 'fumble';

  const diceStartMs = 0;
  const diceSpinMs = 560;
  const diceLockMs = hasRoll ? diceSpinMs : 0;
  const diceHoldMs = hasRoll ? 460 : 0;
  const afterDiceMs = hasRoll ? diceSpinMs + diceHoldMs : 0;

  if (!hasSkillVfx) {
    return {
      style: 'none',
      hasSkillVfx: false,
      isBurst: false,
      hasRoll,
      outcome,
      diceStartMs,
      diceSpinMs,
      diceLockMs,
      cutInStartMs: 0,
      cutInDurationMs: 0,
      castStartMs: 0,
      castDurationMs: 0,
      launchMs: 0,
      impactMs: diceLockMs,
      floatTextMs: diceLockMs + 120,
      cleanupMs: 2400,
    };
  }

  const showCutIn = isBurst && !isFumble;
  const cutInStartMs = showCutIn ? afterDiceMs : 0;
  const cutInDurationMs = showCutIn ? 950 : 0;
  const cutInExitClearMs = showCutIn ? cutInStartMs + cutInDurationMs + 140 : afterDiceMs;

  const castStartMs = cutInExitClearMs;
  const castDurationMs = isFumble
    ? 460
    : isBurst
      ? 860
      : style === 'monster_strike'
        ? 420
        : FAST_CHARGE_STYLES.has(style)
          ? 480
          : 680;

  const launchMs = castStartMs + castDurationMs;
  const impactMs = launchMs + getImpactOffsetMs(style, outcome);
  const floatTextMs = impactMs + 90;
  const cleanupMs = launchMs + getCleanupDurationMs(style, isBurst, isFumble);

  return {
    style,
    hasSkillVfx: true,
    isBurst: showCutIn,
    hasRoll,
    outcome,
    diceStartMs,
    diceSpinMs,
    diceLockMs,
    cutInStartMs,
    cutInDurationMs,
    castStartMs,
    castDurationMs,
    launchMs,
    impactMs,
    floatTextMs,
    cleanupMs,
  };
}
