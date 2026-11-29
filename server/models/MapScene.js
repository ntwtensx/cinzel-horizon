import mongoose from 'mongoose';
import { BOARD_CONFIG } from '../../shared/gameRules.js';

const tokenSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: ['hero', 'monster', 'npc'],
      default: 'hero',
    },
    icon: { type: String, default: '🛡️' },
    color: { type: String, default: '#F2C679' },
    col: { type: Number, default: 2 },
    row: { type: Number, default: 2 },
    hp: { type: Number, default: 24 },
    maxHp: { type: Number, default: 24 },
    ac: { type: Number, default: 14 },
    speedFt: { type: Number, default: BOARD_CONFIG.DEFAULT_SPEED_FT },
    ownerName: { type: String, default: '' },
  },
  { _id: false }
);

const mapSceneSchema = new mongoose.Schema(
  {
    roomCode: {
      type: String,
      required: true,
      uppercase: true,
      index: true,
    },
    name: { type: String, default: 'ลานคบเพลิงแห่งฮอไรซอน' },
    cols: { type: Number, default: BOARD_CONFIG.DEFAULT_COLS },
    rows: { type: Number, default: BOARD_CONFIG.DEFAULT_ROWS },
    tokens: { type: [tokenSchema], default: [] },
  },
  { timestamps: true }
);

export const MapScene = mongoose.model('MapScene', mapSceneSchema);