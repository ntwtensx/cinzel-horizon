import express from 'express';
import { CHARACTER_LIST, getCharacterBlueprint } from '../../shared/characters/index.js';
import {
  computeCharacterStats,
  validateBaseStats,
  validateSkillSelection,
} from '../../shared/skillsAndStats.js';
import { CharacterState } from '../models/CharacterState.js';
import { hashPin, isValidPin, verifyGmPasscode, verifyPin } from '../utils/pinAuth.js';

const router = express.Router();

// รวมพิมพ์เขียวตัวละครเข้ากับข้อมูลใน DB โดยตัด pinHash ออกเสมอ
function buildCharacterPayload(blueprint, stateDoc) {
  const claimed = Boolean(stateDoc?.claimed);

  if (!claimed) {
    return {
      blueprint,
      claimed: false,
      state: null,
      computed: null,
    };
  }

  const computed = computeCharacterStats(
    blueprint,
    stateDoc.baseStats,
    stateDoc.chosenSkills || []
  );

  return {
    blueprint,
    claimed: true,
    state: {
      characterId: stateDoc.characterId,
      playerAlias: stateDoc.playerAlias || blueprint.nameTh,
      baseStats: stateDoc.baseStats,
      chosenSkills: stateDoc.chosenSkills || [],
      currentHp: stateDoc.currentHp,
      currentEnergy: stateDoc.currentEnergy,
      burstGauge: stateDoc.burstGauge ?? 0,
      claimedAt: stateDoc.claimedAt,
    },
    computed,
  };
}

// 1. ดึงรายชื่อตัวละครทั้งหมดสำหรับ Dropdown หน้าล็อกอิน
router.get('/', async (_req, res) => {
  try {
    const states = await CharacterState.find({}, { pinHash: 0 }).lean();
    const stateMap = new Map(states.map((s) => [s.characterId, s]));

    const roster = CHARACTER_LIST.map((char) => {
      const state = stateMap.get(char.id);
      return {
        id: char.id,
        name: char.name,
        nameTh: char.nameTh,
        title: char.title,
        className: char.className,
        classArchetype: char.classArchetype,
        raceNameTh: char.race.nameTh,
        icon: char.icon,
        color: char.color,
        claimed: Boolean(state?.claimed),
        claimedAt: state?.claimedAt || null,
      };
    });

    res.json({ roster });
  } catch (error) {
    console.error('GET /api/characters error:', error);
    res.status(500).json({ message: 'ไม่สามารถโหลดทะเบียนตัวละครได้' });
  }
});

// 2. ดึงรายละเอียดตัวละคร 1 ตัว (สำหรับเปิดหน้าสร้างตัวละครเมื่อยังว่าง)
router.get('/:id', async (req, res) => {
  try {
    const blueprint = getCharacterBlueprint(req.params.id);
    if (!blueprint) {
      return res.status(404).json({ message: 'ไม่พบตัวละครนี้ในทะเบียน' });
    }

    const state = await CharacterState.findOne({ characterId: blueprint.id }, { pinHash: 0 }).lean();
    res.json(buildCharacterPayload(blueprint, state));
  } catch (error) {
    console.error('GET /api/characters/:id error:', error);
    res.status(500).json({ message: 'ไม่สามารถโหลดข้อมูลตัวละครได้' });
  }
});

// 3. ผู้เล่นคนแรกจองตัวละคร + ยืนยันสเตตัส Point Buy 27 + ทักษะ + ตั้ง PIN 4 หลัก
router.post('/:id/claim', async (req, res) => {
  try {
    const blueprint = getCharacterBlueprint(req.params.id);
    if (!blueprint) {
      return res.status(404).json({ message: 'ไม่พบตัวละครนี้ในทะเบียน' });
    }

    const { pin, confirmPin, baseStats, chosenSkills, playerAlias } = req.body || {};

    if (!isValidPin(pin)) {
      return res.status(400).json({ message: 'กรุณาตั้งรหัส PIN เป็นตัวเลข 4 หลักเท่านั้น' });
    }
    if (String(pin).trim() !== String(confirmPin ?? '').trim()) {
      return res.status(400).json({ message: 'รหัส PIN ทั้งสองช่องไม่ตรงกัน' });
    }

    const statCheck = validateBaseStats(baseStats);
    if (!statCheck.valid) {
      return res.status(400).json({ message: statCheck.message });
    }
    if (statCheck.remaining !== 0) {
      return res.status(400).json({
        message: `กรุณาใช้แต้มสเตตัสให้ครบ 27 แต้ม (ยังเหลืออีก ${statCheck.remaining} แต้ม)`,
      });
    }

    const skillCheck = validateSkillSelection(blueprint, chosenSkills);
    if (!skillCheck.valid || !skillCheck.complete) {
      return res.status(400).json({
        message:
          skillCheck.message ||
          `กรุณาเลือกทักษะพิเศษให้ครบ ${skillCheck.totalRequired} รายการ`,
      });
    }

    const computed = computeCharacterStats(blueprint, baseStats, skillCheck.normalized);
    const cleanAlias = String(playerAlias || blueprint.nameTh).trim().slice(0, 24);

    // Atomic Upsert: ล็อกให้จองได้เฉพาะตอน claimed ยังไม่เป็น true เท่านั้น
    const savedDoc = await CharacterState.findOneAndUpdate(
      { characterId: blueprint.id, claimed: { $ne: true } },
      {
        $set: {
          characterId: blueprint.id,
          claimed: true,
          playerAlias: cleanAlias,
          pinHash: hashPin(pin),
          baseStats,
          chosenSkills: skillCheck.normalized,
          currentHp: computed.maxHp,
          currentEnergy: computed.maxEnergy,
          burstGauge: 0,
          claimedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    ).lean();

    res.status(201).json({
      ok: true,
      character: buildCharacterPayload(blueprint, savedDoc),
    });
  } catch (error) {
    // กรณีถูกจองไปก่อนหน้าแล้ว MongoDB จะดีด Duplicate Key (11000)
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'ตัวละครนี้ถูกผู้เล่นอื่นรับบทไปแล้ว' });
    }
    console.error('POST /api/characters/:id/claim error:', error);
    res.status(500).json({ message: 'ไม่สามารถลงทะเบียนตัวละครได้ กรุณาลองใหม่' });
  }
});

