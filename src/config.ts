/**
 * منبع‌های عمومی کاتالوگ آپاراتچی.
 * GitHub Raw اولویت دارد تا تغییرات جدید کاتالوگ و جزئیات بدون تأخیر cache
 * به اپ برسند. jsDelivr فقط مسیر پشتیبان برای اختلال یا کندی GitHub Raw است.
 */
// Only an HTTPS public, read-only client catalog endpoint belongs in this app.
// This setting is public, never a GitHub access token.
const configuredBase = (process.env.EXPO_PUBLIC_CATALOG_BASE_URL || '').trim();
const publicBase = /^https:\/\//i.test(configuredBase)
  ? configuredBase.replace(/\/+$/, '') + '/'
  : 'https://miladmahmoudinia-prog.github.io/Aparatchi-Content/';

export const CONTENT_REPOSITORY_BASES = [
  publicBase,
  'https://raw.githubusercontent.com/miladmahmoudinia-prog/Aparatchi-Content/main/',
  'https://cdn.jsdelivr.net/gh/miladmahmoudinia-prog/Aparatchi-Content@main/',
] as const;

/**
 * آدرس سبک GitHub API برای دریافت SHA آخرین کامیت شاخهٔ main (۴۰ بایت، بدون کش).
 * وقتی GitHub Raw روی اینترنت ایران کند یا مختل باشد، اپ با همین SHA فایل‌ها را
 * از مسیر تغییرناپذیر jsDelivr (@<SHA>) بدون هیچ تأخیر کش دریافت می‌کند.
 */
export const CONTENT_REPOSITORY_HEAD_SHA_URL =
  'https://api.github.com/repos/miladmahmoudinia-prog/Aparatchi-Content/commits/main';

export const CONTENT_REPOSITORY_CDN_SHA_BASE_TEMPLATE =
  'https://cdn.jsdelivr.net/gh/miladmahmoudinia-prog/Aparatchi-Content@{sha}/';

/**
 * فهرست سبک آپاراتچی برای صفحهٔ اصلی، جستجو و دسته‌بندی‌ها.
 * این فایل عمداً بدون لینک‌های دانلود کامل ساخته می‌شود تا
 * افزایش آرشیو باعث هنگ‌کردن رابط کاربری نشود.
 */
export const REMOTE_CONTENT_INDEX_URL =
  `${CONTENT_REPOSITORY_BASES[0]}catalog-index.json`;

/**
 * نمای کم‌حجم صفحهٔ اصلی برای اولین اجرای بدون cache. این فایل شامل
 * summary واقعی ردیف‌های Home و IMDb است و بعداً با index کامل جایگزین می‌شود.
 */
export const REMOTE_CONTENT_BOOTSTRAP_URL =
  `${CONTENT_REPOSITORY_BASES[0]}catalog-bootstrap.json`;

/**
 * تغییرات تجمعی کاتالوگ نسبت به snapshot داخل APK. این فایل همهٔ شناسه‌ها را
 * برای ترتیب دقیق دارد، اما فقط عنوان‌های تازه/تغییرکرده را دوباره حمل می‌کند.
 */
export const REMOTE_CONTENT_LIVE_URL =
  `${CONTENT_REPOSITORY_BASES[0]}catalog-live-v2.json`;

/**
 * نسخهٔ کامل قدیمی فقط برای سازگاری با اولین اجرای مهاجرت نگه داشته شده است.
 * برنامه در حالت عادی آن را دانلود نمی‌کند.
 */
export const REMOTE_CONTENT_URL =
  `${CONTENT_REPOSITORY_BASES[0]}catalog.json`;

/** پایهٔ فایل‌های جزئیات هر فیلم/سریال؛ فقط هنگام بازکردن همان عنوان خوانده می‌شود. */
export const REMOTE_CONTENT_DETAIL_BASE_URL =
  CONTENT_REPOSITORY_BASES[0];

/** فایل بسیار کوچک اعلام نسخهٔ فهرست. */
export const REMOTE_CONTENT_MANIFEST_URL =
  `${CONTENT_REPOSITORY_BASES[0]}catalog-manifest.json`;
