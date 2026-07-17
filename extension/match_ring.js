/**
 * match_ring.js — Vanilla JS/CSS port of the React MatchScoreRing component.
 * No dependencies, no React — safe to inject into any page's DOM.
 *
 * Color thresholds match the web app's FitAnalysisModal.tsx MatchScoreRing:
 *   >= 95  →  cyan/purple gradient (dream)
 *   >= 75  →  emerald gradient (strong)
 *   >= 55  →  amber gradient (good)
 *   <  55  →  slate (weak)
 */

function createMatchRing(score, options = {}) {
  const size = options.size || 48;
  const animate = options.animate !== false;
  const strokeWidth = 3.5;
  const radius = (size - strokeWidth - 4) / 2;
  const circumference = 2 * Math.PI * radius;

  // Color thresholds aligned with the web app's MatchScoreRing
  let strokeColor, glowColor;
  if (score >= 95) {
    strokeColor = '#22d3ee';  // cyan-400 (dream tier)
    glowColor = 'rgba(34,211,238,0.3)';
  } else if (score >= 75) {
    strokeColor = '#34d399';  // emerald-400 (strong tier)
    glowColor = 'rgba(52,211,153,0.3)';
  } else if (score >= 55) {
    strokeColor = '#fbbf24';  // amber-400 (good tier)
    glowColor = 'rgba(251,191,36,0.3)';
  } else {
    strokeColor = '#64748b';  // slate-500 (weak tier)
    glowColor = 'rgba(100,116,139,0.2)';
  }

  const wrapper = document.createElement('div');
  wrapper.className = 'atlas-match-ring';
  wrapper.style.cssText = `
    position: relative;
    width: ${size}px;
    height: ${size}px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  `;

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.style.transform = 'rotate(-90deg)';

  // Background track
  const track = document.createElementNS(svgNS, 'circle');
  track.setAttribute('cx', size / 2);
  track.setAttribute('cy', size / 2);
  track.setAttribute('r', radius);
  track.setAttribute('fill', 'transparent');
  track.setAttribute('stroke', 'rgba(255,255,255,0.05)');
  track.setAttribute('stroke-width', strokeWidth);

  // Progress arc
  const progress = document.createElementNS(svgNS, 'circle');
  progress.setAttribute('cx', size / 2);
  progress.setAttribute('cy', size / 2);
  progress.setAttribute('r', radius);
  progress.setAttribute('fill', 'transparent');
  progress.setAttribute('stroke', strokeColor);
  progress.setAttribute('stroke-width', strokeWidth);
  progress.setAttribute('stroke-linecap', 'round');
  progress.setAttribute('stroke-dasharray', circumference);
  progress.style.filter = `drop-shadow(0 0 4px ${glowColor})`;

  // Start at 0 offset (empty) and animate to the real value
  const finalOffset = circumference - (score / 100) * circumference;
  progress.setAttribute('stroke-dashoffset', animate ? circumference : finalOffset);
  if (animate) {
    progress.style.transition = 'stroke-dashoffset 1s cubic-bezier(0.2, 0.8, 0.2, 1)';
  }

  svg.appendChild(track);
  svg.appendChild(progress);

  // Center label
  const label = document.createElement('div');
  label.style.cssText = `
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  `;

  const fontSize = size < 50 ? '9px' : '11px';
  label.innerHTML = `
    <span style="font-family: monospace; font-size: ${fontSize}; font-weight: bold; color: rgba(255,255,255,0.9); line-height: 1;">${Math.round(score)}%</span>
    <span style="font-size: 7px; color: rgba(255,255,255,0.25); text-transform: uppercase; letter-spacing: 0.05em; margin-top: 2px;">Match</span>
  `;

  wrapper.appendChild(svg);
  wrapper.appendChild(label);

  if (animate) {
    // Trigger the transition on the next frame — setting the attribute
    // in the same synchronous block as creation won't animate; the
    // browser needs a paint in between.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        progress.setAttribute('stroke-dashoffset', finalOffset);
      });
    });
  }

  return wrapper;
}

// ─────────────────────────────────────────────────────────────────────────────
// HUD integration — renders a real ring or an honest "not yet matched" state
// ─────────────────────────────────────────────────────────────────────────────

let _matchFetchDebounce = null;

async function renderMatchRingInHud(hudElement, jobUrl) {
  // Debounce: only fetch after the user has stayed on this posting for 300ms
  if (_matchFetchDebounce) clearTimeout(_matchFetchDebounce);

  return new Promise((resolve) => {
    _matchFetchDebounce = setTimeout(async () => {
      // CRITICAL: only show a real score, never fabricate one for an
      // unmatched job. The extension is looking at an arbitrary live page —
      // it may be a job ATLAS has never seen or scored yet.
      const matchData = await fetchRealMatchScore(jobUrl);

      if (!matchData || matchData.matchScore == null) {
        // No real match exists yet — show the honest "not yet matched" state
        const notMatchedBadge = document.createElement('div');
        notMatchedBadge.textContent = 'Not yet matched — upload resume on ATLAS';
        notMatchedBadge.style.cssText = `
          font-size: 10px;
          color: rgba(255,255,255,0.4);
          font-family: monospace;
          padding: 4px 8px;
        `;
        hudElement.appendChild(notMatchedBadge);
        resolve(null);
        return;
      }

      const ring = createMatchRing(matchData.matchScore, { size: 44, animate: true });
      hudElement.appendChild(ring);
      resolve(ring);
    }, 300);
  });
}

async function fetchRealMatchScore(jobUrl) {
  // Call the real backend — lookup by job URL against the current user's
  // active resume match data. Uses the extension's real auth token.
  //
  // NOTE: If /api/matching/lookup-by-url does not yet exist, this will
  // return null and the HUD will show the "not yet matched" state —
  // never a fabricated number.
  try {
    const token = await getRealAuthToken();
    if (!token) return null;

    const response = await fetch(
      `${ATLAS_API_BASE}/api/matching/lookup-by-url?url=${encodeURIComponent(jobUrl)}`,
      {
        headers: { 'Authorization': `Bearer ${token}` },
      }
    );
    if (!response.ok) return null;
    return await response.json();
  } catch (e) {
    console.warn('ATLAS: could not fetch real match score', e);
    return null; // fail to the "not yet matched" state, never a fabricated number
  }
}

// Helper: get the real auth token from extension storage
// (matches the auth flow built earlier in this project)
async function getRealAuthToken() {
  return new Promise((resolve) => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['atlas_auth_token'], (result) => {
        resolve(result.atlas_auth_token || null);
      });
    } else {
      resolve(null);
    }
  });
}
