const puppeteer = require('puppeteer');
const path = require('path');

(async () => {
  console.log("Starting simplified test_onboarding_upload.js...");
  const resumePath = 'C:\\Users\\Navat\\Downloads\\ATLAS-Jobs-main\\Navatej_Resume_Master (1).docx';
  
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 960 });
  
  // Capture console logs
  page.on('console', msg => {
    console.log(`[BROWSER CONSOLE] ${msg.type().toUpperCase()}: ${msg.text()}`);
  });
  
  // Capture page errors
  page.on('pageerror', err => {
    console.error(`[BROWSER PAGEERROR] ${err.toString()}`);
  });
  
  // Capture network requests
  page.on('requestfailed', request => {
    console.error(`[BROWSER REQUEST FAILED] ${request.url()} - ${request.failure().errorText}`);
  });
  
  page.on('response', response => {
    if (response.url().includes('/api/')) {
      console.log(`[BROWSER RESPONSE] ${response.url()} - Status: ${response.status()}`);
    }
  });

  console.log("Navigating directly to http://localhost:3000/onboarding...");
  await page.goto('http://localhost:3000/onboarding', { waitUntil: 'networkidle2', timeout: 60000 });
  
  // Wait 3 seconds for client-side loading
  await new Promise(resolve => setTimeout(resolve, 3000));
  
  console.log(`Current page URL: ${page.url()}`);
  
  // Upload Resume
  console.log("Uploading resume file...");
  const inputEl = await page.$('input[type="file"]');
  if (!inputEl) {
    console.error("Could not find file input element! Current DOM may not have loaded step 6.");
    await page.screenshot({ path: 'C:\\Users\\Navat\\.gemini\\antigravity-ide\\brain\\06033631-0d9e-4598-aa40-cd56052126ad\\screenshot_onboarding_missing_input.png' });
    await browser.close();
    process.exit(1);
  }
  
  await inputEl.uploadFile(resumePath);
  console.log("File uploaded, waiting 20 seconds to capture processing logs and upload status...");
  await new Promise(resolve => setTimeout(resolve, 20000));
  
  await page.screenshot({ path: 'C:\\Users\\Navat\\.gemini\\antigravity-ide\\brain\\06033631-0d9e-4598-aa40-cd56052126ad\\screenshot_onboarding_upload_status.png' });
  console.log("Status screenshot saved to artifacts.");
  
  await browser.close();
  console.log("Done.");
})();
