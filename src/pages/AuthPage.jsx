import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { 
  Zap, 
  ArrowRight, 
  ShieldCheck, 
  AlertCircle, 
  CheckCircle2, 
  Lock, 
  Cloud,
  Check,
  ChevronLeft
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import './AuthPage.css';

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

const AuthPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loginWithGoogle, loginWithEmail, signupWithEmail, resetPassword, isFirebaseConfigured } = useAuth();
  const { addToast } = useToast();

  const isRegisterRoute = location.pathname.includes('register');
  const [mode, setMode] = useState(isRegisterRoute ? 'signup' : 'login');
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [showForgot, setShowForgot] = useState(false);

  // If user is already authenticated, redirect to dashboard
  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    setMode(location.pathname.includes('register') ? 'signup' : 'login');
    setErrorMsg('');
  }, [location.pathname]);

  const handleGoogleAuth = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      await loginWithGoogle();
      addToast('Welcome to Zyra! Signed in with Google.', 'success');
      navigate('/dashboard');
    } catch (err) {
      console.error(err);
      setErrorMsg(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    if (showForgot) {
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
        navigate('/dashboard');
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
        navigate('/dashboard');
      } catch (err) {
        setErrorMsg(formatAuthError(err));
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="auth-portal-page">
      <div className="auth-portal-container">
        {/* Left Value Column */}
        <div className="auth-brand-panel">
          <div className="auth-panel-top">
            <Link to="/" className="auth-back-link">
              <ChevronLeft size={16} />
              <span>Back to Zyra Home</span>
            </Link>

            <div className="panel-logo-row">
              <div className="landing-logo-badge">
                <Zap size={22} />
              </div>
              <span className="panel-brand-title">Zyra Finance</span>
            </div>

            <h2 className="panel-headline">
              Your Personal Wealth Command Center.
            </h2>
            <p className="panel-subheadline">
              Engineered for individuals who care about financial clarity, real-time tracking, and zero guesswork.
            </p>
          </div>

          <div className="panel-value-bullets">
            <div className="bullet-item">
              <div className="bullet-check">
                <Check size={14} />
              </div>
              <div>
                <strong>Unified Multi-Device Ledger:</strong> Real-time financial tracking seamlessly synced across your devices.
              </div>
            </div>

            <div className="bullet-item">
              <div className="bullet-check">
                <Check size={14} />
              </div>
              <div>
                <strong>Smart Debt & Bill Splitting:</strong> Keep track of shared tabs, IOUs, and receivables with ease.
              </div>
            </div>

            <div className="bullet-item">
              <div className="bullet-check">
                <Check size={14} />
              </div>
              <div>
                <strong>Institutional-Grade Privacy:</strong> Private data isolation ensures your finances stay strictly confidential.
              </div>
            </div>
          </div>

          <div className="panel-footer-security">
            <ShieldCheck size={16} color="#10b981" />
            <span>Strict privacy. No data monetization. Encrypted personal ledger.</span>
          </div>
        </div>

        {/* Right Form Column */}
        <div className="auth-form-panel">
          <div className="auth-form-wrapper">
            <div className="auth-form-header">
              <h3>
                {showForgot 
                  ? 'Reset Your Password' 
                  : mode === 'signup' 
                    ? 'Create Your Zyra Account' 
                    : 'Sign In to Your Dashboard'}
              </h3>
              <p>
                {showForgot
                  ? 'Enter your email to receive recovery instructions.'
                  : mode === 'signup'
                    ? 'Initialize your private executive ledger in seconds.'
                    : 'Enter your credentials to access your personal ledger.'}
              </p>
            </div>

            {!isFirebaseConfigured && (
              <div className="auth-notice-banner">
                <Cloud size={16} className="notice-icon" />
                <div className="notice-text">
                  <strong>Notice:</strong> Running in local offline mode. Add your <code>VITE_FIREBASE_*</code> keys in <code>.env</code> to connect live authentication.
                </div>
              </div>
            )}

            {!showForgot && (
              <div className="auth-tabs-toggle">
                <button
                  type="button"
                  className={`auth-toggle-btn ${mode === 'login' ? 'active' : ''}`}
                  onClick={() => { setMode('login'); setErrorMsg(''); navigate('/login'); }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className={`auth-toggle-btn ${mode === 'signup' ? 'active' : ''}`}
                  onClick={() => { setMode('signup'); setErrorMsg(''); navigate('/register'); }}
                >
                  Create Account
                </button>
              </div>
            )}

            {/* Google Auth Button */}
            {!showForgot && (
              <>
                <button
                  type="button"
                  className="btn-google-auth"
                  onClick={handleGoogleAuth}
                  disabled={loading}
                >
                  <svg className="google-icon" viewBox="0 0 24 24" width="20" height="20">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                  <span>Continue with Google</span>
                </button>

                <div className="auth-separator">
                  <span>or continue with email</span>
                </div>
              </>
            )}

            {errorMsg && (
              <div className="auth-error-banner">
                <AlertCircle size={16} />
                <span>{errorMsg}</span>
              </div>
            )}

            {resetSent && (
              <div className="auth-success-banner">
                <CheckCircle2 size={16} />
                <span>Password reset link has been dispatched to your email.</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="auth-fields-form">
              {mode === 'signup' && !showForgot && (
                <div className="portal-field">
                  <label className="ui-label">Your Name</label>
                  <input
                    type="text"
                    className="ui-input"
                    placeholder="e.g. Rahul Sharma"
                    value={displayName}
                    onChange={e => setDisplayName(e.target.value)}
                  />
                </div>
              )}

              <div className="portal-field">
                <label className="ui-label">Email Address</label>
                <input
                  type="email"
                  required
                  className="ui-input"
                  placeholder="name@example.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                />
              </div>

              {!showForgot && (
                <div className="portal-field">
                  <div className="label-with-link">
                    <label className="ui-label">Password</label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        className="btn-forgot-password"
                        onClick={() => { setShowForgot(true); setErrorMsg(''); }}
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    className="ui-input"
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                  />
                </div>
              )}

              {mode === 'signup' && !showForgot && (
                <div className="portal-field">
                  <label className="ui-label">Confirm Password</label>
                  <input
                    type="password"
                    required
                    className="ui-input"
                    placeholder="Repeat password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                  />
                </div>
              )}

              <div className="portal-action-row">
                {showForgot ? (
                  <div className="forgot-btn-group">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => { setShowForgot(false); setResetSent(false); setErrorMsg(''); }}
                    >
                      Back to Sign In
                    </Button>
                    <Button type="submit" variant="primary" disabled={loading}>
                      {loading ? 'Sending...' : 'Send Reset Link'}
                    </Button>
                  </div>
                ) : (
                  <Button type="submit" variant="primary" disabled={loading} style={{ width: '100%' }}>
                    {loading 
                      ? 'Authenticating...' 
                      : mode === 'signup' 
                        ? 'Create Account & Enter' 
                        : 'Sign In to Dashboard'}
                  </Button>
                )}
              </div>
            </form>

            <div className="auth-form-footer">
              <span className="demo-guest-link" onClick={() => navigate('/dashboard')}>
                Looking to explore first? <span className="text-primary-link">Launch Interactive Sandbox</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;

