import crypto from 'node:crypto';
import { SOCKET_EVENTS } from '../../shared/socketEvents.js';
import { BOARD_CONFIG, findShortestPathFt, getTokenOccupiedTiles, getTokenSpan } from '../../shared/gameRules.js';
import { appendLogs, breakAegisDomeFocus, cleanupRemovedTokenEffects, createLogEntry, syncFollowingZonesForTokens } from '../engines/combatEngine.js';
import { MAP_LIMITS, MAP_PRESET_MAP, MAP_SCENE_EVENTS, SCENE_EVENTS, VISION_EVENTS, VISION_MODES, getSceneSocketRoom, parseTileKey, tileKey } from '../../shared/mapPresets.js';
import { TOKEN_FORGE_LIMITS } from '../../shared/tokenForge.js';
import { computeMergedExploredTiles, findNearestFreeFootprint, getMovementBlockReason } from '../../shared/visionEngine.js';
import { getCharacterBlueprint } from '../../shared/characters/index.js';
import { computeCharacterStats } from '../../shared/skillsAndStats.js';
import { MapScene } from '../models/MapScene.js';
import { CombatSession } from '../models/CombatSession.js';
import { CharacterState } from '../models/CharacterState.js';
import { rollD20 } from '../engines/diceEngine.js';
import { getActiveSceneDoc, getSceneSummaries, getTargetSceneForSocket } from '../utils/sceneHelper.js';
import { validateAvatarUrl } from './tokenForgeSocket.js';

const movingTokenLocks = new Set();
const VALID_AMBIENT = new Set(['bright', 'dim', 'dark']);

function isTokenOwnedBySocket(token, socket) {
  if (socket.data.isGM) return true;
  if (!token) return false;
  if (socket.data.characterId && token.characterId) {
    return token.characterId === socket.data.characterId;
  }
  return Boolean(socket.data.playerName) && token.name === socket.data.playerName;
}

function validateBackgroundUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { ok: true, value: '' };

  if (trimmed.startsWith('data:image/')) {
    if (trimmed.length > MAP_LIMITS.MAX_BG_DATA_URL_LENGTH) {
      return {
        ok: false,
        message: 'ขนาดไฟล์ภาพใหญ่เกินกำหนด กรุณาใช้ภาพ WebP/JPG ที่บีบอัดขนาดเล็กลง',
      };
    }
    return { ok: true, value: trimmed };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    if (trimmed.length > 2048) {
      return { ok: false, message: 'ลิงก์รูปภาพยาวเกินไป' };
    }
    return { ok: true, value: trimmed };
  }

  return {
    ok: false,
    message: 'รองรับเฉพาะลิงก์ https:// หรือไฟล์ภาพที่อัปโหลดจากเครื่องเท่านั้น',
  };
}

function pruneOutOfBoundsKeys(tileKeys = [], cols, rows) {
  const next = new Set();
  for (const key of tileKeys || []) {
    const parsed = parseTileKey(key);
    if (!parsed) continue;
    if (parsed.col >= 0 && parsed.col < cols && parsed.row >= 0 && parsed.row < rows) {
      next.add(tileKey(parsed.col, parsed.row));
    }
  }
  return Array.from(next);
}

function buildVisionPatch(map) {
  return {
    sceneId: map.sceneId,
    visionMode: map.visionMode || 'manual',
    ambientLight: map.ambientLight || 'bright',
    blockedTiles: map.blockedTiles || [],
    lowObstacleTiles: map.lowObstacleTiles || [],
    doors: map.doors || [],
    fogEnabled: Boolean(map.fogEnabled),
    fogTiles: map.fogTiles || [],
    exploredTiles: map.exploredTiles || [],
  };
}

async function emitSceneListUpdate(io, code) {
  const [summaries, activeDoc] = await Promise.all([
    getSceneSummaries(code),
    getActiveSceneDoc(code),
  ]);
  io.to(code).emit(SCENE_EVENTS.LIST_UPDATE, {
    scenes: summaries,
    activeSceneId: activeDoc?.sceneId || '',
  });
}

function syncExploredInMemory(map) {
  if (map.visionMode !== 'dynamic') return false;
  const { exploredTiles, changed } = computeMergedExploredTiles(map, map.tokens || []);
  if (changed) {
    map.exploredTiles = exploredTiles;
    map.markModified('exploredTiles');
  }
  return changed;
}

