import { formatMoney } from './money.js';
import { classifyTransaction, getTransactionSourceLabel } from './financeEngine.js';

/**
 * Escapes HTML special characters to prevent XSS when building printable statement HTML.
 */
export const escapeHtml = (val) => {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

/**
 * Quotes CSV cell safely and neutralizes formula injection (=, +, -, @, tab, CR).
 */
export const csvCell = (val) => {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  return `"${s.replace(/"/g, '""')}"`;
};

const downloadBlob = (blob, filename) => {
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const exportToCSV = (transactions, context = {}) => {
  if (!transactions || !transactions.length) return;

  const headers = [
    'ID', 'Transaction Number', 'Date', 'Type', 'Kind', 'Balance Impact', 'Amount', 'Category', 'SubCategory',
    'Instrument', 'Account / Source', 'Payment Mode', 'Nature', 'Cash Split', 'Digital Split', 'App Used', 'Merchant',
    'For Whom', 'Description', 'Split Enabled', 'Debt Type', 'Total People', 'Paid By',
    'Owes Details', 'Settled Tx ID', 'Linked Investment ID'
  ];

  const csvContent = [
    headers.join(','),
    ...transactions.map((tx) => {
      const info = classifyTransaction(tx);
      const sourceLabel = getTransactionSourceLabel(tx, context);
      const owesDetails = tx.split?.enabled && tx.split.owes
        ? tx.split.owes.map((o) => `${o.name} owes ${o.amount} (Settled: ${o.settled})`).join('; ')
        : '';
      const cashSplit = tx.transactionNature === 'Mixed' && tx.mixedSplit
        ? Number(tx.mixedSplit.cashAmount ?? tx.mixedSplit.offline ?? 0).toFixed(2)
        : '';
      const digitalSplit = tx.transactionNature === 'Mixed' && tx.mixedSplit
        ? Number(tx.mixedSplit.digitalAmount ?? tx.mixedSplit.online ?? 0).toFixed(2)
        : '';

      return [
        csvCell(tx.id),
        csvCell(tx.transactionNumber || ''),
        csvCell(new Date(tx.date).toLocaleDateString('en-IN')),
        csvCell(tx.type),
        csvCell(info.txKind),
        csvCell(info.isRecordOnly ? 'Record Only (Historical)' : 'Affect Balance'),
        Number(tx.amount).toFixed(2),
        csvCell(tx.category || ''),
        csvCell(tx.subCategory || ''),
        csvCell(info.paymentInstrument),
        csvCell(sourceLabel),
        csvCell(tx.paymentMode || ''),
        csvCell(tx.transactionNature || ''),
        csvCell(cashSplit),
        csvCell(digitalSplit),
        csvCell(tx.appUsed || ''),
        csvCell(tx.merchant || ''),
        csvCell(tx.forWhom || ''),
        csvCell(tx.description || ''),
        csvCell(tx.split?.enabled ? 'Yes' : 'No'),
        csvCell(tx.split?.enabled ? (tx.split.isFullDebt ? 'Full Debt' : 'Split Bill') : ''),
        csvCell(tx.split?.totalPeople || ''),
        csvCell(tx.split?.paidBy || ''),
        csvCell(owesDetails),
        csvCell(tx.settledTransactionId || ''),
        csvCell(tx.investmentId || tx.linkedInvestmentId || '')
      ].join(',');
    })
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `zyra_ledger_${new Date().toISOString().split('T')[0]}.csv`);
};

export const exportStatementToCSV = (statement) => {
  if (!statement) return;

  const headers = ['Date', 'Type', 'Category', 'Merchant', 'Description', 'Amount'];
  const rows = (statement.transactions || []).map((tx) => {
    const info = classifyTransaction(tx);
    return [
      csvCell(new Date(tx.date).toLocaleDateString('en-IN')),
      csvCell(info.isCreditPayment ? 'Payment' : 'Charge'),
      csvCell(tx.category || ''),
      csvCell(tx.merchant || ''),
      csvCell(tx.description || ''),
      Number(tx.amount).toFixed(2)
    ].join(',');
  });

  const footer = [
    '',
    `Total Charges,${Number(statement.totalCharges || 0).toFixed(2)}`,
    `Total Payments,${Number(statement.totalPayments || 0).toFixed(2)}`,
    `Net Statement Due,${Number(statement.totalAmount || 0).toFixed(2)}`,
    statement.minimumDue !== null ? `Minimum Due (${Number(statement.minDuePercent || 0)}%),${Number(statement.minimumDue).toFixed(2)}` : ''
  ].filter(Boolean);

  const meta = [
    `Statement: ${csvCell(`${statement.issuer} ${statement.cardName}`)}`,
    `Period: ${csvCell(statement.periodLabel)}`,
    ''
  ];

  const content = [...meta, headers.join(','), ...rows, ...footer].join('\n');
  const safeName = (statement.cardName || 'card').toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, `zyra_statement_${safeName}_${new Date().toISOString().slice(0, 10)}.csv`);
};

export const exportStatementToPDF = (statement, currencySymbol = '₹') => {
  if (!statement) return { ok: false, reason: 'missing_statement' };
  const win = window.open('', '_blank', 'width=850,height=900,noopener,noreferrer');
  if (!win) {
    alert('Please allow popups to print or save the statement as PDF.');
    return { ok: false, reason: 'popup_blocked' };
  }

  const safeCurr = escapeHtml(currencySymbol);
  const safeCardName = escapeHtml(statement.cardName);
  const safeIssuer = escapeHtml(statement.issuer);
  const safeMasked = escapeHtml(statement.maskedNumber || '');
  const safePeriod = escapeHtml(statement.periodLabel);
  const safeGenerated = escapeHtml(new Date(statement.generatedAt).toLocaleString('en-IN'));

  const rowsHtml = (statement.transactions || []).map((tx) => {
    const info = classifyTransaction(tx);
    const isPay = info.isCreditPayment;
    const safeDate = escapeHtml(new Date(tx.date).toLocaleDateString('en-IN'));
    const safeMerchant = escapeHtml(tx.merchant || tx.category || '—');
    const safeDesc = escapeHtml(tx.description || '');
    const formattedAmt = escapeHtml(formatMoney(tx.amount, currencySymbol, { mode: 'always' }));
    return `
      <tr>
        <td>${safeDate}</td>
        <td>${safeMerchant}</td>
        <td>${safeDesc}</td>
        <td>${isPay ? 'Payment' : 'Charge'}</td>
        <td style="text-align:right;font-weight:600;color:${isPay ? '#059669' : '#0f172a'}">
          ${isPay ? '-' : ''}${formattedAmt}
        </td>
      </tr>`;
  }).join('');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>Zyra Statement - ${safeCardName}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f172a; padding: 36px; margin: 0; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #4f46e5; padding-bottom: 18px; margin-bottom: 24px; }
    .brand { font-size: 20px; font-weight: 800; color: #0f172a; }
    .meta { font-size: 13px; color: #475569; margin-top: 4px; }
    .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 24px; }
    .kpi { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; }
    .kpi-label { font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 0.04em; }
    .kpi-val { font-size: 17px; font-weight: 700; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th { background: #f1f5f9; text-align: left; padding: 10px; border-bottom: 1px solid #cbd5e1; }
    td { padding: 9px 10px; border-bottom: 1px solid #e2e8f0; }
    .foot { margin-top: 28px; font-size: 11px; color: #64748b; text-align: center; }
    @media print { body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="top">
    <div>
      <div class="brand">Zyra Credit Statement</div>
      <div class="meta">${safeIssuer} &middot; ${safeCardName} ${safeMasked}</div>
    </div>
    <div style="text-align:right">
      <div style="font-weight:700;font-size:14px">${safePeriod}</div>
      <div class="meta">Generated ${safeGenerated}</div>
    </div>
  </div>

  <div class="summary">
    <div class="kpi">
      <div class="kpi-label">Total Charges</div>
      <div class="kpi-val">${escapeHtml(formatMoney(statement.totalCharges, currencySymbol, { mode: 'always' }))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Payments / Credits</div>
      <div class="kpi-val" style="color:#059669">${escapeHtml(formatMoney(statement.totalPayments, currencySymbol, { mode: 'always' }))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Net Statement Due</div>
      <div class="kpi-val" style="color:#4f46e5">${escapeHtml(formatMoney(statement.totalAmount, currencySymbol, { mode: 'always' }))}</div>
    </div>
    <div class="kpi">
      <div class="kpi-label">Minimum Due</div>
      <div class="kpi-val">${statement.minimumDue !== null ? escapeHtml(formatMoney(statement.minimumDue, currencySymbol, { mode: 'always' })) : 'N/A'}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>Merchant / Category</th>
        <th>Description</th>
        <th>Type</th>
        <th style="text-align:right">Amount (${safeCurr})</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:24px">No recorded transactions in this billing period.</td></tr>'}
    </tbody>
  </table>

  <div class="foot">
    Generated strictly from transactions recorded in Zyra Finance. Verify against your official bank statement.
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  return { ok: true };
};
