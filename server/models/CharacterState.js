import mongoose from 'mongoose';

const statsSchema = new mongoose.Schema(
  {
    STR: { type: Number, default: 8 },
    DEX: { type: Number, default: 8 },
    CON: { type: Number, default: 8 },
    INT: { type: Number, default: 8 },
    WIS: { type: Number, default: 8 },
    CHA: { type: Number, default: 8 },
  },
  { _id: false }
);

const characterStateSchema = new mongoose.Schema(
  {
    characterId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    claimed: {
      type: Boolean,
      default: false,
    },
    playerAlias: {
      type: String,
      default: '',
      trim: true,
      maxlength: 24,
    },
    pinHash: {
      type: String,
      default: '',
    },
    baseStats: {
      type: statsSchema,
      default: () => ({}),
    },
    chosenSkills: {
      type: [String],
      default: [],
    },
    currentHp: {
      type: Number,
      default: 10,
    },
    currentEnergy: {
      type: Number,
      default: 0,
    },
    burstGauge: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    claimedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export const CharacterState = mongoose.model('CharacterState', characterStateSchema);