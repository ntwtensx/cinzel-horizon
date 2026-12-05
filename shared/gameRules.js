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

export function getTokenCenterPx(token, tileSize = BOARD_CONFIG.TILE_SIZE) {
  const span = getTokenSpan(token);
  const col = Number(token?.col ?? 0);
  const row = Number(token?.row ?? 0);
  return {
    x: (col + span / 2) * tileSize,
    y: (row + span / 2) * tileSize,
  };
}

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

export function getLineBeamTiles(
  originCol,
  originRow,
  targetCol,
  targetRow,
  widthTiles = 3,
  cols = BOARD_CONFIG.DEFAULT_COLS,
  rows = BOARD_CONFIG.DEFAULT_ROWS
) {
  const oC = Math.max(0, Math.min(cols - 1, Math.round(Number(originCol) || 0)));
  const oR = Math.max(0, Math.min(rows - 1, Math.round(Number(originRow) || 0)));
  const tC = Math.round(Number(targetCol ?? oC + 1));
  const tR = Math.round(Number(targetRow ?? oR));

  let dx = tC - oC;
  let dy = tR - oR;
  if (dx === 0 && dy === 0) {
    dx = 1;
    dy = 0;
  }

  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;

  let tMax = Infinity;
  if (ux > 1e-6) tMax = Math.min(tMax, (cols - 1 - oC) / ux);
  else if (ux < -1e-6) tMax = Math.min(tMax, (0 - oC) / ux);
  if (uy > 1e-6) tMax = Math.min(tMax, (rows - 1 - oR) / uy);
  else if (uy < -1e-6) tMax = Math.min(tMax, (0 - oR) / uy);
  if (!Number.isFinite(tMax) || tMax < 0) tMax = Math.max(cols, rows);

  const endCol = Math.max(0, Math.min(cols - 1, Math.round(oC + ux * tMax)));
  const endRow = Math.max(0, Math.min(rows - 1, Math.round(oR + uy * tMax)));

  const halfWidth = Math.max(0.5, Number(widthTiles || 3) / 2 - 0.25);
  const tiles = [];

  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      if (c === oC && r === oR) continue;
      const vx = c - oC;
      const vy = r - oR;
      const proj = vx * ux + vy * uy;
      if (proj < 0.5) continue;
      const perp = Math.abs(vx * -uy + vy * ux);
      if (perp <= halfWidth) {
        tiles.push({ col: c, row: r });
      }
    }
  }

  return {
    tiles,
    origin: { col: oC, row: oR },
    end: { col: endCol, row: endRow },
    dirX: ux,
    dirY: uy,
  };
}

