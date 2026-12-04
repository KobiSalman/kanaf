/** @type {import('next').NextConfig} */
const nextConfig = {
  // הגופנים של תמונת השיתוף נקראים מהדיסק, וצריכים להיכלל בפונקציה ב-Vercel
  experimental: { outputFileTracingIncludes: { '/api/og': ['./app/api/og/*.woff'] } },
  // הכתובת הישנה מפנה לדומיין, כדי שגוגל יראה אתר אחד. כתובות של גרסאות תצוגה (preview) לא מושפעות
  // ה-Service Worker של מצב בלי אינטרנט: תמיד הגרסה האחרונה
  async headers() {
    return [{ source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }, { key: 'Service-Worker-Allowed', value: '/' }] }];
  },
  // kanaf-seven.vercel.app עובד גם בלי הפניה: רשתות עם "גלישה בטוחה" חוסמות דומיין חדש כמו kanafly.com.
  // התגיות הקנוניות ממשיכות להצביע על kanafly.com, כך שבגוגל לא משתנה כלום.
};
export default nextConfig;
