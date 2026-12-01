/** @type {import('next').NextConfig} */
const nextConfig = {
  // הגופנים של תמונת השיתוף נקראים מהדיסק, וצריכים להיכלל בפונקציה ב-Vercel
  experimental: { outputFileTracingIncludes: { '/api/og': ['./app/api/og/*.woff'] } },
  // הכתובת הישנה מפנה לדומיין, כדי שגוגל יראה אתר אחד. כתובות של גרסאות תצוגה (preview) לא מושפעות
  async redirects() {
    return [{ source: '/:path*', has: [{ type: 'host', value: 'kanaf-seven.vercel.app' }], destination: 'https://www.kanafly.com/:path*', permanent: true }];
  }
};
export default nextConfig;
