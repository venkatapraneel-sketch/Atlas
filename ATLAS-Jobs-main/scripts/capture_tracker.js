const puppeteer = require('puppeteer');

(async () => {
  console.log("Starting Puppeteer local tracker page capture...");
  
  const trackerUrl = 'http://localhost:3000/tracker';
  const imgTrackerPath = 'C:\\Users\\Navat\\.gemini\\antigravity-ide\\brain\\06033631-0d9e-4598-aa40-cd56052126ad\\screenshot_tracker_workflow.png';
  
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

  console.log(`Navigating to tracker page: ${trackerUrl}`);
  // Set a large timeout of 120 seconds to allow NextJS page compilation
  await page.goto(trackerUrl, { waitUntil: 'networkidle2', timeout: 120000 });
  
  console.log("Waiting 5 seconds for dnd context and layout to settle...");
  await new Promise(resolve => setTimeout(resolve, 5000));
  
  console.log(`Taking screenshot: ${imgTrackerPath}`);
  await page.screenshot({ path: imgTrackerPath });
  console.log("Tracker page captured successfully!");
  
  await browser.close();
  process.exit(0);
})();
