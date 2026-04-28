// ============================================================
// ui.js — DOM Updates, Pipeline Animation, Verdict Rendering
// ============================================================

import { VERDICT } from './scorer.js';

// ── Selectors ───────────────────────────────────────────────

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// ── Step status enum ────────────────────────────────────────

export const STEP_STATUS = {
  IDLE: 'idle',
  SCANNING: 'scanning',
  DONE: 'done',
  ERROR: 'error',
  SKIPPED: 'skipped',
};

// ── Pipeline Step UI ────────────────────────────────────────

/**
 * Update a pipeline step's visual state.
 *
 * @param {number|string} step   — Step identifier (0, 0.5, 1, 2, 3).
 * @param {string}        status — One of STEP_STATUS values.
 * @param {string}        [detail] — Optional detail text to show.
 */
export function updateStepStatus(step, status, detail = '') {
  const stepEl = $(`[data-step="${step}"]`);
  if (!stepEl) return;

  const indicator = stepEl.querySelector('.step-indicator');
  const detailEl = stepEl.querySelector('.step-detail');
  const statusLabel = stepEl.querySelector('.step-status-label');

  // Remove all status classes, add the new one
  stepEl.classList.remove('step--idle', 'step--scanning', 'step--done', 'step--error', 'step--skipped');
  stepEl.classList.add(`step--${status}`);

  // Update indicator icon
  if (indicator) {
    switch (status) {
      case STEP_STATUS.IDLE:
        indicator.innerHTML = `<span class="step-number">${step}</span>`;
        break;
      case STEP_STATUS.SCANNING:
        indicator.innerHTML = '<span class="spinner"></span>';
        break;
      case STEP_STATUS.DONE:
        indicator.innerHTML = '<span class="step-check">✓</span>';
        break;
      case STEP_STATUS.ERROR:
        indicator.innerHTML = '<span class="step-cross">✗</span>';
        break;
      case STEP_STATUS.SKIPPED:
        indicator.innerHTML = '<span class="step-skip">–</span>';
        break;
    }
  }

  // Status label
  if (statusLabel) {
    const labels = {
      [STEP_STATUS.IDLE]: 'Waiting',
      [STEP_STATUS.SCANNING]: 'Scanning…',
      [STEP_STATUS.DONE]: 'Complete',
      [STEP_STATUS.ERROR]: 'Failed',
      [STEP_STATUS.SKIPPED]: 'Skipped',
    };
    statusLabel.textContent = labels[status] || '';
  }

  // Detail text
  if (detailEl && detail) {
    detailEl.textContent = detail;
    detailEl.style.display = 'block';
  }
}

/**
 * Show step results inside the expandable detail area.
 */
export function showStepResults(step, sources, extraHtml = '') {
  const stepEl = $(`[data-step="${step}"]`);
  if (!stepEl) return;

  const detailEl = stepEl.querySelector('.step-detail');
  if (!detailEl) return;

  let html = '';

  if (sources && sources.length > 0) {
    html += '<ul class="step-sources">';
    for (const src of sources) {
      html += `<li><a href="${escapeHtml(src.link)}" target="_blank" rel="noopener">${escapeHtml(src.title || src.source)}</a><span class="source-domain">${escapeHtml(src.source)}</span></li>`;
    }
    html += '</ul>';
  }

  if (extraHtml) {
    html += extraHtml;
  }

  if (!html) {
    html = '<p class="step-no-results">No results found at this step.</p>';
  }

  detailEl.innerHTML = html;
  detailEl.style.display = 'block';
}

// ── Pipeline Section ────────────────────────────────────────

/**
 * Show the pipeline section and reset all steps to idle.
 */
export function showPipeline() {
  const section = $('#pipeline-section');
  if (section) {
    section.classList.remove('hidden');
    section.classList.add('visible');
  }

  // Reset all steps
  ['0', '0.5', '1', '2', '3'].forEach((s) => {
    updateStepStatus(s, STEP_STATUS.IDLE);
    const detail = $(`[data-step="${s}"] .step-detail`);
    if (detail) {
      detail.innerHTML = '';
      detail.style.display = 'none';
    }
  });
}

