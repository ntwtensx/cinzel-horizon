import { useMemo, useState } from 'react';
import {
  Gift,
  Hammer,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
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
    if (grantingTpl?.templateId === tpl.templateId) {
      setGrantingTpl(null);
    }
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
            <div className="inv-header-main">
              <div className="inv-header-icon">
                <Hammer size={18} />
              </div>
              <div style={{ minWidth: 0 }}>
                <h3 className="inv-title">คลังแม่แบบไอเทม</h3>
                <p className="inv-subtitle">ทั้งหมด {templates.length} รายการ</p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
              <button
                type="button"
                className="inv-btn inv-btn--gold"
                onClick={() => {
                  setEditingTpl(null);
                  setComposerOpen(true);
                }}
              >
                <Plus size={14} /> สร้างแม่แบบ
              </button>
              <button
                type="button"
                className="inv-btn inv-btn--icon"
                onClick={() => setOpen(false)}
                aria-label="ปิดหน้าต่าง"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="inv-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="inv-toolbar">
              <div
                style={{
                  position: 'relative',
                  flex: '1 1 200px',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <Search
                  size={14}
                  color="#94a3b8"
                  style={{ position: 'absolute', left: 10, pointerEvents: 'none' }}
                />
                <input
                  className="inv-input"
                  style={{ paddingLeft: 32 }}
                  placeholder="ค้นหาชื่อไอเทม"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </div>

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
                <span
                  style={{
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: '#a7f3d0',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Gift size={14} /> แจก {grantingTpl.name} จำนวน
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
                <span style={{ fontSize: 12.5, color: '#e2e8f0' }}>ชิ้น ให้</span>
                {heroTokens.length === 0 ? (
                  <span style={{ fontSize: 12, color: '#fda4af' }}>ยังไม่มีตัวละครในฉาก</span>
                ) : (
                  heroTokens.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      className="inv-btn inv-btn--sm inv-btn--emerald"
                      onClick={() => handleGrantToHero(h.id)}
                    >
                      {h.name}
                    </button>
                  ))
                )}
                <button
                  type="button"
                  className="inv-btn inv-btn--sm"
                  style={{ marginLeft: 'auto' }}
                  onClick={() => setGrantingTpl(null)}
                >
                  ยกเลิก
                </button>
              </div>
            )}

            {filtered.length === 0 ? (
              <div className="inv-empty">
                {templates.length === 0
                  ? 'ยังไม่มีแม่แบบไอเทม'
                  : 'ไม่พบแม่แบบที่ค้นหา'}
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
                          <Gift size={13} /> แจกเข้ากระเป๋า
                        </button>
                        <button
                          type="button"
                          className="inv-btn inv-btn--sm"
                          onClick={() => {
                            setEditingTpl(tpl);
                            setComposerOpen(true);
                          }}
                          aria-label="แก้ไขแม่แบบ"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          className="inv-btn inv-btn--sm inv-btn--danger"
                          onClick={() => handleDeleteTemplate(tpl)}
                          aria-label="ลบแม่แบบ"
                        >
                          <Trash2 size={13} />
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
        title={editingTpl ? `แก้ไข ${editingTpl.name}` : 'สร้างแม่แบบไอเทม'}
        subtitle=""
        initialItem={editingTpl}
        submitLabel={editingTpl ? 'บันทึก' : 'สร้างแม่แบบ'}
        onSubmit={handleSaveTemplate}
        onClose={() => {
          setComposerOpen(false);
          setEditingTpl(null);
        }}
      />
    </>
  );
}