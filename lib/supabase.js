import { createClient } from '@supabase/supabase-js';
// हमारी ऑर्डर टेबल का नाम store_orders है (पुरानी orders टेबल से अलग)
export const db = () => {
  const c = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const from = c.from.bind(c);
  c.from = (t) => from(t === 'orders' ? 'store_orders' : t);
  return c;
};
export const FREE_ABOVE = 499, SHIPPING = 30;
// Delhi (110xxx) and Uttar Pradesh (201xxx-285xxx)
export const inArea = (pin) => { const p = +String(pin).slice(0, 3); return p === 110 || (p >= 201 && p <= 285); };
