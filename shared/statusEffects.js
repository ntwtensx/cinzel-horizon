export const STATUS_EFFECTS = {
  valor_avs: {
    id: 'valor_avs',
    name: 'ลำนำผู้กล้า (AVS)',
    icon: '✨',
    color: '#F2C679',
    kind: 'buff',
    grantAvs: true,
    desc: 'การโจมตีได้รับ Advantage (ทอย 2 ลูกเลือกค่าสูง)',
  },
  mesmerized: {
    id: 'mesmerized',
    name: 'ต้องมนต์สับสน',
    icon: '🌀',
    color: '#C084FC',
    kind: 'debuff',
    lockAction: true,
    breakOnDamage: true,
    desc: 'ไม่สามารถโจมตีหรือใช้สกิลได้ หากโดนตีจะตื่นทันที',
  },
  ensnared: {
    id: 'ensnared',
    name: 'เถาวัลย์พันธนาการ',
    icon: '🌿',
    color: '#4ADE80',
    kind: 'debuff',
    lockMove: true,
    escapeStat: 'STR',
    desc: 'ถูกรากไม้รัดขยับไม่ได้ สลัดหลุดได้ด้วย 1D20+STR',
  },
  shackled: {
    id: 'shackled',
    name: 'อัสนีจองจำ',
    icon: '⛓️',
    color: '#FACC15',
    kind: 'debuff',
    lockMove: true,
    dotDice: '1d4',
    escapeStat: 'CON',
    desc: 'ถูกตรึงขยับไม่ได้และโดนช็อต 1D4 ทุกต้นเทิร์น สลัดหลุดด้วย 1D20+CON',
  },
  conductive: {
    id: 'conductive',
    name: 'นำไฟฟ้า',
    icon: '⚡',
    color: '#38BDF8',
    kind: 'debuff',
    desc: 'เสริมความรุนแรงและคอมโบให้สกิลสายฟ้าทุกชนิด',
  },
  stealth: {
    id: 'stealth',
    name: 'เร้นเงา',
    icon: '🌑',
    color: '#A855F7',
    kind: 'buff',
    desc: 'หายตัวในม่านเงา พร้อมโจมตีประสานตามเพื่อน',
  },
  stunned: {
    id: 'stunned',
    name: 'มึนงง',
    icon: '💫',
    color: '#FB7185',
    kind: 'debuff',
    lockMove: true,
    lockAction: true,
    desc: 'เสียจังหวะ ไม่สามารถขยับหรือโจมตีได้ชั่วคราว',
  },
  channeling: {
    id: 'channeling',
    name: 'บรรเลงต่อเนื่อง',
    icon: '🎵',
    color: '#F2C679',
    kind: 'buff',
    desc: 'กำลังสร้างเสียงเพลงต่อเนื่อง หากหยุดหรือเสียสมาธิออร่าจะยกเลิก',
  },
};

export function getStatusMeta(statusId) {
  return (
    STATUS_EFFECTS[statusId] || {
      id: statusId,
      name: statusId,
      icon: '✦',
      color: '#A5A8BC',
      kind: 'debuff',
      desc: '',
    }
  );
}