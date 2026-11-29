import mongoose from 'mongoose';

export async function connectDB() {
  const uri = process.env.MONGO_URI;

  if (!uri) {
    console.error('❌ ไม่พบค่า MONGO_URI ในไฟล์ .env กรุณาตั้งค่าก่อนรันเซิร์ฟเวอร์');
    process.exit(1);
  }

  try {
    mongoose.set('strictQuery', true);
    const conn = await mongoose.connect(uri);
    console.log(`🕯️  เชื่อมต่อ MongoDB สำเร็จ: ${conn.connection.host}`);
  } catch (error) {
    console.error('❌ เชื่อมต่อ MongoDB ล้มเหลว:', error.message);
    process.exit(1);
  }
}