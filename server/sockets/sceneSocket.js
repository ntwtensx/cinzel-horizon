import crypto from 'node:crypto';
import { SOCKET_EVENTS } from '../../shared/socketEvents.js';
import { BOARD_CONFIG } from '../../shared/gameRules.js';
import {
  MAP_LIMITS,
  MAP_PRESET_MAP,
  SCENE_LOCATION_ICON_MAP,
  resolveSceneLocationIcon,
  MAP_SCENE_EVENTS,
  SCENE_EVENTS,
  getMapPreset,
  getSceneSocketRoom,
  tileKey,
} from '../../shared/mapPresets.js';
import { MapScene } from '../models/MapScene.js';
import { CombatSession } from '../models/CombatSession.js';
import { appendLogs, createLogEntry } from '../engines/combatEngine.js';
import {
  findFreeSpawnTile,
  getActiveSceneDoc,
  getSceneSummaries,
  getTargetSceneForSocket,
  joinSocketToSceneRoom,
} from '../utils/sceneHelper.js';

// ฟังก์ชันกลางสำหรับฉายฉากใหม่ให้ทุกคนในห้อง (ใช้ร่วมกันทั้งปุ่มสลับฉากและหมุดประตู Portal)
async function activateSceneForRoom(
  io,
  socket,
  { roomCode, sceneId, carryHeroes = true, transitionType = 'standard' }
) {
  const safeTransitionType =
    transitionType === 'seal_warp'
      ? 'seal_warp'
      : transitionType === 'quick_cut'
        ? 'quick_cut'
        : 'standard';
  const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
  if (!code || !sceneId || !socket.data.isGM) return;

  const combat = await CombatSession.findOne({ roomCode: code });
  if (combat && combat.phase !== 'idle') {
    socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
      message: '⚔️ กรุณากด "จบศึก" ของการต่อสู้ปัจจุบันก่อนเปลี่ยนฉากหลักให้ผู้เล่น',
    });
    return;
  }

  const targetScene = await MapScene.findOne({ roomCode: code, sceneId });
  if (!targetScene) {
    socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ไม่พบฉากปลายทางที่เลือก' });
    return;
  }

  const prevActive = await getActiveSceneDoc(code);
  let carriedCount = 0;

  // ย้ายเฉพาะโทเคนฮีโร่ (role === 'hero') ไปเรียงรอบ Spawn Point ของฉากใหม่ ส่วน NPC/มอนสเตอร์อยู่ฉากเดิม
  if (prevActive && prevActive.sceneId !== targetScene.sceneId) {
    if (carryHeroes) {
      const heroesToCarry = (prevActive.tokens || []).filter((t) => t.role === 'hero');
      if (heroesToCarry.length > 0) {
        const carriedIds = new Set(heroesToCarry.map((h) => h.id));
        const carriedCharIds = new Set(
          heroesToCarry.map((h) => h.characterId).filter(Boolean)
        );

        // เอาฮีโร่ออกจากฉากเก่า เหลือเฉพาะ NPC & มอนสเตอร์ประจำฉากนั้นไว้
        prevActive.tokens = (prevActive.tokens || []).filter((t) => t.role !== 'hero');
        prevActive.markModified('tokens');

        // กันโทเคนฮีโร่ซ้ำในฉากปลายทาง
        const keptTargetTokens = (targetScene.tokens || []).filter(
          (t) =>
            !carriedIds.has(t.id) &&
            !(t.characterId && carriedCharIds.has(t.characterId))
        );

        const occupied = new Set(
          keptTargetTokens.map((t) => tileKey(t.col, t.row))
        );

        const placedHeroes = heroesToCarry.map((hero) => {
          const slot = findFreeSpawnTile(targetScene, occupied);
          const plain = typeof hero.toObject === 'function' ? hero.toObject() : { ...hero };
          return {
            ...plain,
            col: slot.col,
            row: slot.row,
          };
        });

        targetScene.tokens = [...keptTargetTokens, ...placedHeroes];
        targetScene.markModified('tokens');
        carriedCount = placedHeroes.length;
      }
    }

    prevActive.isActive = false;
    await prevActive.save();
  }

  targetScene.isActive = true;
  await targetScene.save();

  // พา Socket ทุกคนในห้องย้ายเข้าห้องซ็อกเก็ตย่อยของฉากใหม่พร้อมกัน
  const socketsInRoom = await io.in(code).fetchSockets();
  for (const s of socketsInRoom) {
    joinSocketToSceneRoom(s, code, targetScene.sceneId);
  }

  const preset = getMapPreset(targetScene.presetId);
  const summaries = await getSceneSummaries(code);

  // บันทึกลง Combat Log เพื่อให้มีประวัติการเดินทางของปาร์ตี้
  if (combat) {
    appendLogs(
      combat,
      createLogEntry({
        type: 'system',
        actorName: 'Game Master',
        actorColor: safeTransitionType === 'seal_warp' ? '#A3C95B' : '#F2C679',
        title:
          safeTransitionType === 'seal_warp'
            ? `🌿 ตราประทับภารกิจทำงาน · วาร์ปสู่ฉาก: ${targetScene.name}`
            : `${preset.icon} เดินทางเข้าสู่ฉาก: ${targetScene.name}`,
        detail:
          carriedCount > 0
            ? safeTransitionType === 'seal_warp'
              ? `เคลื่อนย้ายปาร์ตี้ฮีโร่ ${carriedCount} คนผ่านเวทวาร์ปตราประทับเรียบร้อยแล้ว`
              : `ย้ายปาร์ตี้ฮีโร่ ${carriedCount} คนมายังจุดทางเข้าของฉากใหม่แล้ว`
            : 'เปลี่ยนฉากผจญภัยเรียบร้อยแล้ว',
      })
    );
    combat.markModified('logs');
    await combat.save();
    io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
  }

  const resolvedIcon = resolveSceneLocationIcon(targetScene.locationIcon, preset.id);
  // ส่งสัญญาณเฟดตัดฉาก + ข้อมูลฉากใหม่ + อัปเดตรายชื่อฉากให้ทั้งห้อง
  io.to(code).emit(SCENE_EVENTS.TRANSITION, {
    sceneId: targetScene.sceneId,
    name: targetScene.name,
    icon: preset.icon,
    locationIcon: resolvedIcon,
    presetId: preset.id,
    carriedCount,
    transitionType: safeTransitionType,
  });
  io.to(code).emit(MAP_SCENE_EVENTS.STATE_UPDATE, targetScene.toObject());
  io.to(code).emit(SCENE_EVENTS.LIST_UPDATE, {
    scenes: summaries,
    activeSceneId: targetScene.sceneId,
  });
}

