// הבדיקות רצות גם בבנייה ב-Vercel, שם מוגדרים מפתחות אמיתיים.
// מנקים אותם כדי שהבדיקות לא יפנו ל-Upstash או ל-Flightradar24 האמיתיים.
for (const k of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'KV_URL', 'REDIS_URL', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'FR24_API_TOKEN', 'FR24_DAILY_CAP', 'ADSB_API_KEY']) delete process.env[k];