// คำนวณกรอบพื้นที่ 2×2 ด้านหน้าของตัวละครตามทิศทางที่เล็ง (ไม่ทับตัวผู้ร่าย รองรับทั้ง 1×1 และบอส 2×2)
export function getFrontBox2x2Tiles(
  caster,
  aimCol,
  aimRow,
  cols = BOARD_CONFIG.DEFAULT_COLS,
  rows = BOARD_CONFIG.DEFAULT_ROWS
) {
  const span = getTokenSpan(caster);
  const c = Math.round(Number(caster?.col ?? 0));
  const r = Math.round(Number(caster?.row ?? 0));
  const aCol = Number.isFinite(Number(aimCol)) ? Math.round(Number(aimCol)) : c + span;
  const aRow = Number.isFinite(Number(aimRow)) ? Math.round(Number(aimRow)) : r;

  let best = null;
  let bestScore = Infinity;

  for (let bc = c - 2; bc <= c + span; bc++) {
    for (let br = r - 2; br <= r + span; br++) {
      const overlapsCaster =
        bc <= c + span - 1 && bc + 1 >= c && br <= r + span - 1 && br + 1 >= r;
      if (overlapsCaster) continue;

      const cells = [];
      let containsAim = false;
      for (let dc = 0; dc < 2; dc++) {
        for (let dr = 0; dr < 2; dr++) {
          const tc = bc + dc;
          const tr = br + dr;
          if (isInsideBoard(tc, tr, cols, rows)) {
            cells.push({ col: tc, row: tr });
            if (tc === aCol && tr === aRow) containsAim = true;
          }
        }
      }
      if (cells.length === 0) continue;

      const cx = bc + 0.5;
      const cy = br + 0.5;
      const distToAim = Math.hypot(cx - aCol, cy - aRow);
      const score = distToAim - (containsAim ? 10 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = {
          baseCol: bc,
          baseRow: br,
          center: { col: cx, row: cy },
          tiles: cells,
        };
      }
    }
  }

  return best || { baseCol: c + span, baseRow: r, center: { col: c + span + 0.5, row: r + 0.5 }, tiles: [] };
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

// ตรวจว่าช่องเดี่ยวนี้ถูกบล็อกด้วยกำแพงทึบ สิ่งกีดขวางเตี้ย หรือประตูที่ปิดอยู่หรือไม่
export function isTileBlockedByTerrain(map, col, row) {
  if (!map) return false;
  const key = `${col},${row}`;
  if (Array.isArray(map.blockedTiles) && map.blockedTiles.includes(key)) return true;
  if (Array.isArray(map.lowObstacleTiles) && map.lowObstacleTiles.includes(key)) return true;
  if (Array.isArray(map.doors)) {
    const door = map.doors.find((d) => Math.round(d.col) === col && Math.round(d.row) === row);
    if (door && !door.open) return true;
  }
  return false;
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

// ตรวจว่าวางโทเคนขนาด span (1×1 หรือ 2×2) ที่ (baseCol, baseRow) ได้ปลอดภัยโดยไม่ตกขอบ ไม่ชนสิ่งกีดขวาง และไม่ทับใคร
export function canOccupyFootprint(
  map,
  tokens = [],
  baseCol,
  baseRow,
  span = 1,
  ignoreTokenId = '',
  cols = map?.cols || BOARD_CONFIG.DEFAULT_COLS,
  rows = map?.rows || BOARD_CONFIG.DEFAULT_ROWS
) {
  const safeSpan = Number(span) === 2 ? 2 : 1;
  for (let dc = 0; dc < safeSpan; dc++) {
    for (let dr = 0; dr < safeSpan; dr++) {
      const c = baseCol + dc;
      const r = baseRow + dr;
      if (!isInsideBoard(c, r, cols, rows)) return false;
      if (map && isTileBlockedByTerrain(map, c, r)) return false;
      if (isTileOccupied(tokens, c, r, ignoreTokenId)) return false;
    }
  }
  return true;
}

// ค้นหาเส้นทางเดินสั้นสุดบนกริดด้วย BFS (อ้อมกำแพง สิ่งกีดขวางเตี้ย ประตูปิด และศัตรู — รองรับ 1×1 และบอส 2×2)
export function findShortestPathFt(map, tokens = [], moverToken, destCol, destRow, maxSteps = 40) {
  const cols = Number(map?.cols || BOARD_CONFIG.DEFAULT_COLS);
  const rows = Number(map?.rows || BOARD_CONFIG.DEFAULT_ROWS);
  const span = getTokenSpan(moverToken);
  const startCol = Math.round(Number(moverToken?.col ?? 0));
  const startRow = Math.round(Number(moverToken?.row ?? 0));
  const goalCol = Math.round(Number(destCol));
  const goalRow = Math.round(Number(destRow));

  if (startCol === goalCol && startRow === goalRow) {
    return { reachable: true, distanceFt: 0, path: [{ col: startCol, row: startRow }] };
  }

  // เช็กว่าปลายทางวางได้จริง (ไม่ชนกำแพง ประตูปิด และไม่ทับโทเคนมีชีวิตใดๆ)
  for (let dc = 0; dc < span; dc++) {
    for (let dr = 0; dr < span; dr++) {
      const c = goalCol + dc;
      const r = goalRow + dr;
      if (!isInsideBoard(c, r, cols, rows)) {
        return { reachable: false, distanceFt: Infinity, reason: 'ปลายทางออกนอกขอบกระดาน' };
      }
      if (isTileBlockedByTerrain(map, c, r)) {
        return { reachable: false, distanceFt: Infinity, reason: 'ปลายทางมีสิ่งกีดขวางหรือประตูปิดขวางอยู่' };
      }
      if (isTileOccupied(tokens, c, r, moverToken?.id || '')) {
        return { reachable: false, distanceFt: Infinity, reason: 'ช่องปลายทางมีตัวละครอื่นยืนอยู่ ไม่สามารถยืนทับได้' };
      }
    }
  }

  // สร้าง Set ช่องที่เดินผ่านไม่ได้ (ภูมิประเทศ + ช่องของศัตรู — เดินผ่านเพื่อนร่วมทีมได้แต่หยุดทับไม่ได้)
  const terrainBlocked = new Set();
  for (const k of map?.blockedTiles || []) terrainBlocked.add(k);
  for (const k of map?.lowObstacleTiles || []) terrainBlocked.add(k);
  for (const d of map?.doors || []) {
    if (!d.open) terrainBlocked.add(`${Math.round(d.col)},${Math.round(d.row)}`);
  }

  const hostileOccupied = new Set();
  const moverRole = moverToken?.role || 'hero';
  for (const t of tokens || []) {
    if (t.id === moverToken?.id || (t.hp ?? 0) <= 0) continue;
    if (t.role === 'npc' || t.role === moverRole) continue;
    for (const cell of getTokenOccupiedTiles(t)) {
      hostileOccupied.add(`${cell.col},${cell.row}`);
    }
  }

  const canPassFootprint = (baseC, baseR) => {
    for (let dc = 0; dc < span; dc++) {
      for (let dr = 0; dr < span; dr++) {
        const c = baseC + dc;
        const r = baseR + dr;
        if (!isInsideBoard(c, r, cols, rows)) return false;
        const k = `${c},${r}`;
        if (terrainBlocked.has(k) || hostileOccupied.has(k)) return false;
      }
    }
    return true;
  };

  const dirs = [
    [1, 0], [-1, 0], [0, 1], [0, -1],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ];

  const startKey = `${startCol},${startRow}`;
  const visited = new Set([startKey]);
  const parent = new Map();
  const queue = [{ col: startCol, row: startRow, dist: 0 }];
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.dist >= maxSteps) continue;

    for (const [dc, dr] of dirs) {
      const nc = cur.col + dc;
      const nr = cur.row + dr;
      const nk = `${nc},${nr}`;
      if (visited.has(nk)) continue;

      // กันการเดินทะแยงตัดมุมผ่านช่องว่างระหว่างกำแพงสองฝั่ง
      if (dc !== 0 && dr !== 0 && span === 1) {
        const sideA = `${cur.col + dc},${cur.row}`;
        const sideB = `${cur.col},${cur.row + dr}`;
        if (terrainBlocked.has(sideA) && terrainBlocked.has(sideB)) continue;
      }

      if (!canPassFootprint(nc, nr)) continue;

      visited.add(nk);
      parent.set(nk, `${cur.col},${cur.row}`);

      if (nc === goalCol && nr === goalRow) {
        const path = [];
        let walkKey = nk;
        while (walkKey) {
          const [wc, wr] = walkKey.split(',').map(Number);
          path.push({ col: wc, row: wr });
          walkKey = parent.get(walkKey);
        }
        path.reverse();
        return {
          reachable: true,
          distanceFt: (cur.dist + 1) * BOARD_CONFIG.FEET_PER_TILE,
          path,
        };
      }

      queue.push({ col: nc, row: nr, dist: cur.dist + 1 });
    }
  }

  return {
    reachable: false,
    distanceFt: Infinity,
    reason: 'เส้นทางถูกกำแพง ประตูปิด หรือศัตรูขวางกั้น ไม่สามารถเดินผ่านไปได้',
  };
}

