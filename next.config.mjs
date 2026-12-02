/** @type {import('next').NextConfig} */
const nextConfig = {
  // הגופנים של תמונת השיתוף נקראים מהדיסק, וצריכים להיכלל בפונקציה ב-Vercel
  experimental: { outputFileTracingIncludes: { '/api/og': ['./app/api/og/*.woff'] } },
  // ההפניה מהכתובת הישנה ל-kanafly.com הוסרה זמנית (2.12.2026): באייפון הדומיין החדש לא נפתח
  // (כנראה בגלל שרשרת התעודה של Let's Encrypt ש-Vercel מנפיק), בזמן ש-kanaf-seven.vercel.app עובד.
};
export default nextConfig;
