
'use client';

import { useState } from 'react';

export default function DeliveryPage() {
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [orders, setOrders] = useState([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [otpByOrder, setOtpByOrder] = useState({});

  async function request(action = 'login', id = null, otp = '') {
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/delivery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, pin, action, id, otp }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'कुछ गलत हुआ');

      setName(data.name || name);
      setOrders(data.orders || []);
      setLoggedIn(true);

      if (action === 'delivered') {
        setOtpByOrder(prev => ({ ...prev, [id]: '' }));
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  if (!loggedIn) {
    return (
      <main style={styles.page}>
        <section style={styles.card}>
          <h1>Quick Store</h1>
          <h2>Delivery Partner Login</h2>
          <input style={styles.input} placeholder="10 digit mobile number"
            inputMode="numeric" value={phone}
            onChange={e => setPhone(e.target.value)} />
          <input style={styles.input} placeholder="6 digit PIN" type="password"
            inputMode="numeric" value={pin}
            onChange={e => setPin(e.target.value)} />
          {error && <p style={styles.error}>{error}</p>}
          <button style={styles.button} disabled={loading}
            onClick={() => request('login')}>
            {loading ? 'Please wait...' : 'Login'}
          </button>
        </section>
      </main>
    );
  }

  return (
    <main style={styles.page}>
      <section style={styles.card}>
        <h1>Quick Store Delivery</h1>
        <h2>Welcome, {name}</h2>

        <button style={styles.button} onClick={() => request('login')} disabled={loading}>
          Refresh Orders
        </button>

        {error && <p style={styles.error}>{error}</p>}
        {orders.length === 0 && <p>अभी कोई ऑर्डर नहीं है।</p>}

        {orders.map(order => (
          <article key={order.id} style={styles.order}>
            <h3>Order #{order.id}</h3>
            <p><b>Customer:</b> {order.name}</p>
            <p><b>Phone:</b> {order.phone}</p>
            <p><b>Address:</b> {order.address}, {order.pincode}</p>
            <p><b>Total:</b> ₹{order.total}</p>
            <p><b>Payment:</b> {order.payment} ({order.payment_status})</p>
            <p><b>Status:</b> {order.status}</p>

            {order.status !== 'out for delivery' && (
              <button style={styles.button} disabled={loading}
                onClick={() => request('out', order.id)}>
                Out for Delivery
              </button>
            )}

            {order.status === 'out for delivery' && (
              <>
                <p><b>ग्राहक से 6 अंकों का OTP पूछें:</b></p>
                <input
                  style={styles.input}
                  placeholder="Customer OTP"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpByOrder[order.id] || ''}
                  onChange={e => setOtpByOrder(prev => ({
                    ...prev,
                    [order.id]: e.target.value.replace(/\D/g, '').slice(0, 6)
                  }))}
                />
                <button style={styles.button} disabled={loading || (otpByOrder[order.id] || '').length !== 6}
                  onClick={() => request('delivered', order.id, otpByOrder[order.id])}>
                  {loading ? 'Please wait...' : 'Verify OTP & Mark Delivered'}
                </button>
              </>
            )}
          </article>
        ))}

        <button style={styles.logout} onClick={() => setLoggedIn(false)}>
          Logout
        </button>
      </section>
    </main>
  );
}

const styles = {
  page: { minHeight: '100vh', background: '#f3f4f6', padding: 20, fontFamily: 'Arial, sans-serif' },
  card: { maxWidth: 600, margin: '30px auto', background: 'white', padding: 22, borderRadius: 14, boxShadow: '0 2px 12px #0001' },
  input: { display: 'block', width: '100%', boxSizing: 'border-box', padding: 14, margin: '12px 0', border: '1px solid #ccc', borderRadius: 8, fontSize: 16 },
  button: { background: '#087443', color: 'white', border: 0, padding: '12px 16px', borderRadius: 8, margin: '8px 6px 8px 0', fontSize: 15 },
  logout: { background: '#555', color: 'white', border: 0, padding: 12, borderRadius: 8, marginTop: 15 },
  order: { border: '1px solid #ddd', padding: 14, borderRadius: 10, marginTop: 18 },
  error: { color: 'red' },
};
