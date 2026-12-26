import React, { useState } from 'react';
import Modal from '../ui/Modal';
import Button from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { 
  LogIn, 
  UserPlus, 
  AlertCircle, 
  CheckCircle2, 
  ShieldCheck, 
  Info,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff
} from 'lucide-react';
import '../ui/Input.css';
import './AuthModal.css';

const formatAuthError = (err) => {
  const code = err?.code || '';
  const msg = err?.message || '';

  if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
    const domain = window.location.hostname || 'your deployment domain';
    return `Domain unauthorized (${domain}): Add '${domain}' to Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/email-already-in-use') {
    return 'This email address is already registered. Please sign in instead.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password. Please check your credentials.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in cancelled. The Google authentication popup was closed.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Google Sign-In is not enabled yet in Firebase Console → Authentication → Sign-in method.';
  }
  return msg.replace('Firebase: Error ', '').replace(/\(auth\/[^)]+\)\.?/, '').trim() || 'Authentication failed. Please try again.';
};

const AuthModal = ({ isOpen, onClose }) => {
  const { 
    loginWithGoogle, 
    loginWithEmail, 
    signupWithEmail, 
    resetPassword,
    isFirebaseConfigured 
  } = useAuth();
  const { addToast } = useToast();

  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'forgot'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const resetForm = () => {
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setDisplayName('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setErrorMsg('');
    setResetSent(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      await loginWithGoogle();
      addToast('Signed in with Google! Welcome to your private ledger.', 'success');
      handleClose();
    } catch (err) {
      console.error(err);
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (mode === 'forgot') {
      setLoading(true);
      try {
        await resetPassword(email);
        setResetSent(true);
        addToast('Password reset link sent to your email.', 'info');
      } catch (err) {
        setErrorMsg(formatAuthError(err));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!password || password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    if (mode === 'signup') {
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }

      setLoading(true);
      try {
        await signupWithEmail(email, password, displayName);
        addToast('Account created successfully! Welcome to Zyra.', 'success');
        handleClose();
      } catch (err) {
        setErrorMsg(formatAuthError(err));
      } finally {
        setLoading(false);
      }
    } else {
      setLoading(true);
      try {
        await loginWithEmail(email, password);
        addToast('Welcome back to Zyra!', 'success');
        handleClose();
      } catch (err) {
        setErrorMsg(formatAuthError(err));
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        mode === 'signup' 
          ? 'Create Your Private Ledger' 
          : mode === 'forgot' 
            ? 'Reset Account Password' 
            : 'Sign In to Zyra Finance'
      }
      maxWidth="480px"
    >
      <div className="auth-modal-content">
        {!isFirebaseConfigured && (
          <div className="auth-notice-banner">
            <Info size={18} className="notice-icon" />
            <div className="notice-text">
              <strong>Simulated Workspace:</strong> Connect Firebase credentials in environment to enable live cloud authentication.
            </div>
          </div>
        )}

        {/* Mode Switcher */}
        {mode !== 'forgot' ? (
          <div className="auth-segmented-tabs">
            <button
              type="button"
              className={`auth-tab-btn ${mode === 'login' ? 'active' : ''}`}
              onClick={() => { setMode('login'); setErrorMsg(''); }}
            >
              <LogIn size={15} />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              className={`auth-tab-btn ${mode === 'signup' ? 'active' : ''}`}
              onClick={() => { setMode('signup'); setErrorMsg(''); }}
            >
              <UserPlus size={15} />
              <span>Create Account</span>
            </button>
          </div>
        ) : (
          <div className="forgot-header-note">
            <p>Enter your registered email and we'll send a secure password reset link.</p>
          </div>
        )}

        {/* One-Click Google Auth */}
        {mode !== 'forgot' && (
          <>
            <button
              type="button"
              className="google-auth-btn"
              onClick={handleGoogleSignIn}
              disabled={loading}
            >
              <svg className="google-icon" viewBox="0 0 24 24" width="18" height="18">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Continue with Google</span>
            </button>

            <div className="auth-divider">
              <span>or sign in with email</span>
            </div>
          </>
        )}

        {/* Error / Success Banners */}
        {errorMsg && (
          <div className="auth-alert error">
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        {resetSent && (
          <div className="auth-alert success">
            <CheckCircle2 size={16} />
            <span>Password reset instructions sent! Please check your inbox.</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleEmailSubmit} className="auth-form-fields">
          {mode === 'signup' && (
            <div className="auth-field-group">
              <label htmlFor="auth-modal-name" className="auth-field-label">Your Name</label>
              <div className="auth-input-shell">
                <User size={16} className="auth-input-icon" aria-hidden="true" />
                <input
                  id="auth-modal-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  className="auth-input-control"
                  placeholder="e.g. Alex Morgan"
                  value={displayName}
                  onChange={e => setDisplayName(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className="auth-field-group">
            <label htmlFor="auth-modal-email" className="auth-field-label">Email Address</label>
            <div className="auth-input-shell">
              <Mail size={16} className="auth-input-icon" aria-hidden="true" />
              <input
                id="auth-modal-email"
                name="email"
                type="email"
                required
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="auth-input-control"
                placeholder="alex@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
              />
            </div>
          </div>

          {mode !== 'forgot' && (
            <div className="auth-field-group">
              <div className="auth-label-row">
                <label htmlFor="auth-modal-password" className="auth-field-label">Password</label>
                {mode === 'login' && (
                  <button
                    type="button"
                    className="auth-link-btn"
                    onClick={() => { setMode('forgot'); setErrorMsg(''); setShowPassword(false); }}
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="auth-input-shell has-trailing">
                <Lock size={16} className="auth-input-icon" aria-hidden="true" />
                <input
                  id="auth-modal-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className="auth-input-control"
                  placeholder="At least 6 characters"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword(prev => !prev)}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          )}

          {mode === 'signup' && (
            <div className="auth-field-group">
              <label htmlFor="auth-modal-confirm-password" className="auth-field-label">Confirm Password</label>
              <div className="auth-input-shell has-trailing">
                <Lock size={16} className="auth-input-icon" aria-hidden="true" />
                <input
                  id="auth-modal-confirm-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  className="auth-input-control"
                  placeholder="Repeat your password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  aria-pressed={showConfirmPassword}
                  onClick={() => setShowConfirmPassword(prev => !prev)}
                >
                  {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          )}

          <div className="auth-submit-row">
            {mode === 'forgot' ? (
              <div className="forgot-action-btns">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => { setMode('login'); setErrorMsg(''); setResetSent(false); }}
                >
                  Back to Login
                </Button>
                <Button type="submit" variant="primary" disabled={loading}>
                  {loading ? 'Sending...' : 'Send Reset Link'}
                </Button>
              </div>
            ) : (
              <Button type="submit" variant="primary" className="auth-submit-btn" disabled={loading}>
                {loading 
                  ? 'Processing...' 
                  : mode === 'signup' 
                    ? 'Complete Registration' 
                    : 'Sign In to Dashboard'}
              </Button>
            )}
          </div>
        </form>

        <div className="auth-footer-privacy">
          <ShieldCheck size={14} />
          <span>Encrypted personal ledger with isolated data privacy.</span>
        </div>
      </div>
    </Modal>
  );
};

export default AuthModal;

