import crypto from 'node:crypto';
import { SOCKET_EVENTS } from '../../shared/socketEvents.js';
import {
  HANDOUT_EVENTS,
  HANDOUT_LIMITS,
  normalizeHandoutFrame,
} from '../../shared/handout.js';
import { Handout } from '../models/Handout.js';

// เก็บภาพเอกสาร/สิ่งของที่กำลังฉายค้างอยู่บนจอของแต่ละห้อง (รีเฟรชแล้วเห็นต่อทันที)
const activeHandouts = new Map();

function sanitizeImageUrl(raw) {
  const str = String(raw || '').trim();
  if (!str) return '';
  if (str.length > HANDOUT_LIMITS.MAX_DATA_URL_LENGTH) return '';
  if (str.startsWith('data:image/') || /^https?:\/\//i.test(str)) {
    return str;
  }
  return '';
}

function toHandoutDto(doc) {
  return {
    handoutId: doc.handoutId,
    title: doc.title || '',
    caption: doc.caption || '',
    imageUrl: doc.imageUrl,
    frame: normalizeHandoutFrame(doc.frame),
    updatedAt: doc.updatedAt || doc.createdAt || null,
  };
}

async function emitLibraryToGms(io, roomCode) {
  const docs = await Handout.find({ roomCode })
    .sort({ updatedAt: -1 })
    .lean();
  const list = docs.map(toHandoutDto);

  const socketsInRoom = await io.in(roomCode).fetchSockets();
  for (const s of socketsInRoom) {
    if (s.data?.isGM) {
      s.emit(HANDOUT_EVENTS.LIST, list);
    }
  }
  return list;
}