// ดึงเป้าหมายเข้าหาจุดศูนย์กลางทีละช่อง (เช็กกำแพง ประตูปิด และขนาดบอส 2×2)
export function stepTowardTile(
  fromCol,
  fromRow,
  toCol,
  toRow,
  steps = 1,
  cols = BOARD_CONFIG.DEFAULT_COLS,
  rows = BOARD_CONFIG.DEFAULT_ROWS,
  tokens = [],
  ignoreTokenId = '',
  { map = null, moverSize = 1 } = {}
) {
  let curCol = Math.round(fromCol);
  let curRow = Math.round(fromRow);
  const span = Number(moverSize) === 2 ? 2 : 1;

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
      if (c.col === toCol && c.row === toRow) continue;
      if (canOccupyFootprint(map, tokens, c.col, c.row, span, ignoreTokenId, cols, rows)) {
        curCol = c.col;
        curRow = c.row;
        stepped = true;
        break;
      }
    }
    if (!stepped) break;
  }

  return { col: curCol, row: curRow, moved: curCol !== Math.round(fromCol) || curRow !== Math.round(fromRow) };
}

// ผลักหรือกระโดดถอยออกจากจุดศูนย์กลางทีละช่อง (เช็กกำแพง ประตูปิด และขนาดบอส 2×2)
export function stepAwayFromTile(
  originCol,
  originRow,
  targetCol,
  targetRow,
  steps = 1,
  cols = BOARD_CONFIG.DEFAULT_COLS,
  rows = BOARD_CONFIG.DEFAULT_ROWS,
  tokens = [],
  ignoreTokenId = '',
  { map = null, moverSize = 1 } = {}
) {
  let curCol = Math.round(targetCol);
  let curRow = Math.round(targetRow);
  const span = Number(moverSize) === 2 ? 2 : 1;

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
      if (canOccupyFootprint(map, tokens, c.col, c.row, span, ignoreTokenId, cols, rows)) {
        curCol = c.col;
        curRow = c.row;
        stepped = true;
        break;
      }
    }
    if (!stepped) break;
  }

  return { col: curCol, row: curRow, moved: curCol !== Math.round(targetCol) || curRow !== Math.round(targetRow) };
}

