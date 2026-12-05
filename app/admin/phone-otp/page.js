'use client';

import { useState } from 'react';

export default function PhoneOtpAdmin() {
  const [key, setKey] = useState('');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [otp, setOtp] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function generate() {
    setError('');
    setOtp('');
    setWhatsapp('');
    setLoading(true);

    try {
      const r = await fetch('/api/phone-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-key': key
        },
        body: JSON.stringify({ phone, name })
      });

      const data = await r.json();

      if (!r.ok) throw new Error(data.error || 'OTP नहीं बना।');

      setOtp(data.otp);
      setWhatsapp(data.whatsappUrl);

    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={styles.page}>
      <section style={styles.card}>
        <a href="/admin" style={{ color: '#168653' }}>← Admin</a>

        <h1>Quick Store</h1>
        <h2>Customer WhatsApp OTP</h2>

        <input
          style={styles.input}
          type="password"
          placeholder="Admin Password"
          value={key}
          onChange={e => setKey(e.target.value)}
        />

        <input
          style={styles.input}
          placeholder="Customer Name"
          value={name}
          onChange={e => setName(e.target.value)}
        />

        <input
          style={styles.input}
          placeholder="10 Digit Mobile Number"
          inputMode="numeric"
          maxLength={10}
          value={phone}
          onChange={e =>
            setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
          }
        />

        <button
          style={styles.button}
          disabled={loading || !key || phone.length !== 10}
          onClick={generate}
        >
          {loading ? 'Generating...' : 'Generate OTP'}
        </button>

        {error && <p style={{ color: 'red' }}>{error}</p>}

        {otp && (
          <div style={styles.result}>
            <p>Customer Verification OTP</p>
            <h1>{otp}</h1>
            <p>यह OTP 10 मिनट में Expire होगा।</p>

            <a
              href={whatsapp}
              target="_blank"
              rel="noreferrer"
              style={styles.whatsapp}
            >
              Open WhatsApp & Send OTP
            </a>

            <p style={styles.note}>
              WhatsApp खुलेगा। आपको खुद Send बटन दबाना होगा।
            </p>
          </div>
        )}
      </section>
    </main>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    background: '#f1f6f1',
    padding: 20,
    fontFamily: 'Arial, sans-serif'
  },
  card: {
    maxWidth: 440,
    margin: '35px auto',
    background: '#fff',
    padding: 25,
    borderRadius: 16,
    boxShadow: '0 5px 25px #0001'
  },
  input: {
    width: '100%',
    boxSizing: 'border-box',
    padding: 13,
    margin: '10px 0',
    border: '1px solid #ddd',
    borderRadius: 9,
    fontSize: 15
  },
  button: {
    width: '100%',
    padding: 14,
    marginTop: 10,
    background: '#168653',
    color: '#fff',
    border: 0,
    borderRadius: 9,
    fontWeight: 800
  },
  result: {
    textAlign: 'center',
    background: '#eff9ef',
    padding: 20,
    borderRadius: 12,
    marginTop: 22
  },
  whatsapp: {
    display: 'block',
    background: '#168653',
    color: '#fff',
    textDecoration: 'none',
    padding: 13,
    borderRadius: 9,
    fontWeight: 700
  },
  note: { fontSize: 12, color: '#65736b', marginTop: 12 }
};
