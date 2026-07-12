/**
 * ATLAS Job Contribution Content Script
 * Scrapes job listings from LinkedIn, Greenhouse, Lever, and Ashby,
 * and renders a floating glassmorphic Contribution HUD.
 */

// Helper to delay execution
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Detect current ATS platform
function detectPlatform() {
  const url = window.location.href;
  if (url.includes("linkedin.com/jobs")) return "linkedin";
  if (url.includes("boards.greenhouse.io")) return "greenhouse";
  if (url.includes("jobs.lever.co")) return "lever";
  if (url.includes("ashbyhq.com") || url.includes("jobs.ashbyhq.com")) return "ashby";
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
    // Top card selectors for job title and company
    const titleEl = document.querySelector(".job-details-jobs-unified-top-card__job-title, .jobs-details-sidebar__header h1, h1.t-24");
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
      // Fallback from URL pathname: boards.greenhouse.io/spacex
      const paths = window.location.pathname.split("/");
      company = paths[1] ? paths[1].replace("-", " ").replace(/\b\w/g, c => c.toUpperCase()) : "";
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

    // Company from URL path: jobs.lever.co/stripe
    const paths = window.location.pathname.split("/");
    company = paths[1] ? paths[1].replace("-", " ").replace(/\b\w/g, c => c.toUpperCase()) : "";

    const descEl = document.querySelector(".section.page-centered, .posting-page");
    description = descEl ? descEl.innerText.trim() : "";
  } 
  else if (platform === "ashby") {
    const titleEl = document.querySelector("h1, [class*='jobTitle']");
    title = titleEl ? titleEl.textContent.trim() : "";

    const locationEl = document.querySelector("[class*='location'], [class*='locationName']");
    location = locationEl ? locationEl.textContent.trim() : "";

    // Company from path
    const paths = window.location.pathname.split("/");
    company = paths[1] ? paths[1].replace("-", " ").replace(/\b\w/g, c => c.toUpperCase()) : "";

    const descEl = document.querySelector("[class*='jobDescription'], #job-description");
    description = descEl ? descEl.innerText.trim() : "";
  }

  // Fallbacks
  if (!title) title = document.title.split("-")[0].split("|")[0].trim();
  if (!company) company = "Unknown Company";
  if (!location) location = "Remote / Unknown";
  if (!description) {
    // Grab all text content of main container
    description = document.body.innerText.trim().slice(0, 1000);
  }

  return {
    title,
    company,
    location,
    url,
    description,
    platform
  };
}

// Inject Contribution HUD
let hudElement = null;

function renderHUD() {
  if (hudElement) return;

  const jobInfo = scrapeJob();
  if (!jobInfo) return; // Not on a scrapeable page

  // Create HUD container
  hudElement = document.createElement("div");
  hudElement.className = "atlas-hud";
  hudElement.innerHTML = `
    <div class="atlas-hud-header">
      <span class="atlas-hud-logo">ATLAS Contribution</span>
      <button class="atlas-hud-close" id="atlas-hud-close-btn">&times;</button>
    </div>
    <div class="atlas-hud-field">
      <div class="atlas-hud-label">Company</div>
      <div class="atlas-hud-val" id="atlas-val-company">${jobInfo.company}</div>
    </div>
    <div class="atlas-hud-field">
      <div class="atlas-hud-label">Job Title</div>
      <div class="atlas-hud-val" id="atlas-val-title">${jobInfo.title}</div>
    </div>
    <div class="atlas-hud-field">
      <div class="atlas-hud-label">Location</div>
      <div class="atlas-hud-val" id="atlas-val-location">${jobInfo.location}</div>
    </div>
    <button class="atlas-hud-btn" id="atlas-contrib-btn">Contribute Listing</button>
  `;

  document.body.appendChild(hudElement);

  // Trigger animations
  setTimeout(() => {
    hudElement.classList.add("visible");
  }, 100);

  // Close event listener
  document.getElementById("atlas-hud-close-btn").addEventListener("click", () => {
    hudElement.classList.remove("visible");
    setTimeout(() => {
      hudElement.remove();
      hudElement = null;
    }, 300);
  });

  // Contribute button listener
  document.getElementById("atlas-contrib-btn").addEventListener("click", async () => {
    const btn = document.getElementById("atlas-contrib-btn");
    btn.disabled = true;
    btn.textContent = "Submitting...";

    // Send payload to background.js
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
              setTimeout(() => {
                hudElement.remove();
                hudElement = null;
              }, 300);
            }
          }, 2000);
        } else {
          btn.disabled = false;
          btn.textContent = "Contribute Listing";
          showToast(`Error: ${response ? response.error : 'Submission failed'}`, true);
        }
      }
    );
  });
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

  setTimeout(() => {
    toast.classList.add("show");
  }, 100);

  setTimeout(() => {
    toast.classList.remove("show");
    setTimeout(() => {
      toast.remove();
    }, 300);
  }, 3500);
}

// Automatically trigger HUD render when page content loads
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    setTimeout(renderHUD, 2000); // Give it some time to load AJAX elements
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
}).observe(document, { subtree: true, childList: true });

// Respond to availability pings from the ATLAS web app.
window.addEventListener('message', (event) => {
  if (event.origin !== window.location.origin) return;
  if (event.source !== window) return;
  if (event.data?.type !== 'ATLAS_EXTENSION_PING') return;

  const version = (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getManifest)
    ? chrome.runtime.getManifest().version
    : '1.1.0';

  window.postMessage(
    {
      type: 'ATLAS_EXTENSION_PONG',
      requestId: event.data.requestId,
      version: version,
    },
    window.location.origin
  );
});

