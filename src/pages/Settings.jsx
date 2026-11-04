import React, { useState } from 'react';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import { 
  Sliders, 
  Sparkles, 
  Download, 
  Upload, 
  Trash2, 
  RefreshCw,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import './Settings.css';

const Settings = () => {
  const { 
    settings, 
    updateSettings, 
    transactions, 
    loadDemoData, 
    clearAllData, 
    importData 
  } = useFinance();
  const { addToast } = useToast();

  const [formData, setFormData] = useState(() => ({
    monthlyBudget: settings?.monthlyBudget || '',
    currency: settings?.currency || '₹',
    theme: settings?.theme || 'light',
    foodBudget: settings?.categoryBudgets?.Food || '',
    shoppingBudget: settings?.categoryBudgets?.Shopping || '',
    billsBudget: settings?.categoryBudgets?.Bills || ''
  }));

  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    updateSettings({
      ...settings,
      monthlyBudget: Number(formData.monthlyBudget) || 0,
      currency: formData.currency,
      theme: formData.theme,
      categoryBudgets: {
        Food: Number(formData.foodBudget) || 0,
        Shopping: Number(formData.shoppingBudget) || 0,
        Bills: Number(formData.billsBudget) || 0
      }
    });
    addToast('Preferences saved successfully!', 'success');
  };

  const handleLoadDemo = async () => {
    try {
      await loadDemoData();
      addToast('Starter executive portfolio initialized!', 'success');
    } catch {
      addToast('Failed to load portfolio.', 'error');
    }
  };

  const handleExportJSON = () => {
    const backup = {
      version: '2.0',
      exportedAt: new Date().toISOString(),
      settings,
      transactions
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finflow_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast('Data backup exported as JSON.', 'success');
  };

  const handleImportJSON = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (Array.isArray(parsed.transactions)) {
          importData(parsed.transactions);
          if (parsed.settings) updateSettings(parsed.settings);
          addToast(`Imported ${parsed.transactions.length} records!`, 'success');
        } else if (Array.isArray(parsed)) {
          importData(parsed);
          addToast(`Imported ${parsed.length} records!`, 'success');
        } else {
          addToast('Unrecognized file structure.', 'error');
        }
      } catch (err) {
        console.error(err);
        addToast('Failed to parse JSON file.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmClear = () => {
    clearAllData();
    setConfirmClearOpen(false);
    addToast('All financial records cleared.', 'info');
  };

  return (
    <div className="settings-page animation-fade-in">
      <div className="settings-header-toolbar">
        <div>
          <h2 className="page-heading">Settings & Configuration</h2>
          <p className="page-subheading">Customize budget controls, currencies, and data lifecycle</p>
        </div>
      </div>

      <div className="settings-grid">
        {/* Preferences Form */}
        <Card className="settings-card" noPadding>
          <div className="settings-card-header">
            <div className="header-icon-box">
              <Sliders size={18} />
            </div>
            <div>
              <h3 className="card-heading">Financial Parameters</h3>
              <p className="card-subheading">Control monthly thresholds and display preferences</p>
            </div>
          </div>

          <form onSubmit={handleSave} className="settings-form-body">
            <h4 className="settings-section-title">Budget Limits</h4>
            <div className="input-row">
              <Input 
                label={`Overall Monthly Budget (${formData.currency})`}
                type="number"
                value={formData.monthlyBudget}
                onChange={(e) => handleChange('monthlyBudget', e.target.value)}
                placeholder="e.g. 50000"
                style={{ flex: 1 }}
              />
            </div>

            <div className="input-row">
              <Input 
                label={`Food & Dining Cap (${formData.currency})`}
                type="number"
                value={formData.foodBudget}
                onChange={(e) => handleChange('foodBudget', e.target.value)}
                placeholder="e.g. 12000"
                style={{ flex: 1 }}
              />
              <Input 
                label={`Shopping Cap (${formData.currency})`}
                type="number"
                value={formData.shoppingBudget}
                onChange={(e) => handleChange('shoppingBudget', e.target.value)}
                placeholder="e.g. 8000"
                style={{ flex: 1 }}
              />
            </div>

            <h4 className="settings-section-title" style={{ marginTop: '1.25rem' }}>Localization & Appearance</h4>
            <div className="input-row">
              <Input 
                label="Currency Symbol"
                type="select"
                value={formData.currency}
                onChange={(e) => handleChange('currency', e.target.value)}
                options={[
                  { label: '₹ (INR) - Indian Rupee', value: '₹' },
                  { label: '$ (USD) - US Dollar', value: '$' },
                  { label: '€ (EUR) - Euro', value: '€' },
                  { label: '£ (GBP) - British Pound', value: '£' },
                  { label: '¥ (JPY) - Japanese Yen', value: '¥' },
                  { label: 'C$ (CAD) - Canadian Dollar', value: 'C$' },
                  { label: 'A$ (AUD) - Australian Dollar', value: 'A$' }
                ]}
                style={{ flex: 1 }}
              />
              
              <Input 
                label="Theme Mode"
                type="select"
                value={formData.theme}
                onChange={(e) => handleChange('theme', e.target.value)}
                options={[
                  { label: 'Light Mode (Clean Crisp)', value: 'light' },
                  { label: 'Dark Mode (Fintech Slate)', value: 'dark' },
                ]}
                style={{ flex: 1 }}
              />
            </div>

            <div className="settings-form-actions">
              <Button type="submit" variant="primary">
                Save Preferences
              </Button>
            </div>
          </form>
        </Card>

        {/* Data Management & Backup Card */}
        <Card className="settings-card" noPadding>
          <div className="settings-card-header">
            <div className="header-icon-box success">
              <ShieldCheck size={18} />
            </div>
            <div>
              <h3 className="card-heading">Data Lifecycle & Backups</h3>
              <p className="card-subheading">Export, restore, or populate sample portfolios</p>
            </div>
          </div>

          <div className="settings-form-body">
            <div className="data-action-row">
              <div className="action-meta">
                <span className="action-title">Starter Portfolio</span>
                <span className="action-desc">Populate ledger with realistic salary, investment dividends, and bill splits</span>
              </div>
              <Button variant="secondary" onClick={handleLoadDemo}>
                <RefreshCw size={15} />
                <span>Load Starter Portfolio</span>
              </Button>
            </div>

            <div className="data-action-row">
              <div className="action-meta">
                <span className="action-title">Backup as JSON</span>
                <span className="action-desc">Download complete database snapshot to your device</span>
              </div>
              <Button variant="secondary" onClick={handleExportJSON}>
                <Download size={15} />
                <span>Export JSON</span>
              </Button>
            </div>

            <div className="data-action-row">
              <div className="action-meta">
                <span className="action-title">Restore from JSON</span>
                <span className="action-desc">Import previously exported ledger files</span>
              </div>
              <label className="ui-button variant-secondary" style={{ cursor: 'pointer', margin: 0 }}>
                <Upload size={15} />
                <span>Import JSON</span>
                <input 
                  type="file" 
                  accept=".json" 
                  style={{ display: 'none' }} 
                  onChange={handleImportJSON} 
                />
              </label>
            </div>

            <div className="data-action-row danger-zone">
              <div className="action-meta">
                <span className="action-title text-danger">Reset All Records</span>
                <span className="action-desc">Permanently wipe all transactions from local storage</span>
              </div>
              <Button variant="danger" onClick={() => setConfirmClearOpen(true)}>
                <Trash2 size={15} />
                <span>Clear All</span>
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Confirmation Modal for Clearing Data */}
      <Modal
        isOpen={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Confirm Data Reset"
      >
        <div style={{ marginBottom: '16px', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
          Are you sure you want to delete all recorded transactions? This action will completely erase your ledger on this device.
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
          <Button variant="secondary" onClick={() => setConfirmClearOpen(false)}>Cancel</Button>
          <Button variant="danger" onClick={handleConfirmClear}>Yes, Clear All Data</Button>
        </div>
      </Modal>
    </div>
  );
};

export default Settings;
