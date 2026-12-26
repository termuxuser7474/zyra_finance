import { formatMoney } from './money.js';
import { classifyTransaction, getTransactionSourceLabel } from './financeEngine.js';

const csvCell = (val) => {
  const s = String(val ?? '').replace(/"/g, '""');
  return `"${s}"`;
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
    'ID', 'Transaction Number', 'Date', 'Type', 'Kind', 'Amount', 'Category', 'SubCategory',
    'Instrument', 'Account / Source', 'Payment Mode', 'Nature', 'App Used', 'Merchant',
    'For Whom', 'Description', 'Split Enabled', 'Debt Type', 'Total People', 'Paid By',
    'Owes Details', 'Settled Tx ID'
  ];

  const csvContent = [
    headers.join(','),
    ...transactions.map((tx) => {
      const info = classifyTransaction(tx);
      const sourceLabel = getTransactionSourceLabel(tx, context);
      const owesDetails = tx.split?.enabled && tx.split.owes
        ? tx.split.owes.map((o) => `${o.name} owes ${o.amount} (Settled: ${o.settled})`).join('; ')
        : '';

      return [
        csvCell(tx.id),
        csvCell(tx.transactionNumber || ''),
        csvCell(new Date(tx.date).toLocaleDateString('en-IN')),
        csvCell(tx.type),
        csvCell(info.txKind),
        Number(tx.amount).toFixed(2),
        csvCell(tx.category || ''),
        csvCell(tx.subCategory || ''),
        csvCell(info.paymentInstrument),
        csvCell(sourceLabel),
        csvCell(tx.paymentMode || ''),
        csvCell(tx.transactionNature || ''),
        csvCell(tx.appUsed || ''),
        csvCell(tx.merchant || ''),
        csvCell(tx.forWhom || ''),
        csvCell(tx.description || ''),
        csvCell(tx.split?.enabled ? 'Yes' : 'No'),
        csvCell(tx.split?.enabled ? (tx.split.isFullDebt ? 'Full Debt' : 'Split Bill') : ''),
        csvCell(tx.split?.totalPeople || ''),
        csvCell(tx.split?.paidBy || ''),
        csvCell(owesDetails),
        csvCell(tx.settledTransactionId || '')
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
    statement.minimumDue !== null ? `Minimum Due (${statement.minDuePercent}%),${Number(statement.minimumDue).toFixed(2)}` : ''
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
  if (!statement) return;
  const win = window.open('', '_blank', 'width=850,height=900');
  if (!win) {
    alert('Please allow popups to print or save the statement as PDF.');
    return;
  }

  const rowsHtml = (statement.transactions || []).map((tx) => {
    const info = classifyTransaction(tx);
    const isPay = info.isCreditPayment;
    return `
      <tr>
        <td>${new Date(tx.date).toLocaleDateString('en-IN')}</td>
        <td>${tx.merchant || tx.category || '—'}</td>
        <td>${(tx.description || '').replace(/</g, '&lt;')}</td>
        <td>${isPay ? 'Payment' : 'Charge'}</td>
        <td style="text-align:right;font-weight:600;color:${isPay ? '#059669' : '#0f172a'}">
          ${isPay ? '-' : ''}${formatMoney(tx.amount, currencySymbol, { mode: 'always' })}
        </td>
      </tr>`;
  }).join('');

  win.document.write(`
    <!doctype html>
    <html>
    <head>
      <title>Zyra Statement - ${statement.cardName}</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f172a; padding: 36px; margin: 0; }
        .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #4f46e5; padding-bottom: 18px; margin-bottom: 24px; }
        .brand { font-size: 20px; font-weight: 800; color: #0f172a; }
        .brand span { color: #0066ff; }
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
          <div class="brand">Zyra<span>.</span> Credit Statement</div>
          <div class="meta">${statement.issuer} · ${statement.cardName} ${statement.maskedNumber || ''}</div>
        </div>
        <div style="text-align:right">
          <div style="font-weight:700;font-size:14px">${statement.periodLabel}</div>
          <div class="meta">Generated ${new Date(statement.generatedAt).toLocaleString('en-IN')}</div>
        </div>
      </div>

      <div class="summary">
        <div class="kpi">
          <div class="kpi-label">Total Charges</div>
          <div class="kpi-val">${formatMoney(statement.totalCharges, currencySymbol, { mode: 'always' })}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Payments / Credits</div>
          <div class="kpi-val" style="color:#059669">${formatMoney(statement.totalPayments, currencySymbol, { mode: 'always' })}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Net Statement Due</div>
          <div class="kpi-val" style="color:#4f46e5">${formatMoney(statement.totalAmount, currencySymbol, { mode: 'always' })}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Minimum Due</div>
          <div class="kpi-val">${statement.minimumDue !== null ? formatMoney(statement.minimumDue, currencySymbol, { mode: 'always' }) : 'N/A'}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Merchant / Category</th>
            <th>Description</th>
            <th>Type</th>
            <th style="text-align:right">Amount</th>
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
    </html>
  `);
  win.document.close();
};
