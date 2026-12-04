import { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  Palette,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ITEM_ICONS,
  ITEM_RARITIES,
  ITEM_RARITY_LIST,
  sanitizeHexColor,
} from '@shared/inventory.js';
import { ItemCard, ItemIcon } from './ItemCard.jsx';
import './inventory.css';

const EMPTY_FORM = {
  id: '',
  templateId: '',
  name: '',
  qty: 1,
  description: '',
  rarity: 'common',
  color: ITEM_RARITIES.common.color,
  icon: 'bag',
};

export default function ItemComposerModal({
  open,
  title = 'สร้างไอเทม',
  subtitle = '',
  initialItem = null,
  templates = [],
  submitLabel = 'บันทึก',
  showQty = true,
  onSubmit,
  onClose,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [tplQuery, setTplQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    if (initialItem) {
      const rarityKey = ITEM_RARITIES[initialItem.rarity] ? initialItem.rarity : 'common';
      setForm({
        id: initialItem.id || '',
        templateId: initialItem.templateId || '',
        name: initialItem.name || '',
        qty: Math.max(1, Number(initialItem.qty ?? 1)),
        description: initialItem.description || '',
        rarity: rarityKey,
        color: sanitizeHexColor(initialItem.color, ITEM_RARITIES[rarityKey].color),
        icon: initialItem.icon || 'bag',
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setTplQuery('');
  }, [open, initialItem]);

  const filteredTemplates = useMemo(() => {
    if (!Array.isArray(templates) || templates.length === 0) return [];
    const q = tplQuery.trim().toLowerCase();
    if (!q) return templates.slice(0, 12);
    return templates
      .filter(
        (t) =>
          String(t.name || '').toLowerCase().includes(q) ||
          String(t.description || '').toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [templates, tplQuery]);

  if (!open) return null;

  const handleSelectRarity = (rarityObj) => {
    setForm((prev) => ({
      ...prev,
      rarity: rarityObj.id,
      color: rarityObj.color,
    }));
  };

  const handleCustomColor = (hex) => {
    setForm((prev) => ({
      ...prev,
      rarity: 'custom',
      color: sanitizeHexColor(hex, prev.color),
    }));
  };

  const handleApplyTemplate = (tpl) => {
    setForm((prev) => ({
      ...prev,
      templateId: tpl.templateId || '',
      name: tpl.name || '',
      qty: Math.max(1, Number(tpl.qty ?? 1)),
      description: tpl.description || '',
      rarity: ITEM_RARITIES[tpl.rarity] ? tpl.rarity : 'common',
      color: sanitizeHexColor(tpl.color, ITEM_RARITIES.common.color),
      icon: tpl.icon || 'bag',
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanName = form.name.trim();
    if (!cleanName) return;
    onSubmit?.({
      id: form.id || undefined,
      templateId: form.templateId || '',
      name: cleanName,
      qty: showQty ? Math.max(1, Math.min(9999, Math.floor(Number(form.qty) || 1))) : 1,
      description: form.description.trim(),
      rarity: form.rarity,
      color: sanitizeHexColor(form.color, ITEM_RARITIES.common.color),
      icon: form.icon,
    });
  };

  const previewItem = {
    ...form,
    name: form.name.trim() || 'ชื่อสิ่งของ',
    qty: Math.max(1, Math.floor(Number(form.qty) || 1)),
  };

  return (
    <div className="inv-overlay" style={{ zIndex: 110 }} onClick={onClose}>
      <form
        className="inv-modal inv-modal--narrow"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="inv-header">
          <div className="inv-header-main">
            <div className="inv-header-icon">
              <Sparkles size={17} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h3 className="inv-title">{title}</h3>
              {subtitle ? <p className="inv-subtitle">{subtitle}</p> : null}
            </div>
          </div>

          <button
            type="button"
            className="inv-btn inv-btn--icon"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
          >
            <X size={16} />
          </button>
        </div>

        <div className="inv-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {templates.length > 0 && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                border: '1px solid rgba(244, 221, 167, 0.22)',
                background: 'rgba(15, 23, 42, 0.52)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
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
                  className="inv-label"
                  style={{
                    margin: 0,
                    color: '#fde68a',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <BookMarked size={14} /> แม่แบบไอเทม
                </span>
                {templates.length > 5 && (
                  <div
                    style={{
                      position: 'relative',
                      flex: '0 1 170px',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Search
                      size={13}
                      color="#94a3b8"
                      style={{ position: 'absolute', left: 8, pointerEvents: 'none' }}
                    />
                    <input
                      className="inv-input"
                      style={{ padding: '4px 8px 4px 26px', fontSize: 12 }}
                      placeholder="ค้นหาแม่แบบ"
                      value={tplQuery}
                      onChange={(e) => setTplQuery(e.target.value)}
                    />
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {filteredTemplates.map((tpl) => (
                  <button
                    key={tpl.templateId || tpl.name}
                    type="button"
                    className="inv-btn inv-btn--sm"
                    style={{
                      borderColor: `${tpl.color || '#cbd5e1'}66`,
                      color: tpl.color || '#f8fafc',
                    }}
                    onClick={() => handleApplyTemplate(tpl)}
                  >
                    <ItemIcon icon={tpl.icon} size={13} />
                    <span>{tpl.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: showQty ? 'minmax(0, 1fr) 96px' : '1fr',
              gap: 10,
            }}
          >
            <div>
              <label className="inv-label">ชื่อสิ่งของ</label>
              <input
                className="inv-input"
                placeholder="ระบุชื่อสิ่งของ"
                maxLength={80}
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                autoFocus
                required
              />
            </div>
            {showQty && (
              <div>
                <label className="inv-label">จำนวน</label>
                <input
                  className="inv-input"
                  type="number"
                  min={1}
                  max={9999}
                  value={form.qty}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, qty: Math.max(1, Number(e.target.value) || 1) }))
                  }
                />
              </div>
            )}
          </div>

          <div>
            <label className="inv-label">ระดับความหายาก</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
              {ITEM_RARITY_LIST.map((r) => {
                const active = form.rarity === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    className="inv-btn inv-btn--sm"
                    style={{
                      borderColor: active ? r.color : `${r.color}44`,
                      background: active ? `${r.color}28` : 'rgba(15, 23, 42, 0.7)',
                      color: r.color,
                    }}
                    onClick={() => handleSelectRarity(r)}
                  >
                    <span
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: r.color,
                        display: 'inline-block',
                      }}
                    />
                    <span>{r.label}</span>
                  </button>
                );
              })}

              <label
                className="inv-btn inv-btn--sm"
                style={{
                  borderColor: form.rarity === 'custom' ? form.color : 'rgba(255, 255, 255, 0.18)',
                  color: form.color,
                }}
              >
                <Palette size={13} />
                <input
                  type="color"
                  value={form.color}
                  onChange={(e) => handleCustomColor(e.target.value)}
                  style={{
                    width: 14,
                    height: 14,
                    border: 0,
                    padding: 0,
                    background: 'none',
                    cursor: 'pointer',
                  }}
                />
                <span>สีเอง</span>
              </label>
            </div>
          </div>

          <div>
            <label className="inv-label">ไอคอน</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {ITEM_ICONS.map((ic) => {
                const active = form.icon === ic.id;
                return (
                  <button
                    key={ic.id}
                    type="button"
                    className="inv-btn inv-btn--sm"
                    style={{
                      borderColor: active ? form.color : 'rgba(255, 255, 255, 0.14)',
                      background: active ? `${form.color}24` : 'rgba(15, 23, 42, 0.62)',
                      color: active ? form.color : '#cbd5e1',
                    }}
                    onClick={() => setForm((p) => ({ ...p, icon: ic.id }))}
                  >
                    <ItemIcon icon={ic.id} size={14} />
                    <span>{ic.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="inv-label">คำอธิบาย</label>
            <textarea
              className="inv-textarea"
              rows={2}
              maxLength={420}
              placeholder="รายละเอียดเพิ่มเติมของสิ่งของ"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>

          <div>
            <label className="inv-label" style={{ color: '#94a3b8' }}>
              ตัวอย่าง
            </label>
            <ItemCard item={previewItem} showQty={showQty} />
          </div>
        </div>

        <div className="inv-footer">
          <button type="button" className="inv-btn" onClick={onClose}>
            ยกเลิก
          </button>
          <button type="submit" className="inv-btn inv-btn--gold" disabled={!form.name.trim()}>
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}