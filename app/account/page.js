
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '../../lib/supabase-browser';

export default function AccountPage() {
  const router = useRouter();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [requested, setRequested] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  async function requestOtp() {
    setLoading(true);
    setMessage('');

    try {
      const res = await fetch('/api/phone-otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'OTP request failed');

      setRequested(true);
      setMessage('OTP request submitted. Admin will send OTP on WhatsApp.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function createAccount() {
    setLoading(true);
    setMessage('');

    try {
      const res = await fetch('/api/customer-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, otp, email, password })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Account creation failed');

      const { error } = await supabaseBrowser.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      setMessage('Account created successfully. Redirecting...');
      router.replace('/');
      router.refresh();
    } catch (error) {
      setMessage(error.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }

  async function login() {
    setLoading(true);
    setMessage('');

    try {
      const { error } = await supabaseBrowser.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      setMessage('Login successful. Redirecting...');
      router.replace('/');
      router.refresh();
    } catch (error) {
      setMessage(error.message || 'Login failed.');
    } finally {
      setLoading(false);
    }
  }

  const inputStyle = {
    display: 'block',
    width: '100%',
    padding: 14,
    margin: '12px 0',
    border: '1px solid #d1d5db',
    borderRadius: 9,
    boxSizing: 'border-box'
  };

  const buttonStyle = {
    width: '100%',
    padding: 14,
    border: 0,
    borderRadius: 9,
    background: '#16a34a',
    color: 'white',
    fontWeight: 700,
    cursor: 'pointer',
    marginTop: 8
  };

  return (
    <main style={{ maxWidth: 430, margin: '35px auto', padding: 20 }}>
      <h1 style={{ textAlign: 'center' }}>Quick Store</h1>
      <h2 style={{ textAlign: 'center' }}>Customer Account</h2>

      <div style={{ display: 'flex', gap: 10, margin: '22px 0' }}>
        <button
          style={{ ...buttonStyle, background: mode === 'login' ? '#15803d' : '#64748b' }}
          onClick={() => { setMode('login'); setMessage(''); }}
        >
          Login
        </button>

        <button
          style={{ ...buttonStyle, background: mode === 'signup' ? '#15803d' : '#64748b' }}
          onClick={() => { setMode('signup'); setMessage(''); }}
        >
          Create Account
        </button>
      </div>

      {mode === 'login' ? (
        <>
          <h3>Login with Email & Password</h3>

          <input
            style={inputStyle}
            type="email"
            placeholder="Email Address"
            value={email}
            onChange={e => setEmail(e.target.value)}
          />

          <input
            style={inputStyle}
            type="password"
            placeholder="Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
          />

          <button
            style={buttonStyle}
            disabled={loading || !email.trim() || !password}
            onClick={login}
          >
            {loading ? 'Please wait...' : 'Login'}
          </button>
        </>
      ) : (
        <>
          <h3>First-time WhatsApp Verification</h3>

          <input
            style={inputStyle}
            placeholder="Full Name"
            value={name}
            onChange={e => setName(e.target.value)}
          />

          <input
            style={inputStyle}
            type="tel"
            placeholder="10-digit WhatsApp Number"
            value={phone}
            onChange={e => setPhone(e.target.value)}
          />

          {!requested ? (
            <button
              style={buttonStyle}
              disabled={loading || !name.trim() || phone.replace(/\D/g, '').length !== 10}
              onClick={requestOtp}
            >
              {loading ? 'Submitting...' : 'Request WhatsApp OTP'}
            </button>
          ) : (
            <>
              <p>
                Admin will send your OTP on WhatsApp.
                Enter it below after receiving it.
              </p>

              <input
                style={inputStyle}
                inputMode="numeric"
                maxLength={6}
                placeholder="6-digit WhatsApp OTP"
                value={otp}
                onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />

              <input
                style={inputStyle}
                type="email"
                placeholder="Create Email Address"
                value={email}
                onChange={e => setEmail(e.target.value)}
              />

              <input
                style={inputStyle}
                type="password"
                placeholder="Create Password (minimum 8 characters)"
                value={password}
                onChange={e => setPassword(e.target.value)}
              />

              <button
                style={buttonStyle}
                disabled={loading || otp.length !== 6 || !email.trim() || password.length < 8}
                onClick={createAccount}
              >
                {loading ? 'Creating Account...' : 'Verify OTP & Create Account'}
              </button>
            </>
          )}
        </>
      )}

      {message && (
        <p style={{ marginTop: 18, padding: 12, background: '#f1f5f9', borderRadius: 8 }}>
          {message}
        </p>
      )}
    </main>
  );
}
