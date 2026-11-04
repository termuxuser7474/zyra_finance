import React, { useState } from 'react';
import { Plus, Download } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import TransactionList from '../components/Transactions/TransactionList';
import TransactionForm from '../components/Transactions/TransactionForm';
import Modal from '../components/ui/Modal';
import Button from '../components/ui/Button';
import { exportToCSV } from '../utils/exportUtils';
import './TransactionsPage.css';

const Transactions = () => {
  const { transactions, addTransaction, deleteTransaction, loading } = useFinance();
  const { addToast } = useToast();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingData, setEditingData] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const handleAddNew = (type = 'Debit') => {
    setEditingData({ type });
    setIsModalOpen(true);
  };

  const handleEdit = (tx) => {
    setEditingData(tx);
    setIsModalOpen(true);
  };

  const handleSave = (data) => {
    if (editingData && editingData.id) {
      deleteTransaction(editingData.id);
    }
    
    addTransaction(data);
    setIsModalOpen(false);
    addToast(editingData && editingData.id ? 'Transaction updated successfully!' : 'Transaction recorded successfully!', 'success');
  };

  const handleDeleteRequest = (id) => {
    setConfirmDeleteId(id);
  };

  const confirmDelete = () => {
    if (confirmDeleteId) {
      deleteTransaction(confirmDeleteId);
      setConfirmDeleteId(null);
      addToast('Transaction removed from ledger.', 'info');
    }
  };

  return (
    <div className="transactions-page animation-fade-in">
      <div className="transactions-header-toolbar">
        <div className="header-meta-left">
          <h2 className="page-heading">Financial Ledger</h2>
          <p className="page-subheading">Complete chronological record with debt splits and tags</p>
        </div>
        <div className="header-meta-actions">
          <Button variant="secondary" onClick={() => exportToCSV(transactions)}>
            <Download size={16} />
            <span>Export CSV</span>
          </Button>
          <Button onClick={() => handleAddNew('Debit')} className="add-tx-btn">
            <Plus size={16} />
            <span>Add Transaction</span>
          </Button>
        </div>
      </div>

      {loading ? (
        <div style={{ marginTop: 'var(--spacing-lg)' }}>
          {[...Array(6)].map((_, i) => (
             <div key={i} className="skeleton-block" style={{ height: '56px', width: '100%', marginBottom: 'var(--spacing-sm)' }}></div>
          ))}
        </div>
      ) : (
        <TransactionList 
          transactions={transactions} 
          onEdit={handleEdit}
          onDelete={handleDeleteRequest}
        />
      )}

      {/* Add / Edit Transaction Modal */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={editingData && editingData.id ? "Edit Transaction" : (editingData?.type === 'Credit' ? "Add New Income" : "Add New Expense")}
      >
        <TransactionForm 
          key={editingData?.id || editingData?.type || (isModalOpen ? 'open' : 'closed')}
          initialData={editingData}
          onSave={handleSave} 
          onCancel={() => setIsModalOpen(false)} 
          onTypeChange={(newType) => setEditingData(prev => ({ ...prev, type: newType }))}
        />
      </Modal>

      {/* Confirmation Modal */}
      <Modal
        isOpen={Boolean(confirmDeleteId)}
        onClose={() => setConfirmDeleteId(null)}
        title="Confirm Transaction Deletion"
      >
        <div style={{ marginBottom: 'var(--spacing-lg)', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
          Are you sure you want to delete this record from the ledger? This action cannot be reversed.
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-md)' }}>
          <Button variant="secondary" onClick={() => setConfirmDeleteId(null)}>Cancel</Button>
          <Button variant="danger" onClick={confirmDelete}>Delete Record</Button>
        </div>
      </Modal>
    </div>
  );
};

export default Transactions;