export function registerMapSocket(io, socket) {
  // 1. ระหว่างลาก: ส่งพิกัดสดผ่าน RAM เฉพาะคนที่ดูฉากเดียวกัน
  socket.on(SOCKET_EVENTS.TOKEN_DRAG_PREVIEW, ({ roomCode, tokenId, x, y, characterId }) => {
    const code = roomCode || socket.data.roomCode;
    const sceneId = socket.data.viewingSceneId;
    if (!code || !tokenId || !sceneId) return;

    if (!socket.data.isGM && characterId && socket.data.characterId && characterId !== socket.data.characterId) {
      return;
    }

    socket.to(getSceneSocketRoom(code, sceneId)).emit(SOCKET_EVENTS.TOKEN_DRAG_PREVIEW, {
      tokenId,
      x,
      y,
    });
  });

  // 2. เมื่อปล่อยเมาส์วาง Token: ใช้ BFS Pathfinding ในฉากต่อสู้เพื่อกันเดินทะลุกำแพงและกันเดินทับโทเคนอื่น
  socket.on(
    SOCKET_EVENTS.TOKEN_MOVE_COMMIT,
    async ({ roomCode, tokenId, col, row, gmBypass = false }) => {
      const code = roomCode || socket.data.roomCode;
      if (!code || !tokenId || movingTokenLocks.has(tokenId)) return;

      const bypass = Boolean(socket.data.isGM && gmBypass);
      movingTokenLocks.add(tokenId);

      try {
        const sceneFilter =
          socket.data.isGM && socket.data.viewingSceneId
            ? { roomCode: code, sceneId: socket.data.viewingSceneId, 'tokens.id': tokenId }
            : { roomCode: code, isActive: true, 'tokens.id': tokenId };

        const [map, combat] = await Promise.all([
          MapScene.findOne(sceneFilter, {
            sceneId: 1,
            isActive: 1,
            cols: 1,
            rows: 1,
            visionMode: 1,
            ambientLight: 1,
            blockedTiles: 1,
            lowObstacleTiles: 1,
            doors: 1,
            exploredTiles: 1,
            tokens: 1,
          }).lean(),
          CombatSession.findOne({ roomCode: code }),
        ]);

        const existing = (map?.tokens || []).find((t) => t.id === tokenId);
        if (!existing || !map?.sceneId) return;

        const sceneChannel = getSceneSocketRoom(code, map.sceneId);
        const maxCols = Number(map.cols || BOARD_CONFIG.DEFAULT_COLS);
        const maxRows = Number(map.rows || BOARD_CONFIG.DEFAULT_ROWS);
        const span = getTokenSpan(existing);

        const snapBack = (message) => {
          if (message) socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message });
          io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_MOVE_COMMIT, {
            tokenId,
            col: existing.col,
            row: existing.row,
          });
        };

        if (!isTokenOwnedBySocket(existing, socket)) {
          return snapBack('คุณสามารถขยับได้เฉพาะตัวละครของตัวเองเท่านั้น');
        }

        const isPrepMode = Boolean(socket.data.isGM && !map.isActive);
        const inCombatPhase =
          Boolean(map.isActive) &&
          (combat?.phase === 'active' || combat?.phase === 'rolling');
        const allowFreePlacement = !inCombatPhase || isPrepMode;

        const rawCol = Number(col);
        const rawRow = Number(row);
        const clampedMaxCol = Math.max(0, maxCols - span);
        const clampedMaxRow = Math.max(0, maxRows - span);

        const safeCol = allowFreePlacement
          ? Math.max(0, Math.min(clampedMaxCol, Math.round((Number.isFinite(rawCol) ? rawCol : 0) * 100) / 100))
          : Math.max(0, Math.min(clampedMaxCol, Math.round(Number.isFinite(rawCol) ? rawCol : 0)));
        const safeRow = allowFreePlacement
          ? Math.max(0, Math.min(clampedMaxRow, Math.round((Number.isFinite(rawRow) ? rawRow : 0) * 100) / 100))
          : Math.max(0, Math.min(clampedMaxRow, Math.round(Number.isFinite(rawRow) ? rawRow : 0)));

        const movedEnough = Math.hypot(safeCol - existing.col, safeRow - existing.row) > 0.01;

        // นอกฉากต่อสู้ (หรือโหมดสำรวจ): เช็กกำแพง/สิ่งกีดขวางเตี้ย/ประตูปิดที่ช่องปลายทาง
        if (!bypass && !isPrepMode && movedEnough && !inCombatPhase) {
          const baseC = Math.round(safeCol);
          const baseR = Math.round(safeRow);
          for (let dc = 0; dc < span; dc++) {
            for (let dr = 0; dr < span; dr++) {
              const blockMsg = getMovementBlockReason(map, baseC + dc, baseR + dr);
              if (blockMsg) {
                return snapBack(blockMsg);
              }
            }
          }
        }

        let updatedCombatState = null;

        if (!bypass && !isPrepMode && (!socket.data.isGM || inCombatPhase)) {
          if ((existing.hp ?? 0) <= 0) {
            return snapBack(`${existing.name} สิ้นชีพแล้ว ไม่สามารถเคลื่อนที่ได้`);
          }

          if (combat?.phase === 'rolling') {
            return snapBack('กรุณาทอยเต๋า Initiative ให้ครบก่อนเริ่มขยับตัวละคร');
          }

          // บังคับล็อกขาเฉพาะในฉากต่อสู้ เพื่อกันค้างในโหมดสำรวจ
          if (inCombatPhase) {
            const moveLock = (existing.statuses || []).find((s) => s.lockMove);
            if (moveLock) {
              return snapBack(
                `⛓️ ${existing.name} ติด "${moveLock.label}" ขยับไม่ได้!${socket.data.isGM ? ' (ทอยสลัดหลุด หรือเปิดปุ่ม Bypass)' : ' กดปุ่มสลัดให้หลุดก่อน'}`
              );
            }
          }

          if (combat?.phase === 'active' && existing.role !== 'npc') {
            const activeEntry = combat.order?.[combat.turnIndex];
            if (!activeEntry || activeEntry.tokenId !== existing.id) {
              return snapBack(
                socket.data.isGM
                  ? `ยังไม่ถึงเทิร์นของ ${existing.name} (เปิดปุ่ม "จัดฉาก Bypass" หากต้องการย้ายนอกเทิร์น)`
                  : 'ยังไม่ถึงเทิร์นของคุณ ไม่สามารถเคลื่อนที่ได้'
              );
            }

            const movedGrid =
              Math.round(safeCol) !== Math.round(existing.col) ||
              Math.round(safeRow) !== Math.round(existing.row);

            if (movedGrid) {
              // ตรวจเส้นทางสั้นสุดด้วย BFS (อ้อมกำแพง ประตูปิด ศัตรู และกันยืนทับโทเคนอื่น)
              const pathRes = findShortestPathFt(
                map,
                map.tokens || [],
                existing,
                safeCol,
                safeRow,
                40
              );
              if (!pathRes.reachable) {
                return snapBack(pathRes.reason || 'ไม่สามารถเดินไปยังช่องนั้นได้');
              }

              const moveLeft = Number(
                activeEntry.movementLeftFt ?? existing.speedFt ?? BOARD_CONFIG.DEFAULT_SPEED_FT
              );
              if (pathRes.distanceFt > moveLeft) {
                return snapBack(
                  `👣 ${existing.name} ระยะเดินไม่พอ! เส้นทางอ้อมสิ่งกีดขวางยาว ${pathRes.distanceFt} ft (เหลือ ${moveLeft} ft ในเทิร์นนี้)`
                );
              }

              activeEntry.movementLeftFt = Math.max(0, moveLeft - pathRes.distanceFt);
              combat.markModified('order');
              await combat.save();
              updatedCombatState = combat.toObject();
            }
          }
        }

        const updateSet = {
          'tokens.$.col': safeCol,
          'tokens.$.row': safeRow,
        };

        const movedAnyTile =
          Math.round(safeCol) !== Math.round(existing.col) ||
          Math.round(safeRow) !== Math.round(existing.row);
        let zonesUpdatedOnMove = false;
        let updatedMoveTokens = null;
        let workingZones = Array.isArray(map.zones) ? map.zones.map((z) => ({ ...z })) : [];
        let workingMover = {
          ...existing,
          col: safeCol,
          row: safeRow,
          statuses: (existing.statuses || []).map((s) => ({ ...s })),
        };

        if (movedAnyTile && !isPrepMode && !(bypass && socket.data.isGM)) {
          const focusRes = breakAegisDomeFocus(workingMover, workingZones, 'เคลื่อนที่ออกจากตำแหน่งโฟกัส');
          if (focusRes.broken) {
            zonesUpdatedOnMove = true;
            updateSet['tokens.$.statuses'] = workingMover.statuses;
            updateSet.zones = workingZones;
            map.zones = workingZones;
            updatedMoveTokens = (map.tokens || []).map((t) =>
              t.id === tokenId ? workingMover : t
            );
            if (combat) {
              appendLogs(
                combat,
                createLogEntry({
                  type: 'system',
                  actorName: existing.name,
                  actorColor: existing.color || '#3BAD82',
                  title: `🛡️ ${existing.name} เคลื่อนที่ — ${focusRes.removedDomeNames.join(', ')} สลายทันที!`,
                  detail: 'เสียสมาธิจากการโฟกัสโล่คุ้มกันเมื่อเดินเปลี่ยนช่อง',
                })
              );
              combat.markModified('logs');
              await combat.save();
              updatedCombatState = combat.toObject();
            }
          }
        }

        // เอลรันโด (และสกิล followCaster): ขยับศูนย์กลางอาณาเขตพายุตามตำแหน่งผู้ร่ายทันทีเมื่อเดิน
        if (movedAnyTile && workingZones.length > 0) {
          const tokensSnapshot = (updatedMoveTokens || map.tokens || []).map((t) =>
            t.id === tokenId ? workingMover : t
          );
          const followRes = syncFollowingZonesForTokens(workingZones, tokensSnapshot);
          if (followRes.moved) {
            zonesUpdatedOnMove = true;
            updateSet.zones = workingZones;
            map.zones = workingZones;
            updatedMoveTokens = tokensSnapshot;
          }
        }

        let nextExplored = null;
        if (map.visionMode === 'dynamic' && (existing.role === 'hero' || Number(existing.lightRadiusFt || 0) > 0)) {
          const movedTokens = (updatedMoveTokens || map.tokens || []).map((t) =>
            t.id === tokenId ? { ...t, col: safeCol, row: safeRow } : t
          );
          const merged = computeMergedExploredTiles(map, movedTokens);
          if (merged.changed) {
            updateSet.exploredTiles = merged.exploredTiles;
            nextExplored = merged.exploredTiles;
          }
        }

        await MapScene.updateOne(
          { roomCode: code, sceneId: map.sceneId, 'tokens.id': tokenId },
          { $set: updateSet }
        );

        io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_MOVE_COMMIT, {
          tokenId,
          col: safeCol,
          row: safeRow,
        });

        if (zonesUpdatedOnMove && updatedMoveTokens) {
          io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_UPDATE, {
            tokens: updatedMoveTokens,
            zones: map.zones || [],
          });
        }

        if (nextExplored) {
          io.to(sceneChannel).emit(VISION_EVENTS.EXPLORED_UPDATE, {
            sceneId: map.sceneId,
            exploredTiles: nextExplored,
          });
        }

        if (updatedCombatState) {
          io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, updatedCombatState);
        }
      } catch (error) {
        console.error('TOKEN_MOVE_COMMIT error:', error);
      } finally {
        movingTokenLocks.delete(tokenId);
      }
    }
  );

  // 3. เพิ่มโทเคนลงฉากที่กำลังดูอยู่ (ซิงค์ค่าสเตตัสฮีโร่จาก CharacterState บนเซิร์ฟเวอร์โดยตรง)
  socket.on(SOCKET_EVENTS.TOKEN_ADD, async ({ roomCode, token }) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !token?.name) return;

    if (!socket.data.isGM && token.characterId !== socket.data.characterId) {
      socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
        message: 'คุณสามารถส่งลงกระดานได้เฉพาะตัวละครของตัวเอง',
      });
      return;
    }

    try {
      const targetScene = socket.data.isGM
        ? await getTargetSceneForSocket(socket, code)
        : await getActiveSceneDoc(code);
      if (!targetScene) return;

      if (
        token.characterId &&
        (targetScene.tokens || []).some((t) => t.characterId === token.characterId)
      ) {
        return;
      }

      const avatarCheck = validateAvatarUrl(token.avatarUrl);
      if (!avatarCheck.ok) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: avatarCheck.message });
        return;
      }

      const size = Number(token.size) === 2 ? 2 : 1;
      const occupied = new Set();
      for (const tok of targetScene.tokens || []) {
        if ((tok.hp ?? 0) <= 0) continue;
        for (const cell of getTokenOccupiedTiles(tok)) {
          occupied.add(tileKey(cell.col, cell.row));
        }
      }

      const isHeroDeploy = token.role === 'hero' && !socket.data.isGM;
      const slot = findNearestFreeFootprint(
        targetScene,
        occupied,
        isHeroDeploy ? targetScene.spawnPoint?.col : token.col,
        isHeroDeploy ? targetScene.spawnPoint?.row : token.row,
        size
      );

      let maxHp = Number(token.maxHp ?? token.hp ?? 20);
      let hp = Number(token.hp ?? maxHp);
      let ac = Number(token.ac ?? 12);
      let speedFt = Number(token.speedFt ?? BOARD_CONFIG.DEFAULT_SPEED_FT);
      let dexMod = Number(token.dexMod ?? 1);
      let maxEnergy = Number(token.maxEnergy ?? token.energy ?? 6);
      let energy = Number(token.energy ?? maxEnergy);
      let burstGauge = Number(token.burstGauge ?? 0);
      let initiativeMod = dexMod;

      // หากเป็นฮีโร่ที่มีตัวตนใน CharacterState ให้ยึดค่าสเตตัสจากฐานข้อมูลฝั่งเซิร์ฟเวอร์
      if (token.characterId) {
        const bp = getCharacterBlueprint(token.characterId);
        const charState = bp
          ? await CharacterState.findOne({ characterId: bp.id }).lean()
          : null;
        if (bp && charState?.claimed) {
          const computed = computeCharacterStats(bp, charState.baseStats, charState.chosenSkills || []);
          maxHp = computed.maxHp;
          hp = Math.min(maxHp, Math.max(0, Number(charState.currentHp ?? maxHp)));
          ac = computed.ac;
          speedFt = computed.speedFt;
          dexMod = computed.modifiers.DEX;
          initiativeMod = computed.initiative;
          maxEnergy = computed.maxEnergy;
          energy = Math.min(maxEnergy, Math.max(0, Number(charState.currentEnergy ?? maxEnergy)));
          burstGauge = Math.min(100, Math.max(0, Number(charState.burstGauge ?? 0)));
        } else if (bp) {
          initiativeMod = dexMod + Number(bp.combatBase?.initiativeBonus || 0);
        }
      }

      const newToken = {
        id: crypto.randomUUID(),
        characterId: String(token.characterId || ''),
        name: String(token.name).trim().slice(0, 36),
        title: String(token.title || '').trim().slice(0, 48),
        role: ['hero', 'monster', 'npc'].includes(token.role) ? token.role : 'hero',
        icon: token.icon || '✨',
        avatarUrl: avatarCheck.value,
        color: token.color || '#A78BFA',
        size,
        hideName: Boolean(token.hideName),
        hiddenName: String(token.hiddenName || '???').trim().slice(0, 32) || '???',
        dialogueScript: String(token.dialogueScript || '').slice(
          0,
          TOKEN_FORGE_LIMITS.MAX_DIALOGUE_SCRIPT_LENGTH
        ),
        col: slot.col,
        row: slot.row,
        hp,
        maxHp,
        ac,
        speedFt,
        dexMod,
        statMods: token.statMods || null,
        energy,
        maxEnergy,
        burstGauge,
        shield: 0,
        shieldCharges: 0,
        shieldSourceTokenId: '',
        shieldRemainingTurns: 0,
        shieldUntilCasterNextTurn: false,
        shieldSkipFirstEndTick: false,
        shieldBreakOnHit: false,
        channelShieldActive: false,
        lastHeroHitRound: 0,
        lightRadiusFt: Math.max(0, Math.min(12, Number(token.lightRadiusFt ?? 0))),
        lightColor: String(token.lightColor || '#FB923C'),
        darkvisionFt: Math.max(0, Math.min(16, Number(token.darkvisionFt ?? 0))),
        statuses: [],
        usesRemaining: token.usesRemaining || {},
        ownerName: socket.data.playerName || '',
      };

      targetScene.tokens.push(newToken);
      targetScene.markModified('tokens');
      const exploredChanged = syncExploredInMemory(targetScene);
      await targetScene.save();

      const sceneChannel = getSceneSocketRoom(code, targetScene.sceneId);
      io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_ADD, newToken);
      if (exploredChanged) {
        io.to(sceneChannel).emit(VISION_EVENTS.EXPLORED_UPDATE, {
          sceneId: targetScene.sceneId,
          exploredTiles: targetScene.exploredTiles,
        });
      }

      if (targetScene.isActive && newToken.role !== 'npc' && newToken.hp > 0) {
        const combat = await CombatSession.findOne({ roomCode: code });
        if (combat && combat.phase === 'rolling') {
          combat.order.push({
            tokenId: newToken.id,
            characterId: newToken.characterId,
            name: newToken.name,
            icon: newToken.icon,
            color: newToken.color,
            role: newToken.role,
            rolled: false,
            roll: 0,
            dexMod: initiativeMod,
            total: 0,
            actionUsed: false,
            reactionUsed: false,
            movementLeftFt: speedFt,
            maxMovementFt: speedFt,
          });
          combat.markModified('order');
          await combat.save();
          io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
        } else if (combat && combat.phase === 'active') {
          const r = rollD20({ mod: initiativeMod, statKey: 'DEX' });
          const newEntry = {
            tokenId: newToken.id,
            characterId: newToken.characterId,
            name: newToken.name,
            icon: newToken.icon,
            color: newToken.color,
            role: newToken.role,
            rolled: true,
            roll: r.chosen,
            dexMod: initiativeMod,
            total: r.total,
            actionUsed: false,
            reactionUsed: false,
            movementLeftFt: speedFt,
            maxMovementFt: speedFt,
          };

          let insertIdx = combat.order.findIndex(
            (o) =>
              newEntry.total > o.total ||
              (newEntry.total === o.total && newEntry.dexMod > o.dexMod)
          );
          if (insertIdx === -1) insertIdx = combat.order.length;

          combat.order.splice(insertIdx, 0, newEntry);
          if (insertIdx <= combat.turnIndex) {
            combat.turnIndex += 1;
          }

          appendLogs(
            combat,
            createLogEntry({
              type: 'turn',
              actorName: newToken.name,
              actorColor: newToken.color,
              title: `⚡ ${newToken.icon} ${newToken.name} เข้าสู่สนามรบกลางศึก!`,
              detail: `ทอย Initiative อัตโนมัติได้ ${r.breakdown}`,
              total: r.total,
            })
          );

          combat.markModified('order');
          combat.markModified('logs');
          await combat.save();
          io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
        }
      }

      await emitSceneListUpdate(io, code);
    } catch (error) {
      console.error('TOKEN_ADD error:', error);
    }
  });

  // 4. ลบโทเคนออกจากฉากที่ GM กำลังดูอยู่ (พร้อมล้างโซน โดม และสถานะที่ผูกกับเจ้าของโทเคน)
  socket.on(SOCKET_EVENTS.TOKEN_DELETE, async ({ roomCode, tokenId }) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !tokenId || !socket.data.isGM) return;

    try {
      const targetScene = await getTargetSceneForSocket(socket, code);
      if (!targetScene) return;

      targetScene.tokens = (targetScene.tokens || []).filter((t) => t.id !== tokenId);
      if (!Array.isArray(targetScene.zones)) targetScene.zones = [];
      cleanupRemovedTokenEffects(tokenId, targetScene.tokens, targetScene.zones);

      targetScene.markModified('tokens');
      targetScene.markModified('zones');
      await targetScene.save();

      const sceneChannel = getSceneSocketRoom(code, targetScene.sceneId);
      io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_DELETE, { tokenId });
      io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_UPDATE, {
        tokens: targetScene.tokens,
        zones: targetScene.zones,
      });

      if (targetScene.isActive) {
        const combat = await CombatSession.findOne({ roomCode: code });
        if (combat && combat.phase !== 'idle') {
          const removedIdx = combat.order.findIndex((o) => o.tokenId === tokenId);
          if (removedIdx !== -1) {
            combat.order.splice(removedIdx, 1);
            if (combat.order.length === 0) {
              combat.phase = 'idle';
              combat.active = false;
              combat.turnIndex = 0;
            } else {
              if (removedIdx < combat.turnIndex) {
                combat.turnIndex = Math.max(0, combat.turnIndex - 1);
              } else if (combat.turnIndex >= combat.order.length) {
                combat.turnIndex = 0;
              }
            }
            combat.markModified('order');
            await combat.save();
            io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
          }
        }
      }

      await emitSceneListUpdate(io, code);
    } catch (error) {
      console.error('TOKEN_DELETE error:', error);
    }
  });

  // 5. ปักหมุดแสงบนแผนที่
  socket.on(SOCKET_EVENTS.MAP_PING, ({ roomCode, x, y, color }) => {
    const code = roomCode || socket.data.roomCode;
    const sceneId = socket.data.viewingSceneId;
    if (!code || !sceneId) return;

    io.to(getSceneSocketRoom(code, sceneId)).emit(SOCKET_EVENTS.MAP_PING, {
      id: crypto.randomUUID(),
      x,
      y,
      color: color || '#F2C679',
      playerName: socket.data.playerName || 'ผู้เล่น',
    });
  });

  // 6. GM อัปเดตการตั้งค่าฉาก (รวม visionMode และ ambientLight 3 ระดับ)
  socket.on(
    MAP_SCENE_EVENTS.UPDATE_CONFIG,
    async ({
      roomCode,
      name,
      presetId,
      backgroundUrl,
      backgroundFit,
      backgroundOpacity,
      gridOpacity,
      gridColor,
      cols,
      rows,
      fogEnabled,
      visionMode,
      ambientLight,
    } = {}) => {
      const code = roomCode || socket.data.roomCode;
      if (!code || !socket.data.isGM) return;

      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;

        if (backgroundUrl !== undefined) {
          const check = validateBackgroundUrl(backgroundUrl);
          if (!check.ok) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: check.message });
            return;
          }
          map.backgroundUrl = check.value;
          map.hasBackground = Boolean(check.value);
        }

        if (name !== undefined) {
          const cleanName = String(name).trim().slice(0, 60);
          if (cleanName) map.name = cleanName;
        }

        if (presetId !== undefined && MAP_PRESET_MAP[presetId]) {
          map.presetId = presetId;
        }

        if (['cover', 'stretch', 'contain'].includes(backgroundFit)) {
          map.backgroundFit = backgroundFit;
        }

        if (backgroundOpacity !== undefined && !Number.isNaN(Number(backgroundOpacity))) {
          map.backgroundOpacity = Math.max(0.15, Math.min(1, Number(backgroundOpacity)));
        }

        if (gridOpacity !== undefined && !Number.isNaN(Number(gridOpacity))) {
          map.gridOpacity = Math.max(0, Math.min(0.65, Number(gridOpacity)));
        }

        if (gridColor !== undefined && /^#[0-9a-fA-F]{3,8}$/.test(String(gridColor).trim())) {
          map.gridColor = String(gridColor).trim();
        }

        if (fogEnabled !== undefined) {
          map.fogEnabled = Boolean(fogEnabled);
        }

        if (visionMode !== undefined && VISION_MODES.includes(visionMode)) {
          map.visionMode = visionMode;
        }

        if (ambientLight !== undefined && VALID_AMBIENT.has(ambientLight)) {
          map.ambientLight = ambientLight;
        }

        let resized = false;
        if (cols !== undefined && !Number.isNaN(Number(cols))) {
          const nextCols = Math.max(
            MAP_LIMITS.MIN_COLS,
            Math.min(MAP_LIMITS.MAX_COLS, Math.round(Number(cols)))
          );
          if (nextCols !== map.cols) {
            map.cols = nextCols;
            resized = true;
          }
        }

        if (rows !== undefined && !Number.isNaN(Number(rows))) {
          const nextRows = Math.max(
            MAP_LIMITS.MIN_ROWS,
            Math.min(MAP_LIMITS.MAX_ROWS, Math.round(Number(rows)))
          );
          if (nextRows !== map.rows) {
            map.rows = nextRows;
            resized = true;
          }
        }

        if (resized) {
          let tokensClamped = false;
          for (const tok of map.tokens || []) {
            const span = getTokenSpan(tok);
            const clampedCol = Math.max(0, Math.min(map.cols - span, tok.col));
            const clampedRow = Math.max(0, Math.min(map.rows - span, tok.row));
            if (clampedCol !== tok.col || clampedRow !== tok.row) {
              tok.col = clampedCol;
              tok.row = clampedRow;
              tokensClamped = true;
            }
          }
          if (tokensClamped) map.markModified('tokens');

          map.spawnPoint = {
            col: Math.max(0, Math.min(map.cols - 1, Number(map.spawnPoint?.col ?? 3))),
            row: Math.max(0, Math.min(map.rows - 1, Number(map.spawnPoint?.row ?? 5))),
          };
          map.markModified('spawnPoint');

          if (Array.isArray(map.portals) && map.portals.length > 0) {
            for (const p of map.portals) {
              p.col = Math.max(0, Math.min(map.cols - 1, p.col));
              p.row = Math.max(0, Math.min(map.rows - 1, p.row));
            }
            map.markModified('portals');
          }

          if (Array.isArray(map.doors) && map.doors.length > 0) {
            map.doors = map.doors.filter(
              (d) => d.col >= 0 && d.col < map.cols && d.row >= 0 && d.row < map.rows
            );
            map.markModified('doors');
          }

          map.blockedTiles = pruneOutOfBoundsKeys(map.blockedTiles, map.cols, map.rows);
          map.lowObstacleTiles = pruneOutOfBoundsKeys(map.lowObstacleTiles, map.cols, map.rows);
          map.fogTiles = pruneOutOfBoundsKeys(map.fogTiles, map.cols, map.rows);
          map.exploredTiles = pruneOutOfBoundsKeys(map.exploredTiles, map.cols, map.rows);
          map.markModified('blockedTiles');
          map.markModified('lowObstacleTiles');
          map.markModified('fogTiles');
          map.markModified('exploredTiles');
        }

        syncExploredInMemory(map);
        await map.save();

        io.to(getSceneSocketRoom(code, map.sceneId)).emit(
          MAP_SCENE_EVENTS.STATE_UPDATE,
          map.toObject()
        );
        await emitSceneListUpdate(io, code);
      } catch (error) {
        console.error('MAP_UPDATE_CONFIG error:', error);
      }
    }
  );

  // 7. GM วาดหรือลบช่องกำแพงทึบ / สิ่งกีดขวางเตี้ย / หมอกบังตา
  socket.on(
    MAP_SCENE_EVENTS.TOGGLE_TILES,
    async ({ roomCode, layer = 'wall', action = 'toggle', tiles = [] } = {}) => {
      const code = roomCode || socket.data.roomCode;
      if (!code || !socket.data.isGM || !Array.isArray(tiles) || tiles.length === 0) return;

      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;

        const field =
          layer === 'fog'
            ? 'fogTiles'
            : layer === 'low_obstacle'
              ? 'lowObstacleTiles'
              : 'blockedTiles';
        const set = new Set(map[field] || []);
        const otherObstacleField =
          field === 'blockedTiles'
            ? 'lowObstacleTiles'
            : field === 'lowObstacleTiles'
              ? 'blockedTiles'
              : null;
        const otherSet = otherObstacleField ? new Set(map[otherObstacleField] || []) : null;

        for (const t of tiles.slice(0, 120)) {
          const c = Math.round(Number(t?.col));
          const r = Math.round(Number(t?.row));
          if (
            !Number.isFinite(c) ||
            !Number.isFinite(r) ||
            c < 0 ||
            c >= map.cols ||
            r < 0 ||
            r >= map.rows
          ) {
            continue;
          }
          const key = tileKey(c, r);
          if (action === 'add') {
            set.add(key);
            if (otherSet) otherSet.delete(key);
          } else if (action === 'remove') {
            set.delete(key);
            if (otherSet && layer === 'wall') otherSet.delete(key);
          } else if (set.has(key)) {
            set.delete(key);
          } else {
            set.add(key);
            if (otherSet) otherSet.delete(key);
          }
        }

        map[field] = Array.from(set);
        map.markModified(field);
        if (otherObstacleField && otherSet) {
          map[otherObstacleField] = Array.from(otherSet);
          map.markModified(otherObstacleField);
        }
        if (layer === 'fog' && action === 'add' && !map.fogEnabled) {
          map.fogEnabled = true;
        }

        await map.save();

        io.to(getSceneSocketRoom(code, map.sceneId)).emit(
          VISION_EVENTS.PATCH,
          buildVisionPatch(map)
        );
      } catch (error) {
        console.error('MAP_TOGGLE_TILES error:', error);
      }
    }
  );

  // 8. GM ปูหมอกบังตาเต็มทั้งกระดาน
  socket.on(MAP_SCENE_EVENTS.FOG_FILL_ALL, async ({ roomCode } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !socket.data.isGM) return;

    try {
      const map = await getTargetSceneForSocket(socket, code);
      if (!map) return;

      const allKeys = [];
      for (let c = 0; c < map.cols; c++) {
        for (let r = 0; r < map.rows; r++) {
          allKeys.push(tileKey(c, r));
        }
      }
      map.fogEnabled = true;
      map.fogTiles = allKeys;
      map.markModified('fogTiles');
      await map.save();

      io.to(getSceneSocketRoom(code, map.sceneId)).emit(
        VISION_EVENTS.PATCH,
        buildVisionPatch(map)
      );
      await emitSceneListUpdate(io, code);
    } catch (error) {
      console.error('MAP_FOG_FILL_ALL error:', error);
    }
  });

  // 9. GM ล้างหมอกบังตาทั้งหมด
  socket.on(MAP_SCENE_EVENTS.FOG_CLEAR_ALL, async ({ roomCode, disableFog = false } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !socket.data.isGM) return;

    try {
      const map = await getTargetSceneForSocket(socket, code);
      if (!map) return;

      map.fogTiles = [];
      if (disableFog) map.fogEnabled = false;
      map.markModified('fogTiles');
      await map.save();

      io.to(getSceneSocketRoom(code, map.sceneId)).emit(
        VISION_EVENTS.PATCH,
        buildVisionPatch(map)
      );
      await emitSceneListUpdate(io, code);
    } catch (error) {
      console.error('MAP_FOG_CLEAR_ALL error:', error);
    }
  });

  // 10. GM ล้างช่องสิ่งกีดขวางทั้งหมด (กำแพง + สิ่งกีดขวางเตี้ย)
  socket.on(MAP_SCENE_EVENTS.WALLS_CLEAR_ALL, async ({ roomCode } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !socket.data.isGM) return;

    try {
      const map = await getTargetSceneForSocket(socket, code);
      if (!map) return;

      map.blockedTiles = [];
      map.lowObstacleTiles = [];
      map.markModified('blockedTiles');
      map.markModified('lowObstacleTiles');
      await map.save();

      io.to(getSceneSocketRoom(code, map.sceneId)).emit(
        VISION_EVENTS.PATCH,
        buildVisionPatch(map)
      );
    } catch (error) {
      console.error('MAP_WALLS_CLEAR_ALL error:', error);
    }
  });

  // 11. GM ปักหรือสลับวางประตูบนช่องตาราง
  socket.on(VISION_EVENTS.DOOR_UPSERT, async ({ roomCode, col, row, label = '' } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !socket.data.isGM) return;

    try {
      const map = await getTargetSceneForSocket(socket, code);
      if (!map) return;

      const safeCol = Math.max(0, Math.min(map.cols - 1, Math.round(Number(col) || 0)));
      const safeRow = Math.max(0, Math.min(map.rows - 1, Math.round(Number(row) || 0)));
      const key = tileKey(safeCol, safeRow);

      if (!Array.isArray(map.doors)) map.doors = [];
      const existing = map.doors.find((d) => d.col === safeCol && d.row === safeRow);

      if (existing) {
        existing.open = !existing.open;
      } else {
        map.doors.push({
          id: crypto.randomUUID(),
          col: safeCol,
          row: safeRow,
          open: false,
          label: String(label || '').trim().slice(0, 24),
        });
        map.blockedTiles = (map.blockedTiles || []).filter((k) => k !== key);
        map.lowObstacleTiles = (map.lowObstacleTiles || []).filter((k) => k !== key);
        map.markModified('blockedTiles');
        map.markModified('lowObstacleTiles');
      }

      map.markModified('doors');
      syncExploredInMemory(map);
      await map.save();

      io.to(getSceneSocketRoom(code, map.sceneId)).emit(
        VISION_EVENTS.PATCH,
        buildVisionPatch(map)
      );
      await emitSceneListUpdate(io, code);
    } catch (error) {
      console.error('DOOR_UPSERT error:', error);
    }
  });

  // 12. GM แตะสลับ เปิด ↔ ปิด ประตู
  socket.on(VISION_EVENTS.DOOR_TOGGLE, async ({ roomCode, doorId } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !doorId || !socket.data.isGM) return;

    try {
      const map = await getTargetSceneForSocket(socket, code);
      if (!map) return;

      const door = (map.doors || []).find((d) => d.id === doorId);
      if (!door) return;

      door.open = !door.open;
      map.markModified('doors');
      syncExploredInMemory(map);
      await map.save();

      io.to(getSceneSocketRoom(code, map.sceneId)).emit(
        VISION_EVENTS.PATCH,
        buildVisionPatch(map)
      );
    } catch (error) {
      console.error('DOOR_TOGGLE error:', error);
    }
  });

  // 13. GM ลบประตูออกจากกระดาน
  socket.on(VISION_EVENTS.DOOR_DELETE, async ({ roomCode, doorId } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !doorId || !socket.data.isGM) return;

    try {
      const map = await getTargetSceneForSocket(socket, code);
      if (!map) return;

      map.doors = (map.doors || []).filter((d) => d.id !== doorId);
      map.markModified('doors');
      syncExploredInMemory(map);
      await map.save();

      io.to(getSceneSocketRoom(code, map.sceneId)).emit(
        VISION_EVENTS.PATCH,
        buildVisionPatch(map)
      );
      await emitSceneListUpdate(io, code);
    } catch (error) {
      console.error('DOOR_DELETE error:', error);
    }
  });

  // 14. เฉพาะ GM กดเปิด/ปรับแหล่งแสงสว่างบนโทเคน (อิงจากคบเพลิงหรือเวทแสง)
  socket.on(
    VISION_EVENTS.TOKEN_LIGHT_TOGGLE,
    async ({ roomCode, tokenId, lightRadiusFt = 0, lightColor = '#FB923C' } = {}) => {
      const code = roomCode || socket.data.roomCode;
      if (!code || !tokenId) return;

      if (!socket.data.isGM) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: 'แหล่งแสงสว่างต้องให้ GM เป็นผู้เปิดให้ตามคบเพลิงหรือเวทแสง',
        });
        return;
      }

      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;

        const token = (map.tokens || []).find((t) => t.id === tokenId);
        if (!token) return;

        token.lightRadiusFt = Math.max(0, Math.min(12, Math.round(Number(lightRadiusFt) || 0)));
        if (/^#[0-9a-fA-F]{3,8}$/.test(String(lightColor || '').trim())) {
          token.lightColor = String(lightColor).trim();
        }
        map.markModified('tokens');
        const exploredChanged = syncExploredInMemory(map);
        await map.save();

        const sceneChannel = getSceneSocketRoom(code, map.sceneId);
        io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_UPDATE, {
          tokens: map.tokens,
          zones: map.zones || [],
        });
        if (exploredChanged) {
          io.to(sceneChannel).emit(VISION_EVENTS.EXPLORED_UPDATE, {
            sceneId: map.sceneId,
            exploredTiles: map.exploredTiles,
          });
        }
      } catch (error) {
        console.error('TOKEN_LIGHT_TOGGLE error:', error);
      }
    }
  );

  // 15. GM ปรับระยะ Darkvision หรือแสงสว่างของโทเคน
  socket.on(
    VISION_EVENTS.TOKEN_VISION_UPDATE,
    async ({ roomCode, tokenId, darkvisionFt, lightRadiusFt, lightColor } = {}) => {
      const code = roomCode || socket.data.roomCode;
      if (!code || !tokenId || !socket.data.isGM) return;

      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;

        const token = (map.tokens || []).find((t) => t.id === tokenId);
        if (!token) return;

        if (darkvisionFt !== undefined && !Number.isNaN(Number(darkvisionFt))) {
          token.darkvisionFt = Math.max(0, Math.min(16, Math.round(Number(darkvisionFt))));
        }
        if (lightRadiusFt !== undefined && !Number.isNaN(Number(lightRadiusFt))) {
          token.lightRadiusFt = Math.max(0, Math.min(12, Math.round(Number(lightRadiusFt))));
        }
        if (lightColor && /^#[0-9a-fA-F]{3,8}$/.test(String(lightColor).trim())) {
          token.lightColor = String(lightColor).trim();
        }

        map.markModified('tokens');
        const exploredChanged = syncExploredInMemory(map);
        await map.save();

        const sceneChannel = getSceneSocketRoom(code, map.sceneId);
        io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_UPDATE, {
          tokens: map.tokens,
          zones: map.zones || [],
        });
        if (exploredChanged) {
          io.to(sceneChannel).emit(VISION_EVENTS.EXPLORED_UPDATE, {
            sceneId: map.sceneId,
            exploredTiles: map.exploredTiles,
          });
        }
      } catch (error) {
        console.error('TOKEN_VISION_UPDATE error:', error);
      }
    }
  );

  // 16. GM รีเซ็ตพื้นที่ที่สำรวจแล้ว
  socket.on(VISION_EVENTS.EXPLORED_RESET, async ({ roomCode } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !socket.data.isGM) return;

    try {
      const map = await getTargetSceneForSocket(socket, code);
      if (!map) return;

      map.exploredTiles = [];
      syncExploredInMemory(map);
      map.markModified('exploredTiles');
      await map.save();

      io.to(getSceneSocketRoom(code, map.sceneId)).emit(VISION_EVENTS.EXPLORED_UPDATE, {
        sceneId: map.sceneId,
        exploredTiles: map.exploredTiles,
      });
    } catch (error) {
      console.error('EXPLORED_RESET error:', error);
    }
  });
}