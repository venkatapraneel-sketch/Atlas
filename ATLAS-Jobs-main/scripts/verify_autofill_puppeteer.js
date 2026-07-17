const puppeteer = require('puppeteer');
const path = require('path');
const fs = require('fs');

(async () => {
  console.log("Starting Puppeteer local Greenhouse autofill verification...");
  
  const mockHtmlPath = path.resolve(__dirname, '../../tests/fixtures/greenhouse_mock.html');
  const fillScriptPath = path.resolve(__dirname, '../../extension/assisted_fill.js');
  const screenshotPath = 'C:\\Users\\Navat\\.gemini\\antigravity-ide\\brain\\06033631-0d9e-4598-aa40-cd56052126ad\\greenhouse_autofill_real_capture.png';
  
  console.log(`Mock HTML path: ${mockHtmlPath}`);
  console.log(`Fill script path: ${fillScriptPath}`);
  
  if (!fs.existsSync(mockHtmlPath)) {
    console.error(`Mock HTML fixture not found at: ${mockHtmlPath}`);
    process.exit(1);
  }
  if (!fs.existsSync(fillScriptPath)) {
    console.error(`Assisted fill script not found at: ${fillScriptPath}`);
    process.exit(1);
  }
  
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  
  const page = await browser.newPage();
  await page.setViewport({ width: 1200, height: 900 });
  
  // Intercept runtime and reload
  await page.evaluateOnNewDocument(() => {
    window.chrome = {
      runtime: {
        onMessage: {
          addListener: () => {}
        }
      }
    };
  });
  
  console.log(`Loading local fixture: file://${mockHtmlPath}`);
  await page.goto(`file://${mockHtmlPath}`);
  
  console.log("Injecting assisted_fill.js script...");
  await page.addScriptTag({ path: fillScriptPath });
  
  console.log("Running assisted autofill in page context...");
  const fillResult = await page.evaluate(async () => {
    // Override detectPlatformForFill to bypass hostname checks on file:// URL
    window.detectPlatformForFill = () => {
      return {
        name: "greenhouse",
        cfg: {
          fields: {
            first_name:   'input[name="first_name"], input[id*="first_name"]',
            last_name:    'input[name="last_name"],  input[id*="last_name"]',
            email:        'input[type="email"]',
            phone:        'input[type="tel"], input[name="phone"]',
            resume_text:  'textarea[name="cover_letter"], textarea[id*="cover_letter"]',
            linkedin:     'input[name*="linkedin"], input[placeholder*="LinkedIn"]',
            website:      'input[name*="website"], input[placeholder*="website"]',
            location:     'input[name*="location"], input[placeholder*="city"]',
          }
        }
      };
    };

    const profile = {
      name: "Jane Doe",
      email: "jane.doe@example.com",
      phone: "+1 (555) 019-2834",
      linkedin: "https://linkedin.com/in/janedoe",
      website: "https://janedoe.dev",
      location: "San Francisco, CA",
      coverLetterText: "I am writing to express my strong interest in the Software Engineer position...",
      resumeBase64: "JVBERi0xLjQKJcOkw7zDtsOfCjIgMCBvYmoKPDw=", // valid base64 header for PDF
      resumeFileName: "jane_doe_resume.pdf"
    };

    return await window.runAssistedFill(profile);
  });
  
  console.log("Autofill result:", fillResult);
  
  // Wait to allow fill toast and highlights to render
  await new Promise(resolve => setTimeout(resolve, 800));
  
  console.log(`Taking screenshot: ${screenshotPath}`);
  await page.screenshot({ path: screenshotPath });
  
  const fields = await page.evaluate(() => {
    return {
      first_name: document.getElementById('first_name').value,
      last_name: document.getElementById('last_name').value,
      email: document.getElementById('email').value,
      phone: document.getElementById('phone').value,
      linkedin: document.getElementById('linkedin').value,
      website: document.getElementById('website').value,
      location: document.getElementById('location').value,
      unmapped_outline: document.getElementById('custom_question_unmapped').style.outline
    };
  });
  
  console.log("Populated Form Field Values:", fields);
  
  await browser.close();
  
  if (fields.first_name === "Jane" && fields.last_name === "Doe" && fields.email === "jane.doe@example.com") {
    console.log("SUCCESS: Greenhouse autofill verified successfully against local fixture!");
    process.exit(0);
  } else {
    console.error("FAILURE: Form fields were not populated correctly.");
    process.exit(1);
  }
})();
