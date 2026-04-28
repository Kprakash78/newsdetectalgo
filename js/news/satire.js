// ============================================================
// satire.js — Step 0.5: Satire & Parody Detection
// ============================================================

/**
 * Comprehensive database of known satire / parody news domains.
 * Includes international and Indian sources.
 */
const SATIRE_DOMAINS = new Set([
  // ── US / International ────────────────────────────────────
  'theonion.com',
  'babylonbee.com',
  'clickhole.com',
  'reductress.com',
  'thehardtimes.net',
  'duffelblog.com',
  'sportspickle.com',
  'mcsweeneys.net',
  'thebeaverton.com',          // Canada
  'waterfordwhispersnews.com', // Ireland
  'betootaadvocate.com',       // Australia
  'thechaser.com.au',          // Australia
  'thedailymash.co.uk',        // UK
  'newsthump.com',             // UK
  'privateeye.co.uk',          // UK

  // ── Indian ────────────────────────────────────────────────
  'thefauxy.com',
  'fakingnews.firstpost.com',
  'fakingnews.com',
  'unrealtimes.com',
  'theunrealtimes.com',
  'newsthatmattersnot.com',

  // ── Middle East / Latin America ───────────────────────────
  'alhudood.net',              // Jordan / Arabic
  'elchiguirebipolar.net',     // Venezuela

  // ── Other well-known parody / satire ──────────────────────
  'borowitz.com',
  'thespoof.com',
  'satirewire.com',
  'thelapine.ca',
  'cap-news.com',
  'humortimes.com',
]);

/**
 * Normalise a URL to its bare domain for matching.
 * "https://www.theonion.com/article/xyz" → "theonion.com"
 */
function extractDomain(url) {
  try {
    let cleaned = url.trim();
    if (!/^https?:\/\//i.test(cleaned)) {
      cleaned = 'https://' + cleaned;
    }
    const hostname = new URL(cleaned).hostname.toLowerCase();
    // Strip leading 'www.'
    return hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * Check whether the given URL belongs to a known satire site.
 *
 * @param {string} url — The URL to check (can be full URL or just domain).
 * @returns {{ isSatire: boolean, domain: string, message: string }}
 */
export function checkSatire(url) {
  if (!url || typeof url !== 'string' || url.trim() === '') {
    return { isSatire: false, domain: '', message: '' };
  }

  const domain = extractDomain(url);

  if (!domain) {
    return { isSatire: false, domain: '', message: '' };
  }

  // Direct match
  if (SATIRE_DOMAINS.has(domain)) {
    return {
      isSatire: true,
      domain,
      message: `⚠️ SATIRE — "${domain}" is a known satire/parody website. This is intentional humour, not real news.`,
    };
  }

  // Check if it's a subdomain of a known satire site
  for (const satireDomain of SATIRE_DOMAINS) {
    if (domain.endsWith('.' + satireDomain)) {
      return {
        isSatire: true,
        domain,
        message: `⚠️ SATIRE — "${domain}" is a subdomain of the known satire site "${satireDomain}". This is intentional humour, not real news.`,
      };
    }
  }

  return { isSatire: false, domain, message: '' };
}

/**
 * Return the full list of satire domains (for UI display if needed).
 */
export function getSatireDomainList() {
  return [...SATIRE_DOMAINS].sort();
}
