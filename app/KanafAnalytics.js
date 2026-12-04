'use client';

import { useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/next';
import { trackVisit } from '../lib/track';

// מכשירים של צוות כנף לא נספרים בסטטיסטיקה.
// פותחים פעם אחת kanafly.com/?me=1 בכל מכשיר (ובכל דפדפן). ?me=0 מחזיר לספירה.
function isMe() {
  try {
    const q = new URLSearchParams(location.search).get('me');
    if (q === '1') localStorage.setItem('kanaf:me', '1');
    if (q === '0') localStorage.removeItem('kanaf:me');
    return localStorage.getItem('kanaf:me') === '1';
  } catch { return false; }
}

export default function KanafAnalytics() {
  // אישור קצר על המסך, כדי לדעת שזה עבד (רק בעברית: זה מסך לצוות)
  const [note, setNote] = useState('');
  useEffect(() => { trackVisit(); }, []);
  useEffect(() => {
    const q = new URLSearchParams(location.search).get('me');
    if (q !== '1' && q !== '0') return;
    isMe();
    setNote(q === '1' ? '✓ המכשיר הזה לא ייספר בסטטיסטיקה' : '✓ המכשיר הזה נספר שוב בסטטיסטיקה');
    const id = setTimeout(() => setNote(''), 5000);
    return () => clearTimeout(id);
  }, []);
  return (
    <>
      <Analytics beforeSend={(event) => (isMe() ? null : event)} />
      {note && <div role="status" dir="rtl" style={{ position: 'fixed', top: 12, insetInline: 12, zIndex: 100, background: '#0E2340', color: '#fff', padding: '12px 14px', borderRadius: 14, fontWeight: 700, textAlign: 'center', boxShadow: '0 8px 24px rgba(0,0,0,.25)' }}>{note}</div>}
    </>
  );
}