// หาช่องว่างประชิดเป้าหมายที่ใกล้ผู้พุ่งมากที่สุด (รองรับบอส 2×2 และไม่พุ่งเข้าไปติดกำแพง/ประตูปิด)
export function findDashAdjacentTile(
  casterCol,
  casterRow,
  targetCol,
  targetRow,
  cols = BOARD_CONFIG.DEFAULT_COLS,
  rows = BOARD_CONFIG.DEFAULT_ROWS,
  tokens = [],
  casterId = '',
  { map = null, moverSize = 1, targetSize = 1 } = {}
) {
  const cSpan = Number(moverSize) === 2 ? 2 : 1;
  const tSpan = Number(targetSize) === 2 ? 2 : 1;
  const targetCells = [];
  for (let dc = 0; dc < tSpan; dc++) {
    for (let dr = 0; dr < tSpan; dr++) {
      targetCells.push({ col: targetCol + dc, row: targetRow + dr });
    }
  }

  // ถ้ายืนประชิดขอบใดขอบหนึ่งของเป้าหมายอยู่แล้ว ไม่ต้องขยับ
  const alreadyAdjacent = targetCells.some(
    (tc) => getGridDistanceFt(casterCol, casterRow, tc.col, tc.row) <= 1
  );
  if (alreadyAdjacent) {
    return { col: casterCol, row: casterRow, moved: false };
  }

  let best = null;
  let bestScore = Infinity;
  const seen = new Set();

  for (const tc of targetCells) {
    for (let dc = -1; dc <= 1; dc++) {
      for (let dr = -1; dr <= 1; dr++) {
        if (dc === 0 && dr === 0) continue;
        const c = tc.col + dc;
        const r = tc.row + dr;
        const key = `${c},${r}`;
        if (seen.has(key)) continue;
        seen.add(key);

        if (!canOccupyFootprint(map, tokens, c, r, cSpan, casterId, cols, rows)) continue;
        const score = Math.hypot(c - casterCol, r - casterRow);
        if (score < bestScore) {
          bestScore = score;
          best = { col: c, row: r, moved: true };
        }
      }
    }
  }

  return best;
}

