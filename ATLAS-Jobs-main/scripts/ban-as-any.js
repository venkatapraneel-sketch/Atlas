/* eslint-disable */
const fs = require('fs');
const path = require('path');

const srcDir = path.join(__dirname, '../src');

// List of files containing legacy 'as any' assertions.
// No NEW files should be added to this list.
const LEGACY_BYPASS_LIST = new Set([
  'src/app/page.tsx',
  'src/app/(app)/career/page.tsx',
  'src/app/(app)/companies/page.tsx',
  'src/app/(app)/company/[id]/page.tsx',
  'src/app/(app)/dashboard/page.tsx',
  'src/app/(app)/onboarding/page.tsx',
  'src/app/(app)/profile/review/page.tsx',
  'src/app/(app)/results/page.tsx',
  'src/app/(app)/tracker/page.tsx',
  'src/app/how-it-works/page.tsx',
  'src/components/jobs/ApplyModal.tsx',
  'src/components/jobs/FitAnalysisModal.tsx',
  'src/components/jobs/JobCard.tsx',
  'src/components/three/AICoreCanvas.tsx',
  'src/components/ui/Globe.tsx',
  'src/components/ui/SplitText.tsx',
].map(p => path.normalize(p)));

let hasError = false;

function scanDir(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      scanDir(fullPath);
    } else if (file.endsWith('.ts') || file.endsWith('.tsx')) {
      const relativePath = path.relative(path.join(__dirname, '..'), fullPath);
      const normalizedRelPath = path.normalize(relativePath);
      
      if (LEGACY_BYPASS_LIST.has(normalizedRelPath)) {
        continue; // Skip legacy files
      }

      const content = fs.readFileSync(fullPath, 'utf8');
      
      // Matches: 'as any'
      if (/as\s+any\b/.test(content)) {
        console.error(`ERROR: Unsafe type assertion 'as any' detected in new file: ${relativePath}`);
        console.error(`Please type your structures correctly or define interfaces instead of using 'as any'.`);
        hasError = true;
      }
    }
  }
}

console.log("Starting compiler type-safety checks: scanning for unsafe 'as any' assertions in new files...");
scanDir(srcDir);

if (hasError) {
  console.error("Type safety checks failed! 'as any' is strictly banned for new files.");
  process.exit(1);
} else {
  console.log("Type safety checks passed successfully! No new 'as any' assertions found.");
  process.exit(0);
}
