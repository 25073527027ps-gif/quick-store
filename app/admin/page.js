'use client';
import { useState } from 'react';
const ST = ['new', 'confirmed', 'out for delivery', 'delivered', 'cancelled'];
export default function Admin() {
  const [key, setKey] = useState(''), [d, setD] = useState(null), [err, setErr] = useState(''), [np, setNp] = useState({ name: '', unit: '', price: '', category: '', emoji: '🛒' });
  const call = async (body) => {
    const r = await fetch('/api/admin', body ? { method: 'POST', headers: { 'x-admin-key': key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { headers: { 'x-admin-key': key } });
    const j = await r.json(); if (!r.ok) { setErr(j.error); return false; } setErr(''); return j;
  };
  const load = async () => { const j = await call(); if (j) setD(j); };
  const act = async (b) => { if (await call(b)) load(); };
  const upload = async (id, f) => {
    if (!f) return;
    const fd = new FormData(); fd.append('file', f); fd.append('id', id);
    const r = await fetch('/api/upload', { method: 'POST', headers: { 'x-admin-key': key }, body: fd });
    const j = await r.json(); if (!r.ok) setErr(j.error); else load();
  };
  if (!d) return <div className="wrap adm"><h2>Admin</h2><input type="password" placeholder="पासवर्ड" value={key} onChange={e => setKey(e.target.value)} style={{ maxWidth: 300 }} /> <button className="btn" onClick={load}>खोलें</button><p className="err">{err}</p></div>;
  return (<div className="wrap adm"><h2>ऑर्डर</h2><p className="err">{err}</p>
    <div className="sec"><table><thead><tr><th>#</th><th>ग्राहक</th><th>सामान</th><th>कुल / पेमेंट</th><th>स्टेटस</th></tr></thead><tbody>
      {d.orders.map(o => <tr key={o.id}><td>{o.id}</td><td>{o.name}<br />{o.phone}<br />{o.address}, {o.pincode}</td>
        <td>{o.items.map(i => `${i.name} × ${i.qty}`).join(', ')}</td><td>₹{o.total}<br />{o.payment} · {o.payment_status}</td>
        <td><select value={o.status} onChange={e => act({ action: 'status', id: o.id, status: e.target.value })}>{ST.map(s => <option key={s}>{s}</option>)}</select></td></tr>)}</tbody></table></div>
    <h2>प्रोडक्ट</h2><div className="sec"><table><thead><tr><th>फ़ोटो</th><th>नाम</th><th>कीमत ₹</th><th>स्टॉक</th><th></th></tr></thead><tbody>
      {d.products.map(p => <tr key={p.id}>
        <td>{p.image_url ? <img src={p.image_url} width="40" height="40" style={{ objectFit: 'cover', borderRadius: 6 }} alt="" /> : p.emoji}<br /><input type="file" accept="image/*" style={{ width: 110 }} onChange={e => upload(p.id, e.target.files[0])} /></td>
        <td>{p.name}</td>
        <td><input defaultValue={p.price} style={{ width: 80 }} onBlur={e => +e.target.value !== p.price && act({ action: 'update', id: p.id, fields: { price: +e.target.value } })} /></td>
        <td><input type="checkbox" checked={p.in_stock} onChange={e => act({ action: 'update', id: p.id, fields: { in_stock: e.target.checked } })} style={{ width: 'auto' }} /></td>
        <td><button onClick={() => confirm('हटाएँ?') && act({ action: 'delete', id: p.id })}>हटाएँ</button></td></tr>)}</tbody></table></div>
    <h3>नया प्रोडक्ट</h3><div className="sec" style={{ display: 'grid', gap: 8, maxWidth: 400 }}>
      {['name', 'unit', 'price', 'category', 'emoji'].map(k => <input key={k} placeholder={k} value={np[k]} onChange={e => setNp({ ...np, [k]: e.target.value })} />)}
      <button className="btn" onClick={async () => { if (await call({ action: 'add', product: { ...np, price: +np.price } })) { setNp({ name: '', unit: '', price: '', category: '', emoji: '🛒' }); load(); } }}>जोड़ें</button></div></div>);
                      }
