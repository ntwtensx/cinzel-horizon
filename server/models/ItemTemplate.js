import mongoose from 'mongoose';

const itemTemplateSchema = new mongoose.Schema(
  {
    roomCode: { type: String, required: true, index: true },
    templateId: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    qty: { type: Number, default: 1, min: 1, max: 9999 },
    description: { type: String, default: '', trim: true, maxlength: 420 },
    rarity: { type: String, default: 'common' },
    color: { type: String, default: '#CBD5E1' },
    icon: { type: String, default: 'bag' },
  },
  { timestamps: true }
);

itemTemplateSchema.index({ roomCode: 1, templateId: 1 }, { unique: true });

export const ItemTemplate = mongoose.model('ItemTemplate', itemTemplateSchema);