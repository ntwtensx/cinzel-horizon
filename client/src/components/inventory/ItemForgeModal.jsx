import { useMemo, useState } from 'react';
import { useInventoryStore } from '../../store/useInventoryStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import { ItemCard } from './ItemCard.jsx';
import ItemComposerModal from './ItemComposerModal.jsx';
import './inventory.css';

export default function ItemForgeModal() {
  const open = useInventoryStore((s) => s.forgeOpen);
  const setOpen = useInventoryStore((s) => s.setForgeOpen);
  const templates = useInventoryStore((s) => s.templates);

  const roomCode = useRoomStore((s) => s.room?.code);
  const tokens = useMapStore((s) => s.tokens);

  const [query, setQuery] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState(null);
  const [grantingTpl, setGrantingTpl] = useState(null);
  const [grantQty, setGrantQty] = useState(1);

  const heroTokens = useMemo(
    () => (tokens || []).filter((t) => t.role === 'hero'),
    [tokens]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (t) =>
        String(t.name || '').toLowerCase().includes(q) ||
        String(t.description || '').toLowerCase().includes(q)
    );
  }, [templates, query]);

  if (!open) return null;

  const handleSaveTemplate = (itemData) => {
    if (!roomCode) return;
    socketActions.upsertItemTemplate?.(roomCode, {
      ...itemData,
      templateId: editingTpl?.templateId || '',
    });
    setComposerOpen(false);
    setEditingTpl(null);
  };

  const handleDeleteTemplate = (tpl) => {
    if (!roomCode || !tpl?.templateId) return;
    socketActions.deleteItemTemplate?.(roomCode, tpl.templateId);
  };

  const handleGrantToHero = (heroTokenId) => {
    if (!roomCode || !grantingTpl || !heroTokenId) return;
    socketActions.gmUpsertBagItem?.(roomCode, heroTokenId, {
      templateId: grantingTpl.templateId || '',
      name: grantingTpl.name,
      qty: Math.max(1, Math.floor(Number(grantQty) || 1)),
      description: grantingTpl.description || '',
      rarity: grantingTpl.rarity || 'common',
      color: grantingTpl.color,
      icon: grantingTpl.icon || 'bag',
    });
    setGrantingTpl(null);
    setGrantQty(1);
  };

  return (
    <>
      <div className="inv-overlay" onClick={() => setOpen(false)}>
        <div
          className="inv-modal inv-modal--wide"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="inv-header">
            <div>
              <h3 className="inv-title">⚒️ คลังแม่แบบไอเทม (Item Forge)</h3>
              <p className="inv-subtitle">
                เตรียมไอเทมล่วงหน้าไว้ดึงใช้ในศพมอนสเตอร์ ร้านค้า NPC หรือแจกเข้ากระเป๋าผู้เล่นได้ทันที
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="inv-btn inv-btn--gold"
                onClick={() => {
                  setEditingTpl(null);
                  setComposerOpen(true);
                }}
              >
                + สร้างแม่แบบใหม่
              </button>
              <button type="button" className="inv-btn inv-btn--sm" onClick={() => setOpen(false)}>
                ✕
              </button>
            </div>
          </div>

          <div className="inv-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <input
                className="inv-input"
                placeholder="ค้นหาชื่อไอเทม หรือคำอธิบาย..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <span style={{ fontSize: 12, color: '#94a3b8', whiteSpace: 'nowrap' }}>
                ทั้งหมด {templates.length} แบบ
              </span>
            </div>

            {/* แถบเลือกผู้เล่นรับของด่วน */}
            {grantingTpl && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: '1px solid rgba(52, 211, 153, 0.45)',
                  background: 'rgba(6, 78, 59, 0.28)',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 12.5, fontWeight: 700, color: '#a7f3d0' }}>
                  🎁 แจก "{grantingTpl.name}" จำนวน
                </span>
                <input
                  className="inv-input"
                  type="number"
                  min={1}
                  max={999}
                  value={grantQty}
                  onChange={(e) => setGrantQty(Math.max(1, Number(e.target.value) || 1))}
                  style={{ width: 68, padding: '4px 8px' }}
                />
                <span style={{ fontSize: 12.5, color: '#cbd5e1' }}>ชิ้น ให้:</span>
                {heroTokens.length === 0 ? (
                  <span style={{ fontSize: 12, color: '#fca5a5' }}>ยังไม่มีฮีโร่บนกระดาน</span>
                ) : (
                  heroTokens.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      className="inv-btn inv-btn--sm inv-btn--emerald"
                      onClick={() => handleGrantToHero(h.id)}
                    >
                      {h.icon || '🛡️'} {h.name}
                    </button>
                  ))
                )}
                <button
                  type="button"
                  className="inv-btn inv-btn--sm"
                  style={{ marginLeft: 'auto' }}
                  onClick={() => setGrantingTpl(null)}
                >
                  ปิด
                </button>
              </div>
            )}

            {filtered.length === 0 ? (
              <div className="inv-empty">
                {templates.length === 0
                  ? 'ยังไม่มีแม่แบบไอเทม กด "+ สร้างแม่แบบใหม่" เพื่อเริ่มสร้างคลังของวิเศษ'
                  : 'ไม่พบแม่แบบที่ตรงกับคำค้นหา'}
              </div>
            ) : (
              <div className="inv-card-grid">
                {filtered.map((tpl) => (
                  <ItemCard
                    key={tpl.templateId}
                    item={tpl}
                    actions={
                      <>
                        <button
                          type="button"
                          className="inv-btn inv-btn--sm inv-btn--emerald"
                          onClick={() => {
                            setGrantingTpl(tpl);
                            setGrantQty(tpl.qty || 1);
                          }}
                        >
                          🎁 แจกเข้ากระเป๋า
                        </button>
                        <button
                          type="button"
                          className="inv-btn inv-btn--sm"
                          onClick={() => {
                            setEditingTpl(tpl);
                            setComposerOpen(true);
                          }}
                        >
                          ✏️ แก้ไข
                        </button>
                        <button
                          type="button"
                          className="inv-btn inv-btn--sm inv-btn--danger"
                          onClick={() => handleDeleteTemplate(tpl)}
                        >
                          ลบ
                        </button>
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
        title={editingTpl ? `แก้ไขแม่แบบ: ${editingTpl.name}` : 'สร้างแม่แบบไอเทมใหม่'}
        initialItem={editingTpl}
        submitLabel={editingTpl ? 'บันทึกการแก้ไข' : 'บันทึกเข้าคลังแม่แบบ'}
        onSubmit={handleSaveTemplate}
        onClose={() => {
          setComposerOpen(false);
          setEditingTpl(null);
        }}
      />
    </>
  );
}