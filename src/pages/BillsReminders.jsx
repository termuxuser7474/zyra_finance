import React, { useState, useMemo } from 'react';
import {
  BellRing,
  Receipt,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Copy,
  Bell
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { formatMoney, validateMoney } from '../utils/money';
import { formatDate } from '../utils/helpers';
import { REMINDER_CATEGORIES } from '../utils/financeEngine';

const EMPTY_REMINDER = {
  id: '',
  title: '',
  category: 'Electricity Bill',
  amount: '',
  dueDate: new Date().toISOString().slice(0, 10),
  accountId: '',
  creditCardId: '',
  recurrence: 'monthly',
  customDays: '30',
  status: 'pending',
  description: ''
};

const EMPTY_BILL = {
  id: '',
  title: '',
  category: 'Electricity Bill',
  amount: '',
  billingMonth: new Date().toISOString().slice(0, 7),
  dueDate: new Date().toISOString().slice(0, 10),
  paidDate: '',
  accountId: '',
  status: 'unpaid',
  notes: ''
};

const BillsReminders = () => {
  const {
    reminderStats,
    bills,
    accounts,
    creditCards,
    settings,
    saveReminder,
    deleteReminder,
    markReminderPaid,
    saveBill,
    deleteBill
  } = useFinance();
  const { addToast } = useToast();
  const curr = settings?.currency || '₹';

  const [tab, setTab] = useState('reminders'); // 'reminders' | 'bills'
  const [remModalOpen, setRemModalOpen] = useState(false);
  const [remForm, setRemForm] = useState(EMPTY_REMINDER);
  const [remError, setRemError] = useState('');
  const [savingRem, setSavingRem] = useState(false);
  const [payingRem, setPayingRem] = useState(false);
  const [savingBill, setSavingBill] = useState(false);

  const [payReminder, setPayReminder] = useState(null);
  const [payLogTx, setPayLogTx] = useState(true);
  const [payAccId, setPayAccId] = useState('');

  const [billModalOpen, setBillModalOpen] = useState(false);
  const [billForm, setBillForm] = useState(EMPTY_BILL);
  const [billError, setBillError] = useState('');

  const [billSearch, setBillSearch] = useState('');
  const [billMonthFilter, setBillMonthFilter] = useState('All');
  const [billStatusFilter, setBillStatusFilter] = useState('All');
  const [billCatFilter, setBillCatFilter] = useState('All');

  const billMonths = useMemo(() => {
    const unique = new Set(bills.map((b) => b.billingMonth).filter(Boolean));
    return ['All', ...Array.from(unique).sort().reverse()];
  }, [bills]);

  const filteredBills = useMemo(() => {
    return bills
      .filter((b) => {
        const s = billSearch.toLowerCase();
        if (s && !(b.title || '').toLowerCase().includes(s) && !(b.notes || '').toLowerCase().includes(s)) return false;
        if (billMonthFilter !== 'All' && b.billingMonth !== billMonthFilter) return false;
        if (billStatusFilter !== 'All' && b.status !== billStatusFilter) return false;
        if (billCatFilter !== 'All' && b.category !== billCatFilter) return false;
        return true;
      })
      .sort((a, b) => (b.billingMonth || '').localeCompare(a.billingMonth || '') || new Date(b.dueDate || 0) - new Date(a.dueDate || 0));
  }, [bills, billSearch, billMonthFilter, billStatusFilter, billCatFilter]);

  const handleSaveReminder = async (e) => {
    e.preventDefault();
    if (savingRem) return;
    setRemError('');
    if (!remForm.title.trim()) {
      setRemError('Reminder title is required.');
      return;
    }
    const amtCheck = validateMoney(remForm.amount, { allowZero: true, label: 'Amount' });
    if (!amtCheck.valid) {
      setRemError(amtCheck.error);
      return;
    }
    if (!remForm.dueDate) {
      setRemError('Due date is required.');
      return;
    }

    setSavingRem(true);
    try {
      await saveReminder({
        ...remForm,
        id: remForm.id || undefined,
        title: remForm.title.trim(),
        amount: amtCheck.value,
        customDays: Number(remForm.customDays) || 30
      });
      addToast(remForm.id ? 'Reminder updated.' : 'Payment reminder created!', 'success');
      setRemModalOpen(false);
    } catch (err) {
      setRemError(err?.message || 'Failed to save reminder.');
    } finally {
      setSavingRem(false);
    }
  };

  const handleConfirmMarkPaid = async () => {
    if (!payReminder || payingRem) return;
    setPayingRem(true);
    try {
      await markReminderPaid(payReminder, {
        logTransaction: payLogTx,
        accountId: payAccId || payReminder.accountId
      });
      addToast(
        payReminder.recurrence !== 'once'
          ? 'Marked paid, archived to bill history, and scheduled next cycle!'
          : 'Reminder marked paid and archived to bill history!',
        'success'
      );
      setPayReminder(null);
    } catch (err) {
      addToast(err?.message || 'Failed to mark reminder paid.', 'error');
    } finally {
      setPayingRem(false);
    }
  };

  const handleSaveBill = async (e) => {
    e.preventDefault();
    if (savingBill) return;
    setBillError('');
    if (!billForm.title.trim()) {
      setBillError('Bill title is required.');
      return;
    }
    const amtCheck = validateMoney(billForm.amount, { allowZero: true, label: 'Amount' });
    if (!amtCheck.valid) {
      setBillError(amtCheck.error);
      return;
    }

    setSavingBill(true);
    try {
      await saveBill({
        ...billForm,
        id: billForm.id || undefined,
        title: billForm.title.trim(),
        amount: amtCheck.value,
        billingMonth: billForm.billingMonth || (billForm.dueDate || '').slice(0, 7)
      });
      addToast(billForm.id ? 'Bill updated.' : 'Bill added to history!', 'success');
      setBillModalOpen(false);
    } catch (err) {
      setBillError(err?.message || 'Failed to save bill.');
    } finally {
      setSavingBill(false);
    }
  };

  const handleDuplicateBill = (bill) => {
    const nextMonthDate = bill.dueDate ? new Date(bill.dueDate) : new Date();
    nextMonthDate.setMonth(nextMonthDate.getMonth() + 1);
    const nextDue = nextMonthDate.toISOString().slice(0, 10);
    setBillError('');
    setBillForm({
      id: '',
      title: bill.title,
      category: bill.category,
      amount: String(bill.amount),
      billingMonth: nextDue.slice(0, 7),
      dueDate: nextDue,
      paidDate: '',
      accountId: bill.accountId || '',
      status: 'unpaid',
      notes: bill.notes || ''
    });
    setBillModalOpen(true);
  };

  const urgencyBadge = (urgency) => {
    if (urgency === 'overdue') return <span className="status-pill danger"><AlertTriangle size={11} /> Overdue</span>;
    if (urgency === 'due_soon') return <span className="status-pill warning"><Clock size={11} /> Due Soon</span>;
    if (urgency === 'completed') return <span className="status-pill success"><CheckCircle2 size={11} /> Completed</span>;
    return <span className="status-pill info">Upcoming</span>;
  };

  return (
    <div className="module-page animation-fade-in">
      {/* KPIs */}
      <div className="module-kpi-grid">
        <div className="module-kpi-card">
          <div className="kpi-icon-box danger"><AlertTriangle size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Overdue</span>
            <span className="kpi-value text-danger">{reminderStats.overdue.length}</span>
            <span className="kpi-sub">Needs immediate attention</span>
          </div>
        </div>
        <div className="module-kpi-card">
          <div className="kpi-icon-box warning"><Clock size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Due Soon (7 days)</span>
            <span className="kpi-value text-warning">{reminderStats.dueSoon.length}</span>
            <span className="kpi-sub">Upcoming this week</span>
          </div>
        </div>
        <div className="module-kpi-card">
          <div className="kpi-icon-box success"><CheckCircle2 size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Paid Bills Archived</span>
            <span className="kpi-value">{bills.filter((b) => b.status === 'paid').length}</span>
            <span className="kpi-sub">Historical records preserved</span>
          </div>
        </div>
        <div className="module-kpi-card">
          <div className="kpi-icon-box primary"><Receipt size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Unpaid Bills</span>
            <span className="kpi-value">{bills.filter((b) => b.status !== 'paid').length}</span>
            <span className="kpi-sub">Pending cycle items</span>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="module-toolbar" data-tour="bills-overview">
        <div className="module-tabs">
          <button className={`module-tab ${tab === 'reminders' ? 'active' : ''}`} onClick={() => setTab('reminders')}>
            <BellRing size={14} /> Payment Reminders ({reminderStats.items.length})
          </button>
          <button className={`module-tab ${tab === 'bills' ? 'active' : ''}`} onClick={() => setTab('bills')}>
            <Receipt size={14} /> Previous Bills ({bills.length})
          </button>
        </div>
        <div className="module-toolbar-actions">
          {tab === 'reminders' ? (
            <Button onClick={() => { setRemError(''); setRemForm({ ...EMPTY_REMINDER, accountId: accounts[0]?.id || '' }); setRemModalOpen(true); }}>
              <Plus size={15} /> Add Reminder
            </Button>
          ) : (
            <Button onClick={() => { setBillError(''); setBillForm({ ...EMPTY_BILL, accountId: accounts[0]?.id || '' }); setBillModalOpen(true); }}>
              <Plus size={15} /> Add Bill Record
            </Button>
          )}
        </div>
      </div>

      <div className="module-notice">
        <Bell size={16} color="var(--info)" />
        <span>
          <strong>Notification Architecture:</strong> All overdue and due-soon reminders surface live inside the top-bar <strong>In-App Alerts</strong> bell and on your Overview dashboard. Background browser/OS push alerts are intentionally not enabled without server-side push scheduling and explicit permission.
        </span>
      </div>

      {/* REMINDERS TAB */}
      {tab === 'reminders' && (
        reminderStats.items.length === 0 ? (
          <div className="module-empty">
            <div className="module-empty-icon"><BellRing size={26} /></div>
            <h3>No Payment Reminders Yet</h3>
            <p>Track credit card due dates, electricity, mobile recharges, broadband, loan EMIs, rent, and insurance.</p>
            <Button onClick={() => { setRemError(''); setRemForm(EMPTY_REMINDER); setRemModalOpen(true); }}>
              <Plus size={15} /> Create First Reminder
            </Button>
          </div>
        ) : (
          <div className="entity-grid">
            {reminderStats.items.map((rem) => {
              const acc = accounts.find((a) => a.id === rem.accountId);
              const card = creditCards.find((c) => c.id === rem.creditCardId);
              return (
                <div key={rem.id} className="entity-card">
                  <div className="entity-card-top">
                    <div className="entity-title-meta">
                      <h3 className="entity-name">{rem.title}</h3>
                      <p className="entity-sub">{rem.category} · {rem.recurrence}</p>
                    </div>
                    <div className="entity-actions">
                      <button className="mini-icon-btn" onClick={() => { setRemError(''); setRemForm({ ...EMPTY_REMINDER, ...rem, amount: String(rem.amount) }); setRemModalOpen(true); }} title="Edit"><Edit2 size={14} /></button>
                      <button className="mini-icon-btn danger" onClick={() => deleteReminder(rem.id)} title="Delete"><Trash2 size={14} /></button>
                    </div>
                  </div>

                  <div className="entity-balance-block">
                    <span className="entity-balance-label">Due Amount</span>
                    <span className="entity-balance-val">{formatMoney(rem.amount, curr, { mode: 'always' })}</span>
                  </div>

                  <div className="entity-meta-row">
                    <span>Due Date</span>
                    <strong>{formatDate(rem.dueDate)}</strong>
                  </div>
                  <div className="entity-meta-row">
                    <span>Associated Account / Card</span>
                    <strong>{card ? `${card.cardName} (Card)` : (acc ? acc.name : 'Unassigned')}</strong>
                  </div>
                  {rem.description && (
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{rem.description}</div>
                  )}

                  <div className="entity-card-footer">
                    {urgencyBadge(rem.urgency)}
                    {rem.urgency !== 'completed' && (
                      <Button variant="secondary" onClick={() => { setPayReminder(rem); setPayAccId(rem.accountId || accounts[0]?.id || ''); setPayLogTx(true); }}>
                        <CheckCircle2 size={14} /> Mark Paid
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* PREVIOUS BILLS TAB */}
      {tab === 'bills' && (
        <div className="module-table-card">
          <div className="module-table-header">
            <h3>Monthly Billing History</h3>
            <div className="module-filter-row">
              <input
                className="module-input"
                placeholder="Search bills..."
                value={billSearch}
                onChange={(e) => setBillSearch(e.target.value)}
              />
              <select className="module-select" value={billMonthFilter} onChange={(e) => setBillMonthFilter(e.target.value)}>
                {billMonths.map((m) => <option key={m} value={m}>{m === 'All' ? 'All Months' : m}</option>)}
              </select>
              <select className="module-select" value={billCatFilter} onChange={(e) => setBillCatFilter(e.target.value)}>
                <option value="All">All Categories</option>
                {REMINDER_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select className="module-select" value={billStatusFilter} onChange={(e) => setBillStatusFilter(e.target.value)}>
                <option value="All">All Statuses</option>
                <option value="paid">Paid</option>
                <option value="unpaid">Unpaid</option>
              </select>
            </div>
          </div>

          <div className="module-table-scroll">
            <table className="module-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Bill Title</th>
                  <th>Category</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredBills.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-secondary)' }}>No billing records match your filters.</td></tr>
                ) : filteredBills.map((bill) => (
                  <tr key={bill.id}>
                    <td>{bill.billingMonth || '—'}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{bill.title}</div>
                      {bill.notes && <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{bill.notes}</div>}
                    </td>
                    <td>{bill.category}</td>
                    <td>{formatDate(bill.dueDate)}</td>
                    <td>
                      <span className={`status-pill ${bill.status === 'paid' ? 'success' : 'warning'}`}>
                        {bill.status === 'paid' ? 'Paid' : 'Unpaid'}
                      </span>
                    </td>
                    <td className="num-cell">{formatMoney(bill.amount, curr, { mode: 'always' })}</td>
                    <td>
                      <div className="entity-actions">
                        <button className="mini-icon-btn" title="Duplicate for next month" onClick={() => handleDuplicateBill(bill)}><Copy size={14} /></button>
                        <button className="mini-icon-btn" title="Edit" onClick={() => { setBillError(''); setBillForm({ ...EMPTY_BILL, ...bill, amount: String(bill.amount) }); setBillModalOpen(true); }}><Edit2 size={14} /></button>
                        <button className="mini-icon-btn danger" title="Delete" onClick={() => deleteBill(bill.id)}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Reminder Modal */}
      <Modal isOpen={remModalOpen} onClose={() => setRemModalOpen(false)} title={remForm.id ? 'Edit Reminder' : 'Create Payment Reminder'}>
        <form onSubmit={handleSaveReminder} className="module-form">
          {remError && <div className="module-form-error">{remError}</div>}
          <div className="module-form-grid">
            <div className="module-form-field full">
              <label>Title *</label>
              <input className="module-input" placeholder="e.g. HDFC Credit Card Bill" value={remForm.title} onChange={(e) => setRemForm((p) => ({ ...p, title: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>Category</label>
              <select className="module-select" value={remForm.category} onChange={(e) => setRemForm((p) => ({ ...p, category: e.target.value }))}>
                {REMINDER_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="module-form-field">
              <label>Amount ({curr})</label>
              <input type="number" step="0.01" min="0" className="module-input" value={remForm.amount} onChange={(e) => setRemForm((p) => ({ ...p, amount: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>Due Date *</label>
              <input type="date" className="module-input" value={remForm.dueDate} onChange={(e) => setRemForm((p) => ({ ...p, dueDate: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>Recurrence</label>
              <select className="module-select" value={remForm.recurrence} onChange={(e) => setRemForm((p) => ({ ...p, recurrence: e.target.value }))}>
                <option value="once">One-time</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
                <option value="custom">Custom (days)</option>
              </select>
            </div>
            {remForm.recurrence === 'custom' && (
              <div className="module-form-field">
                <label>Repeat Every (days)</label>
                <input type="number" min="1" className="module-input" value={remForm.customDays} onChange={(e) => setRemForm((p) => ({ ...p, customDays: e.target.value }))} />
              </div>
            )}
            <div className="module-form-field">
              <label>Pay From Account</label>
              <select className="module-select" value={remForm.accountId} onChange={(e) => setRemForm((p) => ({ ...p, accountId: e.target.value }))}>
                <option value="">Unassigned</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <div className="module-form-field">
              <label>Linked Credit Card (Optional)</label>
              <select className="module-select" value={remForm.creditCardId} onChange={(e) => setRemForm((p) => ({ ...p, creditCardId: e.target.value }))}>
                <option value="">None</option>
                {creditCards.map((c) => <option key={c.id} value={c.id}>{c.issuer} {c.cardName}</option>)}
              </select>
            </div>
            <div className="module-form-field full">
              <label>Description</label>
              <textarea className="module-textarea" placeholder="Consumer ID, policy number, or notes..." value={remForm.description} onChange={(e) => setRemForm((p) => ({ ...p, description: e.target.value }))} />
            </div>
          </div>
          <div className="module-form-actions">
            <Button type="button" variant="secondary" onClick={() => setRemModalOpen(false)} disabled={savingRem}>Cancel</Button>
            <Button type="submit" disabled={savingRem}>{savingRem ? 'Saving...' : 'Save Reminder'}</Button>
          </div>
        </form>
      </Modal>

      {/* Mark Reminder Paid Modal */}
      <Modal isOpen={Boolean(payReminder)} onClose={() => setPayReminder(null)} title="Complete Payment Reminder">
        <div className="module-form">
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', margin: 0 }}>
            Mark <strong>{payReminder?.title}</strong> ({formatMoney(payReminder?.amount || 0, curr, { mode: 'always' })}) as paid?
            {payReminder?.recurrence !== 'once' && ' Because it is recurring, its next due date will advance automatically.'}
          </p>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.84rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={payLogTx} onChange={(e) => setPayLogTx(e.target.checked)} />
            <span>Also record this payment in my Transaction Ledger</span>
          </label>
          {payLogTx && (
            <div className="module-form-field">
              <label>Paid From Account</label>
              <select className="module-select" value={payAccId} onChange={(e) => setPayAccId(e.target.value)}>
                <option value="">Select account...</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          )}
          <div className="module-form-actions">
            <Button variant="secondary" onClick={() => setPayReminder(null)} disabled={payingRem}>Cancel</Button>
            <Button onClick={handleConfirmMarkPaid} disabled={payingRem}>{payingRem ? 'Completing...' : 'Confirm Paid'}</Button>
          </div>
        </div>
      </Modal>

      {/* Bill Modal */}
      <Modal isOpen={billModalOpen} onClose={() => setBillModalOpen(false)} title={billForm.id ? 'Edit Bill Record' : 'Add Bill Record'}>
        <form onSubmit={handleSaveBill} className="module-form">
          {billError && <div className="module-form-error">{billError}</div>}
          <div className="module-form-grid">
            <div className="module-form-field full">
              <label>Bill Title *</label>
              <input className="module-input" value={billForm.title} onChange={(e) => setBillForm((p) => ({ ...p, title: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>Category</label>
              <select className="module-select" value={billForm.category} onChange={(e) => setBillForm((p) => ({ ...p, category: e.target.value }))}>
                {REMINDER_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="module-form-field">
              <label>Amount ({curr})</label>
              <input type="number" step="0.01" min="0" className="module-input" value={billForm.amount} onChange={(e) => setBillForm((p) => ({ ...p, amount: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>Billing Month</label>
              <input type="month" className="module-input" value={billForm.billingMonth} onChange={(e) => setBillForm((p) => ({ ...p, billingMonth: e.target.value }))} />
            </div>
            <div className="module-form-field">
              <label>Due Date</label>
              <input type="date" className="module-input" value={billForm.dueDate} onChange={(e) => setBillForm((p) => ({ ...p, dueDate: e.target.value }))} />
            </div>
            <div className="module-form-field">
              <label>Status</label>
              <select className="module-select" value={billForm.status} onChange={(e) => setBillForm((p) => ({ ...p, status: e.target.value }))}>
                <option value="unpaid">Unpaid</option>
                <option value="paid">Paid</option>
              </select>
            </div>
            <div className="module-form-field">
              <label>Paid Date (optional)</label>
              <input type="date" className="module-input" value={billForm.paidDate} onChange={(e) => setBillForm((p) => ({ ...p, paidDate: e.target.value }))} />
            </div>
            <div className="module-form-field full">
              <label>Notes</label>
              <textarea className="module-textarea" value={billForm.notes} onChange={(e) => setBillForm((p) => ({ ...p, notes: e.target.value }))} />
            </div>
          </div>
          <div className="module-form-actions">
            <Button type="button" variant="secondary" onClick={() => setBillModalOpen(false)} disabled={savingBill}>Cancel</Button>
            <Button type="submit" disabled={savingBill}>{savingBill ? 'Saving...' : 'Save Bill'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default BillsReminders;

