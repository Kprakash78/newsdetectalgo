// ============================================================
// api.js — Google API Wrappers + Demo-Mode Fallback
// ============================================================

import CONFIG from './config.js';

// ── Site restriction lists ──────────────────────────────────

export const GOV_SITES = [
  'pib.gov.in',
  'india.gov.in',
  'mygov.in',
  'who.int',
  'cdc.gov',
  'un.org',
  'nih.gov',
  'europa.eu',
  'gov.uk',
];

export const TRUSTED_MEDIA_SITES = [
  'bbc.com', 'bbc.co.uk',
  'reuters.com',
  'apnews.com',
  'thehindu.com',
  'ndtv.com',
  'hindustantimes.com',
  'thewire.in',
  'aljazeera.com',
  'scroll.in',
  'indianexpress.com',
  'theguardian.com',
];

export const SOCIAL_MEDIA_SITES = [
  'twitter.com',
  'x.com',
  'instagram.com',
];

// ── Google Custom Search ────────────────────────────────────

/**
 * Search Google Custom Search API restricted to a set of sites.
 *
 * @param {string}   query   — The search query (the cleaned claim).
 * @param {string[]} sites   — Domains to restrict to.
 * @param {number}   [num=5] — Number of results (max 10).
 * @returns {Promise<Array<{title, link, snippet, source}>>}
 */
export async function searchGoogle(query, sites, num = 5) {
  if (CONFIG.isDemoMode) {
    return demoSearch(query, sites);
  }

  // Build siteSearch parameter: "pib.gov.in OR india.gov.in OR ..."
  const siteRestrict = sites.join(' OR ');

  const params = new URLSearchParams({
    key: CONFIG.GOOGLE_API_KEY,
    cx: CONFIG.GOOGLE_CSE_ID,
    q: query,
    siteSearch: siteRestrict,
    siteSearchFilter: 'i', // include
    num: Math.min(num, 10),
  });

  try {
    const res = await fetch(`${CONFIG.GOOGLE_SEARCH_URL}?${params}`);
    if (!res.ok) {
      console.warn(`Google Search API returned ${res.status}`);
      return [];
    }

    const data = await res.json();

    if (!data.items || data.items.length === 0) return [];

    return data.items.map((item) => ({
      title: item.title,
      link: item.link,
      snippet: item.snippet || '',
      source: extractSourceName(item.link),
    }));
  } catch (err) {
    console.error('Google Search API error:', err);
    return [];
  }
}

// ── Google Fact Check Tools API ─────────────────────────────

/**
 * Query the Google Fact Check Tools API for existing fact-checks.
 *
 * @param {string} claim — The claim to search for.
 * @returns {Promise<Array<{claimText, claimant, rating, publisher, url}>>}
 */
export async function searchFactCheck(claim) {
  if (CONFIG.isDemoMode) {
    return demoFactCheck(claim);
  }

  const params = new URLSearchParams({
    key: CONFIG.GOOGLE_API_KEY,
    query: claim,
    languageCode: 'en',
  });

  try {
    const res = await fetch(`${CONFIG.GOOGLE_FACTCHECK_URL}?${params}`);
    if (!res.ok) {
      console.warn(`Fact Check API returned ${res.status}`);
      return [];
    }

    const data = await res.json();

    if (!data.claims || data.claims.length === 0) return [];

    return data.claims.slice(0, 5).map((c) => {
      const review = c.claimReview?.[0] || {};
      return {
        claimText: c.text || '',
        claimant: c.claimant || 'Unknown',
        rating: review.textualRating || 'Unrated',
        publisher: review.publisher?.name || 'Unknown',
        url: review.url || '',
      };
    });
  } catch (err) {
    console.error('Fact Check API error:', err);
    return [];
  }
}

// ── Contradiction / Debunk detection ────────────────────────

const DEBUNK_KEYWORDS = [
  'false', 'fake', 'hoax', 'debunked', 'misleading',
  'misinformation', 'disinformation', 'fabricated',
  'no evidence', 'not true', 'unfounded', 'baseless',
  'fact check', 'fact-check', 'rumour', 'rumor', 'scam',
  'manipulated', 'doctored', 'out of context',
];

/**
 * Check if any search result snippets contain debunking language.
 *
 * @param {Array<{snippet: string}>} results — Search results.
 * @returns {{ isContradicted: boolean, debunkSources: Array }}
 */
export function detectContradictions(results) {
  const debunkSources = [];

  for (const result of results) {
    const text = (result.snippet + ' ' + result.title).toLowerCase();
    const matched = DEBUNK_KEYWORDS.filter((kw) => text.includes(kw));

    if (matched.length >= 1) {
      debunkSources.push({
        ...result,
        matchedKeywords: matched,
      });
    }
  }

  return {
    isContradicted: debunkSources.length > 0,
    debunkSources,
  };
}

// ── Helper ──────────────────────────────────────────────────

function extractSourceName(url) {
  try {
    const hostname = new URL(url).hostname.replace(/^www\./, '');
    return hostname;
  } catch {
    return url;
  }
}

// ── Demo-mode fallbacks ─────────────────────────────────────

function randomDelay() {
  const ms =
    CONFIG.DEMO_DELAY_MIN +
    Math.random() * (CONFIG.DEMO_DELAY_MAX - CONFIG.DEMO_DELAY_MIN);
  return new Promise((r) => setTimeout(r, ms));
}

async function demoSearch(query, sites) {
  await randomDelay();
  // Return empty to let the pipeline flow through all steps in demo mode.
  // This ensures every step animates but no fake positives are injected.
  return [];
}

async function demoFactCheck(claim) {
  await randomDelay();
  return [];
}
