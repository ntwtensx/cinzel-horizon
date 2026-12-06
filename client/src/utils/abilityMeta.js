// คำอธิบายสั้นกระชับสำหรับแสดงทันทีเมื่อกดเลือกสกิลบน Action Bar
export const ABILITY_SHORT_SUMMARIES = {
  // เดเมียน (Demian Maestro)
  vicious_chord: 'ดีดสายพิณส่งคลื่นเสียงเชือดเฉือนศัตรูเดี่ยวระยะ 6 ft และเก็บเกจ Burst +15%',
  symphony_of_healing: 'บรรเลงเพลงรักษาฟื้นฟู HP 1D8 ให้พันธมิตรทุกคนรอบตัว 5×5 (2 ft)',
  ballad_of_valor: 'ปลุกใจพันธมิตรรอบตัว 5×5 (2 ft) ให้ทอยได้เปรียบ AVS นาน 1 เทิร์น (บรรเลงต่อเนื่อง)',
  melody_of_mesmerism: 'สะกดจิตศัตรูรอบตัว 5×5 (2 ft) ให้สับสน ห้ามออกแอ็กชัน (ตื่นเมื่อโดนตี · บรรเลงต่อเนื่อง)',
  epic_tale_of_resilience: 'กางโล่เสียงกังวานรอบตัว 5×5 (2 ft) ลดดาเมจ 1D8 นาน 1 เทิร์น (ใช้เป็น Reaction ได้)',
  grand_finale: 'ฮีลเพื่อน 1D8+CHA + มอบ AVS 1 เทิร์น พร้อมคลื่นเสียงผลักศัตรูรอบตัว 7×7 (3 ft) ถอย 1 ft',

  // นาเดีย (Nadia Flosarest)
  thorn_whip: 'ฟาดแส้หนามทำดาเมจศัตรูระยะ 3 ft พร้อมดึงเข้าหาตัว 1 ft และเก็บเกจ Burst +15%',
  natures_wrath: 'ยิงลำแสงเวทมรกตพุ่งทะลวงเป้าหมายเดี่ยวระยะไกล 6 ft ทำดาเมจสูง 1D12+CHA',
  vine_ensnarement: 'เสกรากไม้รัดกลุ่มศัตรูในพื้นที่ 3×3 (ล็อกขาห้ามเดินจนถึงเทิร์นหน้า)',
  sylvan_shield: 'กางโล่พฤกษารอบตัว 3×3 อัตโนมัติ ลดดาเมจ 1D8 จนถึงเทิร์นหน้า (รับดาเมจแล้วโล่แตก)',
  blossom_of_benevolence: 'ปลุกบุปผารอบตัว 5×5 (2 ft) บานสะพรั่ง ฟื้นฟู HP 1D8 ให้พันธมิตรในวง',
  wrath_of_the_ancient_tree: 'เปิดอาณาเขตมหาพฤกษา 5×5 ค้าง 3 เทิร์น ฮีลเพื่อน 1D6 และตรึงขาทุกศัตรูในวง',

  // เมเปิ้ล (Maple Nightshade)
  razor_dash: 'พุ่งเข้าช่องประชิดศัตรูในระยะ 4 ft แล้วฟันคมมีด 1D8+DEX พร้อมเก็บเกจ Burst +15%',
  vanish_strike: 'ลอบฟันระยะ 5 ft ทำดาเมจ 1D20+DEX และเร้นเงาเมื่อโดน (อยู่ในเงาหรือตีประสานได้ AVS +1D6 · พลาดโดนสวน 1D4)',
  shadow_evasion: 'ทอย 1D20+DEX ดวลแต้มโจมตีประชิด ลบล้างดาเมจเป็น 0 พร้อมดีดตัวถอยหลัง 1 ft',
  blink_step: 'วาร์ปพริบตาไปยังช่องพื้นว่างในระยะ 4 ft แล้วเข้าสู่สถานะเร้นเงา 1 รอบทันที',
  phantom_eclipse: 'กางจันทรุปราคา 5×5 รอบตัว ฟันศัตรูทุกตัว 2D8+DEX พร้อมพรางตัวเข้าเงา',

  // เอลรันโด (Elrando Tempertia)
  luminous_bolt: 'ยิงกระสุนสายฟ้าระยะ 6 ft ทำดาเมจ 1D10+INT แปะสถานะนำไฟฟ้าและเก็บเกจ Burst +12%',
  forked_lightning: 'ปาหอกสายฟ้าชิ่งต่อเป็นทอดๆ สูงสุด 3 ตัว (เป้าแรกติดนำไฟฟ้าได้ AVS + ชิ่งเพิ่ม +1 ตัว)',
  lightning_shackles: 'สร้างกรงสายฟ้าตรึงขาเป้าหมายระยะ 5 ft ช็อต 1D4 ต้นเทิร์น และแปะนำไฟฟ้า',
  wrath_of_lightning: 'เรียกฟ้าผ่าสวนกลับระยะ 6 ft การันตีโดน 1D12+INT (ระเบิดนำไฟฟ้าเพิ่ม +1D6 และสตั๊น 1 เทิร์น)',
  cataclysmic_horizon: 'เรียกเมฆพายุสีกรมท่า-ฟ้าและอัสนีบาตสีทอง 10×10 รอบตัว (ขยับตามผู้ร่าย) ค้าง 2 เทิร์น ผ่าดาเมจ 2D12+INT และติดนำไฟฟ้าต่อเนื่อง',

  // เอลิเซีย (Elysia Almastella)
  starfall_bolts: 'เรียกกระสุนดาวตกโปรยถล่มพื้นที่ 3×3 ระยะ 5 ft ทำดาเมจ 1D8+INT และเก็บเกจ Burst +15%',
  celestial_aegis_dome: 'กางโดมโล่ดารา 5×5 รอบตัว ทอย 1D20+INT เป็นค่า AC โดม กันดาเมจให้ทุกคนจนกว่าจะแตก',
  supernova_detonation: 'จุดระเบิดดาราอัดแน่นพื้นที่ 5×5 ระยะ 6 ft ทำดาเมจ 2D8 แก่ศัตรูทุกตัวในวง',
  starlight_mend: 'ใช้ Reaction โปรยละอองดาวเยียวยาเป้าหมายเดี่ยวระยะ 5 ft ทันที 1D4 HP',
  astral_stasis: 'ใช้ Reaction หยุดการกระทำของศัตรูในระยะ 6 ft ทันที เป้าหมายหยุดนิ่งและข้ามเทิร์น',
  astral_dragons_breath: 'ปลดปล่อยลำแสงมังกรดารากว้าง 3 ช่องยาวสุดขอบแมพ ทำดาเมจ 2D12+INT (ต้าน CON ลดครึ่ง)',

  // มอนสเตอร์
  monster_strike: 'กรงเล็บจู่โจมเป้าหมายเดี่ยวในระยะ 2 ft',
  monster_blast: 'กางตราผนึกอสูรยิงพลังทมิฬใส่เป้าหมายเดี่ยวระยะ 5 ft',
};