export function registerHandoutSocket(io, socket) {
  // 1. ซิงค์ภาพที่กำลังฉายอยู่ (และคลังภาพเฉพาะฝั่ง GM)
  socket.on(HANDOUT_EVENTS.SYNC, async ({ roomCode } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code) return;

    try {
      socket.emit(HANDOUT_EVENTS.STATE, activeHandouts.get(code) || null);
      if (socket.data.isGM) {
        const docs = await Handout.find({ roomCode: code })
          .sort({ updatedAt: -1 })
          .lean();
        socket.emit(HANDOUT_EVENTS.LIST, docs.map(toHandoutDto));
      }
    } catch (error) {
      console.error('HANDOUT_SYNC error:', error);
    }
  });

  // 2. GM บันทึกหรือแก้ไขภาพลงคลังประจำห้อง
  socket.on(
    HANDOUT_EVENTS.SAVE,
    async ({ roomCode, handoutId = '', title = '', caption = '', imageUrl = '', frame = 'parchment' } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !socket.data.isGM) return;

      try {
        const safeUrl = sanitizeImageUrl(imageUrl);
        if (!safeUrl) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: 'ไฟล์ภาพไม่ถูกต้องหรือขนาดใหญ่เกินกำหนด กรุณาลองอัปโหลดใหม่อีกครั้ง',
          });
          return;
        }

        const safeTitle = String(title || '').trim().slice(0, HANDOUT_LIMITS.MAX_TITLE_LENGTH) || 'ภาพตัวอย่าง';
        const safeCaption = String(caption || '').trim().slice(0, HANDOUT_LIMITS.MAX_CAPTION_LENGTH);
        const safeFrame = normalizeHandoutFrame(frame);

        if (handoutId) {
          const existing = await Handout.findOne({ roomCode: code, handoutId });
          if (existing) {
            existing.title = safeTitle;
            existing.caption = safeCaption;
            existing.imageUrl = safeUrl;
            existing.frame = safeFrame;
            await existing.save();
            await emitLibraryToGms(io, code);
            return;
          }
        }

        const count = await Handout.countDocuments({ roomCode: code });
        if (count >= HANDOUT_LIMITS.MAX_LIBRARY_PER_ROOM) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: `คลังภาพเต็มแล้ว (สูงสุด ${HANDOUT_LIMITS.MAX_LIBRARY_PER_ROOM} ภาพ/ห้อง) กรุณาลบภาพเก่าก่อนบันทึกเพิ่ม`,
          });
          return;
        }

        await Handout.create({
          roomCode: code,
          handoutId: crypto.randomUUID(),
          title: safeTitle,
          caption: safeCaption,
          imageUrl: safeUrl,
          frame: safeFrame,
        });

        await emitLibraryToGms(io, code);
      } catch (error) {
        console.error('HANDOUT_SAVE error:', error);
      }
    }
  );

  // 3. GM สั่งฉายภาพขึ้นหน้าจอผู้เล่นทุกคนพร้อมกัน (เลือกฉายจากคลังหรืออัปโหลดสดก็ได้)
  socket.on(
    HANDOUT_EVENTS.SHOW,
    async ({
      roomCode,
      handoutId = '',
      title = '',
      caption = '',
      imageUrl = '',
      frame = 'parchment',
      saveToLibrary = false,
    } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !socket.data.isGM) return;

      try {
        let resolvedTitle = String(title || '').trim().slice(0, HANDOUT_LIMITS.MAX_TITLE_LENGTH);
        let resolvedCaption = String(caption || '').trim().slice(0, HANDOUT_LIMITS.MAX_CAPTION_LENGTH);
        let resolvedUrl = sanitizeImageUrl(imageUrl);
        let resolvedFrame = normalizeHandoutFrame(frame);
        let resolvedHandoutId = String(handoutId || '').trim();

        if (resolvedHandoutId && !resolvedUrl) {
          const saved = await Handout.findOne({ roomCode: code, handoutId: resolvedHandoutId }).lean();
          if (!saved) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ไม่พบภาพนี้ในคลังของห้อง' });
            return;
          }
          resolvedTitle = saved.title || '';
          resolvedCaption = saved.caption || '';
          resolvedUrl = saved.imageUrl;
          resolvedFrame = normalizeHandoutFrame(saved.frame);
        }

        if (!resolvedUrl) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: 'กรุณาเลือกรูปภาพหรือวางลิงก์รูปก่อนกดฉายให้ผู้เล่น',
          });
          return;
        }

        if (saveToLibrary) {
          if (resolvedHandoutId) {
            const existing = await Handout.findOne({ roomCode: code, handoutId: resolvedHandoutId });
            if (existing) {
              existing.title = resolvedTitle || 'ภาพตัวอย่าง';
              existing.caption = resolvedCaption;
              existing.imageUrl = resolvedUrl;
              existing.frame = resolvedFrame;
              await existing.save();
            }
          } else {
            const count = await Handout.countDocuments({ roomCode: code });
            if (count < HANDOUT_LIMITS.MAX_LIBRARY_PER_ROOM) {
              const created = await Handout.create({
                roomCode: code,
                handoutId: crypto.randomUUID(),
                title: resolvedTitle || 'ภาพตัวอย่าง',
                caption: resolvedCaption,
                imageUrl: resolvedUrl,
                frame: resolvedFrame,
              });
              resolvedHandoutId = created.handoutId;
            }
          }
          await emitLibraryToGms(io, code);
        }

        const state = {
          id: crypto.randomUUID(),
          handoutId: resolvedHandoutId,
          title: resolvedTitle,
          caption: resolvedCaption,
          imageUrl: resolvedUrl,
          frame: resolvedFrame,
          shownAt: Date.now(),
        };

        activeHandouts.set(code, state);
        io.to(code).emit(HANDOUT_EVENTS.STATE, state);
      } catch (error) {
        console.error('HANDOUT_SHOW error:', error);
      }
    }
  );

  // 4. GM ลบภาพออกจากคลังประจำห้อง
  socket.on(HANDOUT_EVENTS.DELETE, async ({ roomCode, handoutId } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !handoutId || !socket.data.isGM) return;

    try {
      await Handout.deleteOne({ roomCode: code, handoutId });
      await emitLibraryToGms(io, code);
    } catch (error) {
      console.error('HANDOUT_DELETE error:', error);
    }
  });

  // 5. GM ปิดภาพจากหน้าจอผู้เล่นทุกคน
  socket.on(HANDOUT_EVENTS.CLOSE, ({ roomCode } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !socket.data.isGM) return;

    activeHandouts.delete(code);
    io.to(code).emit(HANDOUT_EVENTS.STATE, null);
  });
}
