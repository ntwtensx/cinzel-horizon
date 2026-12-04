import { useEffect, useMemo, useState } from 'react';
import {
  CURRENCY,
  INTERACT_RANGE_TILES,
  formatCincoin,
  getTokenTileDistance,
  isWithinInteractRange,
  sanitizeGold,
} from '@shared/inventory.js';
import { getDisplayTokenName } from '@shared/tokenForge.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { useInventoryStore } from '../../store/useInventoryStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import { CincoinBadge, CincoinIcon, ItemCard } from './ItemCard.jsx';
import ItemComposerModal from './ItemComposerModal.jsx';
import './inventory.css';

export default function LootModal() {
  const lootTokenId = useInventoryStore((s) => s.lootTokenId);
  const closeLoot = useInventoryStore((s) => s.closeLoot);
  const templates = useInventoryStore((s) => s.templates);

  const session = useAuthStore((s) => s.session);
  const roomCode = useRoomStore((s) => s.room?.code);
  const tokens = useMapStore((s) => s.tokens);

  const isGM = session?.mode === 'gm';
  const myCharId = session?.character?.blueprint?.id || '';
  const myNameTh = session?.character?.blueprint?.nameTh || '';

  const corpse = useMemo(
    () => (lootTokenId ? (tokens || []).find((t) => t.id === lootTokenId) || null : null),
    [lootTokenId, tokens]
  );

  const heroTokens = useMemo(
    () => (tokens || []).filter((t) => t.role === 'hero'),
    [tokens]
  );

  const myHero = useMemo(
    () =>
      heroTokens.find(
        (t) =>
          (myCharId && t.characterId === myCharId) ||
          (myNameTh && t.name === myNameTh)
      ) || null,
    [heroTokens, myCharId, myNameTh]
  );

  const [composerOpen, setComposerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [goldDraft, setGoldDraft] = useState('0');
  const [gmTargetHeroId, setGmTargetHeroId] = useState('');

  useEffect(() => {
    if (corpse) {
      setGoldDraft(String(sanitizeGold(corpse.gold)));
    }
  }, [corpse?.id, corpse?.gold]);

  useEffect(() => {
    if (isGM && !gmTargetHeroId && heroTokens.length > 0) {
      setGmTargetHeroId(heroTokens[0].id);
    }
  }, [isGM, gmTargetHeroId, heroTokens]);

  if (!lootTokenId || !corpse) return null;

  const displayName = getDisplayTokenName(corpse, isGM);
  const isDead = (corpse.hp ?? 0) <= 0;
  const distTiles = myHero ? getTokenTileDistance(myHero, corpse) : Infinity;
  const inRange = isGM || (Boolean(myHero) && (myHero.hp ?? 0) > 0 && isWithinInteractRange(myHero, corpse, INTERACT_RANGE_TILES));
  const canTake = isGM
    ? Boolean(gmTargetHeroId || heroTokens[0])
    : Boolean(isDead && inRange && myHero);

  const actorTokenId = isGM ? gmTargetHeroId || heroTokens[0]?.id || '' : myHero?.id || '';
  const lootGold = sanitizeGold(corpse.gold);
  const lootItems = Array.isArray(corpse.inventory) ? corpse.inventory : [];
  const hasAnything = lootGold > 0 || lootItems.length > 0;

  const handleGmSaveItem = (itemData) => {
    if (!roomCode) return;
    socketActions.gmUpsertBagItem?.(roomCode, corpse.id, itemData);
    setComposerOpen(false);
    setEditingItem(null);
  };

  const handleGmSetGold = (e) => {
    e.preventDefault();
    if (!roomCode) return;
    socketActions.gmSetTokenGold?.(roomCode, corpse.id, sanitizeGold(goldDraft));
  };

  const handleTakeItem = (item, qty) => {
    if (!roomCode || !actorTokenId) return;
    socketActions.takeLootItem?.({
      roomCode,
      corpseTokenId: corpse.id,
      actorTokenId,
      itemId: item.id,
      qty: Math.max(1, Math.min(item.qty, qty)),
    });
  };

  const handleTakeGold = () => {
    if (!roomCode || !actorTokenId || lootGold <= 0) return;
    socketActions.takeLootGold?.({
      roomCode,
      corpseTokenId: corpse.id,
      actorTokenId,
      amount: lootGold,
    });
  };

  const handleSplitGold = () => {
    if (!roomCode || lootGold <= 0) return;
    socketActions.splitLootGold?.({
      roomCode,
      corpseTokenId: corpse.id,
      actorTokenId,
    });
  };

  const handleRollNeed = (item) => {
    if (!roomCode || !actorTokenId) return;
    socketActions.rollNeedLoot?.({
      roomCode,
      corpseTokenId: corpse.id,
      actorTokenId,
      itemId: item.id,
    });
  };

  return (
    <>
      <div className="inv-overlay" onClick={closeLoot}>
        <div
          className="inv-modal inv-modal--wide"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="inv-header">
            <div>
              <h3 className="inv-title">
                🔍 สืบค้น: {corpse.icon || '💀'} {displayName}
                {!isDead && isGM && (
                  <span
                    style={{
                      fontSize: 11,
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: 'rgba(251, 113, 133, 0.18)',
                      border: '1px solid rgba(251, 113, 133, 0.45)',
                      color: '#FDA4AF',
                    }}
                  >
                    ยังมีชีวิต (มุมมอง GM)
                  </span>
                )}
              </h3>
              <p className="inv-subtitle">
                ทุกคนที่สืบค้นจะเห็นรายการของร่วมกันแบบเรียลไทม์ — เมื่อหยิบแล้วของจะเข้ากระเป๋าทันที
              </p>
            </div>
            <button type="button" className="inv-btn inv-btn--sm" onClick={closeLoot}>
              ✕
            </button>
          </div>

          <div className="inv-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* แจ้งเตือนระยะใกล้ฝั่งผู้เล่น */}
            {!isGM && !inRange && (
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 11,
                  border: '1px solid rgba(251, 146, 60, 0.48)',
                  background: 'rgba(124, 45, 18, 0.25)',
                  color: '#FDBA74',
                  fontSize: 12.5,
                  fontWeight: 600,
                }}
              >
                ⚠️ ตัวละครอยู่ห่างเกินไป ({Number.isFinite(distTiles) ? `${distTiles} ช่อง` : 'ยังไม่ได้ลงแมพ'}) — ต้องเดินเข้าใกล้ไม่เกิน {INTERACT_RANGE_TILES} ช่องจึงจะหยิบของได้
              </div>
            )}

            {/* แผงควบคุมสดของ GM: เพิ่มของดรอป / ตั้งยอดซินคอยน์ / เลือกฮีโร่รับแทน */}
            {isGM && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'rgba(14, 20, 38, 0.8)',
                  border: '1px solid rgba(244, 221, 167, 0.22)',
                }}
              >
                <button
                  type="button"
                  className="inv-btn inv-btn--sm inv-btn--gold"
                  onClick={() => {
                    setEditingItem(null);
                    setComposerOpen(true);
                  }}
                >
                  + ใส่ของดรอปเพิ่ม
                </button>

                <form
                  onSubmit={handleGmSetGold}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <CincoinIcon size={15} />
                  <input
                    className="inv-input"
                    type="number"
                    min={0}
                    value={goldDraft}
                    onChange={(e) => setGoldDraft(e.target.value)}
                    style={{ width: 84, padding: '4px 8px', fontSize: 12 }}
                    title={`ตั้งยอด ${CURRENCY.name} ติดตัว`}
                  />
                  <button type="submit" className="inv-btn inv-btn--sm inv-btn--emerald">
                    ตั้งเงิน
                  </button>
                </form>

                {heroTokens.length > 0 && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      marginLeft: 'auto',
                      fontSize: 12,
                      color: '#cbd5e1',
                    }}
                  >
                    <span>ส่งให้:</span>
                    <select
                      className="inv-input"
                      value={actorTokenId}
                      onChange={(e) => setGmTargetHeroId(e.target.value)}
                      style={{ width: 'auto', padding: '4px 8px', fontSize: 12 }}
                    >
                      {heroTokens.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.icon || '🛡️'} {h.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* บล็อกเงิน Cincoin ที่พบในตัวศัตรู */}
            {lootGold > 0 && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 13,
                  border: '1px solid rgba(250, 204, 21, 0.45)',
                  background: 'linear-gradient(135deg, rgba(250, 204, 21, 0.14), rgba(120, 53, 15, 0.22))',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <CincoinBadge amount={lootGold} large />
                  <span style={{ fontSize: 12.5, color: '#fde68a' }}>
                    พบ{CURRENCY.nameTh}ติดตัวอยู่
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <button
                    type="button"
                    className="inv-btn inv-btn--gold"
                    disabled={!canTake}
                    onClick={handleTakeGold}
                  >
                    <CincoinIcon size={15} /> เก็บเข้าตัว ({formatCincoin(lootGold)})
                  </button>

                  {heroTokens.length > 1 && (
                    <button
                      type="button"
                      className="inv-btn inv-btn--emerald"
                      disabled={!canTake}
                      onClick={handleSplitGold}
                      title="หารเงินเท่าๆ กันให้ฮีโร่ทุกคนในฉากนี้"
                    >
                      💰 แบ่งหารทั้งปาร์ตี้ ({heroTokens.length} คน)
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* รายการไอเทมที่ค้นพบ */}
            {!hasAnything ? (
              <div className="inv-empty">
                ค้นทั่วตัวแล้ว — ไม่พบสิ่งของหรือ{CURRENCY.nameTh}หลงเหลืออยู่
              </div>
            ) : lootItems.length === 0 ? (
              <div className="inv-empty" style={{ padding: '16px 12px' }}>
                ไม่พบสิ่งของอื่นเพิ่มเติม (เหลือเฉพาะ{CURRENCY.nameTh}ด้านบน)
              </div>
            ) : (
              <div className="inv-card-grid">
                {lootItems.map((it) => (
                  <ItemCard
                    key={it.id}
                    item={it}
                    actions={
                      <>
                        {it.qty > 1 ? (
                          <>
                            <button
                              type="button"
                              className="inv-btn inv-btn--sm inv-btn--emerald"
                              disabled={!canTake}
                              onClick={() => handleTakeItem(it, 1)}
                            >
                              🎒 หยิบ 1
                            </button>
                            <button
                              type="button"
                              className="inv-btn inv-btn--sm inv-btn--gold"
                              disabled={!canTake}
                              onClick={() => handleTakeItem(it, it.qty)}
                            >
                              หยิบทั้งหมด ({it.qty})
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="inv-btn inv-btn--sm inv-btn--gold"
                            disabled={!canTake}
                            onClick={() => handleTakeItem(it, 1)}
                          >
                            🎒 หยิบเข้ากระเป๋า
                          </button>
                        )}

                        {!isGM && (
                          <button
                            type="button"
                            className="inv-btn inv-btn--sm"
                            disabled={!canTake}
                            onClick={() => handleRollNeed(it)}
                            title="ทอย 1D20 แข่งกับเพื่อนเพื่อแย่งชิงไอเทมชิ้นนี้"
                          >
                            🎲 ทอยแย่ง
                          </button>
                        )}

                        <button
                          type="button"
                          className="inv-btn inv-btn--sm"
                          onClick={() => socketActions.showcaseItem?.(roomCode, corpse.id, it.id)}
                          title="โชว์ไอเทมนี้ให้ทุกคนดู"
                        >
                          👁️
                        </button>

                        {isGM && (
                          <>
                            <button
                              type="button"
                              className="inv-btn inv-btn--sm"
                              onClick={() => {
                                setEditingItem(it);
                                setComposerOpen(true);
                              }}
                            >
                              ✏️
                            </button>
                            <button
                              type="button"
                              className="inv-btn inv-btn--sm inv-btn--danger"
                              onClick={() =>
                                socketActions.gmRemoveBagItem?.(roomCode, corpse.id, it.id)
                              }
                            >
                              ลบ
                            </button>
                          </>
                        )}
                      </>
                    }
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ItemComposerModal
        open={composerOpen}
        title={
          editingItem
            ? `แก้ไขของดรอปใน ${displayName}`
            : `ใส่ของดรอปลงใน ${displayName}`
        }
        initialItem={editingItem}
        templates={templates}
        submitLabel={editingItem ? 'บันทึกการแก้ไข' : 'ใส่ลงตัวเป้าหมาย'}
        onSubmit={handleGmSaveItem}
        onClose={() => {
          setComposerOpen(false);
          setEditingItem(null);
        }}
      />
    </>
  );
}