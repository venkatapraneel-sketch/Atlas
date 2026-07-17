/**
 * ATLAS Job Contribution Content Script
 * Scrapes job listings from LinkedIn, Greenhouse, Lever, Ashby, and Workday,
 * and renders a floating glassmorphic Contribution HUD.
 */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Sanitize text to prevent XSS when inserting into DOM
function sanitize(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// Detect current ATS platform
function detectPlatform() {
  const url = window.location.href;
  if (url.includes("linkedin.com/jobs")) return "linkedin";
  if (url.includes("boards.greenhouse.io")) return "greenhouse";
  if (url.includes("jobs.lever.co")) return "lever";
  if (url.includes("ashbyhq.com") || url.includes("jobs.ashbyhq.com")) return "ashby";
  if (url.includes("myworkdayjobs.com") || url.includes("workday.com/")) return "workday";
  if (url.includes("smartrecruiters.com")) return "smartrecruiters";
  return null;
}

// Scrape jobs based on platform
function scrapeJob() {
  const platform = detectPlatform();
  if (!platform) return null;

  let title = "";
  let company = "";
  let location = "";
  let url = window.location.href;
  let description = "";

  if (platform === "linkedin") {
    const titleEl = document.querySelector(".job-details-jobs-unified-top-card__job-title, .jobs-details-sidebar__header h1, h1.t-24, .t-24.job-details-jobs-unified-top-card__job-title");
    title = titleEl ? titleEl.textContent.trim() : "";

    const companyEl = document.querySelector(".job-details-jobs-unified-top-card__company-name a, .jobs-details-top-card__company-url, .jobs-details-sidebar__header a");
    company = companyEl ? companyEl.textContent.trim() : "";

    const locationEl = document.querySelector(".job-details-jobs-unified-top-card__bullet, .jobs-details-top-card__bullet, .jobs-details-sidebar__header span");
    location = locationEl ? locationEl.textContent.trim().replace(/\n/g, "").replace(/\s+/g, " ") : "";

    const descEl = document.querySelector("#job-details, .jobs-description__content, .jobs-box__html-content");
    description = descEl ? descEl.innerText.trim() : "";
  } 
  else if (platform === "greenhouse") {
    const titleEl = document.querySelector(".app-title, h1");
    title = titleEl ? titleEl.textContent.trim() : "";

    const companyEl = document.querySelector(".company-name, #header .logo-container img");
    if (companyEl) {
      company = companyEl.alt ? companyEl.alt.replace("Logo", "").trim() : companyEl.textContent.trim();
    }
    if (!company) {
      const paths = window.location.pathname.split("/");
      company = paths[1] ? paths[1].replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()) : "";
    }

    const locationEl = document.querySelector(".location");
    location = locationEl ? locationEl.textContent.trim() : "";

    const descEl = document.querySelector("#content, #main");
    description = descEl ? descEl.innerText.trim() : "";
  } 
  else if (platform === "lever") {
    const titleEl = document.querySelector(".posting-header h2, h2");
    title = titleEl ? titleEl.textContent.trim() : "";

    const locationEl = document.querySelector(".posting-category.location, .sort-by-time");
    location = locationEl ? locationEl.textContent.trim() : "";

    const paths = window.location.pathname.split("/");
    company = paths[1] ? paths[1].replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()) : "";

    const descEl = document.querySelector(".section.page-centered, .posting-page");
    description = descEl ? descEl.innerText.trim() : "";
  } 
  else if (platform === "ashby") {
    const titleEl = document.querySelector("h1, [class*='jobTitle']");
    title = titleEl ? titleEl.textContent.trim() : "";

    const locationEl = document.querySelector("[class*='location'], [class*='locationName']");
    location = locationEl ? locationEl.textContent.trim() : "";

    const paths = window.location.pathname.split("/");
    company = paths[1] ? paths[1].replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()) : "";

    const descEl = document.querySelector("[class*='jobDescription'], #job-description");
    description = descEl ? descEl.innerText.trim() : "";
  }
  else if (platform === "workday") {
    // Workday uses React and deeply nested DOM; selectors target common patterns
    const titleEl = document.querySelector("[data-automation-id='jobPostingHeader'] h2, h2[data-automation-id='jobTitle'], .css-1q2dra3 h2, h2");
    title = titleEl ? titleEl.textContent.trim() : "";

    const companyEl = document.querySelector("[data-automation-id='company'], .css-1q2dra3 h1, h1");
    company = companyEl ? companyEl.textContent.trim() : "";
    if (!company) {
      // Extract from URL: company.wd5.myworkdayjobs.com
      const match = window.location.hostname.match(/^([^.]+)\./);
      if (match) company = match[1].replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
    }

    const locationEl = document.querySelector("[data-automation-id='locations'], [data-automation-id='location'], .css-129m7dg");
    location = locationEl ? locationEl.textContent.trim() : "";

    const descEl = document.querySelector("[data-automation-id='jobPostingDescription'], .css-1q2dra3");
    description = descEl ? descEl.innerText.trim() : "";
  }
  else if (platform === "smartrecruiters") {
    const titleEl = document.querySelector("h1.job-title, h1");
    title = titleEl ? titleEl.textContent.trim() : "";

    const companyEl = document.querySelector(".company-name, .job-company");
    company = companyEl ? companyEl.textContent.trim() : "";

    const locationEl = document.querySelector(".job-location, .location");
    location = locationEl ? locationEl.textContent.trim() : "";

    const descEl = document.querySelector(".job-description, .job-sections");
    description = descEl ? descEl.innerText.trim() : "";
  }

  // Fallbacks
  if (!title) title = document.title.split("-")[0].split("|")[0].trim();
  if (!company) company = "Unknown Company";
  if (!location) location = "Remote / Unknown";
  if (!description) {
    description = document.body.innerText.trim().slice(0, 1000);
  }

  return { title, company, location, url, description, platform };
}

