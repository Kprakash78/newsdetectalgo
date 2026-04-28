// ============================================================
// verifier.js — Steps 1–3: Verification Pipeline
// ============================================================

import {
  searchGoogle,
  searchFactCheck,
  detectContradictions,
  GOV_SITES,
  TRUSTED_MEDIA_SITES,
  SOCIAL_MEDIA_SITES,
} from './api.js';
import { calculateScore, VERDICT } from './scorer.js';

/**
 * Step 1: Government / Official Source Verification
 *
 * Searches the claim against official .gov and international body domains.
 *
 * @param {string} claim — The cleaned claim text.
 * @returns {Promise<{ found: boolean, sources: Array, sourceCount: number }>}
 */
export async function verifyGovernmentSources(claim) {
  const results = await searchGoogle(claim, GOV_SITES, 5);

  return {
    found: results.length > 0,
    sources: results,
    sourceCount: results.length,
  };
}

/**
 * Step 2: Trusted Media Verification + Contradiction Detection
 *
 * Searches across editorially independent news outlets.
 * Also checks the Fact Check Tools API and scans for debunking language.
 *
 * @param {string} claim — The cleaned claim text.
 * @returns {Promise<{
 *   found: boolean,
 *   sources: Array,
 *   sourceCount: number,
 *   contradicted: boolean,
 *   debunkSources: Array,
 *   factCheckResults: Array
 * }>}
 */
export async function verifyTrustedMedia(claim) {
  // Run media search and fact-check in parallel
  const [mediaResults, factCheckResults] = await Promise.all([
    searchGoogle(claim, TRUSTED_MEDIA_SITES, 8),
    searchFactCheck(claim),
  ]);

  // Check for contradiction / debunking language in media results
  const { isContradicted, debunkSources } = detectContradictions(mediaResults);

  return {
    found: mediaResults.length >= 2,
    sources: mediaResults,
    sourceCount: mediaResults.length,
    contradicted: isContradicted,
    debunkSources,
    factCheckResults,
  };
}

/**
 * Step 3: Verified Social Media Check
 *
 * Searches for claim mentions from verified / official accounts on X / Instagram.
 *
 * @param {string} claim — The cleaned claim text.
 * @returns {Promise<{ found: boolean, sources: Array, sourceCount: number }>}
 */
export async function verifySocialMedia(claim) {
  // Append terms to bias toward official / verified accounts
  const socialQuery = `${claim} official verified`;
  const results = await searchGoogle(socialQuery, SOCIAL_MEDIA_SITES, 5);

  return {
    found: results.length > 0,
    sources: results,
    sourceCount: results.length,
  };
}

/**
 * Run the full verification pipeline (Steps 1 → 2 → 3).
 *
 * This is a sequential pipeline — each step only runs if the previous
 * one didn't produce a conclusive result (matching the spec's "stop" logic).
 *
 * @param {string}   claim       — The cleaned claim text.
 * @param {boolean}  isSatire    — Whether the satire check already flagged this.
 * @param {Function} onStepStart — Callback(stepNumber) when a step begins.
 * @param {Function} onStepEnd   — Callback(stepNumber, result) when a step finishes.
 * @returns {Promise<object>} — Full scored result.
 */
export async function runPipeline(claim, isSatire, onStepStart, onStepEnd) {
  const pipelineResult = {
    isSatire,
    govConfirmed: false,
    govSourceCount: 0,
    govSources: [],
    mediaConfirmed: false,
    mediaSourceCount: 0,
    mediaSources: [],
    mediaContradicted: false,
    debunkSources: [],
    factCheckResults: [],
    socialConfirmed: false,
    socialSourceCount: 0,
    socialSources: [],
    allSources: [],
    stoppedAt: null,
  };

  // If satire was detected, skip all verification steps
  if (isSatire) {
    const score = calculateScore(pipelineResult);
    return { ...pipelineResult, ...score };
  }

  // ── Step 1: Government Sources ────────────────────────────
  onStepStart?.(1);
  const govResult = await verifyGovernmentSources(claim);
  pipelineResult.govConfirmed = govResult.found;
  pipelineResult.govSourceCount = govResult.sourceCount;
  pipelineResult.govSources = govResult.sources;
  pipelineResult.allSources.push(...govResult.sources);
  onStepEnd?.(1, govResult);

  // If gov source confirmed → stop (per spec)
  if (govResult.found) {
    pipelineResult.stoppedAt = 1;
    const score = calculateScore(pipelineResult);
    return { ...pipelineResult, ...score };
  }

  // ── Step 2: Trusted Media + Contradictions ────────────────
  onStepStart?.(2);
  const mediaResult = await verifyTrustedMedia(claim);
  pipelineResult.mediaConfirmed = mediaResult.found;
  pipelineResult.mediaSourceCount = mediaResult.sourceCount;
  pipelineResult.mediaSources = mediaResult.sources;
  pipelineResult.mediaContradicted = mediaResult.contradicted;
  pipelineResult.debunkSources = mediaResult.debunkSources;
  pipelineResult.factCheckResults = mediaResult.factCheckResults;
  pipelineResult.allSources.push(...mediaResult.sources);
  onStepEnd?.(2, mediaResult);

  // If contradicted → immediate FALSE (per spec)
  if (mediaResult.contradicted) {
    pipelineResult.stoppedAt = 2;
    const score = calculateScore(pipelineResult);
    return { ...pipelineResult, ...score };
  }

  // If 2+ media sources confirm → stop (per spec)
  if (mediaResult.found) {
    pipelineResult.stoppedAt = 2;
    const score = calculateScore(pipelineResult);
    return { ...pipelineResult, ...score };
  }

  // If fact-check API found something conclusive → stop
  if (mediaResult.factCheckResults.length > 0) {
    pipelineResult.stoppedAt = 2;
    const score = calculateScore(pipelineResult);
    return { ...pipelineResult, ...score };
  }

  // ── Step 3: Verified Social Media ─────────────────────────
  onStepStart?.(3);
  const socialResult = await verifySocialMedia(claim);
  pipelineResult.socialConfirmed = socialResult.found;
  pipelineResult.socialSourceCount = socialResult.sourceCount;
  pipelineResult.socialSources = socialResult.sources;
  pipelineResult.allSources.push(...socialResult.sources);
  onStepEnd?.(3, socialResult);

  pipelineResult.stoppedAt = 3;
  const score = calculateScore(pipelineResult);
  return { ...pipelineResult, ...score };
}
