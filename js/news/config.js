// ============================================================
// config.js — API Keys & Demo Mode Toggle
// ============================================================
// Set your Google API credentials below.
// If left empty, the app runs in DEMO MODE with simulated results.
// ============================================================

const NEWS_CHECKER_CONFIG = {
  GOOGLE_API_KEY: '',       // Your Google Cloud API key
  GOOGLE_CSE_ID: '',        // Your Google Custom Search Engine ID

  // Automatically computed — do not edit
  get isDemoMode() {
    return !this.GOOGLE_API_KEY || !this.GOOGLE_CSE_ID;
  },

  // API endpoints
  GOOGLE_SEARCH_URL: 'https://www.googleapis.com/customsearch/v1',
  GOOGLE_FACTCHECK_URL: 'https://factchecktools.googleapis.com/v1alpha1/claims:search',

  // Pipeline timing (ms) — used in demo mode to simulate realistic delays
  DEMO_DELAY_MIN: 800,
  DEMO_DELAY_MAX: 2200,

  // Date threshold for recirculation detection (in months)
  RECIRCULATION_THRESHOLD_MONTHS: 6,
};

export default NEWS_CHECKER_CONFIG;