// Inject Contribution HUD
let hudElement = null;

function renderHUD() {
  if (hudElement) return;

  // Check if extension is configured before showing HUD
  chrome.storage.local.get(['authToken'], (items) => {
    if (!items.authToken) {
      // Don't show full HUD for unconfigured extension; show minimal setup prompt
      renderSetupPrompt();
      return;
    }

    const jobInfo = scrapeJob();
    if (!jobInfo) return;

    // Pre-check if job URL is already in ATLAS
    checkDuplicateUrl(jobInfo.url).then(isDuplicate => {
      createHUD(jobInfo, isDuplicate);
    });
  });
}

function renderSetupPrompt() {
  if (hudElement) return;
  const platform = detectPlatform();
  if (!platform) return;

  hudElement = document.createElement("div");
  hudElement.className = "atlas-hud";

  const header = document.createElement('div');
  header.className = 'atlas-hud-header';
  
  const logo = document.createElement('span');
  logo.className = 'atlas-hud-logo';
  logo.textContent = 'ATLAS';
  header.appendChild(logo);

  const closeBtn = document.createElement('button');
  closeBtn.className = 'atlas-hud-close';
  closeBtn.textContent = '\u00D7';
  closeBtn.addEventListener('click', () => {
    hudElement.classList.remove("visible");
    setTimeout(() => { hudElement.remove(); hudElement = null; }, 300);
  });
  header.appendChild(closeBtn);
  hudElement.appendChild(header);

  const msg = document.createElement('div');
  msg.style.cssText = 'font-size:11px;color:#94a3b8;padding:8px 0;line-height:1.5;';
  msg.textContent = 'Click the ATLAS extension icon in your toolbar and enter your API URL and auth token to start contributing jobs.';
  hudElement.appendChild(msg);

  document.body.appendChild(hudElement);
  setTimeout(() => { hudElement.classList.add("visible"); }, 100);
}

async function checkDuplicateUrl(url) {
  try {
    const items = await chrome.storage.local.get(['serverUrl', 'authToken']);
    const serverUrl = items.serverUrl || 'http://localhost:8000';
    const authToken = items.authToken;
    if (!authToken) return false;

    const response = await fetch(`${serverUrl}/api/extension/check-url?url=${encodeURIComponent(url)}`, {
      headers: { 'Authorization': `Bearer ${authToken}` }
    });
    if (response.ok) {
      const data = await response.json();
      return data.exists === true;
    }
  } catch (e) {
    // Network error: assume not duplicate, let user try
  }
  return false;
}

function createHUD(jobInfo, isDuplicate) {
  hudElement = document.createElement("div");
  hudElement.className = "atlas-hud";

  // Header
  const header = document.createElement('div');
  header.className = 'atlas-hud-header';

  const logo = document.createElement('span');
  logo.className = 'atlas-hud-logo';
  logo.textContent = 'ATLAS Contribution';
  header.appendChild(logo);

  const closeBtn = document.createElement('button');
  closeBtn.className = 'atlas-hud-close';
  closeBtn.textContent = '\u00D7';
  closeBtn.addEventListener('click', () => {
    hudElement.classList.remove("visible");
    setTimeout(() => { hudElement.remove(); hudElement = null; }, 300);
  });
  header.appendChild(closeBtn);
  hudElement.appendChild(header);

  // Company field
  const companyField = document.createElement('div');
  companyField.className = 'atlas-hud-field';
  const companyLabel = document.createElement('div');
  companyLabel.className = 'atlas-hud-label';
  companyLabel.textContent = 'Company';
  companyField.appendChild(companyLabel);
  const companyVal = document.createElement('div');
  companyVal.className = 'atlas-hud-val';
  companyVal.textContent = jobInfo.company;
  companyField.appendChild(companyVal);
  hudElement.appendChild(companyField);

  // Title field
  const titleField = document.createElement('div');
  titleField.className = 'atlas-hud-field';
  const titleLabel = document.createElement('div');
  titleLabel.className = 'atlas-hud-label';
  titleLabel.textContent = 'Job Title';
  titleField.appendChild(titleLabel);
  const titleVal = document.createElement('div');
  titleVal.className = 'atlas-hud-val';
  titleVal.textContent = jobInfo.title;
  titleField.appendChild(titleVal);
  hudElement.appendChild(titleField);

  // Location field
  const locField = document.createElement('div');
  locField.className = 'atlas-hud-field';
  const locLabel = document.createElement('div');
  locLabel.className = 'atlas-hud-label';
  locLabel.textContent = 'Location';
  locField.appendChild(locLabel);
  const locVal = document.createElement('div');
  locVal.className = 'atlas-hud-val';
  locVal.textContent = jobInfo.location;
  locField.appendChild(locVal);
  hudElement.appendChild(locField);

  // Duplicate badge or Contribute button
  if (isDuplicate) {
    const badge = document.createElement('div');
    badge.style.cssText = 'margin-top:12px;padding:8px 12px;border-radius:8px;background:rgba(245,158,11,0.1);border:1px solid rgba(245,158,11,0.3);color:#f59e0b;font-size:11px;font-weight:600;text-align:center;';
    badge.textContent = 'Already in ATLAS pool';
    hudElement.appendChild(badge);
  } else {
    const btn = document.createElement('button');
    btn.className = 'atlas-hud-btn';
    btn.textContent = 'Contribute Listing';
    btn.addEventListener('click', () => handleContribute(btn, jobInfo));
    hudElement.appendChild(btn);
  }

  document.body.appendChild(hudElement);
  setTimeout(() => { hudElement.classList.add("visible"); }, 100);
}

