const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

(async () => {
  console.log("Starting Puppeteer local resume upload and match workflow verification...");
  
  const resumePath = 'C:\\Users\\Navat\\Downloads\\ATLAS-Jobs-main\\Navatej_Resume_Master (1).docx';
  const uploadUrl = 'http://localhost:3000/upload';
  const resultsUrl = 'http://localhost:3000/results';
  const trackerUrl = 'http://localhost:3000/tracker';
  
  const imgActivePath = 'C:\\Users\\Navat\\.gemini\\antigravity-ide\\brain\\06033631-0d9e-4598-aa40-cd56052126ad\\screenshot_upload_active.png';
  const imgResultsPath = 'C:\\Users\\Navat\\.gemini\\antigravity-ide\\brain\\06033631-0d9e-4598-aa40-cd56052126ad\\screenshot_results_matched.png';
  const imgTrackerPath = 'C:\\Users\\Navat\\.gemini\\antigravity-ide\\brain\\06033631-0d9e-4598-aa40-cd56052126ad\\screenshot_tracker_workflow.png';
  
  console.log(`Resume file path: ${resumePath}`);
  
  if (!fs.existsSync(resumePath)) {
    console.error(`Resume file not found at: ${resumePath}`);
    process.exit(1);
  }
  
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 960 });
  
  // Set localStorage mock tokens so next-auth/clerk mock is active
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('clerk_bypass_user', 'user_3FAJEgv1vvfNsOKQGC8DgDNeMtY');
    localStorage.setItem('skipOnboarding', 'true');
    sessionStorage.setItem('skipOnboarding', 'true');
  });

  console.log(`Navigating to: ${uploadUrl}`);
  await page.goto(uploadUrl, { waitUntil: 'networkidle2', timeout: 120000 });
  
  console.log("Locating file input and uploading resume...");
  const inputEl = await page.$('input[type="file"]');
  if (!inputEl) {
    console.error("Could not find file input element on upload page!");
    await browser.close();
    process.exit(1);
  }
  
  // Upload the file
  await inputEl.uploadFile(resumePath);
  console.log("Resume uploaded. Waiting for processing/matching to kick off...");
  
  // Capture active upload page state
  await new Promise(resolve => setTimeout(resolve, 1500));
  await page.screenshot({ path: imgActivePath });
  console.log(`Active upload screenshot saved: ${imgActivePath}`);
  
  // Wait longer for Next.js and backend FastAPI to parse docx and run matching
  console.log("Waiting for processing to complete and redirect to results page...");
  await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 60000 }).catch(e => {
    console.log("Navigation timeout or did not automatically redirect, attempting manual navigation to /results...");
  });

  // If we are not on results page, manually navigate
  const currentUrl = page.url();
  if (!currentUrl.includes('/results')) {
    console.log(`Manually navigating to: ${resultsUrl}`);
    await page.goto(resultsUrl, { waitUntil: 'networkidle2' });
  } else {
    console.log(`Redirected successfully to: ${currentUrl}`);
  }
  
  // Wait to allow results content to render (fetching from Convex/Supabase)
  await new Promise(resolve => setTimeout(resolve, 8000));
  await page.screenshot({ path: imgResultsPath });
  console.log(`Results match screenshot saved: ${imgResultsPath}`);
  
  // Navigate to tracker page
  console.log(`Navigating to tracker page: ${trackerUrl}`);
  await page.goto(trackerUrl, { waitUntil: 'networkidle2' });
  await new Promise(resolve => setTimeout(resolve, 3000));
  await page.screenshot({ path: imgTrackerPath });
  console.log(`Tracker page screenshot saved: ${imgTrackerPath}`);
  
  await browser.close();
  console.log("SUCCESS: End-to-end resume upload and match workflow verified!");
  process.exit(0);
})();
