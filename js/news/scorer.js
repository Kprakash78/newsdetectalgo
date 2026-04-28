// ============================================================
// scorer.js — Confidence Scoring Engine
// ============================================================

/**
 * Verdict constants.
 */
export const VERDICT = {
  VERIFIED: 'VERIFIED',
  FALSE: 'FALSE',
  UNVERIFIED: 'UNVERIFIED',
  SATIRE: 'SATIRE',
};

/**
 * Score a verification result based on which step confirmed or denied it.
 *
 * @param {object} params
 * @param {boolean} params.isSatire
 * @param {boolean} params.govConfirmed       — Step 1 found a gov source.
 * @param {number}  params.govSourceCount
 * @param {boolean} params.mediaConfirmed     — Step 2 found 2+ trusted media.
 * @param {number}  params.mediaSourceCount
 * @param {boolean} params.mediaContradicted  — Step 2 found active debunking.
 * @param {boolean} params.socialConfirmed    — Step 3 found a verified account.
 * @param {number}  params.socialSourceCount
 * @param {Array}   params.factCheckResults   — Fact Check API results.
 * @returns {{ verdict, confidence, confirmedAt, explanation }}
 */
export function calculateScore({
  isSatire = false,
  govConfirmed = false,
  govSourceCount = 0,
  mediaConfirmed = false,
  mediaSourceCount = 0,
  mediaContradicted = false,
  debunkSources = [],
  socialConfirmed = false,
  socialSourceCount = 0,
  factCheckResults = [],
}) {
  // ── Satire override ───────────────────────────────────────
  if (isSatire) {
    return {
      verdict: VERDICT.SATIRE,
      confidence: 0,
      confirmedAt: 'N/A',
      explanation:
        'This claim originates from a known satire or parody website. ' +
        'It is intentional humour and should not be treated as real news. ' +
        'Do not share it as factual information.',
    };
  }

  // ── Step 2 contradiction — immediate FALSE ────────────────
  if (mediaContradicted && debunkSources.length > 0) {
    return {
      verdict: VERDICT.FALSE,
      confidence: 0,
      confirmedAt: 'Step 2 — Contradiction detected',
      explanation:
        `This claim has been actively debunked or contradicted by ${debunkSources.length} trusted source(s). ` +
        `Keywords such as "${debunkSources[0]?.matchedKeywords?.[0] || 'false'}" were found in coverage from reputable outlets. ` +
        'This claim should not be shared.',
    };
  }

  // ── Fact-check API found a rating ─────────────────────────
  const negativeRatings = ['false', 'pants on fire', 'misleading', 'mostly false', 'fake'];
  const factCheckNegative = factCheckResults.some((fc) =>
    negativeRatings.some((r) => fc.rating.toLowerCase().includes(r))
  );

  if (factCheckNegative) {
    const fc = factCheckResults.find((f) =>
      negativeRatings.some((r) => f.rating.toLowerCase().includes(r))
    );
    return {
      verdict: VERDICT.FALSE,
      confidence: 0,
      confirmedAt: 'Step 2 — Fact Check Database',
      explanation:
        `A professional fact-checking organization (${fc?.publisher || 'unknown'}) has rated this claim as "${fc?.rating || 'False'}". ` +
        'This claim has been formally reviewed and found to be inaccurate. ' +
        'Do not share it as factual information.',
    };
  }

  // ── Step 1 — Government source confirmed ──────────────────
  if (govConfirmed && govSourceCount > 0) {
    const confidence = Math.min(100, 85 + govSourceCount * 3);
    return {
      verdict: VERDICT.VERIFIED,
      confidence,
      confirmedAt: 'Step 1 — Government / Official Source',
      explanation:
        `This claim was found on ${govSourceCount} official government or international body website(s). ` +
        'Official sources are considered the most reliable primary sources. ' +
        `Confidence: ${confidence}%.`,
    };
  }

  // ── Step 2 — Trusted media confirmed ──────────────────────
  if (mediaConfirmed && mediaSourceCount >= 2) {
    const confidence = Math.min(84, 65 + mediaSourceCount * 3);
    return {
      verdict: VERDICT.VERIFIED,
      confidence,
      confirmedAt: 'Step 2 — Trusted Media',
      explanation:
        `This claim was reported by ${mediaSourceCount} editorially independent, trusted news outlet(s). ` +
        'Cross-confirmation by multiple reputable sources increases reliability. ' +
        `Confidence: ${confidence}%.`,
    };
  }

  // ── Fact-check API found a positive rating ────────────────
  const positiveRatings = ['true', 'mostly true', 'correct', 'accurate'];
  const factCheckPositive = factCheckResults.some((fc) =>
    positiveRatings.some((r) => fc.rating.toLowerCase().includes(r))
  );

  if (factCheckPositive) {
    const fc = factCheckResults.find((f) =>
      positiveRatings.some((r) => f.rating.toLowerCase().includes(r))
    );
    return {
      verdict: VERDICT.VERIFIED,
      confidence: 75,
      confirmedAt: 'Step 2 — Fact Check Database',
      explanation:
        `A professional fact-checking organization (${fc?.publisher || 'unknown'}) has rated this claim as "${fc?.rating || 'True'}". ` +
        'The claim has been formally reviewed and confirmed. ' +
        'Confidence: 75%.',
    };
  }

  // ── Step 3 — Social media confirmed ───────────────────────
  if (socialConfirmed && socialSourceCount > 0) {
    const confidence = Math.min(64, 45 + socialSourceCount * 5);
    return {
      verdict: VERDICT.VERIFIED,
      confidence,
      confirmedAt: 'Step 3 — Verified Social Media',
      explanation:
        `This claim was found mentioned in context of official or verified accounts on social platforms. ` +
        'Social media verification provides moderate confidence — the claim appears to have official backing. ' +
        `Confidence: ${confidence}%.`,
    };
  }

  // ── Nothing found anywhere — UNVERIFIED ───────────────────
  const confidence = Math.floor(Math.random() * 15) + 5; // 5–19%
  return {
    verdict: VERDICT.UNVERIFIED,
    confidence,
    confirmedAt: 'None',
    explanation:
      'This claim could not be confirmed by any government source, trusted media outlet, fact-checking database, or verified social media account. ' +
      'The absence of coverage does not necessarily mean the claim is false, but it cannot be verified at this time. ' +
      'Exercise caution before sharing.',
  };
}
