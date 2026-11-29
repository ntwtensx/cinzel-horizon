import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      default: 'โรงเตี๊ยมแสงเทียน (Starter Table)',
    },
    ambientMood: {
      type: String,
      enum: ['candlelight', 'fireflies', 'embers', 'rain'],
      default: 'candlelight',
    },
  },
  { timestamps: true }
);

export const Room = mongoose.model('Room', roomSchema);