import React, { useState, useMemo } from 'react';
import { Smartphone, Plus, Edit2, Trash2, Star, Link2, ShieldCheck } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { formatMoney, toMinor, fromMinor } from '../utils/money';
import { PAYMENT_APP_PRESETS, classifyTransaction } from '../utils/financeEngine';

const EMPTY_APP = {
  id: '',
  appName: 'Google Pay',
  customName: '',
  linkedAccountId: '',
  upiId: '',
  isDefault: false,
  active: true
};

const PaymentMethods = () => {
  const { paymentApps, accountSummary, transactions, settings, savePaymentApp, deletePaymentApp } = useFinance();
  const { addToast } = useToast();
  const curr = settings?.currency || '₹';

  const bankAccounts = accountSummary?.bankAccounts || [];
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_APP);
  const [error, setError] = useState('');
  const [savingApp, setSavingApp] = useState(false);

  // Spend volume routed through each payment app (does NOT count as separate balance)
  const appUsage = useMemo(() => {
    const map = {};
    transactions.forEach((tx) => {
      const info = classifyTransaction(tx);
      if (!info.isExpense) return;
      if (tx.paymentAppId) {
        map[tx.paymentAppId] = (map[tx.paymentAppId] || 0) + toMinor(tx.amount);
      }
    });
    return map;
  }, [transactions]);

  const openAdd = () => {
    setError('');
    setForm({
      ...EMPTY_APP,
      linkedAccountId: bankAccounts[0]?.id || ''
    });
    setModalOpen(true);
  };

  const openEdit = (app) => {
    setError('');
    const isPreset = PAYMENT_APP_PRESETS.includes(app.appName);
    setForm({
      ...EMPTY_APP,
      ...app,
      appName: isPreset ? app.appName : 'Other UPI App',
      customName: isPreset ? '' : app.appName
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (savingApp) return;
    setError('');
    const finalName = form.appName === 'Other UPI App' ? form.customName.trim() : form.appName;
    if (!finalName) {
      setError('Please enter a payment application name.');
      return;
    }
    if (!form.linkedAccountId) {
      setError('Please link this payment app to a bank account.');
      return;
    }

    setSavingApp(true);
    try {
      // If marking default, clear previous defaults
      if (form.isDefault) {
        for (const existing of paymentApps) {
          if (existing.isDefault && existing.id !== form.id) {
            await savePaymentApp({ ...existing, isDefault: false });
          }
        }
      }

      await savePaymentApp({
        id: form.id || undefined,
        appName: finalName,
        linkedAccountId: form.linkedAccountId,
        upiId: form.upiId.trim(),
        isDefault: Boolean(form.isDefault),
        active: Boolean(form.active)
      });
      addToast(form.id ? 'Payment method updated.' : 'Payment app linked to bank account!', 'success');
      setModalOpen(false);
    } catch (err) {
      setError(err?.message || 'Failed to save payment app.');
    } finally {
      setSavingApp(false);
    }
  };

  const handleDelete = async (app) => {
    try {
      await deletePaymentApp(app.id);
      addToast(`${app.appName} removed.`, 'info');
    } catch (err) {
      addToast(err?.message || 'Failed to remove payment app.', 'error');
    }
  };

  return (
    <div className="module-page animation-fade-in">
      <div className="module-toolbar" data-tour="payment-methods-overview">
        <div className="module-toolbar-left">
          <h2>UPI & Payment Applications</h2>
          <p>Link Google Pay, PhonePe, Paytm, Amazon Pay, or other UPI apps to their backing bank accounts</p>
        </div>
        <div className="module-toolbar-actions">
          <Button onClick={openAdd} disabled={bankAccounts.length === 0}>
            <Plus size={15} /> Link Payment App
          </Button>
        </div>
      </div>

      <div className="module-notice">
        <ShieldCheck size={16} color="var(--info)" />
        <span>
          <strong>Payment Channels Only (No Double Counting):</strong> A payment app is a payment rail, <em>not</em> a separate bank balance. When you pay via Google Pay linked to HDFC, only your HDFC balance is reduced — once. No external bank credentials are requested or accessed.
        </span>
      </div>

      {bankAccounts.length === 0 && (
        <div className="module-notice warning">
          <span>Add at least one bank account in <strong>Accounts</strong> before linking UPI payment apps.</span>
        </div>
      )}

      {paymentApps.length === 0 ? (
        <div className="module-empty">
          <div className="module-empty-icon"><Smartphone size={26} /></div>
          <h3>No Payment Apps Configured</h3>
          <p>Register the UPI apps you use daily and map each to its bank account for effortless, single-deduction tracking.</p>
          {bankAccounts.length > 0 && (
            <Button onClick={openAdd}><Plus size={15} /> Add First Payment App</Button>
          )}
        </div>
      ) : (
        <div className="entity-grid">
          {paymentApps.map((app) => {
            const linkedAcc = bankAccounts.find((a) => a.id === app.linkedAccountId);
            const routedSpend = fromMinor(appUsage[app.id] || 0);
            return (
              <div key={app.id} className={`entity-card ${app.active === false ? 'inactive' : ''}`}>
                <div className="entity-card-top">
                  <div className="entity-card-title-row">
                    <div className="entity-avatar" style={{ background: linkedAcc?.color || '#4F46E5' }}>
                      <Smartphone size={18} />
                    </div>
                    <div className="entity-title-meta">
                      <h3 className="entity-name" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {app.appName}
                        {app.isDefault && <Star size={13} fill="#F59E0B" color="#F59E0B" title="Default" />}
                      </h3>
                      <p className="entity-sub">{app.upiId || 'No UPI ID saved'}</p>
                    </div>
                  </div>
                  <div className="entity-actions">
                    <button className="mini-icon-btn" onClick={() => openEdit(app)} title="Edit"><Edit2 size={14} /></button>
                    <button className="mini-icon-btn danger" onClick={() => handleDelete(app)} title="Delete"><Trash2 size={14} /></button>
                  </div>
                </div>

                <div className="entity-balance-block">
                  <span className="entity-balance-label">Linked Bank Account</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px', fontWeight: 700, fontSize: '0.95rem' }}>
                    <Link2 size={14} color="var(--primary)" />
                    <span>{linkedAcc ? linkedAcc.name : 'Unlinked / Account Deleted'}</span>
                  </div>
                  {linkedAcc && (
                    <span style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                      Backing Balance: {formatMoney(linkedAcc.currentBalance, curr, { mode: 'always' })}
                    </span>
                  )}
                </div>

                <div className="entity-meta-row">
                  <span>Tracked Spend via App</span>
                  <strong>{formatMoney(routedSpend, curr)}</strong>
                </div>

                <div className="entity-card-footer">
                  <span className={`status-pill ${app.active === false ? 'neutral' : 'success'}`}>
                    {app.active === false ? 'Inactive' : 'Active'}
                  </span>
                  {app.isDefault && <span className="status-pill primary">Default Channel</span>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={form.id ? 'Edit Payment App' : 'Link Payment App'}>
        <form onSubmit={handleSave} className="module-form">
          {error && <div className="module-form-error">{error}</div>}
          <div className="module-form-grid">
            <div className="module-form-field">
              <label>Application *</label>
              <select
                className="module-select"
                value={form.appName}
                onChange={(e) => setForm((p) => ({ ...p, appName: e.target.value }))}
              >
                {PAYMENT_APP_PRESETS.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            {form.appName === 'Other UPI App' && (
              <div className="module-form-field">
                <label>Custom App Name *</label>
                <input
                  className="module-input"
                  placeholder="e.g. Navi UPI, Jupiter"
                  value={form.customName}
                  onChange={(e) => setForm((p) => ({ ...p, customName: e.target.value }))}
                  required
                />
              </div>
            )}
            <div className="module-form-field full">
              <label>Linked Bank Account *</label>
              <select
                className="module-select"
                value={form.linkedAccountId}
                onChange={(e) => setForm((p) => ({ ...p, linkedAccountId: e.target.value }))}
                required
              >
                <option value="">Select bank account...</option>
                {bankAccounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({a.bankName})</option>
                ))}
              </select>
            </div>
            <div className="module-form-field full">
              <label>UPI ID (Optional, privacy-conscious)</label>
              <input
                className="module-input"
                placeholder="e.g. name@okhdfcbank"
                value={form.upiId}
                onChange={(e) => setForm((p) => ({ ...p, upiId: e.target.value }))}
              />
            </div>
            <div className="module-form-field">
              <label>Status</label>
              <select
                className="module-select"
                value={form.active ? 'active' : 'inactive'}
                onChange={(e) => setForm((p) => ({ ...p, active: e.target.value === 'active' }))}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div className="module-form-field" style={{ justifyContent: 'flex-end' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', paddingBottom: '10px' }}>
                <input
                  type="checkbox"
                  checked={form.isDefault}
                  onChange={(e) => setForm((p) => ({ ...p, isDefault: e.target.checked }))}
                />
                <span>Set as default payment app</span>
              </label>
            </div>
          </div>
          <div className="module-form-actions">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)} disabled={savingApp}>Cancel</Button>
            <Button type="submit" disabled={savingApp}>{savingApp ? 'Saving...' : 'Save Payment App'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default PaymentMethods;

