import mongoose from 'mongoose';

const DiceOptionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    skillId: { type: String, required: true, default: 'investigation' },
    contextText: { type: String, default: '' },
    dc: { type: Number, default: 12 },
    highDc: { type: Number, default: 0 },
    outcomes: {
      failText: { type: String, default: '' },
      passText: { type: String, default: '' },
      highPassText: { type: String, default: '' },
      exceptionalText: { type: String, default: '' },
    },
  },
  { _id: false }
);

const ActionOptionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    label: { type: String, required: true },
  },
  { _id: false }
);

const EventTemplateSchema = new mongoose.Schema(
  {
    roomCode: { type: String, required: true, uppercase: true, index: true },
    templateId: { type: String, required: true },
    title: { type: String, required: true },
    category: { type: String, default: 'ทั่วไป' },
    type: { type: String, enum: ['dice_choice', 'action_choice'], required: true },
    sceneIntro: { type: String, default: '' },
    selectionMode: { type: String, enum: ['checklist', 'single'], default: 'checklist' },
    diceOptions: { type: [DiceOptionSchema], default: [] },
    actionOptions: { type: [ActionOptionSchema], default: [] },
  },
  { timestamps: true }
);

EventTemplateSchema.index({ roomCode: 1, templateId: 1 }, { unique: true });

export const EventTemplate =
  mongoose.models.EventTemplate || mongoose.model('EventTemplate', EventTemplateSchema);
