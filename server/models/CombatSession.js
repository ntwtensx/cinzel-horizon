import mongoose from 'mongoose';
import { BOARD_CONFIG } from '../../shared/gameRules.js';

const initiativeEntrySchema = new mongoose.Schema(
  {
    tokenId: { type: String, required: true },
    characterId: { type: String, default: '' },
    name: { type: String, required: true },
    icon: { type: String, default: '⚔️' },
    color: { type: String, default: '#F2C679' },
    role: { type: String, default: 'hero' },
    rolled: { type: Boolean, default: false },
    roll: { type: Number, default: 0 },
    dexMod: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    actionUsed: { type: Boolean, default: false },
    reactionUsed: { type: Boolean, default: false },
    movementLeftFt: { type: Number, default: BOARD_CONFIG.DEFAULT_SPEED_FT },
    maxMovementFt: { type: Number, default: BOARD_CONFIG.DEFAULT_SPEED_FT },
  },
  { _id: false }
);

const combatLogSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: {
      type: String,
      enum: ['dice', 'cast', 'turn', 'system', 'escape'],
      default: 'system',
    },
    actorName: { type: String, default: 'ระบบ' },
    actorColor: { type: String, default: '#F2C679' },
    title: { type: String, required: true },
    detail: { type: String, default: '' },
    total: { type: Number, default: null },
    isNat20: { type: Boolean, default: false },
    isNat1: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const combatSessionSchema = new mongoose.Schema(
  {
    roomCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      index: true,
    },
    phase: {
      type: String,
      enum: ['idle', 'rolling', 'active'],
      default: 'idle',
    },
    pvpMode: {
      type: String,
      enum: ['coop', 'ffa', 'team'],
      default: 'coop',
    },
    active: { type: Boolean, default: false },
    round: { type: Number, default: 1 },
    turnIndex: { type: Number, default: 0 },
    order: { type: [initiativeEntrySchema], default: [] },
    logs: { type: [combatLogSchema], default: [] },
  },
  { timestamps: true }
);

export const CombatSession = mongoose.model('CombatSession', combatSessionSchema);