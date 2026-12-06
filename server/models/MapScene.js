import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { BOARD_CONFIG } from '../../shared/gameRules.js';

const activeStatusSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, default: '' },
    icon: { type: String, default: '✦' },
    color: { type: String, default: '#A78BFA' },
    remainingTurns: { type: Number, default: 1 },
    skipFirstEndTick: { type: Boolean, default: false },
    sourceTokenId: { type: String, default: '' },
    untilCasterNextTurn: { type: Boolean, default: false },
    linkedToChanneling: { type: Boolean, default: false },
    dc: { type: Number, default: 12 },
    escapeStat: { type: String, default: '' },
    lockMove: { type: Boolean, default: false },
    lockAction: { type: Boolean, default: false },
    breakOnDamage: { type: Boolean, default: false },
    dotDice: { type: String, default: '' },
    attackDisadvantage: { type: Boolean, default: false },
    acPenalty: { type: Number, default: 0 },
  },
  { _id: false }
);

const inventoryItemSchema = new mongoose.Schema(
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

const tokenSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    characterId: { type: String, default: '' },
    name: { type: String, required: true, trim: true },
    title: { type: String, default: '', trim: true },
    role: {
      type: String,
      enum: ['hero', 'monster', 'npc'],
      default: 'hero',
    },
    team: {
      type: String,
      enum: ['', 'red', 'blue', 'gold', 'emerald'],
      default: '',
    },
    icon: { type: String, default: '🛡️' },
    avatarUrl: { type: String, default: '' },
    color: { type: String, default: '#F2C679' },
    size: { type: Number, enum: [1, 2], default: 1 },
    hideName: { type: Boolean, default: false },
    hiddenName: { type: String, default: '???' },
    dialogueScript: { type: String, default: '' },
    thoughtText: { type: String, default: '' },
    thoughtType: {
      type: String,
      enum: ['thought', 'action'],
      default: 'thought',
    },
    col: { type: Number, default: 2 },
    row: { type: Number, default: 2 },
    hp: { type: Number, default: 24 },
    maxHp: { type: Number, default: 24 },
    ac: { type: Number, default: 14 },
    speedFt: { type: Number, default: BOARD_CONFIG.DEFAULT_SPEED_FT },
    dexMod: { type: Number, default: 1 },
    statMods: { type: mongoose.Schema.Types.Mixed, default: null },
    energy: { type: Number, default: 6 },
    maxEnergy: { type: Number, default: 6 },
    burstGauge: { type: Number, default: 0 },
    shield: { type: Number, default: 0 },
    shieldCharges: { type: Number, default: 0 },
    shieldSourceTokenId: { type: String, default: '' },
    shieldRemainingTurns: { type: Number, default: 0 },
    shieldUntilCasterNextTurn: { type: Boolean, default: false },
    shieldSkipFirstEndTick: { type: Boolean, default: false },
    shieldBreakOnHit: { type: Boolean, default: false },
    channelShieldActive: { type: Boolean, default: false },
    lastHeroHitRound: { type: Number, default: 0 },
    lightRadiusFt: { type: Number, default: 0 },
    lightColor: { type: String, default: '#FB923C' },
    darkvisionFt: { type: Number, default: 0 },
    statuses: { type: [activeStatusSchema], default: [] },
    abilities: { type: [monsterAbilitySchema], default: [] },
    usesRemaining: { type: mongoose.Schema.Types.Mixed, default: {} },
    ownerName: { type: String, default: '' },
    // Inventory & Economy
    gold: { type: Number, default: 0 },
    inventory: { type: [inventoryItemSchema], default: [] },
    isMerchant: { type: Boolean, default: false },
    merchantTitle: { type: String, default: '', trim: true },
    shopStock: { type: [inventoryItemSchema], default: [] },
  },
  { _id: false }
);

const groundZoneSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    abilityId: { type: String, default: '' },
    zoneType: { type: String, default: 'domain' }, // 'domain' | 'aegis_dome'
    name: { type: String, required: true },
    icon: { type: String, default: '✦' },
    color: { type: String, default: '#34D399' },
    col: { type: Number, required: true },
    row: { type: Number, required: true },
    radiusFt: { type: Number, default: 2 },
    casterTokenId: { type: String, default: '' },
    casterRole: { type: String, default: 'hero' },
    casterTeam: { type: String, default: '' },
    remainingTurns: { type: Number, default: 2 },
    persistent: { type: Boolean, default: false },
    requiresFocus: { type: Boolean, default: false },
    followCaster: { type: Boolean, default: false },
    domeAc: { type: Number, default: 0 },
    ensnareEnemies: { type: Boolean, default: false },
    healAlliesDice: { type: String, default: '' },
    damageEnemiesDice: { type: String, default: '' },
    applyConductive: { type: Boolean, default: false },
    onHitStatus: { type: mongoose.Schema.Types.Mixed, default: null },
    dc: { type: Number, default: 13 },
  },
  { _id: false }
);

const crewpointSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    templateId: { type: String, default: '' },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, default: 'สำรวจ' },
    sceneText: { type: String, default: '' },
    sparkleTheme: { type: String, default: 'gold' },
    sparkleScale: { type: String, default: 'md' },
    col: { type: Number, required: true },
    row: { type: Number, required: true },
    visible: { type: Boolean, default: true },
    interactionRangeFt: { type: Number, default: 0 },
    autoHideWhenExhausted: { type: Boolean, default: false },
    choices: { type: [mongoose.Schema.Types.Mixed], default: [] },
    runtime: { type: mongoose.Schema.Types.Mixed, default: () => ({}) },
  },
  { _id: false }
);

const portalSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    col: { type: Number, required: true },
    row: { type: Number, required: true },
    targetSceneId: { type: String, required: true },
    label: { type: String, default: 'ทางเข้า' },
    icon: { type: String, default: '🚪' },
    color: { type: String, default: '#38BDF8' },
  },
  { _id: false }
);

const doorSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    col: { type: Number, required: true },
    row: { type: Number, required: true },
    open: { type: Boolean, default: false },
    label: { type: String, default: '' },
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
    sceneId: {
      type: String,
      default: () => crypto.randomUUID(),
      index: true,
    },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    name: { type: String, default: 'ลานคบเพลิงแห่งฮอไรซอน' },
    presetId: { type: String, default: 'horizon_torch' },
    locationIcon: { type: String, default: '' },
    backgroundUrl: { type: String, default: '' },
    hasBackground: { type: Boolean, default: false },
    backgroundFit: {
      type: String,
      enum: ['cover', 'stretch', 'contain'],
      default: 'cover',
    },
    backgroundOpacity: { type: Number, default: 1 },
    gridOpacity: { type: Number, default: 0.12 },
    gridColor: { type: String, default: '#F2C679' },
    cols: { type: Number, default: BOARD_CONFIG.DEFAULT_COLS },
    rows: { type: Number, default: BOARD_CONFIG.DEFAULT_ROWS },
    spawnPoint: {
      col: { type: Number, default: 3 },
      row: { type: Number, default: 5 },
    },
    portals: { type: [portalSchema], default: [] },
    crewpoints: { type: [crewpointSchema], default: [] },
    visionMode: {
      type: String,
      enum: ['manual', 'dynamic'],
      default: 'manual',
    },
    ambientLight: {
      type: String,
      enum: ['bright', 'dim', 'dark'],
      default: 'bright',
    },
    blockedTiles: { type: [String], default: [] },
    lowObstacleTiles: { type: [String], default: [] },
    doors: { type: [doorSchema], default: [] },
    exploredTiles: { type: [String], default: [] },
    fogEnabled: { type: Boolean, default: false },
    fogTiles: { type: [String], default: [] },
    tokens: { type: [tokenSchema], default: [] },
    zones: { type: [groundZoneSchema], default: [] },
  },
  { timestamps: true }
);

mapSceneSchema.index({ roomCode: 1, sceneId: 1 });

export const MapScene = mongoose.model('MapScene', mapSceneSchema);