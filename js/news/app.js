// ============================================================
// app.js — Main Controller & Pipeline Orchestration
// ============================================================

import CONFIG from './config.js';
import { preprocess } from './preprocessor.js';
import { checkSatire } from './satire.js';
import { runPipeline } from './verifier.js';
import {
  showPipeline,
  hidePipeline,
  hideResults,
  updateStepStatus,
  showStepResults,
  renderVerdict,
  setButtonLoading,
  showInputError,
  hideInputError,
  STEP_STATUS,
} from './ui.js';

// ── Initialisation ──────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('claim-form');
  const claimInput = document.getElementById('claim-input');
  const urlInput = document.getElementById('url-input');
  const imageInput = document.getElementById('image-input');
  const verifyBtn = document.getElementById('verify-btn');

  // Show demo mode indicator if needed
  if (CONFIG.isDemoMode) {
    const badge = document.getElementById('demo-badge');
    if (badge) badge.classList.remove('hidden');
  }

  // ── Form submit handler ─────────────────────────────────
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideInputError();

    const claim = claimInput.value.trim();
    const url = urlInput.value.trim();
    const imageUrl = imageInput.value.trim();

    // Validate
    if (!claim) {
      showInputError('Please enter a news claim to verify.');
      claimInput.focus();
      return;
    }

    if (claim.length < 10) {
      showInputError('Please enter a more detailed claim (at least 10 characters).');
      claimInput.focus();
      return;
    }

    // ── Start pipeline ──────────────────────────────────────
    setButtonLoading(true);
    hideResults();
    showPipeline();

    try {
      // ── Step 0: Pre-processing ────────────────────────────
      updateStepStatus('0', STEP_STATUS.SCANNING);
      await sleep(600); // Brief pause so user sees the scanning state

      const preprocessResult = preprocess(claim, CONFIG.RECIRCULATION_THRESHOLD_MONTHS);

      let step0Detail = `Core assertion: "${preprocessResult.coreAssertion}"`;
      if (preprocessResult.wasClickbait) {
        step0Detail += ' | Clickbait language stripped';
      }
      if (preprocessResult.recirculation.isRecirculated) {
        step0Detail += ` | ⚠️ Recirculated (${preprocessResult.recirculation.ageMonths} months old)`;
      }

      updateStepStatus('0', STEP_STATUS.DONE, step0Detail);
      showStepResults('0', [], preprocessResult.wasClickbait
        ? `<p class="step-note">Removed sensational language. Clean claim: "<em>${escapeHtml(preprocessResult.cleanedClaim)}</em>"</p>`
        : `<p class="step-note">Claim is clean — no clickbait detected.</p>`
      );

      // ── Step 0.5: Satire Detection ────────────────────────
      updateStepStatus('0.5', STEP_STATUS.SCANNING);
      await sleep(500);

      const satireResult = checkSatire(url);

      if (satireResult.isSatire) {
        updateStepStatus('0.5', STEP_STATUS.ERROR, satireResult.message);
        showStepResults('0.5', [], `<p class="step-warning">${escapeHtml(satireResult.message)}</p>`);

        // Skip remaining steps
        ['1', '2', '3'].forEach((s) => updateStepStatus(s, STEP_STATUS.SKIPPED, 'Skipped — satire detected'));

        // Score and render
        const result = {
          isSatire: true,
          verdict: 'SATIRE',
          confidence: 0,
          confirmedAt: 'N/A',
          explanation: satireResult.message,
          allSources: [],
          debunkSources: [],
          factCheckResults: [],
        };
        const { calculateScore } = await import('./scorer.js');
        const scored = calculateScore(result);
        renderVerdict({ ...result, ...scored }, preprocessResult, imageUrl, CONFIG.isDemoMode);
        setButtonLoading(false);
        return;
      }

      updateStepStatus('0.5', STEP_STATUS.DONE, 'No satire source detected');
      showStepResults('0.5', [], '<p class="step-note">Source URL does not match any known satire/parody website.</p>');

      // ── Steps 1–3: Verification Pipeline ──────────────────
      const result = await runPipeline(
        preprocessResult.coreAssertion,
        false, // not satire
        // onStepStart
        (stepNum) => {
          updateStepStatus(String(stepNum), STEP_STATUS.SCANNING);
        },
        // onStepEnd
        (stepNum, stepResult) => {
          const found = stepResult.found;
          const status = found || stepResult.contradicted ? STEP_STATUS.DONE : STEP_STATUS.DONE;

          let detail = '';
          if (stepNum === 1) {
            detail = found
              ? `Found ${stepResult.sourceCount} government source(s)`
              : 'No government sources found';
          } else if (stepNum === 2) {
            if (stepResult.contradicted) {
              detail = `⚠️ Contradicted by ${stepResult.debunkSources.length} source(s)`;
            } else if (found) {
              detail = `Confirmed by ${stepResult.sourceCount} media source(s)`;
            } else {
              detail = 'No trusted media coverage found';
            }
          } else if (stepNum === 3) {
            detail = found
              ? `Found ${stepResult.sourceCount} social media reference(s)`
              : 'No verified social media confirmation';
          }

          updateStepStatus(String(stepNum), status, detail);
          showStepResults(String(stepNum), stepResult.sources || []);
        }
      );

      // Mark any steps that were skipped (pipeline stopped early)
      if (result.stoppedAt !== null && result.stoppedAt < 3) {
        for (let s = result.stoppedAt + 1; s <= 3; s++) {
          const currentEl = document.querySelector(`[data-step="${s}"]`);
          if (currentEl && !currentEl.classList.contains('step--done')) {
            updateStepStatus(String(s), STEP_STATUS.SKIPPED, 'Skipped — verdict reached');
          }
        }
      }

      // ── Render final verdict ──────────────────────────────
      renderVerdict(result, preprocessResult, imageUrl, CONFIG.isDemoMode);

    } catch (err) {
      console.error('Pipeline error:', err);
      showInputError('An error occurred during verification. Please try again.');
    } finally {
      setButtonLoading(false);
    }
  });
});

// ── Helpers ─────────────────────────────────────────────────

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
