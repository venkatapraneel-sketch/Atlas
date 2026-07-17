/**
 * ATLAS Assisted-Fill Module: Section 3 of the Strategy Spec
 *
 * Strategy: Keep the human as the final actor (they click Submit).
 * This module does ALL the preparation work:
 *   1. Detects the ATS platform and form fields on the page.
 *   2. Fetches the candidate's tailored resume data from the ATLAS API.
 *   3. Pre-fills every field it can map.
 *   4. Highlights unmapped fields that need manual input.
 *   5. Falls back to a copyable overlay if the form can't be detected.
 *
 * This is NOT a bot: it fills inputs the same way a user would by setting
 * the .value property and dispatching input/change events. The actual POST
 * to the employer's ATS is always triggered by the human clicking Submit.
 */

// Sanitize helper to prevent XSS
function sanitize(str) {
  if (!str) return '';
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

const PLATFORM_SELECTORS = {
  greenhouse: {
    detect: () => window.location.hostname.includes("boards.greenhouse.io"),
    fields: {
      first_name:   'input[name="first_name"], input[id*="first_name"]',
      last_name:    'input[name="last_name"],  input[id*="last_name"]',
      email:        'input[type="email"]',
      phone:        'input[type="tel"], input[name="phone"]',
      resume_text:  'textarea[name="cover_letter"], textarea[id*="cover_letter"]',
      linkedin:     'input[name*="linkedin"], input[placeholder*="LinkedIn"]',
      website:      'input[name*="website"], input[placeholder*="website"]',
      location:     'input[name*="location"], input[placeholder*="city"]',
    },
  },
  lever: {
    detect: () => window.location.hostname.includes("jobs.lever.co"),
    fields: {
      first_name:   'input[name="name"]',           // Lever uses single name field
      email:        'input[name="email"]',
      phone:        'input[name="phone"]',
      resume_text:  'textarea[name="comments"]',
      linkedin:     'input[name*="LinkedIn"], input[placeholder*="LinkedIn"]',
      website:      'input[name*="urls[Other]"]',
    },
  },
  ashby: {
    detect: () =>
      window.location.hostname.includes("ashbyhq.com") ||
      window.location.hostname.includes("jobs.ashbyhq.com"),
    fields: {
      first_name:   'input[name="firstName"], input[placeholder*="First"]',
      last_name:    'input[name="lastName"],  input[placeholder*="Last"]',
      email:        'input[type="email"]',
      phone:        'input[type="tel"]',
      resume_text:  'textarea[placeholder*="cover"], textarea[name*="letter"]',
      linkedin:     'input[placeholder*="LinkedIn"]',
    },
  },
  linkedin: {
    detect: () => window.location.hostname.includes("linkedin.com"),
    fields: {
      first_name:   'input[id*="firstName"], input[name*="firstName"], input[id*="first-name"]',
      last_name:    'input[id*="lastName"], input[name*="lastName"], input[id*="last-name"]',
      email:        'input[id*="email"], input[name*="email"]',
      phone:        'input[id*="phone"], input[name*="phone"]',
      linkedin:     'input[id*="linkedin"], input[name*="linkedin"]',
      website:      'input[id*="website"], input[name*="website"], input[id*="portfolio"]',
    },
  },
  workday: {
    detect: () => window.location.hostname.includes("myworkdayjobs.com") || window.location.hostname.includes("workday.com"),
    fields: {
      first_name:   'input[data-automation-id="legalNameSection_firstName"]',
      last_name:    'input[data-automation-id="legalNameSection_lastName"]',
      email:        'input[data-automation-id="email"]',
      phone:        'input[data-automation-id="phone-number"], input[data-automation-id="phone"]',
      linkedin:     'input[data-automation-id*="linkedin"], input[data-automation-id*="LinkedIn"]',
      website:      'input[data-automation-id*="website"], input[data-automation-id*="portfolio"]',
    },
  },
};

function detectPlatformForFill() {
  for (const [name, cfg] of Object.entries(PLATFORM_SELECTORS)) {
    if (cfg.detect()) return { name, cfg };
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Fill Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fill a single input/textarea and dispatch the events the framework needs.
 * Works with React, Vue, and plain HTML forms.
 */
function fillField(el, value) {
  if (!el || !value) return false;
  const nativeInputSetter = Object.getOwnPropertyDescriptor(
    el.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype,
    "value"
  )?.set;
  if (nativeInputSetter) nativeInputSetter.call(el, value);
  else el.value = value;

  el.dispatchEvent(new Event("input",  { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
  el.dispatchEvent(new Event("blur",   { bubbles: true }));
  return true;
}

function findEl(selectors) {
  for (const sel of selectors.split(",").map(s => s.trim())) {
    const el = document.querySelector(sel);
    if (el) return el;
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Highlight unmapped / custom fields needing manual input
// ─────────────────────────────────────────────────────────────────────────────

function highlightUnmappedFields(filledEls) {
  const allInputs = [...document.querySelectorAll("input:not([type=hidden]):not([type=submit]), textarea, select")];
  allInputs.forEach(el => {
    if (!filledEls.includes(el) && !el.value) {
      el.style.outline = "2px solid #f59e0b";
      el.style.boxShadow = "0 0 0 3px rgba(245, 158, 11, 0.2)";
      el.title = "⚠️ ATLAS: this field needs manual input";
    }
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Fallback overlay: copyable tailored content when form can't be detected
// ─────────────────────────────────────────────────────────────────────────────

function showFallbackOverlay(profile) {
  const existing = document.getElementById("atlas-fallback-overlay");
  if (existing) existing.remove();

  const rawBullets = (profile.tailoredBullets || []).slice(0, 5)
    .map(b => `• ${b.tailored_text || b.original_text}`)
    .join("\n");

  const sanitizedBullets = sanitize(rawBullets);
  const sanitizedName = sanitize(profile.name);
  const sanitizedEmail = sanitize(profile.email);

  const overlay = document.createElement("div");
  overlay.id = "atlas-fallback-overlay";
  overlay.style.cssText = `
    position:fixed; top:16px; right:16px; z-index:999999;
    background:rgba(10,10,20,0.96); border:1px solid rgba(255,255,255,0.12);
    border-radius:16px; padding:20px 24px; max-width:400px; color:#fff;
    font-family:-apple-system,sans-serif; font-size:13px; line-height:1.6;
    box-shadow:0 24px 64px rgba(0,0,0,0.6); backdrop-filter:blur(20px);
  `;
  overlay.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
      <span style="font-size:11px;font-weight:700;letter-spacing:.12em;color:rgba(255,255,255,.4);text-transform:uppercase">ATLAS Assisted Fill</span>
      <button id="atlas-fallback-close" style="background:none;border:none;color:rgba(255,255,255,.4);cursor:pointer;font-size:18px;line-height:1">×</button>
    </div>
    <p style="color:rgba(255,255,255,.5);font-size:11px;margin-bottom:14px">
      This form wasn't auto-detected. Copy your tailored content below.
    </p>
    ${profile.name ? `<div style="margin-bottom:8px"><span style="color:rgba(255,255,255,.3);font-size:10px;text-transform:uppercase;letter-spacing:.1em">Name</span><p style="margin:2px 0;font-weight:600">${sanitizedName}</p></div>` : ""}
    ${profile.email ? `<div style="margin-bottom:8px"><span style="color:rgba(255,255,255,.3);font-size:10px;text-transform:uppercase;letter-spacing:.1em">Email</span><p style="margin:2px 0">${sanitizedEmail}</p></div>` : ""}
    ${rawBullets ? `
    <div style="margin-top:12px">
      <span style="color:rgba(255,255,255,.3);font-size:10px;text-transform:uppercase;letter-spacing:.1em">Tailored Resume Bullets</span>
      <pre id="atlas-bullet-text" style="margin:6px 0;white-space:pre-wrap;color:rgba(255,255,255,.8);font-size:11.5px;background:rgba(255,255,255,.04);border-radius:8px;padding:10px;max-height:160px;overflow-y:auto">${sanitizedBullets}</pre>
      <button id="atlas-copy-bullets" style="margin-top:6px;padding:6px 14px;background:rgba(91,115,255,.9);border:none;border-radius:8px;color:#fff;font-size:11px;font-weight:600;cursor:pointer;width:100%">Copy Bullets</button>
    </div>` : ""}
  `;

  document.body.appendChild(overlay);
  document.getElementById("atlas-fallback-close")?.addEventListener("click", () => overlay.remove());
  document.getElementById("atlas-copy-bullets")?.addEventListener("click", () => {
    navigator.clipboard.writeText(rawBullets).then(() => {
      const btn = document.getElementById("atlas-copy-bullets");
      if (btn) { btn.textContent = "Copied!"; setTimeout(() => { btn.textContent = "Copy Bullets"; }, 2000); }
    });
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Main assisted-fill entry point
// ─────────────────────────────────────────────────────────────────────────────

function base64ToBlob(base64, mimeType = 'application/pdf') {
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: mimeType });
}

function getMimeType(fileName) {
  if (fileName && fileName.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  return 'application/pdf';
}

async function attachResumeFile(fileInputOrDropzone, resumeBlob, filename, mimeType) {
  try {
    const dataTransfer = new DataTransfer();
    const file = new File([resumeBlob], filename, { type: mimeType });
    dataTransfer.items.add(file);

    const dropEvent = new DragEvent('drop', {
      bubbles: true,
      cancelable: true,
      dataTransfer: dataTransfer,
    });
    fileInputOrDropzone.dispatchEvent(dropEvent);

    // Some sites need a change event and manual assignment as well
    const inputEl = fileInputOrDropzone.matches('input[type="file"]')
      ? fileInputOrDropzone
      : fileInputOrDropzone.querySelector('input[type="file"]');
    if (inputEl) {
      try {
        inputEl.files = dataTransfer.files;
        inputEl.dispatchEvent(new Event('change', { bubbles: true }));
      } catch (err) {
        console.warn('Direct files property assignment failed, relying on drop event:', err);
      }
    }

    await new Promise(resolve => setTimeout(resolve, 300));
    return inputEl && inputEl.files && inputEl.files.length > 0;
  } catch (e) {
    console.error('Simulated drop error:', e);
    return false;
  }
}

function highlightFileFieldForManualUpload(fileInput) {
  if (!fileInput) return;
  fileInput.style.outline = '3px dashed #f59e0b';
  const existingBadge = fileInput.parentElement.querySelector('.atlas-manual-field-badge');
  if (!existingBadge) {
    const badge = document.createElement('div');
    badge.textContent = '⚠ ATLAS: please attach your resume manually here';
    badge.className = 'atlas-manual-field-badge';
    fileInput.parentElement.insertBefore(badge, fileInput);
  }
}

async function runAssistedFill(profile) {
  /**
   * profile shape:
   * { name, email, phone, linkedin, website, location,
   *   coverLetterText, tailoredBullets: [{tailored_text}],
   *   resumeBase64, resumeFileName }
   */
  const platform = detectPlatformForFill();
  if (!platform) {
    // Unknown form: surface fallback overlay
    showFallbackOverlay(profile);
    return { filled: 0, fallback: true };
  }

  const { cfg } = platform;
  const fields = cfg.fields;
  const filledEls = [];

  const nameParts = (profile.name || "").split(" ");
  const firstName = nameParts[0] || "";
  const lastName  = nameParts.slice(1).join(" ") || "";

  // Map data → selectors
  const mapping = {
    first_name:  platform.name === "lever" ? profile.name  : firstName,
    last_name:   lastName,
    email:       profile.email,
    phone:       profile.phone,
    linkedin:    profile.linkedin,
    website:     profile.website,
    location:    profile.location,
    resume_text: profile.coverLetterText,
  };

  let filled = 0;
  for (const [fieldKey, value] of Object.entries(mapping)) {
    if (!fields[fieldKey] || !value) continue;
    const el = findEl(fields[fieldKey]);
    if (!el) continue;

    // Behavioral fingerprint / timing signature delay (50ms - 200ms)
    await new Promise(resolve => setTimeout(resolve, 50 + Math.random() * 150));

    if (fillField(el, value)) {
      filledEls.push(el);
      filled++;
    }
  }

  // Resume File Upload Handling
  if (profile.resumeBase64 && profile.resumeFileName) {
    const fileInputs = document.querySelectorAll('input[type="file"]');
    for (const inputEl of fileInputs) {
      const isResumeInput = inputEl.name?.toLowerCase().includes('resume') || 
                            inputEl.id?.toLowerCase().includes('resume') ||
                            fileInputs.length === 1;
      if (isResumeInput) {
        await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 200));
        const mimeType = getMimeType(profile.resumeFileName);
        const blob = base64ToBlob(profile.resumeBase64, mimeType);
        
        let success = await attachResumeFile(inputEl, blob, profile.resumeFileName, mimeType);
        if (!success && inputEl.parentElement) {
          success = await attachResumeFile(inputEl.parentElement, blob, profile.resumeFileName, mimeType);
        }
        
        if (success) {
          filledEls.push(inputEl);
          filled++;
        } else {
          highlightFileFieldForManualUpload(inputEl);
        }
      }
    }
  } else {
    // If no resume content was sent but file inputs exist, warn/highlight them
    const fileInputs = document.querySelectorAll('input[type="file"]');
    fileInputs.forEach(highlightFileFieldForManualUpload);
  }

  // Highlight everything we didn't touch
  highlightUnmappedFields(filledEls);

  // Show a small success toast
  showFillToast(filled, platform.name);
  return { filled, platform: platform.name, fallback: false };
}

function showFillToast(count, platformName) {
  const toast = document.createElement("div");
  toast.style.cssText = `
    position:fixed; bottom:24px; right:24px; z-index:999999;
    background:rgba(16,185,129,.95); color:#fff; padding:10px 18px;
    border-radius:12px; font-family:-apple-system,sans-serif;
    font-size:13px; font-weight:600; box-shadow:0 8px 24px rgba(16,185,129,.4);
    transform:translateY(20px); opacity:0; transition:all .3s ease;
  `;
  toast.textContent = `✓ ATLAS: filled ${count} fields on ${platformName}`;
  document.body.appendChild(toast);
  requestAnimationFrame(() => { toast.style.transform = "translateY(0)"; toast.style.opacity = "1"; });
  setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}

// ─────────────────────────────────────────────────────────────────────────────
// Listen for fill requests from popup / background
// ─────────────────────────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.action === "assistedFill" && msg.profile) {
    runAssistedFill(msg.profile).then(result => sendResponse({ success: true, result }));
    return true; // keep channel open for async response
  }
});
