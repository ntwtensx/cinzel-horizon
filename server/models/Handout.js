import crypto from 'node:crypto';
import mongoose from 'mongoose';

const handoutSchema = new mongoose.Schema(
  {
    roomCode: {
      type: String,
      required: true,
      uppercase: true,
      index: true,
    },
    handoutId: {
      type: String,
      default: () => crypto.randomUUID(),
      index: true,
    },
    title: { type: String, default: '', trim: true },
    caption: { type: String, default: '', trim: true },
    imageUrl: { type: String, required: true },
    frame: {
      type: String,
      enum: ['parchment', 'artifact', 'immersive'],
      default: 'parchment',
    },
  },
  { timestamps: true }
);

handoutSchema.index({ roomCode: 1, handoutId: 1 }, { unique: true });

export const Handout = mongoose.model('Handout', handoutSchema);
