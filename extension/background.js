chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'contributeJob') {
    chrome.storage.local.get(['serverUrl', 'authToken'], async (items) => {
      const serverUrl = items.serverUrl || 'http://localhost:8000';
      const authToken = items.authToken;

      if (!authToken) {
        sendResponse({ success: false, error: 'Authorization token not configured in extension popup' });
        return;
      }

      try {
        const response = await fetch(`${serverUrl}/api/extension/contribute`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authToken}`
          },
          body: JSON.stringify(message.payload)
        });

        if (response.ok) {
          const resData = await response.json();
          sendResponse({ success: true, creditsEarned: resData.credits_awarded || 0, data: resData });
        } else {
          const errData = await response.json();
          const detailMsg = errData.detail?.message || errData.detail || 'Contribution failed';
          const issues = Array.isArray(errData.detail?.issues) ? errData.detail.issues.join(', ') : '';
          sendResponse({ success: false, error: `${detailMsg} ${issues}` });
        }
      } catch (e) {
        sendResponse({ success: false, error: 'Could not connect to ATLAS backend server' });
      }
    });

    return true; // Keep message channel open for async response
  }
});
