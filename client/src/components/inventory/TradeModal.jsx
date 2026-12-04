import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Backpack,
  Bell,
  Check,
  Clock,
  Lock,
  Pencil,
  Plus,
  Store,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  CURRENCY,
  createItemId,
  formatCincoin,
  sanitizeGold,
} from '@shared/inventory.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { useInventoryStore } from '../../store/useInventoryStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import { CincoinBadge, CincoinIcon, ItemCard, ItemIcon } from './ItemCard.jsx';
import ItemComposerModal from './ItemComposerModal.jsx';
import './inventory.css';

export default function TradeModal() {
  const activeTrade = useInventoryStore((s) => s.activeTrade);
  const incomingTradeAlerts = useInventoryStore((s) => s.incomingTradeAlerts);
  const dismissTradeAlert = useInventoryStore((s) => s.dismissTradeAlert);
  const templates = useInventoryStore((s) => s.templates);

  const session = useAuthStore((s) => s.session);
  const roomCode = useRoomStore((s) => s.room?.code);
  const tokens = useMapStore((s) => s.tokens);

  const isGM = session?.mode === 'gm';
  const myCharId = session?.character?.blueprint?.id || '';
  const myNameTh = session?.character?.blueprint?.nameTh || '';

  const playerToken = useMemo(
    () =>
      activeTrade?.playerTokenId
        ? (tokens || []).find((t) => t.id === activeTrade.playerTokenId) || null
        : null,
    [activeTrade?.playerTokenId, tokens]
  );

  const npcToken = useMemo(
    () =>
      activeTrade?.npcTokenId
        ? (tokens || []).find((t) => t.id === activeTrade.npcTokenId) || null
        : null,
    [activeTrade?.npcTokenId, tokens]
  );

  const isPlayerParticipant = Boolean(
    activeTrade &&
      !isGM &&
      ((myCharId && activeTrade.playerCharacterId === myCharId) ||
        (myNameTh && activeTrade.playerName === myNameTh))
  );

  const canEditPlayerSide = isPlayerParticipant;
  const canEditNpcSide = isGM;

  const [bagPickerOpen, setBagPickerOpen] = useState(false);
  const [bagQuery, setBagQuery] = useState('');
  const [playerGoldDraft, setPlayerGoldDraft] = useState('0');

  const [npcGoldDraft, setNpcGoldDraft] = useState('0');
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingNpcItem, setEditingNpcItem] = useState(null);

  const serverPlayerGold = sanitizeGold(activeTrade?.playerOffer?.gold);
  const serverNpcGold = sanitizeGold(activeTrade?.npcOffer?.gold);

  useEffect(() => {
    setBagPickerOpen(false);
    setBagQuery('');
    setComposerOpen(false);
    setEditingNpcItem(null);
    setPlayerGoldDraft(String(serverPlayerGold));
    setNpcGoldDraft(String(serverNpcGold));
  }, [activeTrade?.id]);

  useEffect(() => {
    setPlayerGoldDraft((prev) =>
      sanitizeGold(prev) === serverPlayerGold ? prev : String(serverPlayerGold)
    );
  }, [serverPlayerGold]);

  useEffect(() => {
    setNpcGoldDraft((prev) =>
      sanitizeGold(prev) === serverNpcGold ? prev : String(serverNpcGold)
    );
  }, [serverNpcGold]);

  const playerBagItems = useMemo(
    () => (Array.isArray(playerToken?.inventory) ? playerToken.inventory : []),
    [playerToken?.inventory]
  );

  const filteredBagItems = useMemo(() => {
    const q = bagQuery.trim().toLowerCase();
    if (!q) return playerBagItems;
    return playerBagItems.filter(
      (it) =>
        String(it.name || '').toLowerCase().includes(q) ||
        String(it.description || '').toLowerCase().includes(q)
    );
  }, [playerBagItems, bagQuery]);

  const npcShopStock = useMemo(
    () => (Array.isArray(npcToken?.shopStock) ? npcToken.shopStock : []),
    [npcToken?.shopStock]
  );

  const gmAlertsBanner =
    isGM && incomingTradeAlerts.length > 0 ? (
      <div
        style={{
          position: 'fixed',
          top: 'calc(92px + var(--safe-top))',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 86,
          width: 'min(460px, calc(100vw - 24px))',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          pointerEvents: 'auto',
        }}
      >
        {incomingTradeAlerts.map((alert) => (
          <div
            key={alert.tradeId}
            className="inv-modal inv-modal--trade"
            style={{
              width: '100%',
              padding: '11px 14px',
              borderRadius: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: '1 1 190px' }}>
              <div
                className="inv-header-icon"
                style={{
                  background: 'rgba(245, 208, 116, 0.2)',
                  borderColor: 'rgba(245, 208, 116, 0.45)',
                  color: '#fef08a',
                }}
              >
                <Bell size={16} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: '#fef08a' }}>
                  คำขอแลกเปลี่ยนซื้อขาย
                </div>
                <div style={{ fontSize: 12, color: '#f1f5f9', marginTop: 2 }}>
                  <strong style={{ color: '#bae6fd' }}>{alert.playerName}</strong> กับ{' '}
                  <strong style={{ color: '#fde68a' }}>{alert.npcName}</strong>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button
                type="button"
                className="inv-btn inv-btn--sm inv-btn--gold"
                onClick={() => socketActions.gmOpenTrade?.(roomCode, alert.tradeId)}
              >
                <ArrowLeftRight size={13} /> เปิดหน้าต่าง
              </button>
              <button
                type="button"
                className="inv-btn inv-btn--sm inv-btn--danger"
                onClick={() => {
                  dismissTradeAlert(alert.tradeId);
                  socketActions.cancelTrade?.(roomCode, alert.tradeId);
                }}
              >
                ปฏิเสธ
              </button>
            </div>
          </div>
        ))}
      </div>
    ) : null;

  if (!activeTrade) {
    return gmAlertsBanner;
  }

  const playerOfferItems = Array.isArray(activeTrade.playerOffer?.items)
    ? activeTrade.playerOffer.items
    : [];
  const npcOfferItems = Array.isArray(activeTrade.npcOffer?.items)
    ? activeTrade.npcOffer.items
    : [];
  const playerLocked = Boolean(activeTrade.playerOffer?.locked);
  const npcLocked = Boolean(activeTrade.npcOffer?.locked);
  const bothLocked = playerLocked && npcLocked;
  const maxPlayerGold = sanitizeGold(playerToken?.gold);

  const emitPlayerOffer = (nextGold, nextItems) => {
    if (!roomCode || !canEditPlayerSide) return;
    socketActions.updateTradeOffer?.({
      roomCode,
      tradeId: activeTrade.id,
      side: 'player',
      gold: Math.min(maxPlayerGold, sanitizeGold(nextGold)),
      items: nextItems,
    });
  };

  const handlePlayerGoldChange = (raw) => {
    const cleanStr = String(raw).replace(/\D/g, '').slice(0, 7);
    const val = Math.min(maxPlayerGold, sanitizeGold(cleanStr));
    setPlayerGoldDraft(cleanStr === '' ? '' : String(val));
    emitPlayerOffer(val, playerOfferItems);
  };

  const handlePlayerGoldQuick = (nextVal) => {
    const clamped = Math.max(0, Math.min(maxPlayerGold, nextVal));
    setPlayerGoldDraft(String(clamped));
    emitPlayerOffer(clamped, playerOfferItems);
  };

  const handleToggleBagItem = (bagItem) => {
    if (!canEditPlayerSide) return;
    const exists = playerOfferItems.find((it) => it.id === bagItem.id);
    if (exists) {
      const next = playerOfferItems.filter((it) => it.id !== bagItem.id);
      emitPlayerOffer(serverPlayerGold, next);
    } else {
      const next = [...playerOfferItems, { ...bagItem, qty: 1 }];
      emitPlayerOffer(serverPlayerGold, next);
    }
  };

  const handlePlayerItemQty = (itemId, nextQty) => {
    if (!canEditPlayerSide) return;
    const owned = playerBagItems.find((b) => b.id === itemId);
    const maxQ = owned ? owned.qty : 1;
    const clamped = Math.max(1, Math.min(maxQ, Math.floor(Number(nextQty) || 1)));
    const next = playerOfferItems.map((it) =>
      it.id === itemId ? { ...it, qty: clamped } : it
    );
    emitPlayerOffer(serverPlayerGold, next);
  };

  const handleRemovePlayerItem = (itemId) => {
    if (!canEditPlayerSide) return;
    const next = playerOfferItems.filter((it) => it.id !== itemId);
    emitPlayerOffer(serverPlayerGold, next);
  };

  const emitNpcOffer = (nextGold, nextItems) => {
    if (!roomCode || !canEditNpcSide) return;
    socketActions.updateTradeOffer?.({
      roomCode,
      tradeId: activeTrade.id,
      side: 'npc',
      gold: sanitizeGold(nextGold),
      items: nextItems,
    });
  };

  const handleNpcGoldChange = (raw) => {
    const cleanStr = String(raw).replace(/\D/g, '').slice(0, 7);
    const val = sanitizeGold(cleanStr);
    setNpcGoldDraft(cleanStr === '' ? '' : String(val));
    emitNpcOffer(val, npcOfferItems);
  };

  const handleNpcGoldQuick = (nextVal) => {
    const clamped = Math.max(0, sanitizeGold(nextVal));
    setNpcGoldDraft(String(clamped));
    emitNpcOffer(clamped, npcOfferItems);
  };

  const handleNpcComposerSubmit = (itemData) => {
    if (!canEditNpcSide) return;
    let next;
    if (editingNpcItem?.id) {
      next = npcOfferItems.map((it) =>
        it.id === editingNpcItem.id ? { ...itemData, id: editingNpcItem.id } : it
      );
    } else {
      next = [...npcOfferItems, { ...itemData, id: createItemId('itm') }];
    }
    emitNpcOffer(serverNpcGold, next);
    setComposerOpen(false);
    setEditingNpcItem(null);
  };

  const handleNpcQuickAddStock = (stockItem) => {
    if (!canEditNpcSide) return;
    const next = [
      ...npcOfferItems,
      { ...stockItem, id: createItemId('itm'), qty: stockItem.qty || 1 },
    ];
    emitNpcOffer(serverNpcGold, next);
  };

  const handleRemoveNpcItem = (itemId) => {
    if (!canEditNpcSide) return;
    const next = npcOfferItems.filter((it) => it.id !== itemId);
    emitNpcOffer(serverNpcGold, next);
  };

  const handleCancel = () => {
    if (!roomCode) return;
    socketActions.cancelTrade?.(roomCode, activeTrade.id);
  };

  const handleExecute = () => {
    if (!roomCode || !bothLocked) return;
    socketActions.executeTrade?.(roomCode, activeTrade.id);
  };

  const isWaitingGm = activeTrade.status === 'pending_gm';

  return (
    <>
      {gmAlertsBanner}

      <div className="inv-overlay" style={{ zIndex: 96 }}>
        <div
          className="inv-modal inv-modal--trade inv-modal--wide"
          style={{ width: 'min(940px, 100%)' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="inv-header">
            <div className="inv-header-main">
              <div
                className="inv-header-icon"
                style={{
                  background: 'rgba(245, 208, 116, 0.2)',
                  borderColor: 'rgba(245, 208, 116, 0.45)',
                  color: '#fef08a',
                }}
              >
                <ArrowLeftRight size={18} />
              </div>
              <div style={{ minWidth: 0 }}>
                <h3 className="inv-title">แลกเปลี่ยนซื้อขาย</h3>
                <p className="inv-subtitle">
                  {isWaitingGm
                    ? `รอตอบรับจาก ${activeTrade.npcName}`
                    : `${activeTrade.playerName} กับ ${activeTrade.npcName}`}
                </p>
              </div>
            </div>

            <button
              type="button"
              className="inv-btn inv-btn--icon inv-btn--danger"
              onClick={handleCancel}
              aria-label="ยกเลิกการแลกเปลี่ยน"
            >
              <X size={16} />
            </button>
          </div>

          <div className="inv-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="inv-trade-grid">
              {/* ช่องซ้าย ฝั่งผู้เล่น */}
              <div className={`inv-trade-pane ${playerLocked ? 'inv-trade-pane--locked' : ''}`}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        color: activeTrade.playerColor || '#fde68a',
                      }}
                    >
                      {activeTrade.playerName}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#d6bfa9' }}>
                      คงเหลือ {formatCincoin(maxPlayerGold)} {CURRENCY.name}
                    </div>
                  </div>

                  <span className={`inv-status-pill ${playerLocked ? 'inv-status-pill--locked' : ''}`}>
                    {playerLocked ? <Lock size={11} /> : <Unlock size={11} />}
                    <span>{playerLocked ? 'ยืนยันแล้ว' : 'รอยืนยัน'}</span>
                  </span>
                </div>

                {/* ช่องใส่เงินฝั่งผู้เล่น */}
                <div
                  style={{
                    padding: '9px 11px',
                    borderRadius: 11,
                    border: '1px solid rgba(245, 208, 116, 0.3)',
                    background: 'rgba(92, 63, 28, 0.24)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 7,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: '#fef08a',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <CincoinIcon size={15} /> {CURRENCY.nameTh}
                    </span>

                    {canEditPlayerSide ? (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <input
                          className="inv-input"
                          type="text"
                          inputMode="numeric"
                          value={playerGoldDraft}
                          onChange={(e) => handlePlayerGoldChange(e.target.value)}
                          placeholder="0"
                          style={{
                            width: 96,
                            padding: '5px 9px',
                            fontSize: 13,
                            textAlign: 'right',
                            fontWeight: 700,
                            color: '#fef08a',
                          }}
                        />
                        <span style={{ fontSize: 11.5, color: '#fde68a' }}>{CURRENCY.short}</span>
                      </div>
                    ) : (
                      <CincoinBadge amount={serverPlayerGold} />
                    )}
                  </div>

                  {canEditPlayerSide && maxPlayerGold > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {[10, 50, 100].map((step) => (
                        <button
                          key={step}
                          type="button"
                          className="inv-btn inv-btn--sm"
                          onClick={() => handlePlayerGoldQuick(serverPlayerGold + step)}
                          disabled={serverPlayerGold >= maxPlayerGold}
                        >
                          +{step}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="inv-btn inv-btn--sm inv-btn--gold"
                        onClick={() => handlePlayerGoldQuick(maxPlayerGold)}
                      >
                        ทั้งหมด
                      </button>
                      {serverPlayerGold > 0 && (
                        <button
                          type="button"
                          className="inv-btn inv-btn--sm"
                          onClick={() => handlePlayerGoldQuick(0)}
                        >
                          ล้าง
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {canEditPlayerSide && (
                  <button
                    type="button"
                    className={`inv-btn ${bagPickerOpen ? 'inv-btn--gold' : ''}`}
                    onClick={() => setBagPickerOpen((v) => !v)}
                  >
                    <Backpack size={15} />
                    <span>{bagPickerOpen ? 'ซ่อนกระเป๋า' : 'เลือกจากกระเป๋า'}</span>
                  </button>
                )}

                {canEditPlayerSide && bagPickerOpen && (
                  <div
                    style={{
                      padding: 10,
                      borderRadius: 11,
                      border: '1px solid rgba(245, 208, 116, 0.34)',
                      background: 'rgba(24, 16, 11, 0.9)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      maxHeight: 230,
                      overflowY: 'auto',
                    }}
                  >
                    {playerBagItems.length > 4 && (
                      <input
                        className="inv-input"
                        placeholder="ค้นหาในกระเป๋า"
                        value={bagQuery}
                        onChange={(e) => setBagQuery(e.target.value)}
                        style={{ padding: '6px 9px', fontSize: 12 }}
                      />
                    )}
                    {filteredBagItems.length === 0 ? (
                      <div style={{ fontSize: 12, color: '#d6bfa9', textAlign: 'center', padding: 10 }}>
                        ไม่มีสิ่งของในกระเป๋า
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {filteredBagItems.map((it) => {
                          const picked = playerOfferItems.some((o) => o.id === it.id);
                          return (
                            <ItemCard
                              key={it.id}
                              item={it}
                              compact
                              selected={picked}
                              onClick={() => handleToggleBagItem(it)}
                              actions={
                                <button
                                  type="button"
                                  className={`inv-btn inv-btn--sm ${picked ? 'inv-btn--danger' : 'inv-btn--emerald'}`}
                                  onClick={() => handleToggleBagItem(it)}
                                >
                                  {picked ? 'นำออก' : 'วาง'}
                                </button>
                              }
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minHeight: 116 }}>
                  {playerOfferItems.length === 0 ? (
                    <div
                      className="inv-empty"
                      style={{
                        padding: '24px 12px',
                        cursor: canEditPlayerSide ? 'pointer' : 'default',
                      }}
                      onClick={() => {
                        if (canEditPlayerSide) setBagPickerOpen(true);
                      }}
                    >
                      {canEditPlayerSide
                        ? 'คลิกเพื่อเลือกสิ่งของจากกระเป๋า'
                        : serverPlayerGold > 0
                          ? `เสนอ ${formatCincoin(serverPlayerGold)} ${CURRENCY.name}`
                          : 'ยังไม่มีสิ่งของที่เสนอ'}
                    </div>
                  ) : (
                    playerOfferItems.map((it) => {
                      const owned = playerBagItems.find((b) => b.id === it.id);
                      const maxQ = owned ? owned.qty : it.qty;
                      return (
                        <ItemCard
                          key={it.id}
                          item={it}
                          actions={
                            canEditPlayerSide ? (
                              <>
                                {maxQ > 1 && (
                                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                                    <button
                                      type="button"
                                      className="inv-btn inv-btn--sm"
                                      disabled={it.qty <= 1}
                                      onClick={() => handlePlayerItemQty(it.id, it.qty - 1)}
                                    >
                                      -
                                    </button>
                                    <span style={{ fontSize: 12, fontWeight: 700, color: '#fef3c7' }}>
                                      {it.qty}
                                    </span>
                                    <button
                                      type="button"
                                      className="inv-btn inv-btn--sm"
                                      disabled={it.qty >= maxQ}
                                      onClick={() => handlePlayerItemQty(it.id, it.qty + 1)}
                                    >
                                      +
                                    </button>
                                  </div>
                                )}
                                <button
                                  type="button"
                                  className="inv-btn inv-btn--sm inv-btn--danger"
                                  onClick={() => handleRemovePlayerItem(it.id)}
                                  aria-label="นำออก"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </>
                            ) : null
                          }
                        />
                      );
                    })
                  )}
                </div>

                {canEditPlayerSide && (
                  <button
                    type="button"
                    className={`inv-btn ${playerLocked ? 'inv-btn--emerald' : 'inv-btn--gold'}`}
                    onClick={() =>
                      socketActions.toggleTradeLock?.(roomCode, activeTrade.id, 'player')
                    }
                  >
                    {playerLocked ? <Unlock size={14} /> : <Lock size={14} />}
                    <span>{playerLocked ? 'แก้ไขข้อเสนอ' : 'ยืนยันข้อเสนอ'}</span>
                  </button>
                )}
              </div>

              {/* ช่องขวา ฝั่งแลกเปลี่ยน */}
              <div className={`inv-trade-pane ${npcLocked ? 'inv-trade-pane--locked' : ''}`}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        color: activeTrade.npcColor || '#fde68a',
                      }}
                    >
                      {activeTrade.npcName}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#d6bfa9' }}>
                      {activeTrade.merchantTitle || 'แลกเปลี่ยนซื้อขาย'}
                    </div>
                  </div>

                  <span className={`inv-status-pill ${npcLocked ? 'inv-status-pill--locked' : ''}`}>
                    {isWaitingGm ? (
                      <Clock size={11} />
                    ) : npcLocked ? (
                      <Lock size={11} />
                    ) : (
                      <Unlock size={11} />
                    )}
                    <span>
                      {isWaitingGm ? 'รอตอบรับ' : npcLocked ? 'ยืนยันแล้ว' : 'รอยืนยัน'}
                    </span>
                  </span>
                </div>

                {/* ช่องใส่เงินฝั่งร้านค้า */}
                <div
                  style={{
                    padding: '9px 11px',
                    borderRadius: 11,
                    border: '1px solid rgba(245, 208, 116, 0.3)',
                    background: 'rgba(92, 63, 28, 0.24)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 7,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <span
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: '#fef08a',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <CincoinIcon size={15} /> {CURRENCY.nameTh}
                    </span>

                    {canEditNpcSide ? (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <input
                          className="inv-input"
                          type="text"
                          inputMode="numeric"
                          value={npcGoldDraft}
                          onChange={(e) => handleNpcGoldChange(e.target.value)}
                          placeholder="0"
                          style={{
                            width: 96,
                            padding: '5px 9px',
                            fontSize: 13,
                            textAlign: 'right',
                            fontWeight: 700,
                            color: '#fef08a',
                          }}
                        />
                        <span style={{ fontSize: 11.5, color: '#fde68a' }}>{CURRENCY.short}</span>
                      </div>
                    ) : (
                      <CincoinBadge amount={serverNpcGold} />
                    )}
                  </div>

                  {canEditNpcSide && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {[10, 50, 100, 500].map((step) => (
                        <button
                          key={step}
                          type="button"
                          className="inv-btn inv-btn--sm"
                          onClick={() => handleNpcGoldQuick(serverNpcGold + step)}
                        >
                          +{step}
                        </button>
                      ))}
                      {serverNpcGold > 0 && (
                        <button
                          type="button"
                          className="inv-btn inv-btn--sm"
                          onClick={() => handleNpcGoldQuick(0)}
                        >
                          ล้าง
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {canEditNpcSide && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    <button
                      type="button"
                      className="inv-btn inv-btn--gold"
                      onClick={() => {
                        setEditingNpcItem(null);
                        setComposerOpen(true);
                      }}
                    >
                      <Plus size={15} /> เพิ่มสินค้าแลกเปลี่ยน
                    </button>

                    {npcShopStock.length > 0 && (
                      <div
                        style={{
                          padding: '8px 10px',
                          borderRadius: 10,
                          border: '1px solid rgba(245, 208, 116, 0.28)',
                          background: 'rgba(62, 44, 22, 0.36)',
                        }}
                      >
                        <div
                          style={{
                            fontSize: 11.5,
                            fontWeight: 700,
                            color: '#fde68a',
                            marginBottom: 6,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                          }}
                        >
                          <Store size={13} /> สินค้าในร้าน
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                          {npcShopStock.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              className="inv-btn inv-btn--sm"
                              style={{
                                borderColor: `${st.color || '#fde68a'}66`,
                                color: st.color || '#fef3c7',
                              }}
                              onClick={() => handleNpcQuickAddStock(st)}
                            >
                              <ItemIcon icon={st.icon} size={13} />
                              <span>{st.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minHeight: 116 }}>
                  {npcOfferItems.length === 0 ? (
                    <div
                      className="inv-empty"
                      style={{
                        padding: '24px 12px',
                        cursor: canEditNpcSide ? 'pointer' : 'default',
                      }}
                      onClick={() => {
                        if (canEditNpcSide) {
                          setEditingNpcItem(null);
                          setComposerOpen(true);
                        }
                      }}
                    >
                      {canEditNpcSide
                        ? 'คลิกเพื่อเพิ่มสินค้าแลกเปลี่ยน'
                        : serverNpcGold > 0
                          ? `เสนอ ${formatCincoin(serverNpcGold)} ${CURRENCY.name}`
                          : 'รอข้อเสนอแลกเปลี่ยน'}
                    </div>
                  ) : (
                    npcOfferItems.map((it) => (
                      <ItemCard
                        key={it.id}
                        item={it}
                        actions={
                          canEditNpcSide ? (
                            <>
                              <button
                                type="button"
                                className="inv-btn inv-btn--sm"
                                onClick={() => {
                                  setEditingNpcItem(it);
                                  setComposerOpen(true);
                                }}
                                aria-label="แก้ไขสินค้า"
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                className="inv-btn inv-btn--sm inv-btn--danger"
                                onClick={() => handleRemoveNpcItem(it.id)}
                                aria-label="นำออก"
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          ) : null
                        }
                      />
                    ))
                  )}
                </div>

                {canEditNpcSide && (
                  <button
                    type="button"
                    className={`inv-btn ${npcLocked ? 'inv-btn--emerald' : 'inv-btn--gold'}`}
                    onClick={() =>
                      socketActions.toggleTradeLock?.(roomCode, activeTrade.id, 'npc')
                    }
                  >
                    {npcLocked ? <Unlock size={14} /> : <Lock size={14} />}
                    <span>{npcLocked ? 'แก้ไขข้อเสนอ' : 'ยืนยันข้อเสนอ'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="inv-footer">
            <div style={{ fontSize: 12.5, color: bothLocked ? '#a7f3d0' : '#d6bfa9' }}>
              {bothLocked
                ? 'ทั้งสองฝ่ายยืนยันข้อเสนอแล้ว'
                : 'รอยืนยันข้อเสนอทั้งสองฝ่าย'}
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="inv-btn" onClick={handleCancel}>
                ยกเลิก
              </button>
              <button
                type="button"
                className="inv-btn inv-btn--gold"
                disabled={!bothLocked}
                onClick={handleExecute}
                style={{
                  boxShadow: bothLocked ? '0 0 18px rgba(250, 204, 21, 0.36)' : 'none',
                }}
              >
                <Check size={15} /> ตกลงแลกเปลี่ยน
              </button>
            </div>
          </div>
        </div>
      </div>

      <ItemComposerModal
        open={composerOpen}
        title={editingNpcItem ? `แก้ไข ${editingNpcItem.name}` : 'เพิ่มสินค้าแลกเปลี่ยน'}
        subtitle=""
        initialItem={editingNpcItem}
        templates={templates}
        submitLabel={editingNpcItem ? 'บันทึก' : 'วางบนโต๊ะ'}
        onSubmit={handleNpcComposerSubmit}
        onClose={() => {
          setComposerOpen(false);
          setEditingNpcItem(null);
        }}
      />
    </>
  );
}