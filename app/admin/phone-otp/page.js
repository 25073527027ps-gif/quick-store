
'use client';

import { useState } from 'react';

export default function PhoneOtpAdmin() {
  const [password, setPassword] = useState('');
  const [requests, setRequests] = useState([]);
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function loadRequests() {
    setLoading(true);
    setMessage('');
    setResult(null);

    try {
      const res = await fetch('/api/phone-otp', {
        headers: { 'x-admin-key': password },
        cache: 'no-store'
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Could not load requests');

      setRequests(data.requests || []);
      setMessage(`${data.requests?.length || 0} pending requests found.`);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function generateOtp(requestId) {
    setLoading(true);
    setMessage('');
    setResult(null);

    try {
      const res = await fetch('/api/phone-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': password
        },
        body: JSON.stringify({ requestId })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'OTP generation failed');

      setResult(data);
      setRequests(old => old.filter(item => item.id !== requestId));
      setMessage('OTP generated successfully. Open WhatsApp and send it.');
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ maxWidth: 700, margin: '30px auto', padding: 20, color: '#172033' }}>
      <h1>Customer WhatsApp Verification</h1>
      <p>Enter your Admin Password to view customer requests.</p>

      <input
        type="password"
        placeholder="Admin Password"
        value={password}
        onChange={e => setPassword(e.target.value)}
        style={{ width: '100%', padding: 13, marginBottom: 12 }}
      />

      <button onClick={loadRequests} disabled={loading || !password}
        style={{ padding: 13, cursor: 'pointer' }}>
        {loading ? 'Please wait...' : 'Load Customer Requests'}
      </button>

      {message && <p>{message}</p>}

      {result && (
        <section style={{ padding: 18, marginTop: 20, border: '1px solid #16a34a', borderRadius: 12 }}>
          <h2>OTP Ready</h2>
          <p>Customer: {result.customerName}</p>
          <p>WhatsApp: {result.phone}</p>
          <h1 style={{ letterSpacing: 5 }}>{result.otp}</h1>
          <a href={result.whatsappUrl} target="_blank" rel="noreferrer"
            style={{ display: 'inline-block', padding: 13, background: '#16a34a', color: 'white', borderRadius: 8, textDecoration: 'none' }}>
            Open WhatsApp to Send OTP
          </a>
        </section>
      )}

      <h2 style={{ marginTop: 28 }}>Pending Customer Requests</h2>

      {requests.map(item => (
        <section key={item.id}
          style={{ border: '1px solid #ddd', padding: 16, borderRadius: 12, marginTop: 12 }}>
          <h3>{item.customer_name}</h3>
          <p>WhatsApp: {item.phone}</p>
          <p>Requested: {new Date(item.created_at).toLocaleString()}</p>
          <button onClick={() => generateOtp(item.id)} disabled={loading}
            style={{ padding: 12, cursor: 'pointer' }}>
            Generate OTP & Prepare WhatsApp
          </button>
        </section>
      ))}

      {!requests.length && <p>No pending requests loaded.</p>}
    </main>
  );
}
