import React, { useState } from 'react';
import { Gift, Plus, Edit2, Trash2, AlertTriangle, CheckCircle2, ShoppingBag } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { formatMoney, validateMoney, maskNumber, toMinor } from '../utils/money';
import { formatDate } from '../utils/helpers';

const EMPTY_GC = {
  id: '',
  name: '',
  brand: '',
  initialValue: '',
  cardNumberRaw: '',
  cardNumberMasked: '',
  purchaseDate: new Date().toISOString().slice(0, 10),
  expiryDate: '',
  notes: ''
};

const GiftCards = () => {
  const { giftCardSummary, transactions, settings, saveGiftCard, deleteGiftCard, addTransaction } = useFinance();
  const { addToast } = useToast();
  const curr = settings?.currency || '₹';

  const { giftCards, totalAvailable, totalInitial, expiredCount, expiringSoonCount } = giftCardSummary;

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_GC);
  const [error, setError] = useState('');
  const [savingGc, setSavingGc] = useState(false);
  const [spendingGc, setSpendingGc] = useState(false);

  const [spendCard, setSpendCard] = useState(null);
  const [spendForm, setSpendForm] = useState({
    amount: '',
    category: 'Shopping',
    description: '',
    date: new Date().toISOString().slice(0, 10)
  });
  const [spendError, setSpendError] = useState('');

  const openAdd = () => {
    setError('');
    setForm(EMPTY_GC);
    setModalOpen(true);
  };

  const openEdit = (gc) => {
    setError('');
    setForm({
      ...EMPTY_GC,
      ...gc,
      cardNumberRaw: '',
      initialValue: String(gc.initialValue ?? '')
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (savingGc) return;
    setError('');
    if (!form.name.trim() || !form.brand.trim()) {
      setError('Gift card name and brand are required.');
      return;
    }
    const valCheck = validateMoney(form.initialValue, { allowZero: false, label: 'Initial value' });
    if (!valCheck.valid) {
      setError(valCheck.error);
      return;
    }

    const masked = form.cardNumberRaw.trim()
      ? maskNumber(form.cardNumberRaw.trim(), 4)
      : form.cardNumberMasked;

    setSavingGc(true);
    try {
      await saveGiftCard({
        id: form.id || undefined,
        name: form.name.trim(),
        brand: form.brand.trim(),
        initialValue: valCheck.value,
        cardNumberMasked: masked,
        purchaseDate: form.purchaseDate,
        expiryDate: form.expiryDate,
        notes: form.notes.trim()
      });
      addToast(form.id ? 'Gift card updated.' : 'Gift card added!', 'success');
      setModalOpen(false);
    } catch (err) {
      setError(err?.message || 'Failed to save gift card.');
    } finally {
      setSavingGc(false);
    }
  };

  const handleRecordSpend = async (e) => {
    e.preventDefault();
    if (spendingGc) return;
    setSpendError('');
    const amtCheck = validateMoney(spendForm.amount, { label: 'Spend amount' });
    if (!amtCheck.valid) {
      setSpendError(amtCheck.error);
      return;
    }
    if (toMinor(amtCheck.value) > toMinor(spendCard.remainingBalance)) {
      setSpendError(`Amount exceeds available balance (${formatMoney(spendCard.remainingBalance, curr, { mode: 'always' })}).`);
      return;
    }

    setSpendingGc(true);
    try {
      await addTransaction({
        amount: amtCheck.value,
        type: 'Debit',
        txKind: 'gift_card_spend',
        paymentInstrument: 'gift_card',
        giftCardId: spendCard.id,
        category: spendForm.category,
        date: new Date(`${spendForm.date}T12:00`).toISOString(),
        paymentMode: 'Gift Card',
        transactionNature: 'Online',
        description: spendForm.description.trim() || `Gift Card Spend: ${spendCard.name}`,
        forWhom: 'Self',
        split: { enabled: false, isFullDebt: false, totalPeople: 2, paidBy: 'You', owes: [] }
      });
      addToast('Gift card spend recorded (bank accounts untouched).', 'success');
      setSpendCard(null);
      setSpendForm({ amount: '', category: 'Shopping', description: '', date: new Date().toISOString().slice(0, 10) });
    } catch (err) {
      setSpendError(err?.message || 'Failed to record gift card spend.');
    } finally {
      setSpendingGc(false);
    }
  };

  const gcHistory = transactions
    .filter((tx) => Boolean(tx.giftCardId) || tx.txKind === 'gift_card_spend')
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  return (
    <div className="module-page animation-fade-in">
      {/* KPIs */}
      <div className="module-kpi-grid">
        <div className="module-kpi-card">
          <div className="kpi-icon-box primary"><Gift size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Available Voucher Balance</span>
            <span className="kpi-value text-primary">{formatMoney(totalAvailable, curr, { mode: 'always' })}</span>
            <span className="kpi-sub">Excludes expired cards</span>
          </div>
        </div>
        <div className="module-kpi-card">
          <div className="kpi-icon-box success"><CheckCircle2 size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Total Loaded Value</span>
            <span className="kpi-value">{formatMoney(totalInitial, curr)}</span>
            <span className="kpi-sub">{giftCards.length} registered card(s)</span>
          </div>
        </div>
        <div className="module-kpi-card">
          <div className="kpi-icon-box warning"><AlertTriangle size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Expiring Soon (30d)</span>
            <span className="kpi-value text-warning">{expiringSoonCount}</span>
            <span className="kpi-sub">Use before expiry</span>
          </div>
        </div>
        <div className="module-kpi-card">
          <div className="kpi-icon-box danger"><Gift size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Expired</span>
            <span className="kpi-value text-danger">{expiredCount}</span>
            <span className="kpi-sub">Historical cards</span>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="module-toolbar" data-tour="gift-cards-overview">
        <div className="module-toolbar-left">
          <h2>Gift Cards & Vouchers</h2>
          <p>Spending deducts only from the voucher balance — never from your bank accounts</p>
        </div>
        <Button onClick={openAdd}><Plus size={15} /> Add Gift Card</Button>
      </div>

      {giftCards.length === 0 ? (
        <div className="module-empty">
          <div className="module-empty-icon"><Gift size={26} /></div>
          <h3>No Gift Cards Registered</h3>
          <p>Track Amazon, Swiggy, Flipkart, Starbucks, or corporate reward vouchers and never let balances expire unused.</p>
          <Button onClick={openAdd}><Plus size={15} /> Add First Gift Card</Button>
        </div>
      ) : (
        <div className="entity-grid">
          {giftCards.map((gc) => {
            const pctUsed = gc.initialValue > 0 ? Math.min(100, (gc.totalSpent / gc.initialValue) * 100) : 0;
            return (
              <div key={gc.id} className="entity-card">
                <div className={`gc-visual ${gc.status}`}>
                  <div className="cc-visual-top">
                    <span className="cc-issuer">{gc.brand}</span>
                    <span className="cc-network">
                      {gc.status === 'expired'
                        ? 'Expired'
                        : gc.status === 'expiring_soon'
                          ? 'Expiring Soon'
                          : gc.status === 'depleted'
                            ? 'Used Up'
                            : 'Active'}
                    </span>
                  </div>
                  <div style={{ fontSize: '1rem', fontWeight: 700 }}>{gc.name}</div>
                  <div className="cc-visual-bottom">
                    <div>
                      <div style={{ fontSize: '0.64rem', opacity: 0.8, textTransform: 'uppercase' }}>Remaining</div>
                      <div style={{ fontSize: '1.25rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                        {formatMoney(gc.remainingBalance, curr, { mode: 'always' })}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: '0.78rem', opacity: 0.9 }}>
                      {gc.cardNumberMasked || 'Voucher'}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="entity-meta-row" style={{ marginBottom: '4px' }}>
                    <span>Spent {formatMoney(gc.totalSpent, curr)} of {formatMoney(gc.initialValue, curr)}</span>
                    <strong>{pctUsed.toFixed(0)}%</strong>
                  </div>
                  <div className="util-bar-track">
                    <div className="util-bar-fill" style={{ width: `${pctUsed}%`, background: gc.status === 'expiring_soon' ? 'var(--warning)' : 'var(--primary)' }} />
                  </div>
                </div>

                <div className="entity-meta-row">
                  <span>Expiry Date</span>
                  <strong>{gc.expiryDate ? formatDate(gc.expiryDate) : 'No expiry'}</strong>
                </div>
                {gc.notes && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{gc.notes}</div>
                )}

                <div className="entity-card-footer">
                  <div className="entity-actions">
                    <button className="mini-icon-btn" onClick={() => openEdit(gc)} title="Edit"><Edit2 size={14} /></button>
                    <button className="mini-icon-btn danger" onClick={() => deleteGiftCard(gc.id)} title="Delete"><Trash2 size={14} /></button>
                  </div>
                  <Button
                    variant="secondary"
                    disabled={gc.remainingBalance <= 0 || gc.status === 'expired'}
                    onClick={() => { setSpendError(''); setSpendCard(gc); }}
                  >
                    <ShoppingBag size={14} /> Record Spend
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Spending History */}
      <div className="module-table-card">
        <div className="module-table-header">
          <h3>Gift Card Spending History ({gcHistory.length})</h3>
        </div>
        <div className="module-table-scroll">
          <table className="module-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Gift Card</th>
                <th>Category</th>
                <th>Description</th>
                <th style={{ textAlign: 'right' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {gcHistory.length === 0 ? (
                <tr><td colSpan={5} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-secondary)' }}>No gift card spending recorded yet.</td></tr>
              ) : gcHistory.map((tx) => {
                const gc = giftCards.find((g) => g.id === tx.giftCardId);
                return (
                  <tr key={tx.id}>
                    <td>{formatDate(tx.date)}</td>
                    <td><strong>{gc?.name || 'Gift Card'}</strong></td>
                    <td>{tx.category}</td>
                    <td>{tx.description}</td>
                    <td className="num-cell text-danger">-{formatMoney(tx.amount, curr, { mode: 'always' })}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Gift Card Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Edit Gift Card' : 'Register Gift Card'}>
        <form onSubmit={handleSave} className="module-form">
          {error && <div className="module-form-error">{error}</div>}
          <div className="module-form-grid">
            <div className="module-form-field">
              <label>Card Name *</label>
              <input className="module-input" placeholder="e.g. Amazon Pay Voucher" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>Brand *</label>
              <input className="module-input" placeholder="e.g. Amazon, Swiggy" value={form.brand} onChange={(e) => setForm((p) => ({ ...p, brand: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>Initial Value ({curr}) *</label>
              <input type="number" step="0.01" min="0.01" className="module-input" value={form.initialValue} onChange={(e) => setForm((p) => ({ ...p, initialValue: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>Last 4 Digits (Masked)</label>
              <input className="module-input" placeholder={form.cardNumberMasked || 'e.g. 8841'} maxLength={20} value={form.cardNumberRaw} onChange={(e) => setForm((p) => ({ ...p, cardNumberRaw: e.target.value }))} />
            </div>
            <div className="module-form-field">
              <label>Purchase Date</label>
              <input type="date" className="module-input" value={form.purchaseDate} onChange={(e) => setForm((p) => ({ ...p, purchaseDate: e.target.value }))} />
            </div>
            <div className="module-form-field">
              <label>Expiry Date</label>
              <input type="date" className="module-input" value={form.expiryDate} onChange={(e) => setForm((p) => ({ ...p, expiryDate: e.target.value }))} />
            </div>
            <div className="module-form-field full">
              <label>Notes</label>
              <textarea className="module-textarea" placeholder="Reward source, redemption rules..." value={form.notes} onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))} />
            </div>
          </div>
          <div className="module-form-actions">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)} disabled={savingGc}>Cancel</Button>
            <Button type="submit" disabled={savingGc}>{savingGc ? 'Saving...' : 'Save Gift Card'}</Button>
          </div>
        </form>
      </Modal>

      {/* Spend Modal */}
      <Modal isOpen={Boolean(spendCard)} onClose={() => setSpendCard(null)} title={`Spend from ${spendCard?.name || ''}`}>
        <form onSubmit={handleRecordSpend} className="module-form">
          {spendError && <div className="module-form-error">{spendError}</div>}
          <div className="module-notice">
            <span>Available balance: <strong>{formatMoney(spendCard?.remainingBalance || 0, curr, { mode: 'always' })}</strong>. Spending here will not touch any bank account balance.</span>
          </div>
          <div className="module-form-grid">
            <div className="module-form-field">
              <label>Amount ({curr}) *</label>
              <input type="number" step="0.01" min="0.01" className="module-input" value={spendForm.amount} onChange={(e) => setSpendForm((p) => ({ ...p, amount: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>Date</label>
              <input type="date" className="module-input" value={spendForm.date} onChange={(e) => setSpendForm((p) => ({ ...p, date: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>Category</label>
              <select className="module-select" value={spendForm.category} onChange={(e) => setSpendForm((p) => ({ ...p, category: e.target.value }))}>
                {['Shopping', 'Food', 'Travel', 'Bills', 'Entertainment', 'Health', 'Other'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="module-form-field">
              <label>Description</label>
              <input className="module-input" placeholder="e.g. Books, dinner order" value={spendForm.description} onChange={(e) => setSpendForm((p) => ({ ...p, description: e.target.value }))} />
            </div>
          </div>
          <div className="module-form-actions">
            <Button type="button" variant="secondary" onClick={() => setSpendCard(null)} disabled={spendingGc}>Cancel</Button>
            <Button type="submit" disabled={spendingGc}>{spendingGc ? 'Recording...' : 'Record Spend'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default GiftCards;

