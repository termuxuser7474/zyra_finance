export const exportToCSV = (transactions) => {
  if (!transactions || !transactions.length) return;
  
  const headers = [
    'ID', 'Transaction Number', 'Date', 'Type', 'Amount', 'Category', 'SubCategory', 
    'Payment Mode', 'Nature', 'App Used', 'For Whom', 'Description', 
    'Split Enabled', 'Debt Type', 'Total People', 'Paid By', 'Owes Details', 'Settled Tx ID'
  ];
  
  const csvContent = [
    headers.join(','),
    ...transactions.map(tx => {
      let owesDetails = '';
      if (tx.split?.enabled && tx.split.owes) {
        owesDetails = tx.split.owes.map(o => `${o.name} owes ${o.amount} (Settled: ${o.settled})`).join('; ');
      }

      return [
        tx.id,
        `"${tx.transactionNumber || ''}"`,
        new Date(tx.date).toLocaleDateString(),
        tx.type,
        tx.amount,
        `"${tx.category || ''}"`,
        `"${tx.subCategory || ''}"`,
        `"${tx.paymentMode || ''}"`,
        tx.transactionNature || '',
        `"${tx.appUsed || ''}"`,
        `"${tx.forWhom || ''}"`,
        `"${(tx.description || '').replace(/"/g, '""')}"`,
        tx.split?.enabled ? 'Yes' : 'No',
        tx.split?.enabled ? (tx.split.isFullDebt ? 'Full Debt' : 'Split Bill') : '',
        tx.split?.totalPeople || '',
        `"${tx.split?.paidBy || ''}"`,
        `"${owesDetails}"`,
        `"${tx.settledTransactionId || ''}"`
      ].join(',');
    })
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement("a");
  if (link.download !== undefined) {
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `finflow_export_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
};
