export const SOCKET_EVENTS = {
  // ห้องเล่นและผู้เล่น
  ROOM_JOIN: 'room:join',
  ROOM_STATE: 'room:state',
  ROOM_PLAYERS_UPDATE: 'room:players_update',
  ROOM_ERROR: 'room:error',

  // กระดานและตัวละคร
  TOKEN_ADD: 'token:add',
  TOKEN_UPDATE: 'token:update',
  TOKEN_DRAG_PREVIEW: 'token:drag_preview',
  TOKEN_MOVE_COMMIT: 'token:move_commit',
  TOKEN_DELETE: 'token:delete',
  MAP_PING: 'map:ping',

  // ระบบทอยเต๋า & ทอยทักษะ 18 รายการ
  DICE_ROLL: 'dice:roll',
  DICE_RESULT: 'dice:result',

  // ระบบเทิร์นเบสต่อสู้, Initiative Rework, สกิล 4 หมวด & ป๊อปอัป Reaction
  COMBAT_STATE: 'combat:state',
  COMBAT_START: 'combat:start',
  COMBAT_INIT_ROLL: 'combat:init_roll',
  COMBAT_INIT_FORCE_START: 'combat:init_force_start',
  COMBAT_END: 'combat:end',
  COMBAT_NEXT_TURN: 'combat:next_turn',
  COMBAT_CAST: 'combat:cast',
  COMBAT_ESCAPE_ROLL: 'combat:escape_roll',
  COMBAT_GM_ADJUST: 'combat:gm_adjust',
  COMBAT_SET_PVP_MODE: 'combat:set_pvp_mode',
  COMBAT_REST: 'combat:rest',
  COMBAT_VFX: 'combat:vfx',
  COMBAT_REACTION_PROMPT: 'combat:reaction_prompt',

  CHAT_SEND: 'chat:send',
};