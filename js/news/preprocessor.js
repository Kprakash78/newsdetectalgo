// ============================================================
// preprocessor.js — Step 0: Claim Pre-processing
// ============================================================

const CLICKBAIT_PATTERNS = [
  /\b(BREAKING|SHOCK(?:ING)?|VIRAL|URGENT|EXCLUSIVE|BOMBSHELL|EXPLOSIVE)\b:?\s*/gi,
  /\b(YOU WON'?T BELIEVE|EXPOSED|LEAKED|MUST SEE|MUST READ|WATCH NOW)\b:?\s*/gi,
  /\b(JUST IN|ALERT|DEVELOPING|CONFIRMED|REVEALED|UNBELIEVABLE)\b:?\s*/gi,
  /\b(OMG|WOW|INSANE|CRAZY|MASSIVE|HUGE NEWS)\b:?\s*/gi,
  /[‼️⚡🔥🚨💥🚀😱]+/g,
  /!{2,}/g,       // multiple exclamation marks
  /\?{2,}/g,      // multiple question marks
  /\.{3,}/g,      // excessive ellipsis
];

// Common sensational adjective prefixes
const SENSATIONAL_PHRASES = [
  /\b(mind[- ]?blowing|jaw[- ]?dropping|earth[- ]?shattering|game[- ]?changing)\b/gi,
  /\b(never[- ]?before[- ]?seen|once[- ]?in[- ]?a[- ]?lifetime|unprecedented)\b/gi,
  /\b(terrifying|horrifying|devastating) truth about\b/gi,
  /\bwhat they don'?t want you to know\b/gi,
  /\bthe truth about\b/gi,
  /\bwhat really happened\b/gi,
  /\bshare before (it'?s|this is) deleted\b/gi,
  /\bgoing viral\b/gi,
];

/**
 * Strip clickbait / sensational language from a claim.
 * Returns the cleaned text.
 */
export function stripClickbait(text) {
  let cleaned = text;

  for (const pattern of CLICKBAIT_PATTERNS) {
    cleaned = cleaned.replace(pattern, '');
  }
  for (const pattern of SENSATIONAL_PHRASES) {
    cleaned = cleaned.replace(pattern, '');
  }

  // Collapse extra whitespace
  cleaned = cleaned.replace(/\s{2,}/g, ' ').trim();

  // Remove leading punctuation leftovers
  cleaned = cleaned.replace(/^[:\-–—,;\s]+/, '').trim();

  return cleaned;
}

/**
 * Extract the core factual assertion from the claim.
 * Simplifies by removing attributions, hedges, and filler.
 */
export function extractCoreAssertion(text) {
  let core = text;

  // Remove "According to sources..." style prefixes
  core = core.replace(/^(according to\s+[\w\s]+,?\s*)/i, '');
  core = core.replace(/^(sources say\s*(that)?\s*)/i, '');
  core = core.replace(/^(reports (say|suggest|indicate|claim)\s*(that)?\s*)/i, '');
  core = core.replace(/^(it (is|has been) (reported|claimed|alleged|rumou?red)\s*(that)?\s*)/i, '');
  core = core.replace(/^(some people (say|claim|believe)\s*(that)?\s*)/i, '');

  // Capitalize first letter
  if (core.length > 0) {
    core = core.charAt(0).toUpperCase() + core.slice(1);
  }

  return core.trim();
}

/**
 * Date extraction patterns — matches various date formats.
 */
const DATE_PATTERNS = [
  // "January 15, 2023" or "Jan 15, 2023"
  /\b(\d{1,2})\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{4})\b/gi,
  /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2}),?\s+(\d{4})\b/gi,
  // "15/01/2023" or "2023-01-15"
  /\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\b/g,
  /\b(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/g,
  // "15th January 2023"
  /\b(\d{1,2})(?:st|nd|rd|th)\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{4})\b/gi,
];

const MONTH_MAP = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

/**
 * Extract all recognisable dates from text.
 * Returns an array of Date objects.
 */
export function extractDates(text) {
  const dates = [];

  // Pattern: "Month DD, YYYY" or "DD Month YYYY"
  const monthNameRegex = /\b(?:(\d{1,2})(?:st|nd|rd|th)?\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{4})|(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2}),?\s+(\d{4}))\b/gi;

  let match;
  while ((match = monthNameRegex.exec(text)) !== null) {
    let day, monthStr, year;
    if (match[1]) {
      // DD Month YYYY
      day = parseInt(match[1]);
      monthStr = match[2].toLowerCase();
      year = parseInt(match[3]);
    } else {
      // Month DD, YYYY
      monthStr = match[4].toLowerCase();
      day = parseInt(match[5]);
      year = parseInt(match[6]);
    }
    const monthIndex = MONTH_MAP[monthStr];
    if (monthIndex !== undefined && day >= 1 && day <= 31 && year >= 1900) {
      dates.push(new Date(year, monthIndex, day));
    }
  }

  // Pattern: DD/MM/YYYY or DD-MM-YYYY
  const numericRegex = /\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\b/g;
  while ((match = numericRegex.exec(text)) !== null) {
    const a = parseInt(match[1]);
    const b = parseInt(match[2]);
    const year = parseInt(match[3]);
    // Assume DD/MM/YYYY (common in India)
    if (b >= 1 && b <= 12 && a >= 1 && a <= 31 && year >= 1900) {
      dates.push(new Date(year, b - 1, a));
    }
  }

  // Pattern: YYYY-MM-DD (ISO)
  const isoRegex = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
  while ((match = isoRegex.exec(text)) !== null) {
    const year = parseInt(match[1]);
    const month = parseInt(match[2]);
    const day = parseInt(match[3]);
    if (year >= 1900 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      dates.push(new Date(year, month - 1, day));
    }
  }

  return dates;
}

/**
 * Check if any extracted date is older than the recirculation threshold.
 * Returns { isRecirculated: boolean, originalDate: Date | null, ageMonths: number }
 */
export function checkRecirculation(dates, thresholdMonths = 6) {
  if (!dates || dates.length === 0) {
    return { isRecirculated: false, originalDate: null, ageMonths: 0 };
  }

  const now = new Date();

  for (const date of dates) {
    const diffMs = now - date;
    const ageMonths = diffMs / (1000 * 60 * 60 * 24 * 30.44); // average month

    if (ageMonths > thresholdMonths) {
      return {
        isRecirculated: true,
        originalDate: date,
        ageMonths: Math.round(ageMonths),
      };
    }
  }

  return { isRecirculated: false, originalDate: null, ageMonths: 0 };
}

/**
 * Full pre-processing pipeline.
 * Returns a structured result object.
 */
export function preprocess(rawClaim, thresholdMonths = 6) {
  const originalClaim = rawClaim.trim();
  const strippedClaim = stripClickbait(originalClaim);
  const coreAssertion = extractCoreAssertion(strippedClaim);
  const dates = extractDates(originalClaim);
  const recirculation = checkRecirculation(dates, thresholdMonths);

  const wasClickbait = strippedClaim.length < originalClaim.length * 0.9;

  return {
    originalClaim,
    cleanedClaim: strippedClaim,
    coreAssertion,
    extractedDates: dates,
    recirculation,
    wasClickbait,
    flags: [
      ...(wasClickbait ? ['Clickbait language detected and removed'] : []),
      ...(recirculation.isRecirculated
        ? [`Possible recirculated news — original date: ${recirculation.originalDate.toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })} (${recirculation.ageMonths} months ago)`]
        : []),
    ],
  };
}
