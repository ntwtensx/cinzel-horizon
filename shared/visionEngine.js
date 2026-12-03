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
  const c = Math.round(Number(col) || 0);
  const r = Math.round(Number(row) || 0);
  const key = tileKey(c, r);
  const closedDoor = (map?.doors || []).find(
    (d) => d && !d.open && d.col === c && d.row === r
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

// หาช่องว่างที่ใกล้ที่สุดรองรับทั้งขนาด 1×1 และบอส 2×2 (ใช้ตอนเสกโทเคนและ Auto-Snap ก่อนเริ่มศึก)
export function findNearestFreeFootprint(
  map,
  occupiedSet = new Set(),
  preferredCol = 3,
  preferredRow = 5,
  size = 1
) {
  const cols = Number(map?.cols || BOARD_CONFIG.DEFAULT_COLS);
  const rows = Number(map?.rows || BOARD_CONFIG.DEFAULT_ROWS);
  const span = Number(size) === 2 ? 2 : 1;
  const maxCol = Math.max(0, cols - span);
  const maxRow = Math.max(0, rows - span);
  const blocked = buildMovementBlockedSet(map);

  const originCol = Math.max(0, Math.min(maxCol, Math.round(Number(preferredCol) || 0)));
  const originRow = Math.max(0, Math.min(maxRow, Math.round(Number(preferredRow) || 0)));

  const canFit = (c, row) => {
    for (let dc = 0; dc < span; dc++) {
      for (let dr = 0; dr < span; dr++) {
        const key = tileKey(c + dc, row + dr);
        if (blocked.has(key) || occupiedSet.has(key)) return false;
      }
    }
    return true;
  };

  const markFit = (c, row) => {
    for (let dc = 0; dc < span; dc++) {
      for (let dr = 0; dr < span; dr++) {
        occupiedSet.add(tileKey(c + dc, row + dr));
      }
    }
  };

  const maxRadius = Math.max(cols, rows);
  for (let r = 0; r <= maxRadius; r++) {
    for (let dr = -r; dr <= r; dr++) {
      for (let dc = -r; dc <= r; dc++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== r) continue;
        const c = originCol + dc;
        const row = originRow + dr;
        if (c < 0 || c > maxCol || row < 0 || row > maxRow) continue;
        if (canFit(c, row)) {
          markFit(c, row);
          return { col: c, row };
        }
      }
    }
  }

  markFit(originCol, originRow);
  return { col: originCol, row: originRow };
}

// ตรวจสอบแนวสายตา (Bresenham Line + กันมองลอดซอกมุมกำแพงทแยง — ปัดเป็นจำนวนเต็มเสมอเพื่อกันลูปค้าง)
export function hasLineOfSight(rawX0, rawY0, rawX1, rawY1, opaqueSet) {
  const x0 = Math.round(Number(rawX0) || 0);
  const y0 = Math.round(Number(rawY0) || 0);
  const x1 = Math.round(Number(rawX1) || 0);
  const y1 = Math.round(Number(rawY1) || 0);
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

    if (movedX && movedY) {
      if (opaqueSet.has(tileKey(cx, prevY)) && opaqueSet.has(tileKey(prevX, cy))) {
        return false;
      }
    }

    if (cx === x1 && cy === y1) {
      return true;
    }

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
  const lightLevels = new Map();

  const lightTokens = (tokens || []).filter(
    (t) => Number(t?.lightRadiusFt || 0) > 0 && (t.hp ?? 1) > 0
  );
  if (lightTokens.length === 0) return lightLevels;

  for (const src of lightTokens) {
    const srcCol = Math.max(0, Math.min(cols - 1, Math.round(Number(src.col) || 0)));
    const srcRow = Math.max(0, Math.min(rows - 1, Math.round(Number(src.row) || 0)));
    const brightR = Math.max(1, Math.min(12, Math.round(Number(src.lightRadiusFt))));
    const dimR = brightR + DIM_LIGHT_EXTRA_FT;

    const minC = Math.max(0, srcCol - dimR);
    const maxC = Math.min(cols - 1, srcCol + dimR);
    const minR = Math.max(0, srcRow - dimR);
    const maxR = Math.min(rows - 1, srcRow + dimR);

    for (let c = minC; c <= maxC; c++) {
      for (let r = minR; r <= maxR; r++) {
        const dist = getGridDistanceFt(srcCol, srcRow, c, r);
        if (dist > dimR) continue;

        const key = tileKey(c, r);
        const targetLevel = dist <= brightR ? 'bright' : 'dim';
        if (lightLevels.get(key) === 'bright') continue;
        if (targetLevel === 'dim' && lightLevels.get(key) === 'dim') continue;

        if (hasLineOfSight(srcCol, srcRow, c, r, opaqueSet)) {
          lightLevels.set(key, targetLevel);
        }
      }
    }
  }

  return lightLevels;
}

// คำนวณการมองเห็นทั้งกระดาน (รองรับพิกัดทศนิยมช่วงวางอิสระนอกการต่อสู้)
export function computeSceneVisibility(map, allTokens = [], viewerTokens = []) {
  const cols = Number(map?.cols || BOARD_CONFIG.DEFAULT_COLS);
  const rows = Number(map?.rows || BOARD_CONFIG.DEFAULT_ROWS);
  const ambientLight = map?.ambientLight || 'bright';
  const opaqueSet = buildOpaqueTileSet(map);
  const exploredSet = new Set(map?.exploredTiles || []);
  const lightMap = computeLightMap(map, allTokens, opaqueSet);

  const visibleLevels = new Map();
  const viewers = (viewerTokens || []).filter(Boolean);

  for (const viewer of viewers) {
    const vCol = Math.max(0, Math.min(cols - 1, Math.round(Number(viewer.col) || 0)));
    const vRow = Math.max(0, Math.min(rows - 1, Math.round(Number(viewer.row) || 0)));
    const darkvisionFt = Math.max(0, Math.round(Number(viewer.darkvisionFt || 0)));

    const minC = Math.max(0, vCol - MAX_VISION_RANGE_FT);
    const maxC = Math.min(cols - 1, vCol + MAX_VISION_RANGE_FT);
    const minR = Math.max(0, vRow - MAX_VISION_RANGE_FT);
    const maxR = Math.min(rows - 1, vRow + MAX_VISION_RANGE_FT);

    for (let c = minC; c <= maxC; c++) {
      for (let r = minR; r <= maxR; r++) {
        const dist = getGridDistanceFt(vCol, vRow, c, r);
        if (dist > MAX_VISION_RANGE_FT) continue;

        const key = tileKey(c, r);
        const lightHere = lightMap.get(key) || null;

        let potentialLevel = null;
        if (ambientLight === 'bright') {
          potentialLevel = 'bright';
        } else if (ambientLight === 'dim') {
          potentialLevel = lightHere === 'bright' ? 'bright' : 'dim';
        } else {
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

        if (hasLineOfSight(vCol, vRow, c, r, opaqueSet)) {
          visibleLevels.set(key, potentialLevel);
        }
      }
    }
  }

  let isInDarkness = false;
  if (ambientLight === 'dark' && viewers.length > 0) {
    isInDarkness = viewers.every((v) => {
      const vCol = Math.max(0, Math.min(cols - 1, Math.round(Number(v.col) || 0)));
      const vRow = Math.max(0, Math.min(rows - 1, Math.round(Number(v.row) || 0)));
      const hasDv = Number(v.darkvisionFt || 0) > 0;
      const hasOwnLight = Number(v.lightRadiusFt || 0) > 0;
      const standingLight = lightMap.get(tileKey(vCol, vRow));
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