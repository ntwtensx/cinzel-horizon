import { BOARD_CONFIG, getGridDistanceFt } from './gameRules.js';
import { tileKey } from './mapPresets.js';

const MAX_VISION_RANGE_FT = 24;
const DIM_LIGHT_EXTRA_FT = 2;

// ช่องที่บังสายตา: กำแพงทึบ + ประตูที่ยังปิดอยู่ (สิ่งกีดขวางเตี้ยไม่บังสายตา)
export function buildOpaqueTileSet(map) {
  const opaque = new Set(map?.blockedTiles || []);
  for (const door of map?.doors || []) {
    if (door && !door.open) {
      opaque.add(tileKey(door.col, door.row));
    }
  }
  return opaque;
}

// ช่องที่กันการเดิน/วาร์ป: กำแพงทึบ + สิ่งกีดขวางเตี้ย + ประตูที่ปิดอยู่
export function buildMovementBlockedSet(map) {
  const blocked = new Set(map?.blockedTiles || []);
  for (const key of map?.lowObstacleTiles || []) {
    blocked.add(key);
  }
  for (const door of map?.doors || []) {
    if (door && !door.open) {
      blocked.add(tileKey(door.col, door.row));
    }
  }
  return blocked;
}

// เช็กสาเหตุที่เดินทับช่องนี้ไม่ได้ เพื่อส่งข้อความแจ้งเตือนภาษาไทยที่ตรงจุด
export function getMovementBlockReason(map, col, row) {
  const key = tileKey(col, row);
  const closedDoor = (map?.doors || []).find(
    (d) => d && !d.open && d.col === col && d.row === row
  );
  if (closedDoor) {
    return `🚪 ประตู${closedDoor.label ? ` "${closedDoor.label}"` : ''} ปิดอยู่ ไม่สามารถเดินทะลุได้`;
  }
  if ((map?.blockedTiles || []).includes(key)) {
    return '🧱 ช่องนั้นเป็นกำแพงทึบ ไม่สามารถเดินทับได้';
  }
  if ((map?.lowObstacleTiles || []).includes(key)) {
    return '🌊 ช่องนั้นเป็นสิ่งกีดขวาง ไม่สามารถเดินทับได้';
  }
  return '';
}

// ตรวจสอบแนวสายตา (Bresenham Line + กันมองลอดซอกมุมกำแพงทแยง)
// หมายเหตุ: มองเห็นตัวกำแพง/ประตูที่อยู่ปลายทางได้ แต่จะถูกบังไม่ให้เห็นช่องด้านหลัง
export function hasLineOfSight(x0, y0, x1, y1, opaqueSet) {
  if (x0 === x1 && y0 === y1) return true;

  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;

  let err = dx - dy;
  let cx = x0;
  let cy = y0;

  while (cx !== x1 || cy !== y1) {
    const prevX = cx;
    const prevY = cy;
    const e2 = err * 2;
    let movedX = false;
    let movedY = false;

    if (e2 > -dy) {
      err -= dy;
      cx += sx;
      movedX = true;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
      movedY = true;
    }

    // กันการมองลอดซอกมุมระหว่างกำแพง 2 ช่องที่แตะกันแนวทแยง
    if (movedX && movedY) {
      if (opaqueSet.has(tileKey(cx, prevY)) && opaqueSet.has(tileKey(prevX, cy))) {
        return false;
      }
    }

    // ถึงจุดหมายแล้ว -> อนุญาตให้เห็นตัวกำแพงหรือประตูบานนั้นได้
    if (cx === x1 && cy === y1) {
      return true;
    }

    // ช่องระหว่างทางเป็นกำแพงทึบหรือประตูปิด -> บังสายตา
    if (opaqueSet.has(tileKey(cx, cy))) {
      return false;
    }
  }

  return true;
}

// คำนวณพื้นที่ที่ได้รับแสงสว่างร่วมกันจากคบเพลิง/ตะเกียงของทุกโทเคนบนฉาก
export function computeLightMap(map, tokens = [], opaqueSet) {
  const cols = Number(map?.cols || BOARD_CONFIG.DEFAULT_COLS);
  const rows = Number(map?.rows || BOARD_CONFIG.DEFAULT_ROWS);
  const lightLevels = new Map(); // tileKey -> 'bright' | 'dim'

  const lightTokens = (tokens || []).filter(
    (t) => Number(t?.lightRadiusFt || 0) > 0 && (t.hp ?? 1) > 0
  );
  if (lightTokens.length === 0) return lightLevels;

  for (const src of lightTokens) {
    const brightR = Math.max(1, Math.min(12, Math.round(Number(src.lightRadiusFt))));
    const dimR = brightR + DIM_LIGHT_EXTRA_FT;

    const minC = Math.max(0, src.col - dimR);
    const maxC = Math.min(cols - 1, src.col + dimR);
    const minR = Math.max(0, src.row - dimR);
    const maxR = Math.min(rows - 1, src.row + dimR);

    for (let c = minC; c <= maxC; c++) {
      for (let r = minR; r <= maxR; r++) {
        const dist = getGridDistanceFt(src.col, src.row, c, r);
        if (dist > dimR) continue;

        const key = tileKey(c, r);
        const targetLevel = dist <= brightR ? 'bright' : 'dim';
        if (lightLevels.get(key) === 'bright') continue;
        if (targetLevel === 'dim' && lightLevels.get(key) === 'dim') continue;

        if (hasLineOfSight(src.col, src.row, c, r, opaqueSet)) {
          lightLevels.set(key, targetLevel);
        }
      }
    }
  }

  return lightLevels;
}

