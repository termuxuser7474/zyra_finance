import React, { useState, useMemo } from 'react';
import {
  CreditCard,
  Plus,
  Edit2,
  Trash2,
  FileText,
  Download,
  Printer,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Wallet
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { formatMoney, validateMoney, maskNumber } from '../utils/money';
import { formatDate } from '../utils/helpers';
import {
  CARD_NETWORKS,
  ACCOUNT_COLORS,
  classifyTransaction,
  generateCardStatement
} from '../utils/financeEngine';
import { exportStatementToCSV, exportStatementToPDF } from '../utils/exportUtils';

const EMPTY_CARD = {
  id: '',
  issuer: '',
  cardName: '',
  cardNumberRaw: '',
  cardNumberMasked: '',
  cardType: 'Visa',
  creditLimit: '',
  openingOutstanding: '0',
  billingCycleDay: '15',
  statementDate: '16',
  dueDateDay: '5',
  minDuePercent: '5',
  annualFee: '0',
  color: '#1e293b',
  active: true
};

const CreditCards = () => {
  const {
    creditCardSummary,
    bnplSummary,
    accountSummary,
    transactions,
    statements,
    settings,
    saveCreditCard,
    deleteCreditCard,
    recordCreditCardPayment,
    saveStatement,
    deleteStatement,
    updateTransaction
  } = useFinance();
  const { addToast } = useToast();
  const curr = settings?.currency || '₹';

  const { cards, totalCreditLimit, totalOutstanding, totalAvailable, overallUtilization } = creditCardSummary;
  const allAccounts = accountSummary?.accounts || [];

  const [tab, setTab] = useState('cards'); // 'cards' | 'statements' | 'credit_ledger'
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [cardForm, setCardForm] = useState(EMPTY_CARD);
  const [cardError, setCardError] = useState('');
  const [savingCard, setSavingCard] = useState(false);
  const [payingCard, setPayingCard] = useState(false);
  const [savingStmt, setSavingStmt] = useState(false);

  const [payModalCard, setPayModalCard] = useState(null);
  const [payForm, setPayForm] = useState({
    fromAccountId: '',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    description: ''
  });
  const [payError, setPayError] = useState('');

  // Statement Generator State
  const [stmtCardId, setStmtCardId] = useState('');
  const [stmtStart, setStmtStart] = useState(() => new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10));
  const [stmtEnd, setStmtEnd] = useState(() => new Date().toISOString().slice(0, 10));
  const [activeStatement, setActiveStatement] = useState(null);

  const selectedStmtCardId = stmtCardId || cards[0]?.id || '';

  const cardTransactions = useMemo(() => {
    return transactions
      .filter((tx) => {
        const info = classifyTransaction(tx);
        return Boolean(tx.creditCardId) || info.paymentInstrument === 'credit_card' || info.paymentInstrument === 'bnpl';
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [transactions]);

  const openAddCard = () => {
    setCardError('');
    setCardForm(EMPTY_CARD);
    setCardModalOpen(true);
  };

  const openEditCard = (card) => {
    setCardError('');
    setCardForm({
      ...EMPTY_CARD,
      ...card,
      cardNumberRaw: '',
      creditLimit: String(card.creditLimit ?? ''),
      openingOutstanding: String(card.openingOutstanding ?? 0),
      billingCycleDay: String(card.billingCycleDay ?? 15),
      statementDate: String(card.statementDate ?? 16),
      dueDateDay: String(card.dueDateDay ?? 5),
      minDuePercent: card.minDuePercent !== null && card.minDuePercent !== undefined ? String(card.minDuePercent) : '',
      annualFee: String(card.annualFee ?? 0)
    });
    setCardModalOpen(true);
  };

  const handleSaveCard = async (e) => {
    e.preventDefault();
    if (savingCard) return;
    setCardError('');

    if (!cardForm.issuer.trim() || !cardForm.cardName.trim()) {
      setCardError('Issuer bank and card display name are required.');
      return;
    }

    const limCheck = validateMoney(cardForm.creditLimit, { allowZero: false, label: 'Credit limit' });
    if (!limCheck.valid) {
      setCardError(limCheck.error);
      return;
    }

    const openCheck = validateMoney(cardForm.openingOutstanding || '0', { allowZero: true, label: 'Opening outstanding' });
    if (!openCheck.valid) {
      setCardError(openCheck.error);
      return;
    }

    const masked = cardForm.cardNumberRaw.trim()
      ? maskNumber(cardForm.cardNumberRaw.trim(), 4)
      : cardForm.cardNumberMasked;

    setSavingCard(true);
    try {
      await saveCreditCard({
        id: cardForm.id || undefined,
        issuer: cardForm.issuer.trim(),
        cardName: cardForm.cardName.trim(),
        cardNumberMasked: masked,
        cardType: cardForm.cardType,
        creditLimit: limCheck.value,
        openingOutstanding: openCheck.value,
        billingCycleDay: Math.min(31, Math.max(1, Number(cardForm.billingCycleDay) || 15)),
        statementDate: Math.min(31, Math.max(1, Number(cardForm.statementDate) || 16)),
        dueDateDay: Math.min(31, Math.max(1, Number(cardForm.dueDateDay) || 5)),
        minDuePercent: cardForm.minDuePercent !== '' ? Math.min(100, Math.max(0, Number(cardForm.minDuePercent))) : null,
        annualFee: Math.max(0, Number(cardForm.annualFee) || 0),
        color: cardForm.color,
        active: Boolean(cardForm.active)
      });

      addToast(cardForm.id ? 'Credit card updated.' : 'Credit card added!', 'success');
      setCardModalOpen(false);
    } catch (err) {
      setCardError(err?.message || 'Failed to save credit card.');
    } finally {
      setSavingCard(false);
    }
  };

  const openPayModal = (card) => {
    setPayError('');
    setPayModalCard(card);
    setPayForm({
      fromAccountId: accountSummary?.bankAccounts?.[0]?.id || allAccounts[0]?.id || '',
      amount: card.outstandingBalance > 0 ? String(card.outstandingBalance) : '',
      date: new Date().toISOString().slice(0, 10),
      description: `Bill payment for ${card.issuer} ${card.cardName}`
    });
  };

  const handlePaySubmit = async (e) => {
    e.preventDefault();
    if (payingCard) return;
    setPayError('');

    const amtCheck = validateMoney(payForm.amount, { label: 'Payment amount' });
    if (!amtCheck.valid) {
      setPayError(amtCheck.error);
      return;
    }
    if (!payForm.fromAccountId) {
      setPayError('Select the bank or cash account paying this bill.');
      return;
    }

    setPayingCard(true);
    try {
      await recordCreditCardPayment({
        creditCardId: payModalCard.id,
        fromAccountId: payForm.fromAccountId,
        amount: amtCheck.value,
        date: payForm.date,
        description: payForm.description
      });
      addToast('Bill payment recorded as liability settlement (not double-counted as expense).', 'success');
      setPayModalCard(null);
    } catch (err) {
      setPayError(err?.message || 'Payment failed.');
    } finally {
      setPayingCard(false);
    }
  };

  const handleGenerateStatement = () => {
    const card = cards.find((c) => c.id === selectedStmtCardId);
    if (!card) {
      addToast('Select a credit card first.', 'error');
      return;
    }
    if (!stmtStart || !stmtEnd || new Date(stmtStart) > new Date(stmtEnd)) {
      addToast('Select a valid billing date range.', 'error');
      return;
    }
    const generated = generateCardStatement(card, transactions, stmtStart, stmtEnd);
    setActiveStatement(generated);
    addToast(`Statement generated from ${generated.transactionCount} recorded transaction(s).`, 'success');
  };

  const handleSaveStatement = async () => {
    if (!activeStatement || savingStmt) return;
    setSavingStmt(true);
    try {
      await saveStatement({
        creditCardId: activeStatement.creditCardId,
        cardName: activeStatement.cardName,
        issuer: activeStatement.issuer,
        maskedNumber: activeStatement.maskedNumber,
        periodLabel: activeStatement.periodLabel,
        startDate: activeStatement.startDate,
        endDate: activeStatement.endDate,
        totalCharges: activeStatement.totalCharges,
        totalPayments: activeStatement.totalPayments,
        totalAmount: activeStatement.totalAmount,
        minimumDue: activeStatement.minimumDue,
        minDuePercent: activeStatement.minDuePercent,
        transactionCount: activeStatement.transactionCount,
        generatedAt: activeStatement.generatedAt,
        transactions: activeStatement.transactions.map((t) => ({
          id: t.id,
          date: t.date,
          merchant: t.merchant || '',
          category: t.category || '',
          description: t.description || '',
          amount: t.amount,
          txKind: t.txKind || (t.type === 'Credit' ? 'income' : 'expense'),
          type: t.type
        }))
      });
      addToast('Statement snapshot saved to history!', 'success');
    } catch (err) {
      addToast(err?.message || 'Failed to save statement snapshot.', 'error');
    } finally {
      setSavingStmt(false);
    }
  };

  const toggleBnplSettled = async (tx) => {
    await updateTransaction(tx.id, { bnplSettled: !tx.bnplSettled });
    addToast(tx.bnplSettled ? 'Marked as unpaid.' : 'BNPL bill marked settled.', 'success');
  };

  return (
    <div className="module-page animation-fade-in">
      {/* KPI Summary */}
      <div className="module-kpi-grid">
        <div className="module-kpi-card">
          <div className="kpi-icon-box primary"><CreditCard size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Total Credit Limit</span>
            <span className="kpi-value">{formatMoney(totalCreditLimit, curr)}</span>
            <span className="kpi-sub">{cards.filter((c) => c.active !== false).length} active card(s)</span>
          </div>
        </div>
        <div className="module-kpi-card">
          <div className="kpi-icon-box danger"><Wallet size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Total Outstanding</span>
            <span className="kpi-value text-danger">{formatMoney(totalOutstanding + bnplSummary.outstandingBnpl, curr)}</span>
            <span className="kpi-sub">
              Cards: {formatMoney(totalOutstanding, curr)}{bnplSummary.outstandingBnpl > 0 ? ` · BNPL: ${formatMoney(bnplSummary.outstandingBnpl, curr)}` : ''}
            </span>
          </div>
        </div>
        <div className="module-kpi-card">
          <div className="kpi-icon-box success"><CheckCircle2 size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Available Credit</span>
            <span className="kpi-value text-success">{formatMoney(totalAvailable, curr)}</span>
            <span className="kpi-sub">Across active cards</span>
          </div>
        </div>
        <div className="module-kpi-card">
          <div className="kpi-icon-box warning"><Clock size={22} /></div>
          <div className="kpi-meta">
            <span className="kpi-label">Credit Utilization</span>
            <span className={`kpi-value ${overallUtilization > 30 ? 'text-warning' : 'text-success'}`}>
              {overallUtilization}%
            </span>
            <span className="kpi-sub">{overallUtilization > 30 ? 'Aim under 30% for score health' : 'Healthy utilization'}</span>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="module-toolbar" data-tour="credit-cards-overview">
        <div className="module-tabs">
          <button className={`module-tab ${tab === 'cards' ? 'active' : ''}`} onClick={() => setTab('cards')}>
            <CreditCard size={14} /> Cards ({cards.length})
          </button>
          <button className={`module-tab ${tab === 'statements' ? 'active' : ''}`} onClick={() => setTab('statements')}>
            <FileText size={14} /> Statement Generator
          </button>
          <button className={`module-tab ${tab === 'credit_ledger' ? 'active' : ''}`} onClick={() => setTab('credit_ledger')}>
            <Clock size={14} /> Credit & BNPL Ledger ({cardTransactions.length})
          </button>
        </div>

        <div className="module-toolbar-actions">
          <Button onClick={openAddCard}><Plus size={15} /> Add Credit Card</Button>
        </div>
      </div>

      <div className="module-notice">
        <ShieldCheck size={16} color="var(--info)" />
        <span>
          <strong>Double-Count Prevention:</strong> Every credit card purchase counts once as an expense and raises your outstanding due. Paying your credit card bill settles the liability from your bank account without creating a second expense.
        </span>
      </div>

      {/* CARDS TAB */}
      {tab === 'cards' && (
        cards.length === 0 ? (
          <div className="module-empty">
            <div className="module-empty-icon"><CreditCard size={26} /></div>
            <h3>No Credit Cards Added</h3>
            <p>Add your credit cards to monitor credit utilization, billing cycles, bill repayments, and generate statements.</p>
            <Button onClick={openAddCard}><Plus size={15} /> Add First Card</Button>
          </div>
        ) : (
          <div className="entity-grid">
            {cards.map((card) => {
              const barColor = card.utilization > 70 ? 'var(--danger)' : card.utilization > 30 ? 'var(--warning)' : 'var(--success)';
              return (
                <div key={card.id} className={`entity-card ${card.active === false ? 'inactive' : ''}`}>
                  <div className="cc-visual" style={{ background: `linear-gradient(135deg, ${card.color || '#1e293b'} 0%, #090d16 100%)` }}>
                    <div className="cc-visual-top">
                      <span className="cc-issuer">{card.issuer}</span>
                      <span className="cc-network">{card.cardType}</span>
                    </div>
                    <div>
                      <h3 className="cc-name">{card.cardName}</h3>
                      <div className="cc-number">{card.cardNumberMasked || '•••• ••••'}</div>
                    </div>
                    <div className="cc-visual-bottom">
                      <div>
                        <div style={{ fontSize: '0.64rem', opacity: 0.7, textTransform: 'uppercase' }}>Outstanding</div>
                        <div style={{ fontSize: '1.15rem', fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                          {formatMoney(card.outstandingBalance, curr, { mode: 'always' })}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.64rem', opacity: 0.7, textTransform: 'uppercase' }}>Available</div>
                        <div style={{ fontSize: '0.92rem', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                          {formatMoney(card.availableLimit, curr)}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="entity-meta-row" style={{ marginBottom: '4px' }}>
                      <span>Limit Utilization</span>
                      <strong>{card.utilization}% of {formatMoney(card.creditLimit, curr)}</strong>
                    </div>
                    <div className="util-bar-track">
                      <div className="util-bar-fill" style={{ width: `${Math.min(100, card.utilization)}%`, background: barColor }} />
                    </div>
                  </div>

                  <div className="entity-meta-row">
                    <span>Statement / Due Day</span>
                    <strong>Day {card.statementDate || card.billingCycleDay} / Day {card.dueDateDay}</strong>
                  </div>
                  <div className="entity-meta-row">
                    <span>Total Charged / Paid</span>
                    <span>
                      <strong>{formatMoney(card.totalSpent, curr)}</strong> / <strong className="text-success">{formatMoney(card.totalPaid, curr)}</strong>
                    </span>
                  </div>
                  {card.annualFee > 0 && (
                    <div className="entity-meta-row">
                      <span>Annual Fee</span>
                      <strong>{formatMoney(card.annualFee, curr)}</strong>
                    </div>
                  )}

                  <div className="entity-card-footer">
                    <div className="entity-actions">
                      <button className="mini-icon-btn" onClick={() => openEditCard(card)} title="Edit card"><Edit2 size={14} /></button>
                      <button className="mini-icon-btn danger" onClick={() => deleteCreditCard(card.id)} title="Delete card"><Trash2 size={14} /></button>
                      <button
                        className="mini-icon-btn"
                        title="Generate Statement"
                        onClick={() => { setStmtCardId(card.id); setTab('statements'); }}
                      >
                        <FileText size={14} />
                      </button>
                    </div>
                    <Button variant="secondary" onClick={() => openPayModal(card)}>
                      Pay Bill
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* STATEMENT GENERATOR TAB */}
      {tab === 'statements' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="entity-card">
            <h3 style={{ margin: 0, fontSize: '0.98rem' }}>Generate Monthly Statement</h3>
            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
              Built strictly from real recorded credit card charges and bill payments in the selected date window.
            </p>
            <div className="module-form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
              <div className="module-form-field">
                <label>Credit Card</label>
                <select
                  className="module-select"
                  value={selectedStmtCardId}
                  onChange={(e) => setStmtCardId(e.target.value)}
                >
                  {cards.length === 0 && <option value="">No cards added</option>}
                  {cards.map((c) => (
                    <option key={c.id} value={c.id}>{c.issuer} {c.cardName} ({c.cardNumberMasked})</option>
                  ))}
                </select>
              </div>
              <div className="module-form-field">
                <label>Start Date</label>
                <input type="date" className="module-input" value={stmtStart} onChange={(e) => setStmtStart(e.target.value)} />
              </div>
              <div className="module-form-field">
                <label>End Date</label>
                <input type="date" className="module-input" value={stmtEnd} onChange={(e) => setStmtEnd(e.target.value)} />
              </div>
              <div className="module-form-field" style={{ justifyContent: 'flex-end' }}>
                <Button onClick={handleGenerateStatement} disabled={cards.length === 0}>
                  <FileText size={15} /> Generate Statement
                </Button>
              </div>
            </div>
          </div>

          {activeStatement && (
            <div className="module-table-card">
              <div className="module-table-header">
                <div>
                  <h3>{activeStatement.issuer} {activeStatement.cardName} {activeStatement.maskedNumber}</h3>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{activeStatement.periodLabel}</span>
                </div>
                <div className="module-toolbar-actions">
                  <Button variant="secondary" onClick={handleSaveStatement} disabled={savingStmt}>{savingStmt ? 'Saving...' : 'Save Snapshot'}</Button>
                  <Button variant="secondary" onClick={() => exportStatementToCSV(activeStatement)}>
                    <Download size={14} /> CSV
                  </Button>
                  <Button onClick={() => exportStatementToPDF(activeStatement, curr)}>
                    <Printer size={14} /> PDF / Print
                  </Button>
                </div>
              </div>

              <div className="module-kpi-grid" style={{ padding: '1rem' }}>
                <div className="entity-balance-block">
                  <span className="entity-balance-label">Total Charges</span>
                  <span className="entity-balance-val">{formatMoney(activeStatement.totalCharges, curr, { mode: 'always' })}</span>
                </div>
                <div className="entity-balance-block">
                  <span className="entity-balance-label">Payments Received</span>
                  <span className="entity-balance-val text-success">-{formatMoney(activeStatement.totalPayments, curr, { mode: 'always' })}</span>
                </div>
                <div className="entity-balance-block">
                  <span className="entity-balance-label">Net Statement Due</span>
                  <span className="entity-balance-val text-primary">{formatMoney(activeStatement.totalAmount, curr, { mode: 'always' })}</span>
                </div>
                <div className="entity-balance-block">
                  <span className="entity-balance-label">Minimum Due {activeStatement.minDuePercent ? `(${activeStatement.minDuePercent}%)` : ''}</span>
                  <span className="entity-balance-val">
                    {activeStatement.minimumDue !== null ? formatMoney(activeStatement.minimumDue, curr, { mode: 'always' }) : 'Not set'}
                  </span>
                </div>
              </div>

              <div className="module-table-scroll">
                <table className="module-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Merchant / Category</th>
                      <th>Description</th>
                      <th>Type</th>
                      <th style={{ textAlign: 'right' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeStatement.transactions.length === 0 ? (
                      <tr><td colSpan={5} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-secondary)' }}>No transactions recorded for this card in this period.</td></tr>
                    ) : activeStatement.transactions.map((tx) => {
                      const isPay = classifyTransaction(tx).isCreditPayment;
                      return (
                        <tr key={tx.id}>
                          <td>{formatDate(tx.date)}</td>
                          <td>{tx.merchant || tx.category}</td>
                          <td>{tx.description}</td>
                          <td><span className={`status-pill ${isPay ? 'success' : 'warning'}`}>{isPay ? 'Payment' : 'Charge'}</span></td>
                          <td className={`num-cell ${isPay ? 'text-success' : ''}`}>
                            {isPay ? '-' : ''}{formatMoney(tx.amount, curr, { mode: 'always' })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Previous Saved Statements */}
          <div className="module-table-card">
            <div className="module-table-header">
              <h3>Saved Previous Statements ({statements.length})</h3>
            </div>
            <div className="module-table-scroll">
              <table className="module-table">
                <thead>
                  <tr>
                    <th>Card</th>
                    <th>Period</th>
                    <th>Charges</th>
                    <th>Payments</th>
                    <th style={{ textAlign: 'right' }}>Net Due</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {statements.length === 0 ? (
                    <tr><td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-secondary)' }}>No saved statements yet. Generate a statement above and click Save Snapshot.</td></tr>
                  ) : statements.map((st) => (
                    <tr key={st.id}>
                      <td><strong>{st.cardName}</strong></td>
                      <td>{st.periodLabel}</td>
                      <td>{formatMoney(st.totalCharges, curr, { mode: 'always' })}</td>
                      <td className="text-success">{formatMoney(st.totalPayments, curr, { mode: 'always' })}</td>
                      <td className="num-cell">{formatMoney(st.totalAmount, curr, { mode: 'always' })}</td>
                      <td>
                        <div className="entity-actions">
                          <button className="mini-icon-btn" onClick={() => exportStatementToCSV(st)} title="Export CSV"><Download size={14} /></button>
                          <button className="mini-icon-btn" onClick={() => exportStatementToPDF(st, curr)} title="Print PDF"><Printer size={14} /></button>
                          <button className="mini-icon-btn danger" onClick={() => deleteStatement(st.id)} title="Delete"><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CREDIT & BNPL LEDGER TAB */}
      {tab === 'credit_ledger' && (
        <div className="module-table-card">
          <div className="module-table-header">
            <h3>Credit Card & BNPL Activity</h3>
          </div>
          <div className="module-table-scroll">
            <table className="module-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Source</th>
                  <th>Merchant / Description</th>
                  <th>Kind</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {cardTransactions.length === 0 ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-secondary)' }}>No credit card or BNPL transactions yet.</td></tr>
                ) : cardTransactions.map((tx) => {
                  const info = classifyTransaction(tx);
                  const card = cards.find((c) => c.id === tx.creditCardId);
                  return (
                    <tr key={tx.id}>
                      <td>{formatDate(tx.date)}</td>
                      <td>{info.paymentInstrument === 'bnpl' ? `BNPL · ${tx.bnplProvider || 'Pay Later'}` : (card ? card.cardName : 'Credit Card')}</td>
                      <td>
                        <div style={{ fontWeight: 600 }}>{tx.description}</div>
                        {tx.merchant && <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{tx.merchant}</div>}
                      </td>
                      <td>
                        <span className={`status-pill ${info.isCreditPayment ? 'success' : info.paymentInstrument === 'bnpl' ? 'primary' : 'warning'}`}>
                          {info.isCreditPayment ? 'Bill Payment' : info.paymentInstrument === 'bnpl' ? 'BNPL' : 'Card Charge'}
                        </span>
                      </td>
                      <td className={`num-cell ${info.isCreditPayment ? 'text-success' : 'text-danger'}`}>
                        {info.isCreditPayment ? '-' : ''}{formatMoney(tx.amount, curr, { mode: 'always' })}
                      </td>
                      <td>
                        {info.paymentInstrument === 'bnpl' ? (
                          <button
                            type="button"
                            className={`status-pill ${tx.bnplSettled ? 'success' : 'danger'}`}
                            style={{ border: 'none', cursor: 'pointer' }}
                            onClick={() => toggleBnplSettled(tx)}
                          >
                            {tx.bnplSettled ? 'Settled' : 'Mark Paid'}
                          </button>
                        ) : (
                          <span className="status-pill neutral">{tx.category}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Credit Card Modal */}
      <Modal isOpen={cardModalOpen} onClose={() => setCardModalOpen(false)} title={cardForm.id ? 'Edit Credit Card' : 'Add Credit Card'}>
        <form onSubmit={handleSaveCard} className="module-form">
          {cardError && <div className="module-form-error">{cardError}</div>}
          <div className="module-form-grid">
            <div className="module-form-field">
              <label>Bank / Issuer *</label>
              <input className="module-input" placeholder="e.g. HDFC Bank" value={cardForm.issuer} onChange={(e) => setCardForm((p) => ({ ...p, issuer: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>Card Name *</label>
              <input className="module-input" placeholder="e.g. Regalia Gold" value={cardForm.cardName} onChange={(e) => setCardForm((p) => ({ ...p, cardName: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>Last 4 Digits (Masked)</label>
              <input className="module-input" placeholder={cardForm.cardNumberMasked || 'e.g. 3918'} maxLength={16} value={cardForm.cardNumberRaw} onChange={(e) => setCardForm((p) => ({ ...p, cardNumberRaw: e.target.value }))} />
            </div>
            <div className="module-form-field">
              <label>Network Type</label>
              <select className="module-select" value={cardForm.cardType} onChange={(e) => setCardForm((p) => ({ ...p, cardType: e.target.value }))}>
                {CARD_NETWORKS.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div className="module-form-field">
              <label>Credit Limit ({curr}) *</label>
              <input type="number" step="0.01" min="0.01" className="module-input" value={cardForm.creditLimit} onChange={(e) => setCardForm((p) => ({ ...p, creditLimit: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>Opening Outstanding ({curr})</label>
              <input type="number" step="0.01" min="0" className="module-input" value={cardForm.openingOutstanding} onChange={(e) => setCardForm((p) => ({ ...p, openingOutstanding: e.target.value }))} />
            </div>
            <div className="module-form-field">
              <label>Statement Day (1-31)</label>
              <input type="number" min="1" max="31" className="module-input" value={cardForm.statementDate} onChange={(e) => setCardForm((p) => ({ ...p, statementDate: e.target.value }))} />
            </div>
            <div className="module-form-field">
              <label>Payment Due Day (1-31)</label>
              <input type="number" min="1" max="31" className="module-input" value={cardForm.dueDateDay} onChange={(e) => setCardForm((p) => ({ ...p, dueDateDay: e.target.value }))} />
            </div>
            <div className="module-form-field">
              <label>Minimum Due % (optional)</label>
              <input type="number" step="0.1" min="0" max="100" className="module-input" placeholder="e.g. 5" value={cardForm.minDuePercent} onChange={(e) => setCardForm((p) => ({ ...p, minDuePercent: e.target.value }))} />
            </div>
            <div className="module-form-field">
              <label>Annual Fee ({curr}, optional)</label>
              <input type="number" step="0.01" min="0" className="module-input" value={cardForm.annualFee} onChange={(e) => setCardForm((p) => ({ ...p, annualFee: e.target.value }))} />
            </div>
            <div className="module-form-field">
              <label>Status</label>
              <select className="module-select" value={cardForm.active ? 'active' : 'inactive'} onChange={(e) => setCardForm((p) => ({ ...p, active: e.target.value === 'active' }))}>
                <option value="active">Active</option>
                <option value="inactive">Deactivated</option>
              </select>
            </div>
            <div className="module-form-field">
              <label>Card Color</label>
              <div className="swatch-row">
                {ACCOUNT_COLORS.map((c) => (
                  <button key={c} type="button" className={`swatch-btn ${cardForm.color === c ? 'active' : ''}`} style={{ background: c }} onClick={() => setCardForm((p) => ({ ...p, color: c }))} />
                ))}
              </div>
            </div>
          </div>
          <div className="module-form-actions">
            <Button type="button" variant="secondary" onClick={() => setCardModalOpen(false)} disabled={savingCard}>Cancel</Button>
            <Button type="submit" disabled={savingCard}>{savingCard ? 'Saving...' : 'Save Card'}</Button>
          </div>
        </form>
      </Modal>

      {/* Pay Card Bill Modal */}
      <Modal isOpen={Boolean(payModalCard)} onClose={() => setPayModalCard(null)} title={`Pay Bill — ${payModalCard?.cardName || ''}`}>
        <form onSubmit={handlePaySubmit} className="module-form">
          {payError && <div className="module-form-error">{payError}</div>}
          <div className="module-notice">
            <span>Recorded as a <strong>liability settlement</strong> — lowers bank balance &amp; card outstanding without double-counting as an expense.</span>
          </div>
          <div className="module-form-grid">
            <div className="module-form-field full">
              <label>Pay From Account *</label>
              <select className="module-select" value={payForm.fromAccountId} onChange={(e) => setPayForm((p) => ({ ...p, fromAccountId: e.target.value }))} required>
                <option value="">Select account...</option>
                {allAccounts.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({formatMoney(a.currentBalance, curr)})</option>
                ))}
              </select>
            </div>
            <div className="module-form-field">
              <label>Amount ({curr}) *</label>
              <input type="number" step="0.01" min="0.01" className="module-input" value={payForm.amount} onChange={(e) => setPayForm((p) => ({ ...p, amount: e.target.value }))} required />
            </div>
            <div className="module-form-field">
              <label>Payment Date</label>
              <input type="date" className="module-input" value={payForm.date} onChange={(e) => setPayForm((p) => ({ ...p, date: e.target.value }))} required />
            </div>
            <div className="module-form-field full">
              <label>Notes</label>
              <input className="module-input" value={payForm.description} onChange={(e) => setPayForm((p) => ({ ...p, description: e.target.value }))} />
            </div>
          </div>
          <div className="module-form-actions">
            <Button type="button" variant="secondary" onClick={() => setPayModalCard(null)} disabled={payingCard}>Cancel</Button>
            <Button type="submit" disabled={payingCard}>{payingCard ? 'Paying...' : 'Record Payment'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default CreditCards;