/**
 * Hide the pipeline section.
 */
export function hidePipeline() {
  const section = $('#pipeline-section');
  if (section) {
    section.classList.remove('visible');
    section.classList.add('hidden');
  }
}

// ── Results Section ─────────────────────────────────────────

/**
 * Render the final verdict with all details.
 *
 * @param {object} result — Full result from the pipeline.
 * @param {object} preprocessResult — Result from preprocessing.
 * @param {string} imageUrl — User-provided image URL (may be empty).
 * @param {boolean} isDemoMode — Whether the app is in demo mode.
 */
export function renderVerdict(result, preprocessResult, imageUrl, isDemoMode) {
  const section = $('#results-section');
  if (!section) return;

  section.classList.remove('hidden');
  section.classList.add('visible');

  // Verdict class for theming
  const verdictClass = {
    [VERDICT.VERIFIED]: 'verdict--verified',
    [VERDICT.FALSE]: 'verdict--false',
    [VERDICT.UNVERIFIED]: 'verdict--unverified',
    [VERDICT.SATIRE]: 'verdict--satire',
  }[result.verdict] || 'verdict--unverified';

  const verdictIcon = {
    [VERDICT.VERIFIED]: '✅',
    [VERDICT.FALSE]: '❌',
    [VERDICT.UNVERIFIED]: '⚠️',
    [VERDICT.SATIRE]: '🎭',
  }[result.verdict] || '❓';

  // Collect all flags
  const flags = [...(preprocessResult.flags || [])];
  if (result.isSatire) flags.push('Satire / Parody source detected');
  if (imageUrl && imageUrl.trim()) {
    flags.push('Image URL provided — please independently verify the image matches the claimed event');
  }

  // Determine claim age
  const claimAge = preprocessResult.recirculation.isRecirculated
    ? `Recirculated — originally from ${preprocessResult.recirculation.originalDate.toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}`
    : 'Current';

  // Build sources list
  const allSources = result.allSources || [];

  section.innerHTML = `
    ${isDemoMode ? '<div class="demo-banner"><span class="demo-icon">ℹ️</span> Demo mode — add a Google API key in <code>config.js</code> for real verification.</div>' : ''}

    <div class="verdict-card ${verdictClass}">
      <div class="verdict-header">
        <span class="verdict-icon">${verdictIcon}</span>
        <div>
          <h2 class="verdict-label">${result.verdict}</h2>
          <p class="verdict-confirmed-at">${result.confirmedAt !== 'None' ? `Confirmed at: ${result.confirmedAt}` : 'Not confirmed by any source'}</p>
        </div>
      </div>

      <div class="confidence-gauge-container">
        <svg class="confidence-gauge" viewBox="0 0 120 120">
          <circle class="gauge-bg" cx="60" cy="60" r="50" />
          <circle class="gauge-fill" cx="60" cy="60" r="50"
            stroke-dasharray="${Math.PI * 100}"
            stroke-dashoffset="${Math.PI * 100 * (1 - result.confidence / 100)}" />
          <text class="gauge-text" x="60" y="56" text-anchor="middle">${result.confidence}%</text>
          <text class="gauge-sublabel" x="60" y="72" text-anchor="middle">confidence</text>
        </svg>
      </div>

      <p class="verdict-explanation">${escapeHtml(result.explanation)}</p>
    </div>

    <div class="result-details">
      <div class="detail-card">
        <h3>📋 Output Summary</h3>
        <table class="output-table">
          <tr><td class="label">Verdict</td><td class="value">${result.verdict}</td></tr>
          <tr><td class="label">Confidence</td><td class="value">${result.confidence}%</td></tr>
          <tr><td class="label">Confirmed At</td><td class="value">${result.confirmedAt}</td></tr>
          <tr><td class="label">Claim Age</td><td class="value">${claimAge}</td></tr>
          <tr><td class="label">Flags</td><td class="value">${flags.length > 0 ? flags.join('<br>') : 'None'}</td></tr>
        </table>
      </div>

      ${allSources.length > 0 ? `
      <div class="detail-card">
        <h3>🔗 Sources</h3>
        <ul class="source-list">
          ${allSources.map((s) => `<li><a href="${escapeHtml(s.link)}" target="_blank" rel="noopener">${escapeHtml(s.title)}</a><br><span class="source-meta">${escapeHtml(s.source)} — "${escapeHtml(truncate(s.snippet, 120))}"</span></li>`).join('')}
        </ul>
      </div>` : ''}

      ${result.debunkSources && result.debunkSources.length > 0 ? `
      <div class="detail-card detail-card--warning">
        <h3>🚫 Debunking Sources</h3>
        <ul class="source-list">
          ${result.debunkSources.map((s) => `<li><a href="${escapeHtml(s.link)}" target="_blank" rel="noopener">${escapeHtml(s.title)}</a><br><span class="source-meta">Keywords matched: ${s.matchedKeywords.join(', ')}</span></li>`).join('')}
        </ul>
      </div>` : ''}

      ${result.factCheckResults && result.factCheckResults.length > 0 ? `
      <div class="detail-card">
        <h3>🔍 Fact-Check Database</h3>
        <ul class="source-list">
          ${result.factCheckResults.map((fc) => `<li><strong>${escapeHtml(fc.rating)}</strong> by ${escapeHtml(fc.publisher)}<br><a href="${escapeHtml(fc.url)}" target="_blank" rel="noopener">${escapeHtml(truncate(fc.claimText, 100))}</a></li>`).join('')}
        </ul>
      </div>` : ''}

      ${preprocessResult.cleanedClaim !== preprocessResult.originalClaim ? `
      <div class="detail-card">
        <h3>🧹 Pre-processing</h3>
        <p><strong>Original:</strong> ${escapeHtml(preprocessResult.originalClaim)}</p>
        <p><strong>Cleaned:</strong> ${escapeHtml(preprocessResult.cleanedClaim)}</p>
        <p><strong>Core assertion:</strong> ${escapeHtml(preprocessResult.coreAssertion)}</p>
      </div>` : ''}
    </div>
  `;

  // Animate the confidence gauge
  requestAnimationFrame(() => {
    const gaugeFill = section.querySelector('.gauge-fill');
    if (gaugeFill) {
      gaugeFill.style.transition = 'stroke-dashoffset 1.5s ease-out';
      gaugeFill.style.strokeDashoffset = String(Math.PI * 100 * (1 - result.confidence / 100));
    }
  });

  // Smooth scroll to results
  setTimeout(() => {
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 200);
}

/**
 * Hide results section.
 */
export function hideResults() {
  const section = $('#results-section');
  if (section) {
    section.classList.remove('visible');
    section.classList.add('hidden');
    section.innerHTML = '';
  }
}

// ── Input UI helpers ────────────────────────────────────────

/**
 * Set the verify button to loading or ready state.
 */
export function setButtonLoading(isLoading) {
  const btn = $('#verify-btn');
  if (!btn) return;

  if (isLoading) {
    btn.disabled = true;
    btn.dataset.originalText = btn.textContent;
    btn.innerHTML = '<span class="spinner spinner--btn"></span> Verifying…';
  } else {
    btn.disabled = false;
    btn.textContent = btn.dataset.originalText || 'Verify Now';
  }
}

/**
 * Show an inline error below the input.
 */
export function showInputError(message) {
  let errEl = $('#input-error');
  if (!errEl) {
    errEl = document.createElement('p');
    errEl.id = 'input-error';
    errEl.className = 'input-error';
    const form = $('#claim-form');
    if (form) form.appendChild(errEl);
  }
  errEl.textContent = message;
  errEl.style.display = 'block';
}

export function hideInputError() {
  const errEl = $('#input-error');
  if (errEl) errEl.style.display = 'none';
}

// ── Utilities ───────────────────────────────────────────────

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function truncate(str, maxLen) {
  if (!str) return '';
  return str.length > maxLen ? str.slice(0, maxLen) + '…' : str;
}
