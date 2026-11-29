export const SOCKET_EVENTS = {
  // ห้องเล่นและผู้เล่น
  ROOM_JOIN: 'room:join',
  ROOM_STATE: 'room:state',
  ROOM_PLAYERS_UPDATE: 'room:players_update',
  ROOM_ERROR: 'room:error',

  // กระดานและตัวละคร (แยกจังหวะลากสด กับ จังหวะปล่อยวางลง DB)
  TOKEN_ADD: 'token:add',
  TOKEN_DRAG_PREVIEW: 'token:drag_preview',
  TOKEN_MOVE_COMMIT: 'token:move_commit',
  TOKEN_DELETE: 'token:delete',
  MAP_PING: 'map:ping',

  // เตรียมไว้สำหรับ Phase 2-4
  CHAT_SEND: 'chat:send',
  DICE_ROLL: 'dice:roll',
  COMBAT_ACTION: 'combat:action',
};