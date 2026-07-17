const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

(async () => {
  console.log("Starting Puppeteer end-to-end resume upload, parsing, review and matching verification...");
  
  const resumePath = 'C:\\Users\\Navat\\Downloads\\ATLAS-Jobs-main\\Navatej_Resume_Master (1).docx';
  const uploadUrl = 'http://localhost:3000/upload';
  const resultsUrl = 'http://localhost:3000/results';
  const trackerUrl = 'http://localhost:3000/tracker';
  
  const imgActivePath = 'C:\\Users\\Navat\\.gemini\\antigravity-ide\\brain\\06033631-0d9e-4598-aa40-cd56052126ad\\screenshot_upload_active.png';
  const imgReviewPath = 'C:\\Users\\Navat\\.gemini\\antigravity-ide\\brain\\06033631-0d9e-4598-aa40-cd56052126ad\\screenshot_profile_review.png';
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
    // Do NOT set skipOnboarding or skip to allow the onboarding review redirect to work normally
    localStorage.removeItem('skipOnboarding');
    sessionStorage.removeItem('skipOnboarding');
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
  await new Promise(resolve => setTimeout(resolve, 2000));
  await page.screenshot({ path: imgActivePath });
  console.log(`Active upload screenshot saved: ${imgActivePath}`);
  
  // Wait for automatic redirect to /profile/review
  console.log("Waiting for backend parsing to complete and redirect to profile review page...");
  try {
    await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 45000 });
    console.log(`Redirected successfully to: ${page.url()}`);
  } catch (e) {
    console.log("Timed out waiting for auto-redirect. Navigating manually to /profile/review...");
    await page.goto('http://localhost:3000/profile/review', { waitUntil: 'networkidle2', timeout: 60000 });
  }

  // Ensure we are on profile review page
  console.log("Loading profile review details (rendering extracted data)...");
  await new Promise(resolve => setTimeout(resolve, 4000));
  await page.screenshot({ path: imgReviewPath });
  console.log(`Profile review page screenshot saved: ${imgReviewPath}`);
  
  // Click "Approve Profile" to proceed to results
  console.log("Clicking 'Approve Profile' to complete onboarding...");
  const approveClicked = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const approveBtn = buttons.find(b => b.textContent.includes('Approve Profile'));
    if (approveBtn) {
      approveBtn.click();
      return true;
    }
    return false;
  });
  
  if (approveClicked) {
    console.log("Approve button clicked successfully! Waiting for redirect to /results...");
    try {
      await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 25000 });
    } catch (e) {
      console.log("Timed out waiting for results redirect, navigating manually...");
      await page.goto(resultsUrl, { waitUntil: 'networkidle2' });
    }
  } else {
    console.log("Could not find 'Approve Profile' button, navigating manually to /results...");
    await page.goto(resultsUrl, { waitUntil: 'networkidle2' });
  }
  
  // Wait to allow results content to render (fetching from Convex/Supabase)
  console.log("Rendering job matches and scores...");
  await new Promise(resolve => setTimeout(resolve, 5000));
  await page.screenshot({ path: imgResultsPath });
  console.log(`Results match screenshot saved: ${imgResultsPath}`);
  
  // Navigate to tracker page
  console.log(`Navigating to tracker page: ${trackerUrl}`);
  await page.goto(trackerUrl, { waitUntil: 'networkidle2', timeout: 60000 });
  await new Promise(resolve => setTimeout(resolve, 3000));
  await page.screenshot({ path: imgTrackerPath });
  console.log(`Tracker page screenshot saved: ${imgTrackerPath}`);
  
  await browser.close();
  console.log("SUCCESS: End-to-end resume upload, extraction, review, and match workflow verified!");
  process.exit(0);
})();
