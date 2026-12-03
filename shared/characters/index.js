import { demian } from './demian.js';
import { nadia } from './nadia.js';
import { maple } from './maple.js';
import { elrando } from './elrando.js';
import { elysia } from './elysia.js';

export const CHARACTER_LIST = [demian, nadia, maple, elrando, elysia];

export const CHARACTER_MAP = Object.fromEntries(
  CHARACTER_LIST.map((char) => [char.id, char])
);

export function getCharacterBlueprint(characterId) {
  return CHARACTER_MAP[characterId] || null;
}