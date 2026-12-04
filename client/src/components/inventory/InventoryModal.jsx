import { useEffect, useMemo, useState } from 'react';
import {
  Backpack,
  Eye,
  Hammer,
  Pencil,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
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
          className="inv-modal inv-modal--bag inv-modal--wide"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="inv-header">
            <div className="inv-header-main">
              <div
                className="inv-header-icon"
                style={{
                  background: 'rgba(180, 120, 72, 0.24)',
                  borderColor: 'rgba(214, 168, 122, 0.45)',
                  color: '#fde68a',
                }}
              >
                <Backpack size={18} />
              </div>
              <div style={{ minWidth: 0 }}>
                <h3 className="inv-title">
                  กระเป๋า {activeToken ? activeToken.name : 'ปาร์ตี้'}
                </h3>
                {activeToken && (
                  <p className="inv-subtitle">
                    สิ่งของทั้งหมด {items.length} รายการ
                  </p>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
              {activeToken && <CincoinBadge amount={activeToken.gold} large />}
              <button
                type="button"
                className="inv-btn inv-btn--icon"
                onClick={handleClose}
                aria-label="ปิดหน้าต่าง"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="inv-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {isGM && heroTokens.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                {heroTokens.map((h) => {
                  const isActive = h.id === activeToken?.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      className={`inv-btn inv-btn--sm ${isActive ? 'inv-btn--gold' : ''}`}
                      onClick={() => openBag(h.id)}
                    >
                      <span>{h.name}</span>
                      <span style={{ opacity: 0.78 }}>{sanitizeGold(h.gold)}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="inv-btn inv-btn--sm"
                  style={{ marginLeft: 'auto' }}
                  onClick={() => setForgeOpen(true)}
                >
                  <Hammer size={13} /> คลังแม่แบบ
                </button>
              </div>
            )}

            {!activeToken ? (
              <div className="inv-empty">ยังไม่พบตัวละครในฉากนี้</div>
            ) : (
              <>
                <div className="inv-toolbar">
                  <input
                    className="inv-input"
                    style={{ flex: '1 1 180px' }}
                    placeholder="ค้นหาสิ่งของในกระเป๋า"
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
                        <Plus size={14} /> เพิ่มไอเทม
                      </button>
                      <form
                        onSubmit={handleGmCommitGold}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}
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

                {sendCoinOpen && otherHeroes.length > 0 && (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 12,
                      border: '1px solid rgba(250, 204, 21, 0.4)',
                      background: 'rgba(113, 63, 18, 0.24)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: '#fef08a' }}>
                      โอน {CURRENCY.name}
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
                    <span style={{ fontSize: 12, color: '#e2e8f0' }}>ให้</span>
                    {otherHeroes.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        className="inv-btn inv-btn--sm inv-btn--gold"
                        onClick={() => handleSendCoin(h.id)}
                      >
                        {h.name}
                      </button>
                    ))}
                  </div>
                )}

                {transferItem && otherHeroes.length > 0 && (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 12,
                      border: '1px solid rgba(125, 211, 252, 0.45)',
                      background: 'rgba(12, 74, 110, 0.28)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: '#bae6fd' }}>
                      ส่ง {transferItem.name} จำนวน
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
                    <span style={{ fontSize: 12, color: '#e2e8f0' }}>
                      จาก {transferItem.qty} ชิ้น ให้
                    </span>
                    {otherHeroes.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        className="inv-btn inv-btn--sm inv-btn--emerald"
                        onClick={() => handleGiveItem(h.id)}
                      >
                        {h.name}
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

                {items.length === 0 ? (
                  <div className="inv-empty">
                    {query ? 'ไม่พบสิ่งของที่ค้นหา' : 'ยังไม่มีสิ่งของในกระเป๋า'}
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
                              title="แสดงให้ทุกคนดู"
                            >
                              <Eye size={13} /> โชว์
                            </button>
                            {canOperate && (
                              <button
                                type="button"
                                className="inv-btn inv-btn--sm inv-btn--emerald"
                                onClick={() =>
                                  socketActions.consumeBagItem?.(roomCode, activeToken.id, it.id, 1)
                                }
                                title="ใช้งาน 1 ชิ้น"
                              >
                                ใช้ 1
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
                                <Send size={13} /> ส่งต่อ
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
                                  aria-label="แก้ไขไอเทม"
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  type="button"
                                  className="inv-btn inv-btn--sm inv-btn--danger"
                                  onClick={() =>
                                    socketActions.gmRemoveBagItem?.(roomCode, activeToken.id, it.id)
                                  }
                                  aria-label="ลบไอเทม"
                                >
                                  <Trash2 size={13} />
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
        title={editingItem ? `แก้ไข ${editingItem.name}` : `เพิ่มไอเทมให้ ${activeToken?.name || ''}`}
        initialItem={editingItem}
        templates={templates}
        submitLabel={editingItem ? 'บันทึก' : 'เพิ่มลงกระเป๋า'}
        onSubmit={handleGmSaveItem}
        onClose={() => {
          setComposerOpen(false);
          setEditingItem(null);
        }}
      />
    </>
  );
}