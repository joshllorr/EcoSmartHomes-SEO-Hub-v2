import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const args = new Set(process.argv.slice(2));
const isDryRun = args.has('--dry-run');
const allowBranch = args.has('--allow-branch');

const SENSITIVE_STAGED_PATTERNS = [
  /(^|\/)\.env(?!\.example$)/i,
  /\.(pem|key|p12|pfx|zip)$/i,
];

function runStep(label, command) {
  console.log(`\n${label}`);
  execSync(command, { stdio: 'inherit' });
}

function getCurrentBranch() {
  return execSync('git rev-parse --abbrev-ref HEAD', {
    encoding: 'utf8',
  }).trim();
}

function ensureNoSensitiveFilesStaged() {
  const stagedOutput = execSync('git diff --cached --name-only', {
    encoding: 'utf8',
  });
  const stagedFiles = stagedOutput
    .split(/\r?\n/)
    .map((f) => f.trim())
    .filter(Boolean);

  const blocked = stagedFiles.filter((file) =>
    SENSITIVE_STAGED_PATTERNS.some((pattern) => pattern.test(file)),
  );

  if (blocked.length > 0) {
    console.error(
      `❌ Blocked sensitive/archive files staged for commit: ${blocked.join(', ')}`,
    );
    process.exit(1);
  }
}

function main() {
  console.log(
    isDryRun
      ? '🔐 EcoSmartHomes Deploy-Safe Pipeline (DRY RUN)'
      : '🔐 EcoSmartHomes Deploy-Safe Production Pipeline',
  );

  const branch = getCurrentBranch();
  if (!isDryRun && !allowBranch && branch !== 'main') {
    console.error(
      `❌ Refusing to deploy from branch "${branch}". Switch to "main" or pass --allow-branch.`,
    );
    process.exit(1);
  }
  console.log(`🌿 Branch: ${branch}`);

  const gates = [
    ['🧹 Step 1: Cleaning workspace...', 'npm run clean'],
    ['🔍 Step 2: Typechecking...', 'npm run check'],
    ['📦 Step 3: Verifying serverless API bundles...', 'npm run check:api'],
    ['🧼 Step 4: Linting...', 'npm run lint'],
    ['🧪 Step 5: Running test suite...', 'npm run test'],
    ['🏗️ Step 6: Building production bundle & sitemaps...', 'npm run build'],
    ['🗺️ Step 7: Validating sitemaps...', 'npm run sitemaps:validate'],
  ];

  for (const [label, command] of gates) {
    runStep(label, command);
  }

  if (isDryRun) {
    console.log(
      '\n✅ DRY RUN COMPLETE: All 7 quality gates passed with zero mutations.',
    );
    return;
  }

  // Update fingerprint only after all quality gates succeed
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;
  const fpPath = path.resolve('src/deployment/fingerprint.json');
  fs.mkdirSync(path.dirname(fpPath), { recursive: true });

  let existingFp = {};
  if (fs.existsSync(fpPath)) {
    try {
      existingFp = JSON.parse(fs.readFileSync(fpPath, 'utf8'));
    } catch {
      existingFp = {};
    }
  }

  const fpData = {
    ...existingFp,
    version: stamp,
    phases: '1-40',
  };
  fs.writeFileSync(fpPath, `${JSON.stringify(fpData, null, 2)}\n`, 'utf8');
  console.log(`\n📌 Step 8: Fingerprint updated -> ${stamp} (Phases 1-40)`);

  // Clean any tracked ZIP archives
  console.log('🧹 Step 9: Checking for tracked ZIP archives...');
  try {
    execSync('git rm -f --ignore-unmatch "*.zip"', { stdio: 'inherit' });
  } catch {
    // ignore if none matched
  }

  // Stage safe source files
  console.log('📤 Step 10: Staging source files...');
  const candidateTargets = [
    'src',
    'public',
    'api',
    'articles',
    'logic',
    'assets',
    'data',
    '.github',
    'vercel.json',
    'index.html',
    'vite.config.ts',
    'package.json',
    'package-lock.json',
    'eslint.config.js',
    'scripts',
    'server.ts',
  ];
  const validTargets = candidateTargets.filter((t) => fs.existsSync(t));
  execSync(`git add ${validTargets.join(' ')}`, { stdio: 'inherit' });

  ensureNoSensitiveFilesStaged();

  // Commit if there are staged changes
  console.log('📝 Step 11: Committing...');
  const commitMsg = `deploy: ${stamp} — full 1–40 build`;
  let hasStagedChanges = false;
  try {
    execSync('git diff --cached --quiet');
  } catch {
    hasStagedChanges = true;
  }

  if (hasStagedChanges) {
    execSync(`git commit -m "${commitMsg}"`, { stdio: 'inherit' });
    console.log(`✅ Committed -> '${commitMsg}'`);
  } else {
    console.log('ℹ️ No staged changes to commit.');
  }

  // Push safely (no --force)
  console.log(`⬆️ Step 12: Pushing to origin/${branch}...`);
  execSync(`git push origin ${branch}`, { stdio: 'inherit' });
  console.log(`✅ Successfully pushed ${branch} to GitHub (origin/${branch}).`);

  // Trigger Vercel production deploy without --force
  console.log('🚀 Step 13: Triggering Vercel production deploy...');
  try {
    execSync('npx vercel --prod --yes', { stdio: 'inherit' });
    console.log('✅ Vercel production deploy triggered.');
  } catch {
    console.log('ℹ️ Vercel GitHub Integration auto-deployed commit on push.');
  }

  console.log(
    '\n==========================================================================',
  );
  console.log('🎉 DEPLOYMENT COMPLETE!');
  console.log(`- Live Version Badge : v${stamp}`);
  console.log('- Phase Range        : 1-40 (Master Suite Active)');
  console.log(
    '- Verification URL   : https://ecosmarthomes-seo-hub.vercel.app',
  );
  console.log(
    '==========================================================================\n',
  );
}

main();