export function registerSceneSocket(io, socket) {
  // 1. GM สร้างฉากใหม่ (เริ่มต้นให้ GM แอบเข้าไปจัดฉากทันทีโดยยังไม่ดึงผู้เล่นมา)
  socket.on(
    SCENE_EVENTS.CREATE,
    async ({
      roomCode,
      name = 'ฉากใหม่',
      presetId = 'horizon_torch',
      locationIcon = '',
      cols = BOARD_CONFIG.DEFAULT_COLS,
      rows = BOARD_CONFIG.DEFAULT_ROWS,
      switchToPreview = true,
      backgroundUrl = '',
      backgroundFit = 'cover',
      backgroundOpacity = 1,
      gridOpacity = 0.14,
      gridColor = '',
      fogEnabled = false,
      visionMode = 'manual',
      ambientLight = 'bright',
    } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !socket.data.isGM) return;

      try {
        const count = await MapScene.countDocuments({ roomCode: code });
        if (count >= MAP_LIMITS.MAX_SCENES_PER_ROOM) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: `สร้างฉากได้สูงสุด ${MAP_LIMITS.MAX_SCENES_PER_ROOM} ฉากต่อห้อง กรุณาลบฉากเก่าที่ไม่ใช้ก่อน`,
          });
          return;
        }

        const preset = MAP_PRESET_MAP[presetId] || getMapPreset('horizon_torch');
        const safeCols = Math.max(
          MAP_LIMITS.MIN_COLS,
          Math.min(MAP_LIMITS.MAX_COLS, Math.round(Number(cols) || BOARD_CONFIG.DEFAULT_COLS))
        );
        const safeRows = Math.max(
          MAP_LIMITS.MIN_ROWS,
          Math.min(MAP_LIMITS.MAX_ROWS, Math.round(Number(rows) || BOARD_CONFIG.DEFAULT_ROWS))
        );
        const cleanName = String(name || '').trim().slice(0, 60) || preset.nameTh;

        const created = await MapScene.create({
          roomCode: code,
          sceneId: crypto.randomUUID(),
          isActive: false,
          order: count,
          name: cleanName,
          presetId: preset.id,
          locationIcon: resolveSceneLocationIcon(locationIcon,
          backgroundUrl:
            typeof backgroundUrl === 'string' &&
            backgroundUrl.length <= MAP_LIMITS.MAX_BG_DATA_URL_LENGTH &&
            (backgroundUrl === '' || backgroundUrl.startsWith('data:image/') || /^https?:\/\//i.test(backgroundUrl))
              ? backgroundUrl
              : '',
          backgroundFit: ['cover', 'stretch', 'contain'].includes(backgroundFit) ? backgroundFit : 'cover',
          backgroundOpacity: Math.max(0.1, Math.min(1, Number(backgroundOpacity) || 1)),
          gridOpacity: Math.max(0, Math.min(0.6, Number(gridOpacity) ?? 0.14)),
          gridColor: /^#[0-9a-fA-F]{3,8}$/.test(String(gridColor || '').trim())
            ? String(gridColor).trim()
            : preset.gridColor,
          fogEnabled: Boolean(fogEnabled),
          visionMode: visionMode === 'dynamic' ? 'dynamic' : 'manual',
          ambientLight: ['bright', 'dim', 'dark'].includes(ambientLight) ? ambientLight : 'bright', preset.id),
          gridColor: preset.gridColor,
          gridOpacity: preset.defaultGridOpacity,
          cols: safeCols,
          rows: safeRows,
          spawnPoint: {
            col: Math.min(2, safeCols - 1),
            row: Math.floor(safeRows / 2),
          },
          tokens: [],
          zones: [],
          portals: [],
        });

        const [summaries, activeDoc] = await Promise.all([
          getSceneSummaries(code),
          getActiveSceneDoc(code),
        ]);

        io.to(code).emit(SCENE_EVENTS.LIST_UPDATE, {
          scenes: summaries,
          activeSceneId: activeDoc?.sceneId || '',
        });

        // พาเฉพาะเครื่อง GM เข้าโหมดแอบจัดฉากใหม่ทันที
        if (switchToPreview) {
          joinSocketToSceneRoom(socket, code, created.sceneId);
          socket.emit(MAP_SCENE_EVENTS.STATE_UPDATE, created.toObject());
        }
      } catch (error) {
        console.error('SCENE_CREATE error:', error);
      }
    }
  );

  // 2. GM ลบฉากที่ไม่ได้เปิดใช้งานอยู่
  socket.on(SCENE_EVENTS.DELETE, async ({ roomCode, sceneId } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !sceneId || !socket.data.isGM) return;

    try {
      const allCount = await MapScene.countDocuments({ roomCode: code });
      if (allCount <= 1) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: 'ต้องมีอย่างน้อย 1 ฉากในห้อง ไม่สามารถลบฉากสุดท้ายได้',
        });
        return;
      }

      const target = await MapScene.findOne({ roomCode: code, sceneId }).lean();
      if (!target) return;

      if (target.isActive) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: 'ไม่สามารถลบฉากที่ผู้เล่นกำลังยืนอยู่ได้ กรุณาสลับไปฉากอื่นก่อน',
        });
        return;
      }

      await Promise.all([
        MapScene.deleteOne({ roomCode: code, sceneId }),
        // ล้างหมุดประตูวาร์ปในฉากอื่นที่ชี้มายังฉากที่เพิ่งลบ
        MapScene.updateMany(
          { roomCode: code },
          { $pull: { portals: { targetSceneId: sceneId } } }
        ),
      ]);

      const [summaries, activeDoc] = await Promise.all([
        getSceneSummaries(code),
        getActiveSceneDoc(code),
      ]);

      // หาก GM กำลังแอบดูฉากที่เพิ่งลบอยู่ ให้สลับจอกลับมาฉากหลักอัตโนมัติ
      if (socket.data.viewingSceneId === sceneId && activeDoc) {
        joinSocketToSceneRoom(socket, code, activeDoc.sceneId);
        socket.emit(MAP_SCENE_EVENTS.STATE_UPDATE, activeDoc.toObject());
      } else if (activeDoc) {
        // ซิงค์ฉากหลักเผื่อมีหมุดประตูที่ถูกลบออก
        io.to(getSceneSocketRoom(code, activeDoc.sceneId)).emit(
          MAP_SCENE_EVENTS.STATE_UPDATE,
          activeDoc.toObject()
        );
      }

      io.to(code).emit(SCENE_EVENTS.LIST_UPDATE, {
        scenes: summaries,
        activeSceneId: activeDoc?.sceneId || '',
      });
    } catch (error) {
      console.error('SCENE_DELETE error:', error);
    }
  });

  // 3. โหมด GM แอบจัดฉากล่วงหน้า (เปลี่ยนหน้าจอเฉพาะเครื่อง GM ไม่กระทบผู้เล่น)
  socket.on(SCENE_EVENTS.GM_PREVIEW, async ({ roomCode, sceneId } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !sceneId || !socket.data.isGM) return;

    try {
      const target = await MapScene.findOne({ roomCode: code, sceneId }).lean();
      if (!target) return;

      joinSocketToSceneRoom(socket, code, target.sceneId);
      socket.emit(MAP_SCENE_EVENTS.STATE_UPDATE, target);
    } catch (error) {
      console.error('SCENE_GM_PREVIEW error:', error);
    }
  });

  // 4. GM สั่งฉายฉากให้ทุกคนทั้งห้องพร้อมกัน (เลือกพกปาร์ตี้ฮีโร่ตามไปได้)
  socket.on(SCENE_EVENTS.ACTIVATE, async ({ roomCode, sceneId, carryHeroes = true, transitionType = 'standard' } = {}) => {
    try {
      await activateSceneForRoom(io, socket, { roomCode, sceneId, carryHeroes, transitionType });
    } catch (error) {
      console.error('SCENE_ACTIVATE error:', error);
    }
  });

  // 5. GM ตั้งจุดทางเข้า (Spawn Point) ของฉากที่กำลังดูอยู่
  socket.on(SCENE_EVENTS.SET_SPAWN, async ({ roomCode, col, row } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !socket.data.isGM) return;

    try {
      const map = await getTargetSceneForSocket(socket, code);
      if (!map) return;

      const safeCol = Math.max(0, Math.min(map.cols - 1, Math.round(Number(col) || 0)));
      const safeRow = Math.max(0, Math.min(map.rows - 1, Math.round(Number(row) || 0)));

      map.spawnPoint = { col: safeCol, row: safeRow };
      map.markModified('spawnPoint');
      await map.save();

      io.to(getSceneSocketRoom(code, map.sceneId)).emit(
        MAP_SCENE_EVENTS.STATE_UPDATE,
        map.toObject()
      );
    } catch (error) {
      console.error('SCENE_SET_SPAWN error:', error);
    }
  });

  // 6. GM ปักหรือแก้ไขหมุดประตูวาร์ปบนกระดาน
  socket.on(
    SCENE_EVENTS.PORTAL_UPSERT,
    async ({ roomCode, id, col, row, targetSceneId, label, icon = '🚪', color = '#38BDF8' } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !targetSceneId || !socket.data.isGM) return;

      try {
        const [map, dest] = await Promise.all([
          getTargetSceneForSocket(socket, code),
          MapScene.findOne({ roomCode: code, sceneId: targetSceneId }, { sceneId: 1, name: 1 }).lean(),
        ]);
        if (!map || !dest) return;

        if (map.sceneId === dest.sceneId) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: 'กรุณาเลือกฉากปลายทางที่ต่างจากฉากปัจจุบัน',
          });
          return;
        }

        const safeCol = Math.max(0, Math.min(map.cols - 1, Math.round(Number(col) || 0)));
        const safeRow = Math.max(0, Math.min(map.rows - 1, Math.round(Number(row) || 0)));
        const cleanLabel = String(label || dest.name || 'ทางเข้า').trim().slice(0, 32);

        if (!Array.isArray(map.portals)) map.portals = [];
        const existingIdx = map.portals.findIndex(
          (p) => (id && p.id === id) || (p.col === safeCol && p.row === safeRow)
        );

        const nextPortal = {
          id: existingIdx !== -1 ? map.portals[existingIdx].id : crypto.randomUUID(),
          col: safeCol,
          row: safeRow,
          targetSceneId: dest.sceneId,
          label: cleanLabel,
          icon: String(icon || '🚪').slice(0, 4),
          color: /^#[0-9a-fA-F]{3,8}$/.test(String(color)) ? color : '#38BDF8',
        };

        if (existingIdx !== -1) {
          map.portals[existingIdx] = nextPortal;
        } else {
          map.portals.push(nextPortal);
        }

        map.markModified('portals');
        await map.save();

        const [summaries, activeDoc] = await Promise.all([
          getSceneSummaries(code),
          getActiveSceneDoc(code),
        ]);

        io.to(getSceneSocketRoom(code, map.sceneId)).emit(
          MAP_SCENE_EVENTS.STATE_UPDATE,
          map.toObject()
        );
        io.to(code).emit(SCENE_EVENTS.LIST_UPDATE, {
          scenes: summaries,
          activeSceneId: activeDoc?.sceneId || '',
        });
      } catch (error) {
        console.error('SCENE_PORTAL_UPSERT error:', error);
      }
    }
  );

  // 7. GM ลบหมุดประตูวาร์ป
  socket.on(SCENE_EVENTS.PORTAL_DELETE, async ({ roomCode, portalId } = {}) => {
    const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
    if (!code || !portalId || !socket.data.isGM) return;

    try {
      const map = await getTargetSceneForSocket(socket, code);
      if (!map) return;

      map.portals = (map.portals || []).filter((p) => p.id !== portalId);
      map.markModified('portals');
      await map.save();

      const [summaries, activeDoc] = await Promise.all([
        getSceneSummaries(code),
        getActiveSceneDoc(code),
      ]);

      io.to(getSceneSocketRoom(code, map.sceneId)).emit(
        MAP_SCENE_EVENTS.STATE_UPDATE,
        map.toObject()
      );
      io.to(code).emit(SCENE_EVENTS.LIST_UPDATE, {
        scenes: summaries,
        activeSceneId: activeDoc?.sceneId || '',
      });
    } catch (error) {
      console.error('SCENE_PORTAL_DELETE error:', error);
    }
  });

  // อัปเดตไอคอนสถานที่หรือชื่อของฉากที่มีอยู่แล้ว
  socket.on(
    SCENE_EVENTS.UPDATE_META,
    async ({ roomCode, sceneId, locationIcon = '', name } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !sceneId || !socket.data.isGM) return;

      try {
        const target = await MapScene.findOne({ roomCode: code, sceneId });
        if (!target) return;

        let changed = false;
        const cleanIcon = String(locationIcon || '').trim().toLowerCase();
        if (cleanIcon && SCENE_LOCATION_ICON_MAP[cleanIcon] && target.locationIcon !== cleanIcon) {
          target.locationIcon = cleanIcon;
          changed = true;
        }
        if (typeof name === 'string') {
          const cleanName = name.trim().slice(0, 60);
          if (cleanName && target.name !== cleanName) {
            target.name = cleanName;
            changed = true;
          }
        }
        if (!changed) return;

        await target.save();
        const [summaries, activeDoc] = await Promise.all([
          getSceneSummaries(code),
          getActiveSceneDoc(code),
        ]);
        io.to(code).emit(SCENE_EVENTS.LIST_UPDATE, {
          scenes: summaries,
          activeSceneId: activeDoc?.sceneId || '',
        });
        io.to(getSceneSocketRoom(code, target.sceneId)).emit(
          MAP_SCENE_EVENTS.STATE_UPDATE,
          target.toObject()
        );
      } catch (error) {
        console.error('SCENE_UPDATE_META error:', error);
      }
    }
  );

  // 8. GM แตะหมุดประตูวาร์ปบนกระดานเพื่อตัดเข้าฉากปลายทาง (ค่าเริ่มต้นใช้คัตเปลี่ยนธรรมดาสำหรับแมพเชื่อมกัน)
  socket.on(
    SCENE_EVENTS.TRIGGER_PORTAL,
    async ({ roomCode, portalId, carryHeroes = true, transitionType = 'quick_cut' } = {}) => {
      const code = String(roomCode || socket.data.roomCode || '').trim().toUpperCase();
      if (!code || !portalId || !socket.data.isGM) return;

      try {
        const map = await getTargetSceneForSocket(socket, code);
        const portal = (map?.portals || []).find((p) => p.id === portalId);
        if (!portal) return;

        await activateSceneForRoom(io, socket, {
          roomCode: code,
          sceneId: portal.targetSceneId,
          carryHeroes,
          transitionType,
        });
      } catch (error) {
        console.error('SCENE_TRIGGER_PORTAL error:', error);
      }
    }
  );
}