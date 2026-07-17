/**
 * ATLAS Background Service Worker
 * Handles contribution submission with offline queue retry,
 * application tracking, and extension lifecycle events.
 */

const OFFLINE_QUEUE_KEY = 'atlas_offline_queue';
const RETRY_INTERVAL_MS = 30000; // 30 seconds

// ====================================================================
// Message handler
// ====================================================================
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'contributeJob') {
    handleContribution(message.payload, sendResponse);
    return true; // Keep channel open for async response
  }

  if (message.action === 'trackApplication') {
    handleTrackApplication(message.payload, sendResponse);
    return true;
  }

  if (message.action === 'getPageContext') {
    // Popup requests info about the current page from content script
    sendResponse({ received: true });
    return false;
  }
});

// ====================================================================
// Contribution handler with offline queue fallback
// ====================================================================
async function handleContribution(payload, sendResponse) {
  const items = await chrome.storage.local.get(['serverUrl', 'authToken']);
  const serverUrl = items.serverUrl || 'http://localhost:8000';
  const authToken = items.authToken;

  if (!authToken) {
    sendResponse({ success: false, error: 'Token not configured. Open extension popup to set it up.' });
    return;
  }

  try {
    const response = await fetch(`${serverUrl}/api/extension/contribute`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`
      },
      body: JSON.stringify(payload)
    });

    if (response.ok) {
      const resData = await response.json();
      sendResponse({ 
        success: true, 
        creditsEarned: resData.credits_awarded || 0, 
        duplicate: resData.duplicate || false,
        data: resData 
      });
    } else {
      const errData = await response.json().catch(() => ({}));
      const detailMsg = errData.detail?.message || errData.detail || 'Contribution failed';
      const issues = Array.isArray(errData.detail?.issues) ? errData.detail.issues.join(', ') : '';
      sendResponse({ success: false, error: `${detailMsg} ${issues}`.trim() });
    }
  } catch (e) {
    // Network error: queue for retry
    await queueOffline(payload);
    sendResponse({ 
      success: true, 
      creditsEarned: 0, 
      queued: true,
      error: null,
      message: 'Backend offline. Contribution queued for auto-retry.'
    });
  }
}

// ====================================================================
// Application tracking
// ====================================================================
async function handleTrackApplication(payload, sendResponse) {
  const items = await chrome.storage.local.get(['serverUrl', 'authToken']);
  const serverUrl = items.serverUrl || 'http://localhost:8000';
  const authToken = items.authToken;

  if (!authToken) {
    sendResponse({ success: false, error: 'Not authenticated' });
    return;
  }

  try {
    const response = await fetch(`${serverUrl}/api/applications/track`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`
      },
      body: JSON.stringify(payload)
    });

    if (response.ok) {
      const data = await response.json();
      sendResponse({ success: true, data });
    } else {
      sendResponse({ success: false, error: 'Tracking failed' });
    }
  } catch (e) {
    sendResponse({ success: false, error: 'Network error' });
  }
}

// ====================================================================
// Offline queue: localStorage-backed retry mechanism
// ====================================================================
async function queueOffline(payload) {
  const items = await chrome.storage.local.get([OFFLINE_QUEUE_KEY]);
  const queue = items[OFFLINE_QUEUE_KEY] || [];
  queue.push({
    payload,
    queuedAt: Date.now(),
    retries: 0
  });
  await chrome.storage.local.set({ [OFFLINE_QUEUE_KEY]: queue });
}

async function processOfflineQueue() {
  const items = await chrome.storage.local.get([OFFLINE_QUEUE_KEY, 'serverUrl', 'authToken']);
  const queue = items[OFFLINE_QUEUE_KEY] || [];
  if (queue.length === 0) return;

  const serverUrl = items.serverUrl || 'http://localhost:8000';
  const authToken = items.authToken;
  if (!authToken) return;

  const remaining = [];

  for (const entry of queue) {
    if (entry.retries >= 5) continue; // Drop after 5 retries

    try {
      const response = await fetch(`${serverUrl}/api/extension/contribute`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify(entry.payload)
      });

      if (!response.ok) {
        entry.retries++;
        remaining.push(entry);
      }
      // Success: don't re-queue
    } catch (e) {
      entry.retries++;
      remaining.push(entry);
    }
  }

  await chrome.storage.local.set({ [OFFLINE_QUEUE_KEY]: remaining });
}

// Process offline queue periodically
chrome.alarms.create('processQueue', { periodInMinutes: 1 });
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'processQueue') {
    processOfflineQueue();
  }
});

// Also process queue when extension starts
chrome.runtime.onStartup.addListener(() => {
  processOfflineQueue();
});