// คำนวณการมองเห็นทั้งกระดานสำหรับผู้ชม (1 ฮีโร่ หรือกลุ่มฮีโร่ในปาร์ตี้)
// คืนสถานะแต่ละช่อง: 'bright' | 'dim' | 'explored' | 'unseen'
export function computeSceneVisibility(map, allTokens = [], viewerTokens = []) {
  const cols = Number(map?.cols || BOARD_CONFIG.DEFAULT_COLS);
  const rows = Number(map?.rows || BOARD_CONFIG.DEFAULT_ROWS);
  const ambientLight = map?.ambientLight || 'bright';
  const opaqueSet = buildOpaqueTileSet(map);
  const exploredSet = new Set(map?.exploredTiles || []);
  const lightMap = computeLightMap(map, allTokens, opaqueSet);

  const visibleLevels = new Map(); // tileKey -> 'bright' | 'dim'
  const viewers = (viewerTokens || []).filter(Boolean);

  for (const viewer of viewers) {
    const darkvisionFt = Math.max(0, Math.round(Number(viewer.darkvisionFt || 0)));
    const minC = Math.max(0, viewer.col - MAX_VISION_RANGE_FT);
    const maxC = Math.min(cols - 1, viewer.col + MAX_VISION_RANGE_FT);
    const minR = Math.max(0, viewer.row - MAX_VISION_RANGE_FT);
    const maxR = Math.min(rows - 1, viewer.row + MAX_VISION_RANGE_FT);

    for (let c = minC; c <= maxC; c++) {
      for (let r = minR; r <= maxR; r++) {
        const dist = getGridDistanceFt(viewer.col, viewer.row, c, r);
        if (dist > MAX_VISION_RANGE_FT) continue;

        const key = tileKey(c, r);
        const lightHere = lightMap.get(key) || null;

        // กำหนดระดับความสว่างที่เป็นไปได้ของช่องนี้ก่อนยิง Raycast เพื่อลดจำนวนการเช็ก LOS
        let potentialLevel = null;
        if (ambientLight === 'bright') {
          potentialLevel = 'bright';
        } else if (ambientLight === 'dim') {
          potentialLevel = lightHere === 'bright' ? 'bright' : 'dim';
        } else {
          // โหมดมืดสนิท (Pitch Dark): พึ่งแสงร่วม (คบเพลิง/ตะเกียง) หรือ Darkvision หรือสัมผัสระยะ 1 ช่อง
          if (lightHere === 'bright') {
            potentialLevel = 'bright';
          } else if (lightHere === 'dim') {
            potentialLevel = 'dim';
          } else if (darkvisionFt > 0 && dist <= darkvisionFt) {
            potentialLevel = 'dim';
          } else if (dist <= 1) {
            potentialLevel = 'dim';
          }
        }

        if (!potentialLevel) continue;
        if (visibleLevels.get(key) === 'bright') continue;
        if (potentialLevel === 'dim' && visibleLevels.get(key) === 'dim') continue;

        if (hasLineOfSight(viewer.col, viewer.row, c, r, opaqueSet)) {
          visibleLevels.set(key, potentialLevel);
        }
      }
    }
  }

  // ตรวจสอบว่าตัวละครของผู้เล่นกำลังยืนอยู่ในความมืดสนิทโดยไม่มีแสงและไม่มี Darkvision หรือไม่
  let isInDarkness = false;
  if (ambientLight === 'dark' && viewers.length > 0) {
    isInDarkness = viewers.every((v) => {
      const hasDv = Number(v.darkvisionFt || 0) > 0;
      const hasOwnLight = Number(v.lightRadiusFt || 0) > 0;
      const standingLight = lightMap.get(tileKey(v.col, v.row));
      return !hasDv && !hasOwnLight && !standingLight;
    });
  }

  const tileStates = new Map();
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const key = tileKey(c, r);
      const vis = visibleLevels.get(key);
      if (vis) {
        tileStates.set(key, vis);
      } else if (exploredSet.has(key)) {
        tileStates.set(key, 'explored');
      } else {
        tileStates.set(key, 'unseen');
      }
    }
  }

  return {
    tileStates,
    visibleKeys: new Set(visibleLevels.keys()),
    lightMap,
    isInDarkness,
  };
}

// ใช้ฝั่ง Server เพื่อรวมช่องที่ฮีโร่ทุกคนมองเห็นเข้ากับ exploredTiles ที่บันทึกไว้ในฉาก
export function computeMergedExploredTiles(map, allTokens = []) {
  const livingHeroes = (allTokens || []).filter(
    (t) => t.role === 'hero' && (t.hp ?? 0) > 0
  );
  const current = new Set(map?.exploredTiles || []);
  if (livingHeroes.length === 0) {
    return { exploredTiles: Array.from(current), changed: false };
  }

  const { visibleKeys } = computeSceneVisibility(map, allTokens, livingHeroes);
  let changed = false;
  for (const key of visibleKeys) {
    if (!current.has(key)) {
      current.add(key);
      changed = true;
    }
  }

  return { exploredTiles: Array.from(current), changed };
}