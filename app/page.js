
'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '../lib/supabase-browser';

const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN');
const categoryIcons = ['🛍️','🥬','🍎','🥛','🍪','🧴','🍞','🧹'];

export default function Store() {
  const router = useRouter();

  const [prods, setProds] = useState([]);
  const [cat, setCat] = useState('सभी');
  const [q, setQ] = useState('');
  const [cart, setCart] = useState({});
  const [cartReady, setCartReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({
    name: '',
    phone: '',
    pincode: '',
    address: ''
  });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [pay, setPay] = useState('COD');
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let active = true;

    fetch('/api/products')
      .then(r => {
        if (!r.ok) throw new Error('Products load failed');
        return r.json();
      })
      .then(d => {
        if (active && Array.isArray(d)) setProds(d);
      })
      .catch(error => {
        console.error('Products error:', error);
        if (active) setErr('प्रोडक्ट लोड नहीं हो पाए।');
      });

    try {
      const savedCart = localStorage.getItem('quickstore_cart');
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (parsed && typeof parsed === 'object') {
          setCart(parsed);
        }
      }
    } catch (error) {
      console.error('Cart loading error:', error);
    }

    setCartReady(true);

    Promise.resolve()
      .then(() => supabaseBrowser.auth.getSession())
      .then(({ data }) => {
        if (active) setSession(data?.session || null);
      })
      .catch(error => {
        console.error('Auth loading error:', error);
        if (active) setSession(null);
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!cartReady) return;

    try {
      localStorage.setItem('quickstore_cart', JSON.stringify(cart));
    } catch (error) {
      console.error('Cart saving error:', error);
    }
  }, [cart, cartReady]);

  const cats = useMemo(
    () => ['सभी', ...new Set(prods.map(p => p.category).filter(Boolean))],
    [prods]
  );

  const filtered = prods.filter(p =>
    (cat === 'सभी' || p.category === cat) &&
    String(p.name || '').toLowerCase().includes(q.toLowerCase())
  );

  const lines = Object.entries(cart)
    .map(([id, n]) => ({
      p: prods.find(x => String(x.id) === String(id)),
      n: Number(n)
    }))
    .filter(x => x.p && x.n > 0);

  const subtotal = lines.reduce(
    (s, x) => s + Number(x.p.price || 0) * x.n,
    0
  );

  const shipping = subtotal === 0 || subtotal >= 499 ? 0 : 30;
  const total = subtotal + shipping;
  const count = lines.reduce((s, x) => s + x.n, 0);

  function change(id, amount) {
    setCart(old => {
      const next = { ...old };
      const n = Number(next[id] || 0) + amount;

      if (n <= 0) delete next[id];
      else next[id] = n;

      return next;
    });
  }

  const setField = key => e =>
    setF(old => ({
      ...old,
      [key]: e.target.value
    }));

  async function loadRzp() {
    if (window.Razorpay) return;

    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = resolve;
      script.onerror = reject;
      document.body.appendChild(script);
    });
  }

  async function placeOrder() {
    setErr('');

    if (!session?.access_token) {
      setErr('Order करने से पहले Login या नया Account बनाएँ।');
      router.push('/account?next=checkout');
      return;
    }

    if (!f.name.trim() || !f.phone.trim() ||
        !f.pincode.trim() || !f.address.trim()) {
      setErr('कृपया डिलीवरी की पूरी जानकारी भरें।');
      return;
    }

    setBusy(true);

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          ...f,
          payment: pay,
          items: lines.map(x => ({
            id: x.p.id,
            qty: x.n
          }))
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'ऑर्डर नहीं हुआ।');
      }

      if (pay === 'COD') {
        setDone({ ...data, pay });
        setCart({});
        localStorage.removeItem('quickstore_cart');
        setBusy(false);
        return;
      }

      await loadRzp();

      const paymentWindow = new window.Razorpay({
        key: data.key_id,
        amount: data.amount,
        currency: 'INR',
        order_id: data.rzp_order_id,
        name: 'Quick Store',
        description: 'Quick Store Order',
        prefill: {
          name: f.name,
          contact: f.phone
        },
        handler: async result => {
          try {
            const verify = await fetch('/api/payment/verify', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({
                order_id: data.id,
                ...result
              })
            });

            const verified = await verify.json();

            if (!verify.ok) {
              throw new Error(verified.error || 'पेमेंट verify नहीं हुआ।');
            }

            setDone({ ...verified, pay });
            setCart({});
            localStorage.removeItem('quickstore_cart');
          } catch (error) {
            setErr(error.message || 'पेमेंट verify नहीं हुआ।');
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setErr('पेमेंट पूरा नहीं हुआ।');
          }
        }
      });

      paymentWindow.open();

    } catch (error) {
      setErr(error.message || 'कुछ गड़बड़ हुई।');
      setBusy(false);
    }
  }

  async function logout() {
    try {
      await supabaseBrowser.auth.signOut();
    } catch (error) {
      console.error('Logout error:', error);
    }

    setSession(null);
    router.refresh();
  }

  return (
    <>
      <header className="qs-header">
        <div className="qs-brand">
          <span className="qs-brand-icon">Q</span>
          <span>Quick<span className="qs-green">Store</span></span>
        </div>

        <div className="qs-location">
          <span>📍</span>
          <div>
            <small>डिलीवरी लोकेशन</small>
            <b>आपका पता</b>
          </div>
        </div>

        <div className="qs-search">
          <span>⌕</span>
          <input
            placeholder="सामान खोजें..."
            value={q}
            onChange={e => setQ(e.target.value)}
          />
        </div>

        {authLoading ? (
          <span>...</span>
        ) : session ? (
          <button className="qs-cart-top" onClick={logout}>
            <span>Logout</span>
          </button>
        ) : (
          <button
            className="qs-cart-top"
            onClick={() => router.push('/account')}
          >
            <span>Login / Signup</span>
          </button>
        )}

        <button
          className="qs-cart-top"
          onClick={() => setOpen(true)}
        >
          🛒 <span>कार्ट</span> <b>{count}</b>
        </button>
      </header>

      <main className="qs-main">
        <section className="qs-hero">
          <div className="qs-hero-content">
            <span className="qs-pill">आपकी रोज़मर्रा की शॉपिंग</span>
            <h1>हर ज़रूरत,<br />अब आपके दरवाज़े पर।</h1>
            <p>
              ताज़ा सामान और रोज़मर्रा की चीज़ें आसानी से ऑर्डर करें।
            </p>
            <button
              onClick={() =>
                document.getElementById('products')?.scrollIntoView({
                  behavior: 'smooth'
                })
              }
            >
              अभी खरीदारी करें →
            </button>
          </div>
          <div className="qs-hero-art">🛍️🥦🍎</div>
        </section>

        <section className="qs-benefits">
          <div>
            <span>🚚</span>
            <b>होम डिलीवरी</b>
            <small>सीधे आपके घर</small>
          </div>
          <div>
            <span>💳</span>
            <b>आसान पेमेंट</b>
            <small>COD और ऑनलाइन</small>
          </div>
          <div>
            <span>🛡️</span>
            <b>सुरक्षित ऑर्डर</b>
            <small>भरोसेमंद सेवा</small>
          </div>
        </section>

        <section className="qs-section">
          <div className="qs-section-heading">
            <div>
              <small>अपनी पसंद चुनें</small>
              <h2>श्रेणियाँ</h2>
            </div>
          </div>

          <div className="qs-categories">
            {cats.map((c, i) => (
              <button
                key={c}
                className={cat === c ? 'qs-category active' : 'qs-category'}
                onClick={() => {
                  setCat(c);
                  document.getElementById('products')?.scrollIntoView({
                    behavior: 'smooth'
                  });
                }}
              >
                <span>{categoryIcons[i % categoryIcons.length]}</span>
                <b>{c}</b>
              </button>
            ))}
          </div>
        </section>

        <section className="qs-offer">
          <div>
            <small>खास ऑफर</small>
            <h2>₹499 से ऊपर डिलीवरी फ्री!</h2>
            <p>अपनी पसंद का सामान कार्ट में जोड़ें।</p>
          </div>
          <span>🎁</span>
        </section>

        <section className="qs-section" id="products">
          <div className="qs-section-heading">
            <div>
              <small>आपके लिए चुने गए</small>
              <h2>{cat === 'सभी' ? 'सभी प्रोडक्ट' : cat}</h2>
            </div>
            <span>{filtered.length} सामान</span>
          </div>

          {filtered.length ? (
            <div className="qs-products">
              {filtered.map(p => (
                <article className="qs-product" key={p.id}>
                  <div className="qs-product-image">
                    {p.image_url ? (
                      <img
                        src={p.image_url}
                        alt={p.name}
                        loading="lazy"
                      />
                    ) : (
                      <span>{p.emoji || '🛒'}</span>
                    )}
                    {p.in_stock && <small>उपलब्ध</small>}
                  </div>

                  <div className="qs-product-info">
                    <h3>{p.name}</h3>
                    <p>{p.unit || '1 पैक'}</p>

                    <div className="qs-product-bottom">
                      <b>{inr(p.price)}</b>

                      {cart[p.id] ? (
                        <div className="qs-quantity">
                          <button onClick={() => change(p.id, -1)}>−</button>
                          <b>{cart[p.id]}</b>
                          <button onClick={() => change(p.id, 1)}>+</button>
                        </div>
                      ) : (
                        <button
                          className="qs-add"
                          disabled={!p.in_stock}
                          onClick={() => change(p.id, 1)}
                        >
                          {p.in_stock ? 'ADD +' : 'खत्म'}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="qs-empty">
              <span>🔎</span>
              <h3>सामान नहीं मिला</h3>
              <p>दूसरा नाम खोजकर देखें।</p>
              <button onClick={() => {
                setQ('');
                setCat('सभी');
              }}>
                सभी प्रोडक्ट देखें
              </button>
            </div>
          )}
        </section>

        <footer className="qs-footer">
          <div className="qs-brand">
            <span className="qs-brand-icon">Q</span> QuickStore
          </div>
          <p>आपकी रोज़मर्रा की खरीदारी का आसान साथी।</p>
          <small>© Quick Store</small>
        </footer>
      </main>

      {count > 0 && !open && (
        <button
          className="qs-mobile-cart"
          onClick={() => setOpen(true)}
        >
          <span>🛒 {count} सामान</span>
          <b>कार्ट देखें · {inr(total)} →</b>
        </button>
      )}

      {open && (
        <div
          className="qs-overlay"
          onClick={() => setOpen(false)}
        >
          <aside
            className="qs-drawer"
            onClick={e => e.stopPropagation()}
          >
            <div className="qs-drawer-head">
              <div>
                <small>आपकी खरीदारी</small>
                <h2>मेरा कार्ट ({count})</h2>
              </div>
              <button onClick={() => {
                setOpen(false);
                setDone(null);
              }}>
                ✕
              </button>
            </div>

            {done ? (
              <div className="qs-success">
                <span>✅</span>
                <h2>ऑर्डर सफल!</h2>
                <h3>ऑर्डर #{done.id}</h3>
                <p>कुल {inr(done.total)}।</p>
                <p>
                  {done.pay === 'COD'
                    ? 'Cash on Delivery चुना गया है।'
                    : 'पेमेंट सफल हुआ।'}
                </p>
                <button onClick={() => {
                  setDone(null);
                  setOpen(false);
                }}>
                  खरीदारी जारी रखें
                </button>
              </div>
            ) : (
              <>
                <div className="qs-cart-lines">
                  {lines.length ? (
                    lines.map(({ p, n }) => (
                      <div className="qs-cart-line" key={p.id}>
                        <div className="qs-cart-emoji">
                          {p.emoji || '🛒'}
                        </div>
                        <div className="qs-cart-name">
                          <b>{p.name}</b>
                          <small>{inr(p.price)} · {p.unit}</small>
                        </div>
                        <div className="qs-quantity">
                          <button onClick={() => change(p.id, -1)}>−</button>
                          <b>{n}</b>
                          <button onClick={() => change(p.id, 1)}>+</button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="qs-empty">
                      <span>🛒</span>
                      <h3>कार्ट खाली है</h3>
                      <p>अपनी पसंद का सामान जोड़ें।</p>
                    </div>
                  )}
                </div>

                {count > 0 && (
                  <div className="qs-checkout">
                    <h3>डिलीवरी की जानकारी</h3>

                    <div className="qs-bill">
                      <div>
                        <span>सामान का कुल</span>
                        <b>{inr(subtotal)}</b>
                      </div>
                      <div>
                        <span>डिलीवरी शुल्क</span>
                        <b>{shipping ? inr(shipping) : 'फ्री'}</b>
                      </div>
                      <div className="qs-grand">
                        <span>कुल भुगतान</span>
                        <b>{inr(total)}</b>
                      </div>
                    </div>

                    {!session ? (
                      <div style={{
                        padding: 16,
                        background: '#f0fdf4',
                        borderRadius: 12
                      }}>
                        <h3>Order करने के लिए Account जरूरी है</h3>
                        <p>
                          New Customer अपना Account बनाएँ।
                          पुराने Customer Email और Password से Login करें।
                        </p>
                        <button
                          className="qs-place-order"
                          onClick={() =>
                            router.push('/account?next=checkout')
                          }
                        >
                          Login / Create Account
                        </button>
                      </div>
                    ) : (
                      <>
                        <input
                          placeholder="आपका नाम"
                          value={f.name}
                          onChange={setField('name')}
                        />
                        <input
                          placeholder="10 अंकों का मोबाइल नंबर"
                          inputMode="numeric"
                          maxLength={10}
                          value={f.phone}
                          onChange={setField('phone')}
                        />
                        <input
                          placeholder="6 अंकों का पिनकोड"
                          inputMode="numeric"
                          maxLength={6}
                          value={f.pincode}
                          onChange={setField('pincode')}
                        />
                        <textarea
                          rows={2}
                          placeholder="पूरा डिलीवरी पता"
                          value={f.address}
                          onChange={setField('address')}
                        />

                        <label className="qs-payment">
                          <input
                            type="radio"
                            checked={pay === 'COD'}
                            onChange={() => setPay('COD')}
                          />
                          Cash on Delivery
                        </label>

                        <label className="qs-payment">
                          <input
                            type="radio"
                            checked={pay === 'ONLINE'}
                            onChange={() => setPay('ONLINE')}
                          />
                          ऑनलाइन पेमेंट (UPI / कार्ड)
                        </label>

                        {err && <p className="qs-error">{err}</p>}

                        <button
                          className="qs-place-order"
                          disabled={busy || !count}
                          onClick={placeOrder}
                        >
                          {busy
                            ? 'कृपया इंतज़ार करें...'
                            : `ऑर्डर करें · ${inr(total)}`}
                        </button>
                      </>
                    )}

                    <small className="qs-safe">
                      🔒 आपका ऑर्डर सुरक्षित रूप से प्रोसेस होगा।
                    </small>
                  </div>
                )}
              </>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