// คู่มือกติกาการต่อสู้สำหรับปุ่ม "? กติกา"
export const COMBAT_GLOSSARY = [
  {
    id: 'action',
    iconKey: 'action',
    title: 'Action (แอ็กชันหลัก · 1/เทิร์น)',
    color: '#FACC15',
    summary: 'ใช้ได้เฉพาะเมื่อถึงเทิร์นของตัวเองเท่านั้น ได้ 1 ครั้งต่อเทิร์น (รีเซ็ตทุกต้นเทิร์น)',
    details:
      'ใช้สำหรับโจมตีปกติ (Basic), ร่ายสกิล (Skill), ปล่อยท่าไม้ตาย (Burst) หรือทอยสลัดสถานะที่ถูกตรึง หากทอยออก Nat 1 (Fumble) วงเวทจะแตกฟ่อและสกิลล้มเหลวไม่มีผล',
  },
  {
    id: 'reaction',
    iconKey: 'reaction',
    title: 'Reaction (แทรกจังหวะก่อนโดนตี · 1/รอบ)',
    color: '#FB923C',
    summary: 'เมื่อศัตรูเงื้อมือโจมตี ระบบจะพักรอ 9.5 วิ ให้กด Reaction แทรกก่อนหักเลือดจริง',
    details:
      'ใช้กางโล่รับดาเมจให้ทันฮิตนั้น, หลบถอยลบล้างดาเมจเป็น 0 (Shadow Evasion), หยุดการโจมตีและตัดจบเทิร์นศัตรูทันที (Astral Stasis), วาร์ปหลบพ้นระยะ หรือฮีลเพื่อนก่อนล้มลง ใช้ได้ 1 ครั้งต่อรอบ (รีเซ็ตเมื่อถึงเทิร์นหน้า)',
  },
  {
    id: 'movement',
    iconKey: 'mobility',
    title: 'Movement (ระยะเดินอ้อมสิ่งกีดขวาง · 1 ช่อง = 1 ft)',
    color: '#6EE7B7',
    summary: 'คำนวณเส้นทางจริงแบบอ้อมกำแพง ประตูปิด และศัตรู (ห้ามเดินทะลุหรือหยุดทับกัน)',
    details:
      'กติกา Cinzel Horizon นับ 1 ช่องกริด = 1 ft (รอบตัว 8 ทิศ 3×3 = รัศมี 1 ft) แบ่งเดินก่อน-หลังโจมตีได้ หากติดเถาวัลย์รัดหรืออัสนีจองจำจะถูกล็อกขาและไม่สามารถใช้ท่าพุ่งเข้าประชิดได้จนกว่าจะสลัดหลุด',
  },
  {
    id: 'energy',
    iconKey: 'energy',
    title: 'แถบพลังงานประจำอาชีพ (Energy)',
    color: '#38BDF8',
    summary: 'ทรัพยากรสำหรับร่ายสกิลระดับ Ⅰ–Ⅲ และท่า Reaction บางท่า',
    details:
      'แสดงเป็นช่องบาร์ตามพลังงานสูงสุดของตัวละคร ท่า Basic ใช้ฟรีไม่เสียพลังงาน ฟื้นฟู +1 ช่องเมื่อวนมาถึงเทิร์นตัวเอง และฟื้นฟูเต็มเมื่อ GM กดตั้งแคมป์พักผ่อน (Short / Long Rest)',
  },
  {
    id: 'burst',
    iconKey: 'burst',
    title: 'เกจท่าไม้ตาย Burst (0–100%)',
    color: '#E879F9',
    summary: 'สะสมเกจให้เต็ม 100% เพื่อปลดล็อกท่าไม้ตายประจำตัวระดับ ★',
    details:
      'เกจเพิ่มขึ้นจากท่าโจมตีพื้นฐานที่ระบุโบนัสเกจ (Basic), ทอยติด Critical Nat 20 (+20%) หรือเมื่อโดนศัตรูทำดาเมจ (+10%) เมื่อกดปล่อยจะใช้เกจทั้งหมด 100% และใช้ 1 Action',
  },
  {
    id: 'avs_dis',
    iconKey: 'buff',
    title: 'โหมดทอย ปกติ / AVS / DIS',
    color: '#A78BFA',
    summary: 'AVS ทอย 2 ลูกเลือกค่าสูง · DIS เลือกค่าต่ำ · หากมีทั้งคู่พร้อมกันจะหักล้างเป็นทอยปกติ',
    details:
      'บัฟและคอมโบสกิล (เช่น ลำนำผู้กล้าของเดเมียน, เร้นเงาของเมเปิ้ล หรือยิงเป้าติดนำไฟฟ้า) จะเปิดโหมด AVS ให้อัตโนมัติ ส่วนการตีใส่เป้าหมายที่เร้นเงาจะติด DIS และหากมีทั้ง AVS กับ DIS จะหักล้างกันเหลือทอยปกติ',
  },
  {
    id: 'escape',
    iconKey: 'control',
    title: 'การทอยสลัดสถานะ, โดมโล่ & พื้นอาณาเขต',
    color: '#F4DDA7',
    summary: 'สลัดสถานะตรึงด้วย 1 Action · พื้นอาณาเขตและโดมโล่ส่งผลอัตโนมัติบนกระดาน',
    details:
      'พื้นอาณาเขตจากท่า Burst จะค้างบนกระดานตามจำนวนเทิร์น ส่วนโดมโล่กาลพิทักษ์ (Aegis Dome) จะปกป้องทุกคนข้างในจนกว่าศัตรูจะทอยทะลุค่า AC โดมแตก (และรับดาเมจครั้งนั้นแทน 100%)',
  },
];

