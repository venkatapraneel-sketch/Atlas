/**
 * ATLAS Popup Controller
 * Manages config, stats, page context, contribution history, and auto-fill trigger.
 */

document.addEventListener('DOMContentLoaded', () => {
  const serverUrlInput = document.getElementById('server-url');
  const authTokenInput = document.getElementById('auth-token');
  const saveBtn = document.getElementById('save-btn');
  const statusMsg = document.getElementById('status-msg');
  const fillBtn = document.getElementById('fill-btn');
  const connDot = document.getElementById('conn-dot');
  const connectionStatus = document.getElementById('connection-status');

  // Stats elements
  const statTotal = document.getElementById('stat-total');
  const statProcessed = document.getElementById('stat-processed');
  const statCredits = document.getElementById('stat-credits');

  // Page context elements
  const pageDot = document.getElementById('page-dot');
  const pagePlatform = document.getElementById('page-platform');
  const pageJobTitle = document.getElementById('page-job-title');

  // History
  const historyCard = document.getElementById('history-card');
  const historyList = document.getElementById('history-list');

  // Load saved config
  chrome.storage.local.get(['serverUrl', 'authToken'], (items) => {
    if (items.serverUrl) serverUrlInput.value = items.serverUrl;
    if (items.authToken) {
      authTokenInput.value = items.authToken;
      testConnection(items.serverUrl || 'http://localhost:8000', items.authToken);
      loadStats(items.serverUrl || 'http://localhost:8000', items.authToken);
    }
  });

  // Detect what's on the active tab
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs[0]) return;
    const url = tabs[0].url || '';
    const title = tabs[0].title || '';

    const platformMap = {
      'linkedin.com/jobs': 'LinkedIn',
      'boards.greenhouse.io': 'Greenhouse',
      'jobs.lever.co': 'Lever',
      'ashbyhq.com': 'Ashby',
      'myworkdayjobs.com': 'Workday',
      'workday.com': 'Workday',
      'smartrecruiters.com': 'SmartRecruiters',
    };

    let detected = null;
    for (const [pattern, name] of Object.entries(platformMap)) {
      if (url.includes(pattern)) {
        detected = name;
        break;
      }
    }

    if (detected) {
      pageDot.classList.remove('inactive');
      pageDot.classList.add('active');
      pagePlatform.textContent = detected + ' Detected';
      pageJobTitle.textContent = title.split('-')[0].split('|')[0].trim().slice(0, 60);
    } else {
      pagePlatform.textContent = 'No ATS page detected';
      pageJobTitle.textContent = 'Navigate to a job listing to contribute or auto-fill';
      fillBtn.disabled = true;
      fillBtn.style.opacity = '0.5';
    }
  });

  // Save and test connection
  saveBtn.addEventListener('click', async () => {
    const serverUrl = serverUrlInput.value.replace(/\/$/, '');
    const authToken = authTokenInput.value.trim();

    if (!serverUrl || !authToken) {
      showStatus('Both API URL and token are required', 'err');
      return;
    }

    chrome.storage.local.set({ serverUrl, authToken }, () => {
      showStatus('Saved. Testing connection...', 'ok');
      testConnection(serverUrl, authToken);
    });
  });

  async function testConnection(serverUrl, authToken) {
    try {
      const response = await fetch(`${serverUrl}/health`, { 
        signal: AbortSignal.timeout(5000)
      });
      
      if (response.ok) {
        connDot.classList.remove('disconnected');
        connDot.classList.add('connected');
        connectionStatus.innerHTML = '<span class="connection-dot connected"></span>Connected';
        showStatus('Connected to ATLAS backend', 'ok');
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (e) {
      connDot.classList.remove('connected');
      connDot.classList.add('disconnected');
      connectionStatus.innerHTML = '<span class="connection-dot disconnected"></span>Offline';
      showStatus('Cannot reach ATLAS backend. Check URL.', 'err');
    }
  }

  async function loadStats(serverUrl, authToken) {
    try {
      const response = await fetch(`${serverUrl}/api/extension/contributions/stats`, {
        headers: { 'Authorization': `Bearer ${authToken}` },
        signal: AbortSignal.timeout(5000)
      });

      if (response.ok) {
        const data = await response.json();
        statTotal.textContent = data.total_contributions || 0;
        statProcessed.textContent = data.processed || 0;
        statCredits.textContent = data.total_credits_earned || 0;

        // Render recent contributions
        if (data.recent && data.recent.length > 0) {
          historyCard.style.display = 'block';
          historyList.innerHTML = '';
          data.recent.slice(0, 5).forEach(item => {
            const div = document.createElement('div');
            div.className = 'history-item';

            const titleSpan = document.createElement('span');
            titleSpan.className = 'title';
            titleSpan.textContent = item.job_title || item.title || 'Untitled';
            div.appendChild(titleSpan);

            const badge = document.createElement('span');
            const status = item.status || 'queued';
            badge.className = `status-badge ${status}`;
            badge.textContent = status.charAt(0).toUpperCase() + status.slice(1);
            div.appendChild(badge);

            historyList.appendChild(div);
          });
        }
      }
    } catch (e) {
      // Stats unavailable, keep defaults
    }
  }

  // Auto-fill trigger
  fillBtn.addEventListener('click', () => {
    fillBtn.disabled = true;
    fillBtn.textContent = 'Filling...';

    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]) {
        fillBtn.disabled = false;
        fillBtn.textContent = 'Auto-Fill Application';
        return;
      }

      // First fetch the user's profile from the backend
      chrome.storage.local.get(['serverUrl', 'authToken'], async (items) => {
        const serverUrl = items.serverUrl || 'http://localhost:8000';
        const authToken = items.authToken;

        if (!authToken) {
          showStatus('Please save your token first', 'err');
          fillBtn.disabled = false;
          fillBtn.textContent = 'Auto-Fill Application';
          return;
        }

        try {
          // Fetch the assisted-fill profile
          const profileRes = await fetch(`${serverUrl}/api/profiles/assisted-fill-profile`, {
            headers: { 'Authorization': `Bearer ${authToken}` },
            signal: AbortSignal.timeout(10000)
          });

          if (!profileRes.ok) {
            const errData = await profileRes.json().catch(() => ({}));
            throw new Error(errData.detail || `HTTP ${profileRes.status}`);
          }

          const profile = await profileRes.json();

          // Send the profile data to the content script for filling
          chrome.tabs.sendMessage(tabs[0].id, {
            action: 'assistedFill',
            profile: profile
          }, (response) => {
            fillBtn.disabled = false;
            if (response && response.success) {
              fillBtn.textContent = 'Filled!';
              fillBtn.style.background = '#10b981';
              setTimeout(() => {
                fillBtn.textContent = 'Auto-Fill Application';
                fillBtn.style.background = '';
              }, 2000);
            } else {
              fillBtn.textContent = 'Auto-Fill Application';
              showStatus(response?.error || 'Fill failed: check if you are on an ATS page', 'err');
            }
          });
        } catch (e) {
          fillBtn.disabled = false;
          fillBtn.textContent = 'Auto-Fill Application';
          showStatus(`Profile fetch failed: ${e.message}`, 'err');
        }
      });
    });
  });

  function showStatus(msg, type) {
    statusMsg.textContent = msg;
    statusMsg.className = type === 'ok' ? 'status-ok' : 'status-err';
    setTimeout(() => { statusMsg.textContent = ''; }, 4000);
  }
});
