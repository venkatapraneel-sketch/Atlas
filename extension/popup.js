document.addEventListener('DOMContentLoaded', () => {
  const serverUrlInput = document.getElementById('server-url');
  const authTokenInput = document.getElementById('auth-token');
  const saveBtn = document.getElementById('save-btn');
  const statusMsg = document.getElementById('status-msg');
  const fillBtn = document.getElementById('fill-btn');

  const statTotal = document.getElementById('stat-total');
  const statCredits = document.getElementById('stat-credits');

  // Load saved config
  chrome.storage.local.get(['serverUrl', 'authToken'], (items) => {
    if (items.serverUrl) serverUrlInput.value = items.serverUrl;
    if (items.authToken) {
      authTokenInput.value = items.authToken;
      fetchStats(items.serverUrl || 'http://localhost:8000', items.authToken);
    }
  });

  // Save & verify connection
  saveBtn.addEventListener('click', async () => {
    const serverUrl = serverUrlInput.value.trim().replace(/\/$/, "");
    const authToken = authTokenInput.value.trim();
    if (!authToken) { showStatus('Auth token is required', 'err'); return; }
    showStatus('Testing connection...', '');
    try {
      const response = await fetch(`${serverUrl}/api/extension/contributions/stats`, {
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      if (response.status === 200) {
        const data = await response.json();
        chrome.storage.local.set({ serverUrl, authToken }, () => {
          showStatus('Connected and saved!', 'ok');
          statTotal.textContent = data.total_contributions || 0;
          statCredits.textContent = data.total_credits_earned || 0;
        });
      } else {
        showStatus(`Auth failed: Status ${response.status}`, 'err');
      }
    } catch (e) {
      showStatus('Could not connect to ATLAS server', 'err');
    }
  });

  // ── Assisted Fill ───────────────────────────────────────────────────────────
  if (fillBtn) {
    fillBtn.addEventListener('click', async () => {
      chrome.storage.local.get(['serverUrl', 'authToken'], async (items) => {
        const serverUrl = items.serverUrl || 'http://localhost:8000';
        const authToken = items.authToken;
        if (!authToken) { showStatus('Save your auth token first', 'err'); return; }

        fillBtn.disabled = true;
        fillBtn.textContent = 'Fetching profile...';

        try {
          const resp = await fetch(`${serverUrl}/api/profiles/assisted-fill-profile`, {
            headers: { 'Authorization': `Bearer ${authToken}` }
          });
          if (!resp.ok) throw new Error(`Profile fetch failed: ${resp.status}`);
          const profile = await resp.json();

          const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
          chrome.tabs.sendMessage(tab.id, { action: 'assistedFill', profile }, (response) => {
            if (chrome.runtime.lastError) {
              showStatus('No ATLAS fill script on this page', 'err');
            } else if (response && response.result && response.result.fallback) {
              showStatus('Fallback overlay shown — copy your content', 'ok');
            } else {
              const n = (response && response.result && response.result.filled) || 0;
              const plat = (response && response.result && response.result.platform) || 'page';
              showStatus(`Filled ${n} fields on ${plat}`, 'ok');
            }
            fillBtn.disabled = false;
            fillBtn.textContent = 'Auto-Fill Application';
          });
        } catch (e) {
          showStatus(e.message || 'Fill failed', 'err');
          fillBtn.disabled = false;
          fillBtn.textContent = 'Auto-Fill Application';
        }
      });
    });
  }

  async function fetchStats(serverUrl, authToken) {
    try {
      const response = await fetch(`${serverUrl}/api/extension/contributions/stats`, {
        headers: { 'Authorization': `Bearer ${authToken}` }
      });
      if (response.ok) {
        const data = await response.json();
        statTotal.textContent = data.total_contributions || 0;
        statCredits.textContent = data.total_credits_earned || 0;
      }
    } catch (e) { console.error('Failed to fetch stats:', e); }
  }

  function showStatus(msg, type) {
    statusMsg.textContent = msg;
    statusMsg.className = type === 'ok' ? 'status-ok' : (type === 'err' ? 'status-err' : '');
  }
});