export function getAbilityShortSummary(ability) {
  if (!ability) return '';
  if (ABILITY_SHORT_SUMMARIES[ability.id]) {
    return ABILITY_SHORT_SUMMARIES[ability.id];
  }
  const raw = String(ability.desc || '').trim();
  return raw.length > 78 ? `${raw.slice(0, 75)}...` : raw;
}

// จำแนกบทบาทสกิลเพื่อแสดงไอคอนและสีป้ายให้เข้าใจทันที
export function getAbilityRoleMeta(ability) {
  const id = ability?.id || '';
  const eff = ability?.roll?.effectType || '';
  const cat = ability?.category || '';
  const shape = ability?.targeting?.shape || '';

  if (cat === 'burst') {
    return { key: 'burst', label: 'ท่าไม้ตาย Burst', color: ability?.vfxColor || '#FACC15' };
  }
  if (eff === 'shield' || eff === 'aegis_dome') {
    return {
      key: 'shield',
      label: eff === 'aegis_dome' ? 'โดมพิทักษ์ (AC)' : 'เกราะป้องกัน',
      color: ability?.vfxColor || '#6EE7B7',
    };
  }
  if (eff === 'heal' || eff === 'heal_and_push') {
    return { key: 'heal', label: 'ฟื้นฟูพลังชีวิต', color: '#34D399' };
  }
  if (
    shape === 'tile' ||
    eff === 'negate' ||
    ability?.flags?.movement === 'teleport' ||
    id === 'blink_step' ||
    id === 'shadow_evasion'
  ) {
    return { key: 'mobility', label: 'วาร์ป / หลบหลีก', color: '#90C4DA' };
  }
  if (eff === 'buff' || ability?.flags?.grantAvs) {
    return { key: 'buff', label: 'บัฟเสริมพลัง', color: '#ECC35A' };
  }
  if (eff === 'debuff' || (!eff && ability?.statusApplied)) {
    return { key: 'control', label: 'ควบคุม / ดีบัฟ', color: ability?.vfxColor || '#C084FC' };
  }
  if (ability?.flags?.movement === 'dash_to_target') {
    return { key: 'attack', label: 'พุ่งโจมตี', color: ability?.vfxColor || '#38BDF8' };
  }
  return { key: 'attack', label: 'โจมตี', color: ability?.vfxColor || '#FB7185' };
}

