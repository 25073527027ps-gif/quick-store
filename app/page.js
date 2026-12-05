'use client';
import { useEffect, useMemo, useState } from 'react';
const inr = (n) => '₹' + n.toLocaleString('en-IN');
export default function Store() {
  const [prods, setProds] = useState([]), [cat, setCat] = useState('सभी'), [q, setQ] = useState('');
  const [cart, setCart] = useState({}), [open, setOpen] = useState(false), [f, setF] = useState({ name: '', phone: '', pincode: '', address: '' });
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false), [done, setDone] = useState(null), [pay, setPay] = useState('ONLINE');
  useEffect(() => { fetch('/api/products').then(r => r.json()).then(d => Array.isArray(d) && setProds(d)); }, []);
  const cats = useMemo(() => ['सभी', ...new Set(prods.map(p => p.category).filter(Boolean))], [prods]);
  const list = prods.filter(p => (cat === 'सभी' || p.category === cat) && p.name.toLowerCase().includes(q.toLowerCase()));
  const lines = Object.entries(cart).map(([id, n]) => ({ p: prods.find(x => x.id == id), n })).filter(l => l.p);
  const sub = lines.reduce((s, l) => s + l.p.price * l.n, 0), ship = sub === 0 ? 0 : sub >= 499 ? 0 : 30;
  const count = lines.reduce((s, l) => s + l.n, 0);
  const chg = (id, d) => setCart(c => { const n = (c[id] || 0) + d; const x = { ...c }; if (n <= 0) delete x[id]; else x[id] = n; return x; });
  const loadRzp = () => new Promise((res, rej) => {
    if (window.Razorpay) return res();
    const sc = document.createElement('script'); sc.src = 'https://checkout.razorpay.com/v1/checkout.js';
    sc.onload = res; sc.onerror = rej; document.body.appendChild(sc);
  });
  async function place() {
    setErr(''); setBusy(true);
    const r = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...f, payment: pay, items: lines.map(l => ({ id: l.p.id, qty: l.n })) }) });
    const d = await r.json();
    if (!r.ok) { setBusy(false); return setErr(d.error || 'कुछ गड़बड़ हुई।'); }
    if (pay === 'COD') { setBusy(false); setDone({ ...d, pay }); return setCart({}); }
    try { await loadRzp(); } catch { setBusy(false); return setErr('पेमेंट विंडो लोड नहीं हुई। इंटरनेट देखें।'); }
    new window.Razorpay({
      key: d.key_id, amount: d.amount, currency: 'INR', order_id: d.rzp_order_id, name: 'Quick Store', description: `ऑर्डर #${d.id}`,
      prefill: { name: f.name, contact: f.phone },
      handler: async (resp) => {
        const v = await fetch('/api/payment/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order_id: d.id, ...resp }) });
        const vd = await v.json(); setBusy(false);
        if (!v.ok) return setErr(vd.error || 'पेमेंट वेरिफ़ाई नहीं हुआ। पैसे कटे हों तो हमसे संपर्क करें।');
        setDone({ ...vd, pay }); setCart({});
      },
      modal: { ondismiss: () => { setBusy(false); setErr('पेमेंट पूरा नहीं हुआ। दोबारा कोशिश करें।'); } },
    }).open();
  }
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (<>
    <header><div className="logo"><b>Quick</b>Store</div>
      <input placeholder="सामान खोजें…" value={q} onChange={e => setQ(e.target.value)} />
      <button className="btn" onClick={() => setOpen(true)}>कार्ट ({count})</button></header>
    <div className="wrap">
      <h1>ज़रूरत का सामान, घर तक।</h1>
      <p style={{ color: 'var(--mu)' }}>दिल्ली और पूरे उत्तर प्रदेश में डिलीवरी। Cash on Delivery और ऑनलाइन पेमेंट (UPI/कार्ड)। ₹499 से ऊपर डिलीवरी फ्री।</p>
      <div className="cats">{cats.map(c => <button key={c} className={c === cat ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>)}</div>
      <div className="grid">{list.map(p => <div className="card" key={p.id}>
        <div className="pic" style={p.image_url ? { padding: 0 } : undefined}>{p.image_url ? <img src={p.image_url} alt={p.name} loading="lazy" style={{ width: '100%', height: 130, objectFit: 'cover', display: 'block' }} /> : p.emoji}</div>
        <div className="ci"><b>{p.name}</b><br /><small>{p.unit}</small>
          <div className="row"><b>{inr(p.price)}</b><button className="add" disabled={!p.in_stock} onClick={() => chg(p.id, 1)}>{p.in_stock ? 'जोड़ें' : 'स्टॉक खत्म'}</button></div></div></div>)}</div>
      {!prods.length && <p>लोड हो रहा है…</p>}
    </div>
    {open && <aside id="dr"><div className="dh"><b>आपका कार्ट</b><button className="btn" onClick={() => { setOpen(false); setDone(null); }}>बंद</button></div>
      {done ? <div className="its" style={{ textAlign: 'center', paddingTop: 40 }}><div style={{ fontSize: 56 }}>✅</div><h3>ऑर्डर #{done.id} मिल गया</h3><p>कुल {inr(done.total)} ({done.pay === 'ONLINE' ? 'पेमेंट हो गया' : 'Cash on Delivery'}). हम फ़ोन पर कन्फ़र्म करेंगे।</p></div> : <>
        <div className="its">{lines.length ? lines.map(({ p, n }) => <div className="it" key={p.id}><span>{p.emoji}</span><span>{p.name}<br /><small>{inr(p.price)}</small></span>
          <button onClick={() => chg(p.id, -1)}>−</button><b>{n}</b><button onClick={() => chg(p.id, 1)}>+</button></div>) : <p>कार्ट खाली है। सामान जोड़ें।</p>}</div>
        <div className="ft"><div className="tot"><span>कुल</span><span>{inr(sub + ship)}</span></div>
          <small>{sub ? (ship ? `डिलीवरी ₹30 (₹${499 - sub} और जोड़ें तो फ्री)` : 'डिलीवरी फ्री') : ''}</small>
          <input placeholder="आपका नाम" value={f.name} onChange={set('name')} />
          <input placeholder="मोबाइल नंबर" inputMode="numeric" maxLength={10} value={f.phone} onChange={set('phone')} />
          <input placeholder="पिनकोड" inputMode="numeric" maxLength={6} value={f.pincode} onChange={set('pincode')} />
          <textarea rows={2} placeholder="पूरा पता" value={f.address} onChange={set('address')} />
          <label><input type="radio" checked={pay === 'COD'} onChange={() => setPay('COD')} style={{ width: 'auto' }} /> Cash on Delivery</label>
          <label><input type="radio" checked={pay === 'ONLINE'} onChange={() => setPay('ONLINE')} style={{ width: 'auto' }} /> ऑनलाइन (UPI / कार्ड / नेटबैंकिंग)</label>
          <div className="err" role="alert">{err}</div>
          <button className="go" disabled={!count || busy} onClick={place}>{busy ? 'रुकिए…' : pay === 'ONLINE' ? 'पेमेंट करें' : 'ऑर्डर करें (COD)'}</button></div></>}
    </aside>}
  </>);
  }
