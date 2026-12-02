import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import { Server } from 'socket.io';
import { connectDB } from './config/db.js';
import { setupSockets } from './sockets/index.js';
import characterRoutes from './routes/characterRoutes.js';
import healthRoutes from './routes/healthRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

// ถ้าไม่ได้กำหนด CLIENT_URL จะยอมรับ Origin ของโดเมนตัวเองบน Render อัตโนมัติ
const allowedOrigin = process.env.CLIENT_URL || true;

app.use(cors({ origin: allowedOrigin, credentials: true }));
app.use(express.json());

// Endpoint เช็กสุขภาพเซิร์ฟเวอร์ + ค่า RAM จริง (Render & Cron-job Keep-Alive)
app.use('/api/health', healthRoutes);

// REST API ระบบทะเบียนตัวละคร, การสร้างตัวละคร และรหัส PIN 4 หลัก
app.use('/api/characters', characterRoutes);

// ตั้งค่า Socket.io
const io = new Server(server, {
  cors: {
    origin: allowedOrigin,
    methods: ['GET', 'POST'],
  },
});
setupSockets(io);

// โหมด Production (Render): เสิร์ฟไฟล์ React ที่ Build แล้วจาก client/dist
const clientDistPath = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) return next();
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

const PORT = process.env.PORT || 5000;

async function startServer() {
  await connectDB();
  server.listen(PORT, () => {
    console.log(`✨ Cinzel Horizon Server พร้อมทำงานที่พอร์ต ${PORT}`);
  });
}

startServer();