export function getAbilityActionType(ability) {
  const isReaction = ability?.category === 'reaction';
  if (isReaction) {
    return {
      isReaction: true,
      slot: 'Reaction',
      labelTh: 'Reaction (แทรกนอกเทิร์นได้)',
      color: '#FB923C',
      bg: 'rgba(251, 146, 60, 0.16)',
      border: 'rgba(251, 146, 60, 0.55)',
    };
  }
  return {
    isReaction: false,
    slot: 'Action',
    labelTh: 'Action (ใช้ในเทิร์นตัวเอง)',
    color: '#FACC15',
    bg: 'rgba(250, 204, 21, 0.14)',
    border: 'rgba(250, 204, 21, 0.45)',
  };
}

export function formatAbilityCost(ability, token = null) {
  const cost = ability?.cost || { type: 'free', amount: 0 };
  const currentEnergy = Number(token?.energy ?? 0);
  const currentBurst = Number(token?.burstGauge ?? 0);

  if (cost.type === 'energy') {
    return {
      type: 'energy',
      amount: cost.amount,
      shortText: `⚡${cost.amount}`,
      detailText: `ใช้พลังงาน ${cost.amount} ช่อง`,
      insufficient: token ? currentEnergy < cost.amount : false,
      afterEnergy: Math.max(0, currentEnergy - cost.amount),
    };
  }
  if (cost.type === 'burst') {
    return {
      type: 'burst',
      amount: cost.amount,
      shortText: `${currentBurst}%`,
      detailText: `ใช้เกจ Burst เต็ม ${cost.amount}%`,
      insufficient: token ? currentBurst < cost.amount : false,
      afterEnergy: currentEnergy,
    };
  }
  if (cost.type === 'per_combat' || cost.type === 'short_rest') {
    const left = token?.usesRemaining?.[ability.id] ?? cost.amount;
    const cycleLabel = cost.type === 'per_combat' ? 'ต่อการต่อสู้' : 'ต่อการพักสั้น';
    return {
      type: cost.type,
      amount: cost.amount,
      remainingUses: left,
      maxUses: cost.amount,
      shortText: `${left}/${cost.amount}`,
      detailText: `โควต้า ${left}/${cost.amount} ครั้ง (${cycleLabel})`,
      insufficient: token ? left <= 0 : false,
      afterEnergy: currentEnergy,
    };
  }
  return {
    type: 'free',
    amount: 0,
    shortText: 'ฟรี',
    detailText: 'ไม่เสียพลังงาน (ฟรี)',
    insufficient: false,
    afterEnergy: currentEnergy,
  };
}

