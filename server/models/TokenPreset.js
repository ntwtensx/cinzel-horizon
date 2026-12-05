import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { BOARD_CONFIG } from '../../shared/gameRules.js';

const presetItemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    templateId: { type: String, default: '' },
    name: { type: String, required: true, trim: true },
    qty: { type: Number, default: 1, min: 1 },
    description: { type: String, default: '' },
    rarity: { type: String, default: 'common' },
    color: { type: String, default: '#CBD5E1' },
    icon: { type: String, default: 'bag' },
  },
  { _id: false }
);

const monsterAbilitySchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    templateId: { type: String, required: true },
    nameTh: { type: String, default: '' },
    vfxColor: { type: String, default: '#FB7185' },
    effectDice: { type: String, default: '1d8+2' },
    rangeFt: { type: Number, default: 2 },
    maxUses: { type: Number, default: 0 },
    onHitStatus: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const tokenPresetSchema = new mongoose.Schema(
  {
    roomCode: {
      type: String,
      required: true,
      uppercase: true,
      index: true,
    },
    presetId: {
      type: String,
      default: () => crypto.randomUUID(),
      index: true,
    },
    name: { type: String, required: true, trim: true },
    title: { type: String, default: '', trim: true },
    role: {
      type: String,
      enum: ['monster', 'npc'],
      default: 'monster',
    },
    icon: { type: String, default: '🐉' },
    avatarUrl: { type: String, default: '' },
    color: { type: String, default: '#FB7185' },
    size: { type: Number, enum: [1, 2], default: 1 },
    hp: { type: Number, default: 24 },
    ac: { type: Number, default: 13 },
    speedFt: { type: Number, default: BOARD_CONFIG.DEFAULT_SPEED_FT },
    dexMod: { type: Number, default: 1 },
    statMods: { type: mongoose.Schema.Types.Mixed, default: null },
    abilities: { type: [monsterAbilitySchema], default: [] },
    lightRadiusFt: { type: Number, default: 0 },
    lightColor: { type: String, default: '#FB923C' },
    darkvisionFt: { type: Number, default: 0 },
    hideName: { type: Boolean, default: false },
    hiddenName: { type: String, default: '???' },
    dialogueScript: { type: String, default: '' },
    // Inventory & Economy
    gold: { type: Number, default: 0 },
    inventory: { type: [presetItemSchema], default: [] },
    isMerchant: { type: Boolean, default: false },
    merchantTitle: { type: String, default: '', trim: true },
    shopStock: { type: [presetItemSchema], default: [] },
  },
  { timestamps: true }
);

tokenPresetSchema.index({ roomCode: 1, presetId: 1 }, { unique: true });

export const TokenPreset = mongoose.model('TokenPreset', tokenPresetSchema);