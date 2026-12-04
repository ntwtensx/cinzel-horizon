import { useEffect, useMemo, useState } from 'react';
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
  title = 'สร้าง / แก้ไขไอเทม',
  subtitle = 'กำหนดชื่อ จำนวน สีความหายาก และคำอธิบาย (หากไม่กรอกคำอธิบายจะไม่แสดง)',
  initialItem = null,
  templates = [],
  submitLabel = 'บันทึกไอเทม',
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
    name: form.name.trim() || 'ชื่อไอเทมตัวอย่าง',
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
          <div>
            <h3 className="inv-title">✨ {title}</h3>
            <p className="inv-subtitle">{subtitle}</p>
          </div>
          <button type="button" className="inv-btn inv-btn--sm" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="inv-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* ดึงจากคลังแม่แบบ (ถ้ามี) */}
          {templates.length > 0 && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                border: '1px solid rgba(244, 221, 167, 0.2)',
                background: 'rgba(15, 23, 42, 0.55)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginBottom: 8,
                }}
              >
                <span className="inv-label" style={{ margin: 0, color: '#f4dda7' }}>
                  📚 ดึงจากคลังแม่แบบ (1 คลิก)
                </span>
                {templates.length > 5 && (
                  <input
                    className="inv-input"
                    style={{ width: 170, padding: '4px 8px', fontSize: 12 }}
                    placeholder="ค้นหาแม่แบบ..."
                    value={tplQuery}
                    onChange={(e) => setTplQuery(e.target.value)}
                  />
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

          {/* ชื่อ + จำนวน */}
          <div style={{ display: 'grid', gridTemplateColumns: showQty ? '1fr 110px' : '1fr', gap: 10 }}>
            <div>
              <label className="inv-label">ชื่อสิ่งของ *</label>
              <input
                className="inv-input"
                placeholder="เช่น น้ำยาฟื้นพลัง, กุญแจหอคอย, มีดสั้น..."
                maxLength={80}
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                autoFocus
                required
              />
            </div>
            {showQty && (
              <div>
                <label className="inv-label">จำนวน (ชิ้น)</label>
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

          {/* ระดับความแรร์ + สี Custom */}
          <div>
            <label className="inv-label">สีและระดับความหายาก</label>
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
                      background: active ? `${r.color}28` : 'rgba(15, 23, 42, 0.72)',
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
                    {r.label}
                  </button>
                );
              })}
              <label
                className="inv-btn inv-btn--sm"
                style={{
                  borderColor: form.rarity === 'custom' ? form.color : 'rgba(148,163,184,0.3)',
                  color: form.color,
                }}
              >
                <input
                  type="color"
                  value={form.color}
                  onChange={(e) => handleCustomColor(e.target.value)}
                  style={{ width: 16, height: 16, border: 0, padding: 0, background: 'none', cursor: 'pointer' }}
                />
                สีเอง
              </label>
            </div>
          </div>

          {/* ไอคอนหมวดหมู่ */}
          <div>
            <label className="inv-label">สัญลักษณ์หมวดหมู่</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {ITEM_ICONS.map((ic) => {
                const active = form.icon === ic.id;
                return (
                  <button
                    key={ic.id}
                    type="button"
                    className="inv-btn inv-btn--sm"
                    style={{
                      borderColor: active ? form.color : 'rgba(148,163,184,0.25)',
                      background: active ? `${form.color}24` : 'rgba(15, 23, 42, 0.65)',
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

          {/* คำอธิบาย (ไม่บังคับ) */}
          <div>
            <label className="inv-label">คำอธิบายเพิ่มเติม (ไม่บังคับ — ปล่อยว่างจะไม่แสดง)</label>
            <textarea
              className="inv-textarea"
              rows={2}
              maxLength={420}
              placeholder="สรรพคุณ ตำนาน หรือข้อความลับ..."
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>

          {/* Live Preview */}
          <div>
            <label className="inv-label" style={{ color: '#94a3b8' }}>
              ตัวอย่างการ์ดไอเทม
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