// ==================== PVP & TEAM ALLEGIANCE HELPERS ====================
export const PVP_MODES = {
  COOP: 'coop',
  FFA: 'ffa',
  TEAM: 'team',
};

export const PVP_TEAM_OPTIONS = [
  { id: 'blue', label: 'ทีมน้ำเงิน', shortLabel: 'น้ำเงิน', color: '#38BDF8' },
  { id: 'red', label: 'ทีมแดง', shortLabel: 'แดง', color: '#F43F5E' },
  { id: 'gold', label: 'ทีมทอง', shortLabel: 'ทอง', color: '#FACC15' },
  { id: 'emerald', label: 'ทีมมรกต', shortLabel: 'มรกต', color: '#34D399' },
];

export const PVP_TEAM_MAP = Object.fromEntries(
  PVP_TEAM_OPTIONS.map((t) => [t.id, t])
);

export function normalizePvpMode(mode) {
  if (mode === 'ffa' || mode === 'team') return mode;
  return 'coop';
}

export function getEffectiveTokenTeam(token) {
  if (!token || token.role === 'npc') return '';
  const explicit = String(token.team || '').trim().toLowerCase();
  if (PVP_TEAM_MAP[explicit]) return explicit;
  return token.role === 'monster' ? 'red' : 'blue';
}

export function areTokensAllies(tokenA, tokenB, pvpMode = 'coop') {
  if (!tokenA || !tokenB) return false;
  if (tokenA.id && tokenB.id && tokenA.id === tokenB.id) return true;
  if (tokenA.role === 'npc' || tokenB.role === 'npc') return false;

  const mode = normalizePvpMode(pvpMode);
  if (mode === 'ffa') return false;
  if (mode === 'team') {
    const teamA = getEffectiveTokenTeam(tokenA);
    const teamB = getEffectiveTokenTeam(tokenB);
    return Boolean(teamA && teamB && teamA === teamB);
  }
  return tokenA.role === tokenB.role;
}

export function areTokensEnemies(tokenA, tokenB, pvpMode = 'coop') {
  if (!tokenA || !tokenB) return false;
  if (tokenA.id && tokenB.id && tokenA.id === tokenB.id) return false;
  if (tokenA.role === 'npc' || tokenB.role === 'npc') return false;
  return !areTokensAllies(tokenA, tokenB, pvpMode);
}

export function isTokenZoneAlly(token, zone, pvpMode = 'coop') {
  if (!token || !zone || token.role === 'npc') return false;
  if (zone.casterTokenId && token.id === zone.casterTokenId) return true;

  const mode = normalizePvpMode(pvpMode);
  if (mode === 'ffa') return false;
  if (mode === 'team') {
    const tokenTeam = getEffectiveTokenTeam(token);
    const zoneTeam =
      PVP_TEAM_MAP[zone.casterTeam]
        ? zone.casterTeam
        : zone.casterRole === 'monster'
          ? 'red'
          : 'blue';
    return Boolean(tokenTeam && zoneTeam && tokenTeam === zoneTeam);
  }
  return token.role === zone.casterRole;
}
