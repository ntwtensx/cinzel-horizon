import { useEffect, useMemo, useState } from 'react';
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

  // สถานะฝั่งผู้เล่น (ช่องซ้าย)
  const [bagPickerOpen, setBagPickerOpen] = useState(false);
  const [bagQuery, setBagQuery] = useState('');
  const [playerGoldDraft, setPlayerGoldDraft] = useState('0');

  // สถานะฝั่ง NPC / GM (ช่องขวา)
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

  // ==================== แบนเนอร์แจ้งเตือนฝั่ง GM ====================
  const gmAlertsBanner =
    isGM && incomingTradeAlerts.length > 0 ? (
      <div
        style={{
          position: 'fixed',
          top: 'calc(96px + var(--safe-top))',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 86,
          width: 'min(480px, calc(100vw - 24px))',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          pointerEvents: 'auto',
        }}
      >
        {incomingTradeAlerts.map((alert) => (
          <div
            key={alert.tradeId}
            style={{
              padding: '11px 14px',
              borderRadius: 14,
              border: '1px solid rgba(250, 204, 21, 0.65)',
              background:
                'linear-gradient(135deg, rgba(24, 28, 48, 0.96), rgba(14, 24, 34, 0.98))',
              boxShadow:
                '0 14px 40px rgba(0, 0, 0, 0.7), 0 0 24px rgba(250, 204, 21, 0.22)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
              animation: 'invFadeIn 180ms ease-out',
            }}
          >
            <div style={{ minWidth: 0, flex: '1 1 200px' }}>
              <div
                style={{
                  fontSize: 13.5,
                  fontWeight: 700,
                  color: '#FEF08A',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span>🔔 คำขอแลกเปลี่ยนสินค้า!</span>
              </div>
              <div style={{ fontSize: 12.5, color: '#E2E8F0', marginTop: 2 }}>
                <strong style={{ color: '#7DD3FC' }}>{alert.playerName}</strong>{' '}
                ต้องการซื้อขายกับ{' '}
                <strong style={{ color: '#6EE7B7' }}>{alert.npcName}</strong>
                {alert.merchantTitle ? ` (${alert.merchantTitle})` : ''}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button
                type="button"
                className="inv-btn inv-btn--gold"
                onClick={() => socketActions.gmOpenTrade?.(roomCode, alert.tradeId)}
              >
                ⚖️ เปิดโต๊ะแลกเปลี่ยน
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

  // ==================== ฟังก์ชันอัปเดตช่องซ้าย (ฝั่งผู้เล่น) ====================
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

  // ==================== ฟังก์ชันอัปเดตช่องขวา (ฝั่ง NPC / GM) ====================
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
          className="inv-modal inv-modal--wide"
          style={{ width: 'min(960px, 100%)' }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* หัวหน้าต่างแลกเปลี่ยน */}
          <div className="inv-header">
            <div>
              <h3 className="inv-title">
                ⚖️ โต๊ะแลกเปลี่ยนสินค้า: {activeTrade.playerIcon || '🛡️'} {activeTrade.playerName} ⇄{' '}
                {activeTrade.npcIcon || '🏪'} {activeTrade.npcName}
              </h3>
              <p className="inv-subtitle">
                {activeTrade.merchantTitle || 'พ่อค้าแลกเปลี่ยน'} ·{' '}
                {isWaitingGm
                  ? '⏳ กำลังรอ GM เข้าร่วมโต๊ะเจรจา (คุณสามารถเลือกของหรือซินคอยน์รอไว้ในช่องซ้ายได้เลย)'
                  : 'เมื่อแก้ไขรายการหรือเงิน ระบบจะปลดล็อกยืนยันอัตโนมัติ — ล็อกครบทั้งสองฝั่งเพื่อปิดดีล'}
              </p>
            </div>
            <button
              type="button"
              className="inv-btn inv-btn--sm inv-btn--danger"
              onClick={handleCancel}
              title="ยกเลิกการแลกเปลี่ยน"
            >
              ✕ ยกเลิก
            </button>
          </div>

          {/* พื้นที่ 2 ช่องซ้าย-ขวา */}
          <div className="inv-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                gap: 14,
                alignItems: 'start',
              }}
            >
              {/* ==================== ช่องที่ 1 (ซ้าย): ฝั่งผู้เล่น ==================== */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  padding: 13,
                  borderRadius: 14,
                  border: playerLocked
                    ? '1.5px solid rgba(52, 211, 153, 0.7)'
                    : '1px solid rgba(125, 211, 252, 0.32)',
                  background: playerLocked
                    ? 'linear-gradient(160deg, rgba(6, 78, 59, 0.24), rgba(10, 15, 28, 0.92))'
                    : 'rgba(11, 16, 30, 0.85)',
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
                  <div>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        color: activeTrade.playerColor || '#7DD3FC',
                      }}
                    >
                      1. ฝั่งผู้เล่น: {activeTrade.playerIcon || '🛡️'} {activeTrade.playerName}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                      ในกระเป๋ามี {formatCincoin(maxPlayerGold)} {CURRENCY.name} ·{' '}
                      {playerBagItems.length} รายการ
                    </div>
                  </div>

                  <span
                    style={{
                      padding: '3px 9px',
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 700,
                      border: playerLocked
                        ? '1px solid rgba(52, 211, 153, 0.6)'
                        : '1px solid rgba(148, 163, 184, 0.3)',
                      background: playerLocked
                        ? 'rgba(16, 185, 129, 0.2)'
                        : 'rgba(30, 41, 59, 0.65)',
                      color: playerLocked ? '#A7F3D0' : '#94a3b8',
                    }}
                  >
                    {playerLocked ? '🔒 ยืนยันแล้ว' : '🔓 กำลังจัดข้อเสนอ'}
                  </span>
                </div>

                {/* ช่องใส่เงิน Cincoin ของผู้เล่น */}
                <div
                  style={{
                    padding: '9px 11px',
                    borderRadius: 11,
                    border: '1px solid rgba(250, 204, 21, 0.32)',
                    background: 'rgba(113, 63, 18, 0.16)',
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
                        color: '#FEF08A',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <CincoinIcon size={15} /> เสนอ{CURRENCY.nameTh}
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
                            color: '#FEF08A',
                          }}
                        />
                        <span style={{ fontSize: 11.5, color: '#FDE68A' }}>{CURRENCY.short}</span>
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
                        ทั้งหมด ({formatCincoin(maxPlayerGold)})
                      </button>
                      {serverPlayerGold > 0 && (
                        <button
                          type="button"
                          className="inv-btn inv-btn--sm"
                          onClick={() => handlePlayerGoldQuick(0)}
                        >
                          ล้างเงิน
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* ปุ่มเปิดกระเป๋าเพื่อเลือกของลงช่องซ้าย */}
                {canEditPlayerSide && (
                  <button
                    type="button"
                    className={`inv-btn ${bagPickerOpen ? 'inv-btn--gold' : ''}`}
                    onClick={() => setBagPickerOpen((v) => !v)}
                  >
                    🎒 {bagPickerOpen ? 'ซ่อนรายการในกระเป๋า' : `เลือกสิ่งของจากกระเป๋า (${playerBagItems.length} รายการ)`}
                  </button>
                )}

                {/* กล่องเลือกของจากกระเป๋าผู้เล่น */}
                {canEditPlayerSide && bagPickerOpen && (
                  <div
                    style={{
                      padding: 10,
                      borderRadius: 11,
                      border: '1px solid rgba(56, 189, 248, 0.38)',
                      background: 'rgba(8, 13, 26, 0.92)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      maxHeight: 240,
                      overflowY: 'auto',
                    }}
                  >
                    {playerBagItems.length > 4 && (
                      <input
                        className="inv-input"
                        placeholder="ค้นหาไอเทมในกระเป๋า..."
                        value={bagQuery}
                        onChange={(e) => setBagQuery(e.target.value)}
                        style={{ padding: '6px 9px', fontSize: 12 }}
                      />
                    )}
                    {filteredBagItems.length === 0 ? (
                      <div style={{ fontSize: 12, color: '#94a3b8', textAlign: 'center', padding: 10 }}>
                        ไม่มีไอเทมในกระเป๋าให้เลือก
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
                                  {picked ? 'นำออก' : '+ วางลงโต๊ะ'}
                                </button>
                              }
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* รายการของที่ผู้เล่นวางลงโต๊ะแล้ว */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minHeight: 110 }}>
                  {playerOfferItems.length === 0 ? (
                    <div
                      className="inv-empty"
                      style={{
                        padding: '22px 12px',
                        cursor: canEditPlayerSide ? 'pointer' : 'default',
                      }}
                      onClick={() => {
                        if (canEditPlayerSide) setBagPickerOpen(true);
                      }}
                    >
                      {canEditPlayerSide
                        ? 'คลิกที่นี่เพื่อเลือกสิ่งของจากกระเป๋ามาวางแลกเปลี่ยน (หรือจ่ายเฉพาะซินคอยน์ด้านบน)'
                        : serverPlayerGold > 0
                          ? `ผู้เล่นเสนอเฉพาะเงิน ${formatCincoin(serverPlayerGold)} ${CURRENCY.name}`
                          : 'ผู้เล่นยังไม่ได้วางสิ่งของลงในช่องนี้'}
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
                                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                    <button
                                      type="button"
                                      className="inv-btn inv-btn--sm"
                                      disabled={it.qty <= 1}
                                      onClick={() => handlePlayerItemQty(it.id, it.qty - 1)}
                                    >
                                      -
                                    </button>
                                    <span style={{ fontSize: 11.5, fontWeight: 700, color: '#F8FAFC' }}>
                                      {it.qty}/{maxQ}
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
                                >
                                  นำออก
                                </button>
                              </>
                            ) : null
                          }
                        />
                      );
                    })
                  )}
                </div>

                {/* ปุ่มยืนยันข้อเสนอฝั่งผู้เล่น */}
                {canEditPlayerSide && (
                  <button
                    type="button"
                    className={`inv-btn ${playerLocked ? 'inv-btn--emerald' : 'inv-btn--gold'}`}
                    onClick={() =>
                      socketActions.toggleTradeLock?.(roomCode, activeTrade.id, 'player')
                    }
                  >
                    {playerLocked ? '🔓 ยกเลิกการยืนยัน (แก้ไขข้อเสนอ)' : '🔒 ยืนยันข้อเสนอฝั่งฉัน'}
                  </button>
                )}
              </div>

              {/* ==================== ช่องที่ 2 (ขวา): ฝั่ง NPC (ควบคุมโดย GM) ==================== */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  padding: 13,
                  borderRadius: 14,
                  border: npcLocked
                    ? '1.5px solid rgba(52, 211, 153, 0.7)'
                    : '1px solid rgba(110, 231, 183, 0.34)',
                  background: npcLocked
                    ? 'linear-gradient(160deg, rgba(6, 78, 59, 0.24), rgba(10, 15, 28, 0.92))'
                    : 'rgba(10, 20, 24, 0.85)',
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
                  <div>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        color: activeTrade.npcColor || '#6EE7B7',
                      }}
                    >
                      2. ฝั่งพ่อค้า NPC: {activeTrade.npcIcon || '🏪'} {activeTrade.npcName}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
                      ควบคุมโดย Game Master · วางสินค้าหรือเสนอซินคอยน์รับซื้อได้อิสระ
                    </div>
                  </div>

                  <span
                    style={{
                      padding: '3px 9px',
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 700,
                      border: npcLocked
                        ? '1px solid rgba(52, 211, 153, 0.6)'
                        : '1px solid rgba(148, 163, 184, 0.3)',
                      background: npcLocked
                        ? 'rgba(16, 185, 129, 0.2)'
                        : 'rgba(30, 41, 59, 0.65)',
                      color: npcLocked ? '#A7F3D0' : '#94a3b8',
                    }}
                  >
                    {isWaitingGm
                      ? '⏳ รอ GM เปิดโต๊ะ'
                      : npcLocked
                        ? '🔒 พ่อค้ายืนยันแล้ว'
                        : '🔓 พ่อค้ากำลังจัดข้อเสนอ'}
                  </span>
                </div>

                {/* ช่องใส่เงิน Cincoin ของ NPC (กรณี NPC รับซื้อของจากผู้เล่น) */}
                <div
                  style={{
                    padding: '9px 11px',
                    borderRadius: 11,
                    border: '1px solid rgba(250, 204, 21, 0.32)',
                    background: 'rgba(113, 63, 18, 0.16)',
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
                        color: '#FEF08A',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <CincoinIcon size={15} /> พ่อค้าเสนอ{CURRENCY.nameTh} (รับซื้อ)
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
                            color: '#FEF08A',
                          }}
                        />
                        <span style={{ fontSize: 11.5, color: '#FDE68A' }}>{CURRENCY.short}</span>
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
                          ล้างเงิน
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* ปุ่มเพิ่มของฝั่ง NPC (สร้างสดหรือดึงจากคลังแม่แบบ) + สต็อกร้านที่เตรียมไว้ */}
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
                      ✨ + ระบุสินค้าที่จะแลก (สร้างสด / ดึงจากคลังแม่แบบ)
                    </button>

                    {npcShopStock.length > 0 && (
                      <div
                        style={{
                          padding: '8px 10px',
                          borderRadius: 10,
                          border: '1px solid rgba(52, 211, 153, 0.3)',
                          background: 'rgba(6, 78, 59, 0.18)',
                        }}
                      >
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#A7F3D0', marginBottom: 6 }}>
                          🏪 สต็อกร้านค้าที่เตรียมไว้ (คลิกวางลงโต๊ะทันที)
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                          {npcShopStock.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              className="inv-btn inv-btn--sm"
                              style={{
                                borderColor: `${st.color || '#cbd5e1'}66`,
                                color: st.color || '#f8fafc',
                              }}
                              onClick={() => handleNpcQuickAddStock(st)}
                            >
                              <ItemIcon icon={st.icon} size={13} />
                              <span>
                                {st.name} ×{st.qty || 1}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* รายการของที่ NPC วางลงโต๊ะแล้ว */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minHeight: 110 }}>
                  {npcOfferItems.length === 0 ? (
                    <div
                      className="inv-empty"
                      style={{
                        padding: '22px 12px',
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
                        ? 'คลิกที่นี่เพื่อระบุสินค้าที่พ่อค้าจะมอบให้ (หรือใส่จำนวนซินคอยน์ด้านบนกรณีรับซื้อของ)'
                        : serverNpcGold > 0
                          ? `พ่อค้าเสนอเงินรับซื้อ ${formatCincoin(serverNpcGold)} ${CURRENCY.name}`
                          : 'กำลังรอพ่อค้าวางสินค้าหรือข้อเสนอ...'}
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
                              >
                                ✏️ แก้ไข
                              </button>
                              <button
                                type="button"
                                className="inv-btn inv-btn--sm inv-btn--danger"
                                onClick={() => handleRemoveNpcItem(it.id)}
                              >
                                นำออก
                              </button>
                            </>
                          ) : null
                        }
                      />
                    ))
                  )}
                </div>

                {/* ปุ่มยืนยันข้อเสนอฝั่ง NPC (GM) */}
                {canEditNpcSide && (
                  <button
                    type="button"
                    className={`inv-btn ${npcLocked ? 'inv-btn--emerald' : 'inv-btn--gold'}`}
                    onClick={() =>
                      socketActions.toggleTradeLock?.(roomCode, activeTrade.id, 'npc')
                    }
                  >
                    {npcLocked ? '🔓 ยกเลิกการยืนยัน (แก้ไขข้อเสนอ)' : '🔒 ยืนยันข้อเสนอฝั่งพ่อค้า NPC'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* แถบสรุปและปุ่มประทับตราปิดดีล */}
          <div className="inv-footer" style={{ flexWrap: 'wrap' }}>
            <div style={{ fontSize: 12.5, color: bothLocked ? '#A7F3D0' : '#94a3b8' }}>
              {bothLocked
                ? '✅ ทั้งสองฝ่ายยืนยันข้อเสนอเรียบร้อยแล้ว — กดประทับตราเพื่อแลกเปลี่ยนทันที!'
                : 'สถานะ: รอให้ทั้งผู้เล่นและพ่อค้า (GM) กดยืนยันข้อเสนอทั้งสองช่องก่อนปิดดีล'}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="inv-btn" onClick={handleCancel}>
                ยกเลิก
              </button>
              <button
                type="button"
                className="inv-btn inv-btn--gold"
                disabled={!bothLocked}
                onClick={handleExecute}
                style={{
                  boxShadow: bothLocked ? '0 0 20px rgba(250, 204, 21, 0.38)' : 'none',
                }}
              >
                ⚖️ ประทับตราปิดดีลแลกเปลี่ยน!
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ฟอร์มสร้าง/เลือกสินค้าสำหรับช่องขวาของ GM */}
      <ItemComposerModal
        open={composerOpen}
        title={
          editingNpcItem
            ? `แก้ไขสินค้าฝั่งพ่อค้า: ${editingNpcItem.name}`
            : `ระบุสินค้าที่จะแลก (${activeTrade.npcName})`
        }
        subtitle="สร้างสดหรือดึงจากคลังแม่แบบ — สินค้านี้จะถูกโอนเข้ากระเป๋าผู้เล่นทันทีเมื่อปิดดีล"
        initialItem={editingNpcItem}
        templates={templates}
        submitLabel={editingNpcItem ? 'บันทึกการแก้ไข' : 'วางลงโต๊ะแลกเปลี่ยน'}
        onSubmit={handleNpcComposerSubmit}
        onClose={() => {
          setComposerOpen(false);
          setEditingNpcItem(null);
        }}
      />
    </>
  );
}