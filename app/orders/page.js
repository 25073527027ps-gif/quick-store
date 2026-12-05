'use client';
import { useCallback, useEffect, useState } from 'react';

const STEPS = ['ऑर्डर मिला', 'कन्फ़र्म', 'रास्ते में', 'डिलीवर हुआ'];
const stepOf = (s) => ({ new: 0, confirmed: 1, 'out for delivery': 2, delivered: 3 }[s] ?? -1);
const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');
const card = { background: '#fff', color: '#14213d', border: '1px solid #d9e0dc', borderRadius: 12, padding: 16, marginTop: 14 };
const input = { display: 'block', width: '100%', boxSizing: 'border-box', padding: 12, margin: '10px 0', border: '1px solid #ccc', borderRadius: 8, fontSize: 16 };

export default function Orders() {
  const [token, setToken] = useState(null);
  const [f, setF] = useState({ email: '', password: '' });
  const [orders, setOrders] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const logout = useCallback(() => {
    try { sessionStorage.removeItem('qs_token'); } catch {}
    setToken(null); setOrders(null);
  }, []);

  const load = useCallback(async (t) => {
    try {
      const r = await fetch('/api/my-orders', { headers: { Authorization: `Bearer ${t}` }, cache: 'no-store' });
      const j = await r.json();
      if (r.status === 401) { logout(); setErr(j.error || 'दोबारा Login करें।'); return; }
      if (!r.ok) { setErr(j.error || 'ऑर्डर नहीं लोड हो पाए।'); return; }
      setErr(''); setOrders(j.orders);
    } catch {
      setErr('इंटरनेट की दिक्कत है। थोड़ी देर में अपने आप दोबारा कोशिश होगी।');
    }
  }, [logout]);

  useEffect(() => {
    try { const t = sessionStorage.getItem('qs_token'); if (t) setToken(t); } catch {}
  }, []);

  useEffect(() => {
    if (!token) return;
    load(token);
    const id = setInterval(() => load(token), 15000);
    return () => clearInterval(id);
  }, [token, load]);

  async function login() {
    setErr(''); setBusy(true);
    try {
      const r = await fetch('/api/track/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
      const j = await r.json();
      if (!r.ok) { setErr(j.error || 'Login नहीं हुआ।'); return; }
      try { sessionStorage.setItem('qs_token', j.token); } catch {}
      setToken(j.token);
    } catch {
      setErr('इंटरनेट की दिक्कत है। दोबारा कोशिश करें।');
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <main style={{ maxWidth: 420, margin: '30px auto', padding: 16 }}>
        <h2>मेरे ऑर्डर</h2>
        <p>अपने खाते के Email और Password से Login करें।</p>
        <input style={input} type="email" placeholder="Email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
        <input style={input} type="password" placeholder="Password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} />
        <div style={{ color: '#c0392b', minHeight: 20 }} role="alert">{err}</div>
        <button onClick={login} disabled={busy} style={{ width: '100%', padding: 12, border: 0, borderRadius: 10, background: '#1b7f5c', color: '#fff', fontSize: 16, fontWeight: 600 }}>
          {busy ? 'रुकिए…' : 'Login'}
        </button>
        <p style={{ marginTop: 16 }}><a href="/">← दुकान पर वापस जाएँ</a></p>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 640, margin: '0 auto', padding: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2 style={{ margin: 0 }}>मेरे ऑर्डर</h2>
        <span><a href="/">दुकान</a> · <button onClick={logout} style={{ border: 0, background: 'none', color: '#1b6ec2', fontSize: 16, cursor: 'pointer' }}>Logout</button></span>
      </div>
      <p style={{ color: '#5b6578', fontSize: 14 }}>यह पेज हर 15 सेकंड में अपने आप ताज़ा होता है।</p>
      <div style={{ color: '#c0392b' }} role="alert">{err}</div>

      {orders === null && <p>लोड हो रहा है…</p>}
      {orders && !orders.length && <div style={card}>अभी कोई ऑर्डर नहीं है। <a href="/">सामान देखें</a></div>}

      {orders && orders.map(o => {
        const step = stepOf(o.status);
        return (
          <div key={o.id} style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <b>ऑर्डर #{o.id}</b>
              <span style={{ color: '#5b6578', fontSize: 14 }}>{new Date(o.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span>
            </div>

            {o.status === 'cancelled' && <p style={{ color: '#c0392b', fontWeight: 600 }}>यह ऑर्डर रद्द हो गया है।</p>}
            {o.status === 'pending_payment' && <p style={{ color: '#b9770e', fontWeight: 600 }}>पेमेंट पूरा नहीं हुआ है।</p>}

            {step >= 0 && (
              <div style={{ display: 'flex', margin: '16px 0 8px' }}>
                {STEPS.map((label, i) => (
                  <div key={label} style={{ flex: 1, textAlign: 'center', fontSize: 12 }}>
                    <div style={{ width: 22, height: 22, margin: '0 auto 4px', borderRadius: '50%', lineHeight: '22px', fontWeight: 700,
                      background: i <= step ? '#1b7f5c' : '#d9e0dc', color: i <= step ? '#fff' : '#5b6578',
                      outline: i === step ? '3px solid #ffc400' : 'none' }}>{i <= step ? '✓' : i + 1}</div>
                    <div style={{ fontWeight: i === step ? 700 : 400 }}>{label}</div>
                  </div>
                ))}
              </div>
            )}

            {o.partner && (
              <p style={{ margin: '8px 0' }}>🛵 डिलीवरी पार्टनर: <b>{o.partner.name}</b> · <a href={`tel:${o.partner.phone}`}>{o.partner.phone}</a></p>
            )}

            {o.delivery_otp && (
              <div style={{ background: '#fff8e1', border: '1px solid #ffc400', borderRadius: 10, padding: 12, margin: '10px 0', textAlign: 'center' }}>
                <div style={{ fontSize: 13 }}>आपका डिलीवरी OTP</div>
                <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: 6 }}>{o.delivery_otp}</div>
                <div style={{ fontSize: 12, color: '#5b6578' }}>सामान हाथ में मिलने के बाद ही यह OTP पार्टनर को बताएँ।</div>
              </div>
            )}

            <div style={{ fontSize: 14, color: '#5b6578', margin: '8px 0' }}>
              {(o.items || []).map(i => `${i.name} × ${i.qty}`).join(', ')}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
              <span>कुल {inr(o.total)}</span>
              <span style={{ fontWeight: 400, fontSize: 14 }}>
                {o.payment === 'COD' ? 'Cash on Delivery' : o.payment_status === 'paid' ? 'ऑनलाइन पेमेंट हो चुका' : 'पेमेंट बाकी'}
              </span>
            </div>
            <div style={{ fontSize: 13, color: '#5b6578', marginTop: 6 }}>📍 {o.address}, {o.pincode}</div>
          </div>
        );
      })}
    </main>
  );
}