async function handleContribute(btn, jobInfo) {
  btn.disabled = true;
  btn.textContent = "Submitting...";

  chrome.runtime.sendMessage(
    {
      action: "contributeJob",
      payload: {
        title: jobInfo.title,
        url: jobInfo.url,
        company_name: jobInfo.company,
        description: jobInfo.description,
        location_raw: jobInfo.location,
        employment_type: "full-time",
        is_remote: jobInfo.location.toLowerCase().includes("remote"),
        date_posted: new Date().toISOString(),
        salary_raw: null,
        source_platform: jobInfo.platform,
        page_url: window.location.href,
        captured_at: Date.now() / 1000
      }
    },
    (response) => {
      if (response && response.success) {
        btn.textContent = "Contributed!";
        btn.style.background = "#10b981";
        showToast(`Listing contributed! Earned ${response.creditsEarned || 1} ATLAS credits.`);
        setTimeout(() => {
          if (hudElement) {
            hudElement.classList.remove("visible");
            setTimeout(() => { hudElement.remove(); hudElement = null; }, 300);
          }
        }, 2000);
      } else {
        btn.disabled = false;
        btn.textContent = "Contribute Listing";
        showToast(`Error: ${response ? response.error : 'Submission failed'}`, true);
      }
    }
  );
}

function showToast(message, isError = false) {
  const toast = document.createElement("div");
  toast.className = "atlas-hud-toast";
  if (isError) {
    toast.style.background = "#ef4444";
    toast.style.boxShadow = "0 10px 25px -5px rgba(239, 68, 68, 0.4)";
  }
  toast.textContent = message;
  document.body.appendChild(toast);

  setTimeout(() => { toast.classList.add("show"); }, 100);
  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => { toast.remove(); }, 300);
  }, 3500);
}

// Automatically trigger HUD render when page content loads
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(renderHUD, 2000);
  });
} else {
  setTimeout(renderHUD, 2000);
}

// Observe URL changes (for SPA navigation like LinkedIn)
let lastUrl = window.location.href;
new MutationObserver(() => {
  if (window.location.href !== lastUrl) {
    lastUrl = window.location.href;
    if (hudElement) {
      hudElement.remove();
      hudElement = null;
    }
    setTimeout(renderHUD, 2000);
  }
}).observe(document.body, { subtree: true, childList: true });

// Respond to availability pings from the ATLAS web app
window.addEventListener('message', (event) => {
  if (event.origin !== window.location.origin) return;
  if (event.source !== window) return;
  if (event.data?.type !== 'ATLAS_EXTENSION_PING') return;

  const version = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest)
    ? chrome.runtime.getManifest().version
    : '1.2.0';

  window.postMessage(
    {
      type: 'ATLAS_EXTENSION_PONG',
      requestId: event.data.requestId,
      version: version,
    },
    window.location.origin
  );
});

// Listen for ATLAS apply intent (webapp tells extension to auto-fill on this page)
window.addEventListener('message', (event) => {
  if (event.origin !== window.location.origin) return;
  if (event.data?.type !== 'ATLAS_APPLY_INTENT') return;

  // The webapp is telling us "user wants to apply to this job, auto-fill when ready"
  const { profile, jobId } = event.data;
  if (profile) {
    // Trigger assisted fill with the provided profile data
    if (typeof runAssistedFill === 'function') {
      runAssistedFill(profile).then(result => {
        window.postMessage({
          type: 'ATLAS_FILL_COMPLETE',
          jobId: jobId,
          result: result
        }, window.location.origin);
      });
    }
  }
});