// 4. เข้าสู่ระบบตัวละครที่มีเจ้าของแล้วด้วยรหัส PIN 4 หลัก
router.post('/:id/login', async (req, res) => {
  try {
    const blueprint = getCharacterBlueprint(req.params.id);
    if (!blueprint) {
      return res.status(404).json({ message: 'ไม่พบตัวละครนี้ในทะเบียน' });
    }

    const { pin } = req.body || {};
    const state = await CharacterState.findOne({ characterId: blueprint.id }).lean();

    if (!state || !state.claimed) {
      return res.status(400).json({ message: 'ตัวละครนี้ยังว่าง กรุณาสร้างตัวละครและตั้งรหัสก่อน' });
    }

    if (!verifyPin(pin, state.pinHash)) {
      return res.status(401).json({ message: 'รหัส PIN 4 หลักไม่ถูกต้อง' });
    }

    res.json({
      ok: true,
      character: buildCharacterPayload(blueprint, state),
    });
  } catch (error) {
    console.error('POST /api/characters/:id/login error:', error);
    res.status(500).json({ message: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ' });
  }
});

// 5. ตรวจรหัสประตูแอดมิน (GM Login)
router.post('/gm/verify', (req, res) => {
  const { passcode } = req.body || {};
  if (!verifyGmPasscode(passcode)) {
    return res.status(401).json({ message: 'รหัสผ่าน GM ไม่ถูกต้อง' });
  }
  res.json({ ok: true, isGM: true });
});

// 6. แอดมินจัดการรีเซ็ตตัวละคร (เปลี่ยน PIN โดยเก็บสเตตัสเดิม หรือ รีเซ็ตกลับเป็นตัวว่าง)
router.post('/:id/reset', async (req, res) => {
  try {
    const blueprint = getCharacterBlueprint(req.params.id);
    if (!blueprint) {
      return res.status(404).json({ message: 'ไม่พบตัวละครนี้ในทะเบียน' });
    }

    const { gmPasscode, mode = 'full_reset', newPin } = req.body || {};
    if (!verifyGmPasscode(gmPasscode)) {
      return res.status(401).json({ message: 'รหัสผ่าน GM ไม่ถูกต้อง' });
    }

    if (mode === 'change_pin') {
      if (!isValidPin(newPin)) {
        return res.status(400).json({ message: 'กรุณาระบุรหัส PIN ใหม่เป็นตัวเลข 4 หลัก' });
      }
      const updated = await CharacterState.findOneAndUpdate(
        { characterId: blueprint.id, claimed: true },
        { $set: { pinHash: hashPin(newPin) } },
        { new: true }
      );
      if (!updated) {
        return res.status(400).json({ message: 'ตัวละครนี้ยังไม่มีเจ้าของ' });
      }
      return res.json({ ok: true, message: `เปลี่ยนรหัส PIN ของ ${blueprint.nameTh} เรียบร้อยแล้ว` });
    }

    // โหมด full_reset: ปลดล็อกตัวละครกลับเป็นสถานะว่างพร้อมให้จัดสเตตัสใหม่
    await CharacterState.deleteOne({ characterId: blueprint.id });
    res.json({ ok: true, message: `รีเซ็ต ${blueprint.nameTh} กลับเป็นสถานะว่างเรียบร้อยแล้ว` });
  } catch (error) {
    console.error('POST /api/characters/:id/reset error:', error);
    res.status(500).json({ message: 'ไม่สามารถรีเซ็ตตัวละครได้' });
  }
});

export default router;