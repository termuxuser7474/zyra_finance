import React, { useState } from 'react';
import Card from '../components/ui/Card';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import { useOnboarding } from '../context/OnboardingContext';
import {
  Sliders,
  Sparkles,
  Download,
  Upload,
  Trash2,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  Compass,
  AlertTriangle
} from 'lucide-react';
import './Settings.css';

const Settings = () => {
  const {
    settings,
    updateSettings,
    transactions,
    accounts,
    paymentApps,
    creditCards,
    bills,
    reminders,
    giftCards,
    investments,
    investmentGoals,
    investmentPlatforms,
    statements,
    loadDemoData,
    clearAllData,
    importData
  } = useFinance();
  const { addToast } = useToast();
  const { restartTour } = useOnboarding();

  const [confirmDemoOpen, setConfirmDemoOpen] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearConfirmText, setClearConfirmText] = useState('');
  const [clearing, setClearing] = useState(false);

  const totalExistingRecords =
    transactions.length +
    accounts.length +
    creditCards.length +
    bills.length +
    reminders.length +
    giftCards.length +
    investments.length +
    investmentGoals.length;

  const settingsKey = `${settings?.monthlyBudget ?? ''}|${settings?.currency || '₹'}|${settings?.theme || 'light'}|${settings?.categoryBudgets?.Food ?? ''}|${settings?.categoryBudgets?.Shopping ?? ''}|${settings?.categoryBudgets?.Bills ?? ''}`;

  const handleSavePrefs = (nextPrefs) => {
    updateSettings({
      ...settings,
      ...nextPrefs
    });
    addToast('Preferences saved successfully!', 'success');
  };

  const handleLoadDemoConfirm = async () => {
    if (loadingDemo) return;
    setLoadingDemo(true);
    try {
      await loadDemoData();
      setConfirmDemoOpen(false);
      addToast('Starter portfolio initialized across all modules!', 'success');
    } catch {
      addToast('Failed to load starter portfolio.', 'error');
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleExportJSON = () => {
    const backup = {
      version: '3.1',
      exportedAt: new Date().toISOString(),
      settings,
      transactions,
      accounts,
      paymentApps,
      creditCards,
      bills,
      reminders,
      giftCards,
      investments,
      investmentGoals,
      investmentPlatforms,
      statements
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zyra_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    addToast('Complete Zyra backup exported as JSON.', 'success');
  };

  const handleImportJSON = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (Array.isArray(parsed.transactions) || Array.isArray(parsed)) {
          await importData(parsed);
          const count = Array.isArray(parsed) ? parsed.length : parsed.transactions.length;
          addToast(`Imported ${count} transactions and linked modules!`, 'success');
        } else {
          addToast('Invalid backup JSON format.', 'error');
        }
      } catch (err) {
        console.error(err);
        addToast('Failed to read backup file.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleClearConfirm = async () => {
    if (clearing || clearConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setClearing(true);
    try {
      await clearAllData();
      setConfirmClearOpen(false);
      setClearConfirmText('');
      addToast('All financial records cleared.', 'info');
    } catch (err) {
      addToast(err?.message || 'Failed to clear records.', 'error');
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="settings-page animation-fade-in">
      <div className="settings-grid">
        {/* Financial Preferences Card */}
        <div data-tour="settings-budgets">
        <Card className="settings-card" noPadding>
          <div className="settings-card-header">
            <div className="header-icon-box primary">
              <Sliders size={20} />
            </div>
            <div>
              <h3 className="card-heading">Budgets &amp; Preferences</h3>
              <p className="card-subheading">Set spending limits, currency, and theme</p>
            </div>
          </div>

          <PreferencesForm
            key={settingsKey}
            settings={settings}
            onSave={handleSavePrefs}
          />
        </Card>
        </div>

        {/* Data Management Card */}
        <div data-tour="settings-data">
        <Card className="settings-card" noPadding>
          <div className="settings-card-header">
            <div className="header-icon-box success">
              <Sparkles size={20} />
            </div>
            <div>
              <h3 className="card-heading">Data &amp; Backups</h3>
              <p className="card-subheading">Export, restore, or reset all modules safely</p>
            </div>
          </div>

          <div className="settings-form-body">
            <div className="data-action-row">
              <div className="action-meta">
                <span className="action-title">Guided Tour</span>
                <span className="action-desc">Replay the interactive walkthrough of Zyra Finance anytime</span>
              </div>
              <Button variant="secondary" onClick={restartTour}>
                <Compass size={15} />
                <span>Start Guided Tour</span>
              </Button>
            </div>

            <div className="data-action-row">
              <div className="action-meta">
                <span className="action-title">Starter Portfolio</span>
                <span className="action-desc">Populate bank accounts, UPI links, cards, gift cards, reminders &amp; ledger</span>
              </div>
              <Button variant="secondary" onClick={() => setConfirmDemoOpen(true)}>
                <RefreshCw size={15} />
                <span>Load Portfolio</span>
              </Button>
            </div>

            <div className="data-action-row">
              <div className="action-meta">
                <span className="action-title">Backup as JSON (v3)</span>
                <span className="action-desc">Includes transactions, accounts, cards, bills, reminders, vouchers &amp; investments</span>
              </div>
              <Button variant="secondary" onClick={handleExportJSON}>
                <Download size={15} />
                <span>Export JSON</span>
              </Button>
            </div>

            <div className="data-action-row">
              <div className="action-meta">
                <span className="action-title">Restore from JSON</span>
                <span className="action-desc">Import Zyra backups (syncs to your encrypted ledger when signed in)</span>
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
                <span className="action-desc">Permanently wipe all financial records across every module</span>
              </div>
              <Button variant="danger" onClick={() => { setClearConfirmText(''); setConfirmClearOpen(true); }}>
                <Trash2 size={15} />
                <span>Clear All</span>
              </Button>
            </div>

            <div className="module-notice" style={{ marginTop: '0.5rem' }}>
              <ShieldCheck size={15} color="var(--success)" />
              <span>Your existing records are strictly isolated per authenticated user UID and never overwritten during upgrades.</span>
            </div>
          </div>
        </Card>
        </div>
      </div>

      {/* Confirm Load Starter Portfolio Modal */}
      <Modal
        isOpen={confirmDemoOpen}
        onClose={() => !loadingDemo && setConfirmDemoOpen(false)}
        title="Load Starter Portfolio?"
      >
        <div className="module-form">
          <div className="module-notice warning">
            <AlertTriangle size={17} color="var(--warning)" />
            <span>
              {totalExistingRecords > 0 ? (
                <>
                  <strong>Warning: You already have {totalExistingRecords} existing record(s)</strong> ({transactions.length} transactions, {accounts.length} accounts, {investments.length} investments). Loading the starter portfolio will add sample records alongside your cloud data (or overwrite local sandbox data).
                </>
              ) : (
                <>This will add sample accounts, transactions, cards, reminders, and investments so you can explore Zyra Finance.</>
              )}
            </span>
          </div>
          {totalExistingRecords > 0 && (
            <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
              <strong>Tip:</strong> Export a JSON backup first. Do <em>not</em> use &ldquo;Clear All&rdquo; afterward if you want to keep your real records.
            </p>
          )}
          <div className="module-form-actions">
            {totalExistingRecords > 0 && (
              <Button variant="secondary" onClick={handleExportJSON} disabled={loadingDemo}>
                <Download size={14} /> Export Backup First
              </Button>
            )}
            <Button variant="secondary" onClick={() => setConfirmDemoOpen(false)} disabled={loadingDemo}>
              Cancel
            </Button>
            <Button onClick={handleLoadDemoConfirm} disabled={loadingDemo}>
              <RefreshCw size={14} /> {loadingDemo ? 'Loading...' : 'Yes, Load Portfolio'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirm Clear Modal */}
      <Modal
        isOpen={confirmClearOpen}
        onClose={() => !clearing && setConfirmClearOpen(false)}
        title="Confirm Complete Reset"
      >
        <div className="module-form">
          <div className="module-notice" style={{ background: 'var(--danger-subtle)', borderColor: 'rgba(239, 68, 68, 0.35)' }}>
            <AlertTriangle size={17} color="var(--danger)" />
            <span>
              <strong>Permanent Action:</strong> This will delete <strong>all {totalExistingRecords} record(s)</strong> ({transactions.length} transactions, {accounts.length} accounts, {creditCards.length} cards, {investments.length} investments, {investmentGoals.length} goals, bills, reminders, and gift cards) — including both demo and real data.
            </span>
          </div>
          <div className="module-form-field">
            <label>Type <strong>DELETE</strong> to confirm</label>
            <input
              type="text"
              className="module-input"
              placeholder="DELETE"
              value={clearConfirmText}
              onChange={(e) => setClearConfirmText(e.target.value)}
              autoComplete="off"
            />
          </div>
          <div className="module-form-actions">
            <Button variant="secondary" onClick={handleExportJSON} disabled={clearing}>
              <Download size={14} /> Export Backup
            </Button>
            <Button variant="secondary" onClick={() => setConfirmClearOpen(false)} disabled={clearing}>Cancel</Button>
            <Button
              variant="danger"
              onClick={handleClearConfirm}
              disabled={clearing || clearConfirmText.trim().toUpperCase() !== 'DELETE'}
            >
              <Trash2 size={14} /> {clearing ? 'Clearing...' : 'Yes, Wipe Everything'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default Settings;

const PreferencesForm = ({ settings, onSave }) => {
  const [formData, setFormData] = useState({
    monthlyBudget: settings?.monthlyBudget ?? '',
    currency: settings?.currency || '₹',
    theme: settings?.theme || 'light',
    foodBudget: settings?.categoryBudgets?.Food ?? '',
    shoppingBudget: settings?.categoryBudgets?.Shopping ?? '',
    billsBudget: settings?.categoryBudgets?.Bills ?? ''
  });

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      monthlyBudget: Number(formData.monthlyBudget) || 0,
      currency: formData.currency,
      theme: formData.theme,
      categoryBudgets: {
        Food: Number(formData.foodBudget) || 0,
        Shopping: Number(formData.shoppingBudget) || 0,
        Bills: Number(formData.billsBudget) || 0
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="settings-form-body">
      <h4 className="settings-section-title">Budget Limits</h4>
      <div className="input-row">
        <Input
          label={`Overall Monthly Budget (${formData.currency})`}
          type="number"
          min="0"
          step="0.01"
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
          min="0"
          step="0.01"
          value={formData.foodBudget}
          onChange={(e) => handleChange('foodBudget', e.target.value)}
          placeholder="e.g. 12000"
          style={{ flex: 1 }}
        />
        <Input
          label={`Shopping Cap (${formData.currency})`}
          type="number"
          min="0"
          step="0.01"
          value={formData.shoppingBudget}
          onChange={(e) => handleChange('shoppingBudget', e.target.value)}
          placeholder="e.g. 8000"
          style={{ flex: 1 }}
        />
      </div>

      <h4 className="settings-section-title" style={{ marginTop: '1.25rem' }}>Localization &amp; Appearance</h4>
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
          label="Default Theme"
          type="select"
          value={formData.theme}
          onChange={(e) => handleChange('theme', e.target.value)}
          options={[
            { label: 'Light Mode', value: 'light' },
            { label: 'Dark Mode', value: 'dark' }
          ]}
          style={{ flex: 1 }}
        />
      </div>

      <div className="settings-form-actions">
        <Button type="submit">
          <CheckCircle2 size={16} />
          <span>Save Preferences</span>
        </Button>
      </div>
    </form>
  );
};
