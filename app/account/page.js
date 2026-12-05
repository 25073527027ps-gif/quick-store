
'use client';

import { useState } from 'react';
import { supabaseBrowser } from '../../lib/supabase-browser';

export default function AccountPage() {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    password: '',
    otp: ''
  });
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  function change(key, value) {
    setForm(old => ({ ...old, [key]: value }));
  }

  async function signup(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const response = await fetch('/api/customer-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Account नहीं बन पाया।');
      }

      const { data, error } =
        await supabaseBrowser.auth.signInWithPassword({
          email: form.email.trim().toLowerCase(),
          password: form.password
        });

      if (error) throw error;

      setUser(data.user);
      setMessage('आपका Account सफलतापूर्वक बन गया!');
    } catch (err) {
      setError(err.message || 'कुछ गलत हुआ।');
    } finally {
      setLoading(false);
    }
  }

  async function login(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const { data, error } =
        await supabaseBrowser.auth.signInWithPassword({
          email: form.email.trim().toLowerCase(),
          password: form.password
        });

      if (error) throw error;

      setUser(data.user);
      setMessage('Login सफल हुआ!');
    } catch (err) {
      setError(err.message || 'Login नहीं हो पाया।');
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    setLoading(true);
    const { error } = await supabaseBrowser.auth.signOut();
    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }

    setUser(null);
    setMessage('आप Logout हो गए हैं।');
  }

  return (
    <main style={styles.page}>
      <section style={styles.card}>
        <a href="/" style={styles.back}>← Back to Quick Store</a>

        <div style={styles.logo}>Q</div>
        <h1 style={styles.heading}>Quick Store</h1>
        <p style={styles.subtitle}>Your Customer Account</p>

        {user ? (
          <div>
            <div style={styles.success}>
              <h2>Welcome!</h2>
              <p>{user.email}</p>
              <p>Your account is active.</p>
            </div>

            <button
              style={styles.button}
              onClick={logout}
              disabled={loading}
            >
              {loading ? 'Please wait...' : 'Logout'}
            </button>
          </div>
        ) : (
          <>
            <div style={styles.tabs}>
              <button
                type="button"
                style={mode === 'login' ? styles.activeTab : styles.tab}
                onClick={() => {
                  setMode('login');
                  setError('');
                  setMessage('');
                }}
              >
                Login
              </button>

              <button
                type="button"
                style={mode === 'signup' ? styles.activeTab : styles.tab}
                onClick={() => {
                  setMode('signup');
                  setError('');
                  setMessage('');
                }}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={mode === 'signup' ? signup : login}>
              {mode === 'signup' && (
                <>
                  <input
                    style={styles.input}
                    placeholder="Full Name"
                    value={form.name}
                    onChange={e => change('name', e.target.value)}
                    required
                  />

                  <input
                    style={styles.input}
                    placeholder="10 Digit WhatsApp Number"
                    inputMode="numeric"
                    maxLength={10}
                    value={form.phone}
                    onChange={e =>
                      change('phone', e.target.value.replace(/\D/g, '').slice(0, 10))
                    }
                    required
                  />

                  <input
                    style={styles.input}
                    placeholder="6 Digit WhatsApp OTP"
                    inputMode="numeric"
                    maxLength={6}
                    value={form.otp}
                    onChange={e =>
                      change('otp', e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    required
                  />

                  <p style={styles.note}>
                    Get your OTP from Quick Store Admin on WhatsApp.
                  </p>
                </>
              )}

              <input
                style={styles.input}
                type="email"
                placeholder="Email Address"
                value={form.email}
                onChange={e => change('email', e.target.value)}
                required
              />

              <input
                style={styles.input}
                type="password"
                placeholder="Password (Minimum 8 characters)"
                minLength={8}
                value={form.password}
                onChange={e => change('password', e.target.value)}
                required
              />

              {error && <p style={styles.error}>{error}</p>}
              {message && <p style={styles.success}>{message}</p>}

              <button
                style={styles.button}
                disabled={loading}
                type="submit"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'signup'
                    ? 'Verify OTP & Create Account'
                    : 'Login'}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    background: '#f1f6f1',
    padding: '25px 15px',
    fontFamily: 'Arial, sans-serif',
    boxSizing: 'border-box'
  },
  card: {
    maxWidth: 420,
    margin: '35px auto',
    background: '#fff',
    padding: 25,
    borderRadius: 18,
    boxShadow: '0 8px 35px #173b2915',
    boxSizing: 'border-box'
  },
  back: {
    color: '#168653',
    textDecoration: 'none',
    fontSize: 13
  },
  logo: {
    width: 55,
    height: 55,
    display: 'grid',
    placeItems: 'center',
    margin: '25px auto 10px',
    background: '#168653',
    color: '#fff',
    borderRadius: 15,
    fontSize: 30,
    fontWeight: 900
  },
  heading: {
    textAlign: 'center',
    marginBottom: 5,
    color: '#183b2a'
  },
  subtitle: {
    textAlign: 'center',
    color: '#718078',
    marginBottom: 25
  },
  tabs: {
    display: 'flex',
    gap: 8,
    marginBottom: 20
  },
  tab: {
    flex: 1,
    padding: 12,
    border: '1px solid #ddd',
    borderRadius: 9,
    background: '#fff',
    cursor: 'pointer'
  },
  activeTab: {
    flex: 1,
    padding: 12,
    border: 0,
    borderRadius: 9,
    background: '#168653',
    color: '#fff',
    fontWeight: 700,
    cursor: 'pointer'
  },
  input: {
    display: 'block',
    boxSizing: 'border-box',
    width: '100%',
    padding: 13,
    margin: '12px 0',
    border: '1px solid #dce5dc',
    borderRadius: 9,
    fontSize: 15
  },
  note: {
    fontSize: 12,
    color: '#68766d'
  },
  button: {
    width: '100%',
    padding: 14,
    marginTop: 12,
    border: 0,
    borderRadius: 10,
    background: '#168653',
    color: '#fff',
    fontWeight: 800,
    fontSize: 15,
    cursor: 'pointer'
  },
  error: {
    color: '#c0392b',
    fontSize: 13,
    padding: 10,
    background: '#fff0ef',
    borderRadius: 8
  },
  success: {
    background: '#eff9ef',
    color: '#168653',
    padding: 12,
    borderRadius: 9,
    textAlign: 'center'
  }
};
