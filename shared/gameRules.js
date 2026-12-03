export const BOARD_CONFIG = {
  TILE_SIZE: 64,       // 1 ช่องกริด = 64px
  FEET_PER_TILE: 1,    // กติกา Cinzel Horizon: 1 ช่อง = 1 ft (รอบตัว 3x3 = รัศมี 1 ft)
  DEFAULT_COLS: 24,
  DEFAULT_ROWS: 16,
  DEFAULT_SPEED_FT: 6, // ระยะเดินมาตรฐาน 6 ช่อง = 6 ft
};

export function getAbilityModifier(score = 10) {
  return Math.floor((score - 10) / 2);
}

export function formatMod(mod) {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export function getTokenSpan(token) {
  return Number(token?.size) === 2 ? 2 : 1;
}

export function snapToGrid(pixelX, pixelY, tileSize = BOARD_CONFIG.TILE_SIZE) {
  const col = Math.max(0, Math.floor(pixelX / tileSize));
  const row = Math.max(0, Math.floor(pixelY / tileSize));
  return {
    col,
    row,
    x: col * tileSize + tileSize / 2,
    y: row * tileSize + tileSize / 2,
  };
}

// แปลงพิกัดจุดศูนย์กลางของโทเคน (รองรับทั้ง 1×1, บอส 2×2 และโหมดวางอิสระนอกการต่อสู้)
export function getTokenCenterPx(token, tileSize = BOARD_CONFIG.TILE_SIZE) {
  const span = getTokenSpan(token);
  const col = Number(token?.col ?? 0);
  const row = Number(token?.row ?? 0);
  return {
    x: (col + span / 2) * tileSize,
    y: (row + span / 2) * tileSize,
  };
}

// แปลงพิกัดพิกเซลกลับเป็น col/row (snap=true ใช้ตอนต่อสู้ / snap=false วางอิสระทศนิยม 2 ตำแหน่ง)
export function pxToTokenGridPos(
  pixelX,
  pixelY,
  size = 1,
  cols = BOARD_CONFIG.DEFAULT_COLS,
  rows = BOARD_CONFIG.DEFAULT_ROWS,
  tileSize = BOARD_CONFIG.TILE_SIZE,
  snap = true
) {
  const span = Number(size) === 2 ? 2 : 1;
  const maxCol = Math.max(0, cols - span);
  const maxRow = Math.max(0, rows - span);

  const rawCol = pixelX / tileSize - span / 2;
  const rawRow = pixelY / tileSize - span / 2;

  const col = snap
    ? Math.max(0, Math.min(maxCol, Math.round(rawCol)))
    : Math.max(0, Math.min(maxCol, Math.round(rawCol * 100) / 100));
  const row = snap
    ? Math.max(0, Math.min(maxRow, Math.round(rawRow)))
    : Math.max(0, Math.min(maxRow, Math.round(rawRow * 100) / 100));

  return {
    col,
    row,
    x: (col + span / 2) * tileSize,
    y: (row + span / 2) * tileSize,
  };
}

// คืนรายการช่องตารางจำนวนเต็มที่โทเคนนี้ครอบครองอยู่ (1 ช่อง หรือ 4 ช่องสำหรับบอส 2×2)
export function getTokenOccupiedTiles(token) {
  const span = getTokenSpan(token);
  const baseCol = Math.round(Number(token?.col ?? 0));
  const baseRow = Math.round(Number(token?.row ?? 0));
  const tiles = [];
  for (let dc = 0; dc < span; dc++) {
    for (let dr = 0; dr < span; dr++) {
      tiles.push({ col: baseCol + dc, row: baseRow + dr });
    }
  }
  return tiles;
}

// ระยะห่างแบบกริด (Chebyshev): รอบตัว 8 ทิศ (3x3) = 1 ft
export function getGridDistanceFt(fromCol, fromRow, toCol, toRow) {
  const tiles = Math.max(Math.abs(toCol - fromCol), Math.abs(toRow - fromRow));
  return tiles * BOARD_CONFIG.FEET_PER_TILE;
}

// ระยะห่างระหว่างโทเคน 2 ตัวโดยวัดจากขอบที่ใกล้ที่สุด (รองรับบอส 2×2)
export function getTokenDistanceFt(tokenA, tokenB) {
  if (!tokenA || !tokenB) return 0;
  const tilesA = getTokenOccupiedTiles(tokenA);
  const tilesB = getTokenOccupiedTiles(tokenB);
  let best = Infinity;
  for (const a of tilesA) {
    for (const b of tilesB) {
      const d = getGridDistanceFt(a.col, a.row, b.col, b.row);
      if (d < best) best = d;
    }
  }
  return Number.isFinite(best) ? best : 0;
}

export function isWithinRadiusFt(originCol, originRow, targetCol, targetRow, radiusFt) {
  return getGridDistanceFt(originCol, originRow, targetCol, targetRow) <= radiusFt;
}

export function gridToCenterPx(col, row, tileSize = BOARD_CONFIG.TILE_SIZE) {
  return {
    x: col * tileSize + tileSize / 2,
    y: row * tileSize + tileSize / 2,
  };
}

export function isInsideBoard(col, row, cols = BOARD_CONFIG.DEFAULT_COLS, rows = BOARD_CONFIG.DEFAULT_ROWS) {
  return Number.isInteger(col) && Number.isInteger(row) && col >= 0 && col < cols && row >= 0 && row < rows;
}

// ตรวจว่าช่องนี้มีโทเคนที่ยังมีชีวิตยืนขวางอยู่หรือไม่ (รองรับพื้นที่ 2×2)
export function isTileOccupied(tokens = [], col, row, ignoreTokenId = '') {
  return tokens.some((t) => {
    if (t.id === ignoreTokenId || (t.hp ?? 0) <= 0) return false;
    const span = getTokenSpan(t);
    const baseCol = Math.round(Number(t.col ?? 0));
    const baseRow = Math.round(Number(t.row ?? 0));
    return col >= baseCol && col < baseCol + span && row >= baseRow && row < baseRow + span;
  });
}

// ดึงเป้าหมายเข้าหาจุดศูนย์กลางทีละช่อง (ใช้กับ Thorn Whip)
export function stepTowardTile(
  fromCol,
  fromRow,
  toCol,
  toRow,
  steps = 1,
  cols = BOARD_CONFIG.DEFAULT_COLS,
  rows = BOARD_CONFIG.DEFAULT_ROWS,
  tokens = [],
  ignoreTokenId = ''
) {
  let curCol = Math.round(fromCol);
  let curRow = Math.round(fromRow);

  for (let i = 0; i < steps; i++) {
    if (getGridDistanceFt(curCol, curRow, toCol, toRow) <= 1) break;
    const dc = Math.sign(toCol - curCol);
    const dr = Math.sign(toRow - curRow);
    const candidates = [
      { col: curCol + dc, row: curRow + dr },
      ...(dc !== 0 && dr !== 0
        ? [
            { col: curCol + dc, row: curRow },
            { col: curCol, row: curRow + dr },
          ]
        : []),
    ];

    let stepped = false;
    for (const c of candidates) {
      if (!isInsideBoard(c.col, c.row, cols, rows)) continue;
      if (c.col === toCol && c.row === toRow) continue;
      if (!isTileOccupied(tokens, c.col, c.row, ignoreTokenId)) {
        curCol = c.col;
        curRow = c.row;
        stepped = true;
        break;
      }
    }
    if (!stepped) break;
  }

  return { col: curCol, row: curRow, moved: curCol !== fromCol || curRow !== fromRow };
}

// ผลักหรือกระโดดถอยออกจากจุดศูนย์กลางทีละช่อง (ใช้กับ Grand Finale / Shadow Evasion)
export function stepAwayFromTile(
  originCol,
  originRow,
  targetCol,
  targetRow,
  steps = 1,
  cols = BOARD_CONFIG.DEFAULT_COLS,
  rows = BOARD_CONFIG.DEFAULT_ROWS,
  tokens = [],
  ignoreTokenId = ''
) {
  let curCol = Math.round(targetCol);
  let curRow = Math.round(targetRow);

  for (let i = 0; i < steps; i++) {
    let dc = Math.sign(curCol - originCol);
    let dr = Math.sign(curRow - originRow);
    if (dc === 0 && dr === 0) dc = 1;

    const candidates = [
      { col: curCol + dc, row: curRow + dr },
      ...(dc !== 0 && dr !== 0
        ? [
            { col: curCol + dc, row: curRow },
            { col: curCol, row: curRow + dr },
          ]
        : []),
      ...(dc === 0
        ? [
            { col: curCol + 1, row: curRow + dr },
            { col: curCol - 1, row: curRow + dr },
          ]
        : []),
      ...(dr === 0
        ? [
            { col: curCol + dc, row: curRow + 1 },
            { col: curCol + dc, row: curRow - 1 },
          ]
        : []),
    ];

    let stepped = false;
    for (const c of candidates) {
      if (!isInsideBoard(c.col, c.row, cols, rows)) continue;
      if (!isTileOccupied(tokens, c.col, c.row, ignoreTokenId)) {
        curCol = c.col;
        curRow = c.row;
        stepped = true;
        break;
      }
    }
    if (!stepped) break;
  }

  return { col: curCol, row: curRow, moved: curCol !== targetCol || curRow !== targetRow };
}

// หาช่องว่างประชิดเป้าหมาย (ห่าง 1 ft) ที่ใกล้ผู้พุ่งมากที่สุด (ใช้กับ Razor Dash)
export function findDashAdjacentTile(
  casterCol,
  casterRow,
  targetCol,
  targetRow,
  cols = BOARD_CONFIG.DEFAULT_COLS,
  rows = BOARD_CONFIG.DEFAULT_ROWS,
  tokens = [],
  casterId = ''
) {
  if (getGridDistanceFt(casterCol, casterRow, targetCol, targetRow) <= 1) {
    return { col: casterCol, row: casterRow, moved: false };
  }

  let best = null;
  let bestScore = Infinity;

  for (let dc = -1; dc <= 1; dc++) {
    for (let dr = -1; dr <= 1; dr++) {
      if (dc === 0 && dr === 0) continue;
      const c = targetCol + dc;
      const r = targetRow + dr;
      if (!isInsideBoard(c, r, cols, rows)) continue;
      if (isTileOccupied(tokens, c, r, casterId)) continue;
      const score = Math.hypot(c - casterCol, r - casterRow);
      if (score < bestScore) {
        bestScore = score;
        best = { col: c, row: r, moved: true };
      }
    }
  }

  return best;
}