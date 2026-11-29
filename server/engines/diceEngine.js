import crypto from 'node:crypto';

function rollDie(sides) {
  const safeSides = Math.max(2, Math.min(100, Number(sides) || 20));
  return crypto.randomInt(1, safeSides + 1);
}

// ทอย 1D20 พร้อมโหมด normal | avs (Advantage) | dis (Disadvantage)
export function rollD20({ mod = 0, mode = 'normal' } = {}) {
  const safeMod = Number(mod) || 0;
  const r1 = rollDie(20);
  const r2 = mode === 'avs' || mode === 'dis' ? rollDie(20) : null;

  let chosen = r1;
  if (mode === 'avs' && r2 !== null) chosen = Math.max(r1, r2);
  if (mode === 'dis' && r2 !== null) chosen = Math.min(r1, r2);

  const total = chosen + safeMod;
  const modText = safeMod === 0 ? '' : safeMod > 0 ? `+${safeMod}` : `${safeMod}`;
  const rawList = r2 !== null ? `[${r1}, ${r2}]→${chosen}` : `[${chosen}]`;

  return {
    formula: `1d20${modText}`,
    mode,
    rolls: r2 !== null ? [r1, r2] : [r1],
    chosen,
    mod: safeMod,
    total,
    isNat20: chosen === 20,
    isNat1: chosen === 1,
    breakdown: `${rawList}${modText} = ${total}`,
  };
}

// ทอยสูตรเต๋าอิสระ เช่น "1d8", "2d12+INT", "1d20+5", "1d6+CHA-1"
export function rollFormula(formulaInput, statModifiers = {}, mode = 'normal') {
  const raw = String(formulaInput || '1d20').replace(/\s+/g, '');

  // กรณีเป็นสูตร 1d20 เดี่ยวและเลือก AVS / DIS ให้ใช้ระบบทอย 2 ลูก
  const simpleD20Match = raw.match(/^1d20([+-](?:\d+|[A-Z]{3}))?$/i);
  if (simpleD20Match && (mode === 'avs' || mode === 'dis')) {
    let mod = 0;
    if (simpleD20Match[1]) {
      const sign = simpleD20Match[1][0] === '-' ? -1 : 1;
      const valStr = simpleD20Match[1].slice(1).toUpperCase();
      mod = sign * (statModifiers[valStr] ?? (Number(valStr) || 0));
    }
    return rollD20({ mod, mode });
  }

  // แยกพจน์ด้วยเครื่องหมาย + / -
  const tokens = raw.match(/[+-]?[^+-]+/g) || ['1d20'];
  let total = 0;
  const parts = [];
  let isNat20 = false;
  let isNat1 = false;

  for (const token of tokens) {
    const sign = token.startsWith('-') ? -1 : 1;
    const clean = token.replace(/^[+-]/, '');

    const diceMatch = clean.match(/^(\d*)d(\d+)$/i);
    if (diceMatch) {
      const count = Math.max(1, Math.min(20, Number(diceMatch[1]) || 1));
      const sides = Math.max(2, Math.min(100, Number(diceMatch[2]) || 6));
      const rolls = Array.from({ length: count }, () => rollDie(sides));
      const subSum = rolls.reduce((a, b) => a + b, 0);
      total += sign * subSum;

      if (count === 1 && sides === 20 && tokens.length <= 2) {
        isNat20 = rolls[0] === 20;
        isNat1 = rolls[0] === 1;
      }

      const prefix = parts.length === 0 ? (sign < 0 ? '-' : '') : sign < 0 ? ' - ' : ' + ';
      parts.push(`${prefix}[${rolls.join(',')}]`);
    } else {
      const upper = clean.toUpperCase();
      const numeric =
        statModifiers[upper] !== undefined ? Number(statModifiers[upper]) : Number(clean) || 0;
      const signedVal = sign * numeric;
      total += signedVal;

      if (signedVal !== 0 || parts.length === 0) {
        const absVal = Math.abs(signedVal);
        const prefix = parts.length === 0 ? (signedVal < 0 ? '-' : '') : signedVal < 0 ? ' - ' : ' + ';
        parts.push(`${prefix}${absVal}`);
      }
    }
  }

  return {
    formula: raw,
    mode,
    total,
    isNat20,
    isNat1,
    breakdown: `${parts.join('')} = ${total}`,
  };
}