export function formatAbilityRange(ability) {
  const spec = ability?.targeting || { shape: 'single' };
  const shape = spec.shape || 'single';
  const rangeFt = spec.rangeFt ?? 0;
  const radiusFt = spec.radiusFt ?? 1;
  const dim = radiusFt * 2 + 1;

  if (shape === 'tile') {
    return `วาร์ปลงช่องว่าง · ระยะ ${rangeFt} ft`;
  }
  if (shape === 'self') {
    return 'ส่งผลกับตัวเองทันที';
  }
  if (shape === 'self_aura') {
    return `ออร่ารอบตัว ${dim}×${dim} (รัศมี ${radiusFt} ft)`;
  }
  if (shape === 'line') {
    return `แนวเส้นตรงกว้าง ${spec.widthFt ?? 3} ช่อง × สุดขอบแมพ`;
  }
  if (shape === 'circle') {
    return `ระยะร่าย ${rangeFt} ft · พื้นที่ ${dim}×${dim} (รัศมี ${radiusFt} ft)`;
  }
  if (shape === 'chain') {
    return `เป้าหมายเดี่ยวระยะ ${rangeFt} ft · ชิ่งต่อเป็นทอดๆ รัศมี ${spec.chainRadiusFt ?? 2} ft (สูงสุด ${spec.maxTargets ?? 3} เป้า)`;
  }
  return `เป้าหมายเดี่ยว · ระยะ ${rangeFt} ft`;
}

export function formatAbilityRoll(ability) {
  const roll = ability?.roll || {};
  const flags = ability?.flags || {};
  const parts = [];

  if (roll.effectType === 'aegis_dome') {
    parts.push(`ทอย 1D20 + ${roll.casterStat || 'INT'} เป็นค่า AC ของโดมโล่`);
    return parts.join(' · ');
  }

  if (flags.autoSuccess || flags.autoHit) {
    parts.push('ทำงานทันที (Auto)');
  } else if (roll.casterStat) {
    parts.push(`ทอยแม่นยำ 1D20 + ${roll.casterStat}`);
  }

  if (roll.contestedStat) {
    parts.push(
      roll.contestedStat === 'ATTACK'
        ? 'ดวลสู้แต้มโจมตีศัตรู'
        : flags.halfOnSave
          ? `ศัตรูต้านด้วย ${roll.contestedStat} (รอดโดนครึ่ง)`
          : `ศัตรูต้านด้วย ${roll.contestedStat}`
    );
  }

  if (roll.effectDice) {
    const typeMap = {
      damage: 'ดาเมจ',
      heal: 'ฟื้นฟู HP',
      heal_and_push: 'ฟื้นฟู HP',
      shield: 'ค่าโล่',
      domain: 'ดาเมจอาณาเขต',
    };
    const label = typeMap[roll.effectType] || 'ผลลัพธ์';
    parts.push(`${label} ${String(roll.effectDice).toUpperCase()}`);
  }

  if (roll.escapeStat) {
    parts.push(`สลัดหลุดด้วย 1D20 + ${roll.escapeStat}`);
  }

  return parts.join(' · ') || 'ไม่มีการทอยเต๋า';
}

