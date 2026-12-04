import { useEffect, useMemo, useState } from 'react';
import { CURRENCY, sanitizeGold } from '@shared/inventory.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { useInventoryStore } from '../../store/useInventoryStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import { CincoinBadge, CincoinIcon, ItemCard } from './ItemCard.jsx';
import ItemComposerModal from './ItemComposerModal.jsx';
import './inventory.css';

export default function InventoryModal() {
  const bagTokenId = useInventoryStore((s) => s.bagTokenId);
  const gmMasterBagOpen = useInventoryStore((s) => s.gmMasterBagOpen);
  const openBag = useInventoryStore((s) => s.openBag);
  const closeBag = useInventoryStore((s) => s.closeBag);
  const setGmMasterBagOpen = useInventoryStore((s) => s.setGmMasterBagOpen);
  const setForgeOpen = useInventoryStore((s) => s.setForgeOpen);
  const templates = useInventoryStore((s) => s.templates);

  const session = useAuthStore((s) => s.session);
  const roomCode = useRoomStore((s) => s.room?.code);
  const tokens = useMapStore((s) => s.tokens);

  const isGM = session?.mode === 'gm';
  const isOpen = Boolean(bagTokenId || (isGM && gmMasterBagOpen));

  const heroTokens = useMemo(
    () => (tokens || []).filter((t) => t.role === 'hero'),
    [tokens]
  );

  // ถ้า GM เปิดศูนย์จัดการกระเป๋าแต่ยังไม่ได้เลือกตัว ให้เลือกฮีโร่ตัวแรกอัตโนมัติ
  const activeToken = useMemo(() => {
    if (!isOpen) return null;
    if (bagTokenId) {
      const found = (tokens || []).find((t) => t.id === bagTokenId);
      if (found) return found;
    }
    return isGM ? heroTokens[0] || null : null;
  }, [isOpen, bagTokenId, tokens, isGM, heroTokens]);

  const myCharId = session?.character?.blueprint?.id || '';
  const myNameTh = session?.character?.blueprint?.nameTh || '';
  const isOwner = Boolean(
    activeToken &&
      ((myCharId && activeToken.characterId === myCharId) ||
        (myNameTh && activeToken.name === myNameTh))
  );
  const canOperate = isGM || isOwner;

  const otherHeroes = useMemo(
    () => heroTokens.filter((h) => h.id !== activeToken?.id),
    [heroTokens, activeToken?.id]
  );

  const [query, setQuery] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [goldInput, setGoldInput] = useState('0');
  const [transferItem, setTransferItem] = useState(null);
  const [transferQty, setTransferQty] = useState(1);
  const [sendCoinOpen, setSendCoinOpen] = useState(false);
  const [sendCoinAmt, setSendCoinAmt] = useState(10);

  useEffect(() => {
    if (activeToken) {
      setGoldInput(String(sanitizeGold(activeToken.gold)));
    }
    setTransferItem(null);
    setSendCoinOpen(false);
  }, [activeToken?.id, activeToken?.gold]);

  const items = useMemo(() => {
    const raw = Array.isArray(activeToken?.inventory) ? activeToken.inventory : [];
    const q = query.trim().toLowerCase();
    if (!q) return raw;
    return raw.filter(
      (it) =>
        String(it.name || '').toLowerCase().includes(q) ||
        String(it.description || '').toLowerCase().includes(q)
    );
  }, [activeToken?.inventory, query]);

  if (!isOpen) return null;

  const handleClose = () => {
    closeBag();
    setGmMasterBagOpen(false);
  };

  const handleGmSaveItem = (itemData) => {
    if (!roomCode || !activeToken) return;
    socketActions.gmUpsertBagItem?.(roomCode, activeToken.id, itemData);
    setComposerOpen(false);
    setEditingItem(null);
  };

  const handleGmAdjustGold = (delta) => {
    if (!roomCode || !activeToken) return;
    const next = Math.max(0, sanitizeGold(activeToken.gold) + delta);
    socketActions.gmSetTokenGold?.(roomCode, activeToken.id, next);
  };

  const handleGmCommitGold = (e) => {
    e.preventDefault();
    if (!roomCode || !activeToken) return;
    socketActions.gmSetTokenGold?.(roomCode, activeToken.id, sanitizeGold(goldInput));
  };

  const handleGiveItem = (toTokenId) => {
    if (!roomCode || !activeToken || !transferItem || !toTokenId) return;
    const safeQty = Math.max(1, Math.min(transferItem.qty, Math.floor(Number(transferQty) || 1)));
    socketActions.giveToAlly?.({
      roomCode,
      fromTokenId: activeToken.id,
      toTokenId,
      itemId: transferItem.id,
      qty: safeQty,
      gold: 0,
    });
    setTransferItem(null);
    setTransferQty(1);
  };

  const handleSendCoin = (toTokenId) => {
    if (!roomCode || !activeToken || !toTokenId) return;
    const maxGold = sanitizeGold(activeToken.gold);
    const amt = Math.max(1, Math.min(maxGold, Math.floor(Number(sendCoinAmt) || 0)));
    if (amt <= 0) return;
    socketActions.giveToAlly?.({
      roomCode,
      fromTokenId: activeToken.id,
      toTokenId,
      gold: amt,
    });
    setSendCoinOpen(false);
  };

  return (
    <>
      <div className="inv-overlay" onClick={handleClose}>
        <div
          className="inv-modal inv-modal--wide"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="inv-header">
            <div>
              <h3 className="inv-title">
                🎒 กระเป๋าของ {activeToken ? `${activeToken.icon || '🛡️'} ${activeToken.name}` : 'ปาร์ตี้'}
              </h3>
              <p className="inv-subtitle">
                {isGM
                  ? 'สิทธิ์ GM: เพิ่ม แก้ไข ลบไอเทม และปรับยอดซินคอยน์ของฮีโร่ทุกคนได้ทันที'
                  : 'ตรวจสอบสิ่งของ เงินซินคอยน์ โชว์ไอเทม หรือส่งต่อให้เพื่อนร่วมปาร์ตี้'}
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {activeToken && <CincoinBadge amount={activeToken.gold} large />}
              <button type="button" className="inv-btn inv-btn--sm" onClick={handleClose}>
                ✕
              </button>
            </div>
          </div>

          <div className="inv-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* แท็บสลับดูฮีโร่ทุกคน (เฉพาะ GM) */}
            {isGM && heroTokens.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {heroTokens.map((h) => {
                  const isActive = h.id === activeToken?.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      className={`inv-btn inv-btn--sm ${isActive ? 'inv-btn--gold' : ''}`}
                      onClick={() => openBag(h.id)}
                    >
                      <span>{h.icon || '🛡️'}</span>
                      <span>{h.name}</span>
                      <span style={{ opacity: 0.78 }}>({sanitizeGold(h.gold)})</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="inv-btn inv-btn--sm"
                  style={{ marginLeft: 'auto' }}
                  onClick={() => setForgeOpen(true)}
                >
                  ⚒️ เปิดคลังแม่แบบ
                </button>
              </div>
            )}

            {!activeToken ? (
              <div className="inv-empty">ยังไม่พบโทเคนตัวละครบนกระดานฉากนี้</div>
            ) : (
              <>
                {/* แถบจัดการเงิน & เครื่องมือด่วน */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 8,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'rgba(12, 18, 34, 0.72)',
                    border: '1px solid rgba(244, 221, 167, 0.16)',
                  }}
                >
                  <input
                    className="inv-input"
                    style={{ flex: '1 1 180px' }}
                    placeholder="ค้นหาของในกระเป๋า..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />

                  {canOperate && otherHeroes.length > 0 && sanitizeGold(activeToken.gold) > 0 && (
                    <button
                      type="button"
                      className="inv-btn inv-btn--sm"
                      onClick={() => setSendCoinOpen((v) => !v)}
                    >
                      <CincoinIcon size={14} /> โอน{CURRENCY.nameTh}
                    </button>
                  )}

                  {isGM && (
                    <>
                      <button
                        type="button"
                        className="inv-btn inv-btn--sm inv-btn--gold"
                        onClick={() => {
                          setEditingItem(null);
                          setComposerOpen(true);
                        }}
                      >
                        + เพิ่มไอเทม
                      </button>
                      <form
                        onSubmit={handleGmCommitGold}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                      >
                        <button
                          type="button"
                          className="inv-btn inv-btn--sm"
                          onClick={() => handleGmAdjustGold(-10)}
                        >
                          -10
                        </button>
                        <input
                          className="inv-input"
                          type="number"
                          min={0}
                          value={goldInput}
                          onChange={(e) => setGoldInput(e.target.value)}
                          style={{ width: 82, padding: '4px 8px', fontSize: 12 }}
                          title={`ตั้งยอด ${CURRENCY.name}`}
                        />
                        <button
                          type="button"
                          className="inv-btn inv-btn--sm"
                          onClick={() => handleGmAdjustGold(10)}
                        >
                          +10
                        </button>
                        <button
                          type="button"
                          className="inv-btn inv-btn--sm"
                          onClick={() => handleGmAdjustGold(100)}
                        >
                          +100
                        </button>
                        <button type="submit" className="inv-btn inv-btn--sm inv-btn--emerald">
                          ตั้งเงิน
                        </button>
                      </form>
                    </>
                  )}
                </div>

                {/* แถบโอนซินคอยน์ให้เพื่อน */}
                {sendCoinOpen && otherHeroes.length > 0 && (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 12,
                      border: '1px solid rgba(250, 204, 21, 0.4)',
                      background: 'rgba(113, 63, 18, 0.22)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: '#fef08a' }}>
                      โอน {CURRENCY.name} จำนวน:
                    </span>
                    <input
                      className="inv-input"
                      type="number"
                      min={1}
                      max={sanitizeGold(activeToken.gold)}
                      value={sendCoinAmt}
                      onChange={(e) => setSendCoinAmt(e.target.value)}
                      style={{ width: 86, padding: '4px 8px' }}
                    />
                    <span style={{ fontSize: 12, color: '#cbd5e1' }}>ให้:</span>
                    {otherHeroes.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        className="inv-btn inv-btn--sm inv-btn--gold"
                        onClick={() => handleSendCoin(h.id)}
                      >
                        {h.icon || '🛡️'} {h.name}
                      </button>
                    ))}
                  </div>
                )}

                {/* แถบส่งไอเทมให้เพื่อน */}
                {transferItem && otherHeroes.length > 0 && (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 12,
                      border: '1px solid rgba(56, 189, 248, 0.45)',
                      background: 'rgba(12, 74, 110, 0.28)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: '#bae6fd' }}>
                      🎁 ส่ง "{transferItem.name}" จำนวน
                    </span>
                    <input
                      className="inv-input"
                      type="number"
                      min={1}
                      max={transferItem.qty}
                      value={transferQty}
                      onChange={(e) =>
                        setTransferQty(Math.max(1, Math.min(transferItem.qty, Number(e.target.value) || 1)))
                      }
                      style={{ width: 68, padding: '4px 8px' }}
                    />
                    <span style={{ fontSize: 12, color: '#cbd5e1' }}>
                      / {transferItem.qty} ชิ้น ให้:
                    </span>
                    {otherHeroes.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        className="inv-btn inv-btn--sm inv-btn--emerald"
                        onClick={() => handleGiveItem(h.id)}
                      >
                        {h.icon || '🛡️'} {h.name}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="inv-btn inv-btn--sm"
                      style={{ marginLeft: 'auto' }}
                      onClick={() => setTransferItem(null)}
                    >
                      ยกเลิก
                    </button>
                  </div>
                )}

                {/* รายการไอเทมในกระเป๋า */}
                {items.length === 0 ? (
                  <div className="inv-empty">
                    {query
                      ? 'ไม่พบไอเทมที่ตรงกับคำค้นหา'
                      : 'กระเป๋ายังว่างเปล่า — ออกผจญภัย สืบค้นศัตรู หรือแลกเปลี่ยนกับพ่อค้าเพื่อสะสมไอเทม'}
                  </div>
                ) : (
                  <div className="inv-card-grid">
                    {items.map((it) => (
                      <ItemCard
                        key={it.id}
                        item={it}
                        actions={
                          <>
                            <button
                              type="button"
                              className="inv-btn inv-btn--sm"
                              onClick={() =>
                                socketActions.showcaseItem?.(roomCode, activeToken.id, it.id)
                              }
                              title="โชว์ไอเทมนี้ให้ทุกคนในห้องดู"
                            >
                              👁️ โชว์
                            </button>
                            {canOperate && (
                              <button
                                type="button"
                                className="inv-btn inv-btn--sm inv-btn--emerald"
                                onClick={() =>
                                  socketActions.consumeBagItem?.(roomCode, activeToken.id, it.id, 1)
                                }
                                title="ใช้ไอเทมนี้ 1 ชิ้น"
                              >
                                ใช้ (-1)
                              </button>
                            )}
                            {canOperate && otherHeroes.length > 0 && (
                              <button
                                type="button"
                                className="inv-btn inv-btn--sm"
                                onClick={() => {
                                  setTransferItem(it);
                                  setTransferQty(1);
                                }}
                              >
                                🎁 ส่งต่อ
                              </button>
                            )}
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
                                    socketActions.gmRemoveBagItem?.(roomCode, activeToken.id, it.id)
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
              </>
            )}
          </div>
        </div>
      </div>

      <ItemComposerModal
        open={composerOpen}
        title={
          editingItem
            ? `แก้ไขไอเทมของ ${activeToken?.name || ''}`
            : `เพิ่มไอเทมให้ ${activeToken?.name || ''}`
        }
        initialItem={editingItem}
        templates={templates}
        submitLabel={editingItem ? 'บันทึกการแก้ไข' : 'เพิ่มลงกระเป๋า'}
        onSubmit={handleGmSaveItem}
        onClose={() => {
          setComposerOpen(false);
          setEditingItem(null);
        }}
      />
    </>
  );
}