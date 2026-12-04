import crypto from 'node:crypto';

const VALID_STATS = new Set(['STR', 'DEX', 'CON', 'INT', 'WIS', 'CHA']);
const MAX_FORMULA_TERMS = 12;
const MAX_TOTAL_DICE = 30;

function rollDie(sides) {
  const safeSides = Math.max(2, Math.min(100, Number(sides) || 20));
  return crypto.randomInt(1, safeSides + 1);
}

// ทอย 1D20 พร้อมโหมด normal | avs (Advantage) | dis (Disadvantage)
export function rollD20({ mod = 0, mode = 'normal', statKey = '' } = {}) {
  const safeMod = Number(mod) || 0;
  const safeMode = mode === 'avs' || mode === 'dis' ? mode : 'normal';
  const r1 = rollDie(20);
  const r2 = safeMode === 'avs' || safeMode === 'dis' ? rollDie(20) : null;

  let chosen = r1;
  if (safeMode === 'avs' && r2 !== null) chosen = Math.max(r1, r2);
  if (safeMode === 'dis' && r2 !== null) chosen = Math.min(r1, r2);

  const total = chosen + safeMod;
  const modText = safeMod === 0 ? '' : safeMod > 0 ? `+${safeMod}` : `${safeMod}`;
  const rawList = r2 !== null ? `[${r1}, ${r2}]→${chosen}` : `[${chosen}]`;

  return {
    formula: `1d20${modText}`,
    mode: safeMode,
    sides: 20,
    rolls: r2 !== null ? [r1, r2] : [r1],
    chosen,
    mod: safeMod,
    statKey: VALID_STATS.has(String(statKey).toUpperCase())
      ? String(statKey).toUpperCase()
      : '',
    total,
    isNat20: chosen === 20,
    isNat1: chosen === 1,
    breakdown: `${rawList}${modText} = ${total}`,
  };
}

// ทอยสูตรเต๋าอิสระ เช่น "1d8", "2d12+INT", "1d20+DEX+2", "1d6+CHA-1" (รองรับ AVS/DIS และ Nat20/Nat1 แม้มีหลายพจน์)
export function rollFormula(formulaInput, statModifiers = {}, mode = 'normal') {
  const raw = String(formulaInput || '1d20').replace(/\s+/g, '').slice(0, 64);
  const safeMode = mode === 'avs' || mode === 'dis' ? mode : 'normal';

  const simpleD20Match = raw.match(/^1d20(?:([+-])(\d+|[A-Z]{3}))?$/i);
  if (simpleD20Match) {
    let mod = 0;
    let statKey = '';
    if (simpleD20Match[1] && simpleD20Match[2]) {
      const sign = simpleD20Match[1] === '-' ? -1 : 1;
      const valStr = simpleD20Match[2].toUpperCase();
      if (VALID_STATS.has(valStr)) {
        statKey = valStr;
        mod = sign * (Number(statModifiers[valStr]) || 0);
      } else {
        mod = sign * (Number(valStr) || 0);
      }
    }
    return rollD20({ mod, mode: safeMode, statKey });
  }

  const tokens = (raw.match(/[+-]?[^+-]+/g) || ['1d20']).slice(0, MAX_FORMULA_TERMS);
  const diceTermCount = tokens.filter((t) => /^\d*d\d+$/i.test(t.replace(/^[+-]/, ''))).length;

  let total = 0;
  let totalMod = 0;
  let diceBudgetLeft = MAX_TOTAL_DICE;
  let firstSides = 20;
  let detectedStatKey = '';
  const allRolls = [];
  const parts = [];
  let singleChosen = null;
  let isNat20 = false;
  let isNat1 = false;

  for (const token of tokens) {
    const sign = token.startsWith('-') ? -1 : 1;
    const clean = token.replace(/^[+-]/, '');

    const diceMatch = clean.match(/^(\d*)d(\d+)$/i);
    if (diceMatch) {
      if (diceBudgetLeft <= 0) continue;
      const requested = Math.max(1, Number(diceMatch[1]) || 1);
      const count = Math.min(requested, 20, diceBudgetLeft);
      diceBudgetLeft -= count;

      const sides = Math.max(2, Math.min(100, Number(diceMatch[2]) || 6));
      if (allRolls.length === 0) firstSides = sides;

      const isSingleD20Term = diceTermCount === 1 && count === 1 && sides === 20;
      const prefix = parts.length === 0 ? (sign < 0 ? '-' : '') : sign < 0 ? ' - ' : ' + ';

      if (isSingleD20Term) {
        const r1 = rollDie(20);
        const r2 = safeMode === 'avs' || safeMode === 'dis' ? rollDie(20) : null;
        let chosen = r1;
        if (safeMode === 'avs' && r2 !== null) chosen = Math.max(r1, r2);
        if (safeMode === 'dis' && r2 !== null) chosen = Math.min(r1, r2);

        if (r2 !== null) {
          allRolls.push(r1, r2);
          parts.push(`${prefix}[${r1}, ${r2}]→${chosen}`);
        } else {
          allRolls.push(r1);
          parts.push(`${prefix}[${r1}]`);
        }

        singleChosen = chosen;
        total += sign * chosen;
        isNat20 = chosen === 20;
        isNat1 = chosen === 1;
      } else {
        const rolls = Array.from({ length: count }, () => rollDie(sides));
        allRolls.push(...rolls);
        const subSum = rolls.reduce((a, b) => a + b, 0);
        total += sign * subSum;
        if (diceTermCount === 1 && count === 1) {
          singleChosen = rolls[0];
        }
        parts.push(`${prefix}[${rolls.join(',')}]`);
      }
    } else {
      const upper = clean.toUpperCase();
      if (VALID_STATS.has(upper) && !detectedStatKey) {
        detectedStatKey = upper;
      }
      const numeric =
        statModifiers[upper] !== undefined ? Number(statModifiers[upper]) : Number(clean) || 0;
      const signedVal = sign * numeric;
      total += signedVal;
      totalMod += signedVal;

      if (signedVal !== 0 || parts.length === 0) {
        const absVal = Math.abs(signedVal);
        const prefix = parts.length === 0 ? (signedVal < 0 ? '-' : '') : signedVal < 0 ? ' - ' : ' + ';
        parts.push(`${prefix}${absVal}`);
      }
    }
  }

  return {
    formula: raw,
    mode: safeMode,
    sides: firstSides,
    rolls: allRolls,
    chosen: singleChosen !== null ? singleChosen : allRolls.length === 1 ? allRolls[0] : null,
    mod: totalMod,
    statKey: detectedStatKey,
    total,
    isNat20,
    isNat1,
    breakdown: `${parts.join('')} = ${total}`,
  };
}