export function getAbilitySpecialNotes(ability) {
  const flags = ability?.flags || {};
  const notes = [];

  if (flags.movement === 'dash_to_target') notes.push('พุ่งเข้าช่องประชิดเป้าหมายอัตโนมัติ (ต้องไม่ถูกล็อกขา)');
  if (flags.movement === 'teleport') notes.push('วาร์ปข้ามสิ่งกีดขวางไปยังช่องว่าง');
  if (flags.pullFt) notes.push(`ดึงเป้าหมายเข้าหาตัว ${flags.pullFt} ft`);
  if (flags.pushFt) notes.push(`ผลักศัตรูรอบตัวถอยออก ${flags.pushFt} ft`);
  if (flags.selfDisplaceFt < 0) notes.push(`ดีดตัวถอยหลัง ${Math.abs(flags.selfDisplaceFt)} ft`);
  if (flags.grantAvs) notes.push('มอบสถานะได้เปรียบ AVS ให้พันธมิตร');
  if (flags.channeling) notes.push('บรรเลงต่อเนื่อง (หยุดเมื่อโดนดาเมจ ติดสถานะ หรือใช้ท่าอื่น และยกเลิกผลที่ผูกไว้)');
  if (flags.stealth || flags.stealthAfterCast) notes.push('เข้าสู่สถานะเร้นเงา 1 รอบ (ตีครั้งถัดไปได้ AVS +1D6 · ศัตรูตีใส่ติด DIS)');
  if (flags.stealthOnHit) notes.push('โจมตีโดนเข้าสถานะเร้นเงา (หากตีจากเงาจะเผยตัวพร้อมโบนัส)');
  if (flags.allyFollowUp) notes.push('ประสานงาน: หากเพื่อนเพิ่งตีเป้านี้ในรอบเดียวกัน ได้ AVS + โบนัส +1D6');
  if (flags.perceptionCounterRisk) notes.push(`ความเสี่ยง: หากโจมตีพลาด ศัตรูจับทางสวนกลับ ${String(flags.counterDice || '1d4').toUpperCase()}`);
  if (flags.applyConductive) notes.push('ติดสถานะนำไฟฟ้า (คอมโบสายฟ้า)');
  if (flags.synergyExtraTargets) notes.push(`เป้าหมายติดนำไฟฟ้า: ได้ AVS และชิ่งเพิ่ม +${flags.synergyExtraTargets} ตัว`);
  if (flags.detonateStatus === 'conductive') {
    notes.push(`ระเบิดนำไฟฟ้า: ดาเมจเพิ่ม +${String(flags.detonateBonusDice || '1d6').toUpperCase()}${flags.stunOnConductive ? ' & สตั๊น 1 เทิร์น' : ''}`);
  }
  if (flags.charges === 1 && flags.breakOnHit) notes.push('โล่รับดาเมจได้ 1 ครั้งแล้วแตก (หรือสลายเมื่อถึงเทิร์นหน้า)');
  if (flags.maxOneDome) notes.push('กางได้สูงสุด 1 โดม (อยู่ตลอดจนกว่าจะถูกตีทะลุ AC แตก)');
  if (ability?.roll?.effectType === 'aegis_dome') {
    notes.push('เมื่อถูกตีทะลุ AC โดมจะแตกแทน (คนข้างใน 0 ดาเมจ)');
  }
  if (flags.cancelTurn) notes.push('ยกเลิกการโจมตีทันที เป้าหมายหยุดนิ่งและถูกตัดจบเทิร์น');
  if (ability?.duration?.type === 'ground_zone') {
    notes.push(`วางพื้นอาณาเขตค้างบนกระดาน ${ability.duration.value} เทิร์น`);
  }
  if (ability?.burstGain) notes.push(`โจมตีโดนเก็บเกจ Burst +${ability.burstGain}%`);

  return notes;
}