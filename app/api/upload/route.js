import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
export async function POST(req) {
  if (!process.env.ADMIN_PASSWORD || req.headers.get('x-admin-key') !== process.env.ADMIN_PASSWORD)
    return NextResponse.json({ error: 'गलत पासवर्ड' }, { status: 401 });
  const form = await req.formData();
  const file = form.get('file'), id = Number(form.get('id'));
  if (!file || !id) return NextResponse.json({ error: 'फ़ोटो या प्रोडक्ट नहीं मिला' }, { status: 400 });
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 4000000)
    return NextResponse.json({ error: 'सिर्फ़ JPG/PNG/WebP, 4 MB तक' }, { status: 400 });
  const path = `${id}-${Date.now()}.${file.type.split('/')[1]}`;
  const supa = db();
  const up = await supa.storage.from('product-images').upload(path, Buffer.from(await file.arrayBuffer()), { contentType: file.type });
  if (up.error) return NextResponse.json({ error: up.error.message }, { status: 500 });
  const { data } = supa.storage.from('product-images').getPublicUrl(path);
  const u = await supa.from('products').update({ image_url: data.publicUrl }).eq('id', id);
  if (u.error) return NextResponse.json({ error: u.error.message }, { status: 500 });
  return NextResponse.json({ url: data.publicUrl });
}
