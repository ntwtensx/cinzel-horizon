import mongoose from 'mongoose';

const crewpointTemplateSchema = new mongoose.Schema(
  {
    roomCode: { type: String, required: true, index: true },
    templateId: { type: String, required: true },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, default: 'สำรวจ', trim: true, maxlength: 32 },
    sceneText: { type: String, default: '', trim: true, maxlength: 700 },
    sparkleTheme: { type: String, default: 'gold' },
    sparkleScale: { type: String, default: 'md' },
    visible: { type: Boolean, default: true },
    interactionRangeFt: { type: Number, default: 0 },
    autoHideWhenExhausted: { type: Boolean, default: false },
    choices: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  { timestamps: true }
);

crewpointTemplateSchema.index({ roomCode: 1, templateId: 1 }, { unique: true });

export const CrewpointTemplate = mongoose.model('CrewpointTemplate', crewpointTemplateSchema);
