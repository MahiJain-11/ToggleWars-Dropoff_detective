import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function AdminLoginPage() {
  const { isAdmin, supabaseConfigured, signIn, authError } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (isAdmin) {
    const dest = location.state?.from || '/admin';
    return <Navigate to={dest} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
      navigate(location.state?.from || '/admin', { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 460 }}>
      <div className="card card-padded">
        <span className="badge badge-primary" style={{ marginBottom: '0.6rem' }}>
          Authorized Access Only
        </span>
        <h1 style={{ fontSize: '1.5rem' }}>Admin Analytics Login</h1>
        <p style={{ color: 'var(--color-ink-muted)', fontSize: '0.92rem' }}>
          Sign in with your Supabase administrator account to view A/B experiment metrics and live orders.
        </p>

        {!supabaseConfigured && (
          <div className="alert alert-warning" role="alert" style={{ marginBottom: '1rem' }}>
            Supabase Authentication is not configured in <code>client/.env</code>. Set{' '}
            <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to enable admin login.
          </div>
        )}

        {(error || authError) && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: '1rem' }}>
            {error || authError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-grid" noValidate>
          <div className="form-field">
            <label htmlFor="admin-email" className="form-label">Admin Email</label>
            <input
              id="admin-email"
              type="email"
              className="form-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@company.com"
              autoComplete="email"
            />
          </div>

          <div className="form-field">
            <label htmlFor="admin-password" className="form-label">Password</label>
            <input
              id="admin-password"
              type="password"
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
            />
          </div>

          <button type="submit" className="btn btn-primary btn-lg btn-full" disabled={submitting || !supabaseConfigured}>
            {submitting ? 'Signing In...' : 'Sign In to Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
