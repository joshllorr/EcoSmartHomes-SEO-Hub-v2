import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const SEVERITY_ORDER = ['low', 'moderate', 'high', 'critical'];

function parseArgs(argv) {
  const opts = {
    all: false,
    failOn: 'high',
    markdownSummary: null,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--all') {
      opts.all = true;
    } else if (arg === '--fail-on' && argv[i + 1]) {
      opts.failOn = argv[++i].toLowerCase();
    } else if (arg.startsWith('--fail-on=')) {
      opts.failOn = arg.slice('--fail-on='.length).toLowerCase();
    } else if (arg === '--markdown-summary' && argv[i + 1]) {
      opts.markdownSummary = argv[++i];
    } else if (arg.startsWith('--markdown-summary=')) {
      opts.markdownSummary = arg.slice('--markdown-summary='.length);
    }
  }

  return opts;
}

function getAuditData(includeDev) {
  const npmArgs = ['audit', '--json'];
  if (!includeDev) {
    npmArgs.splice(1, 0, '--omit=dev');
  }

  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const result = spawnSync(npmCmd, npmArgs, {
    encoding: 'utf8',
    shell: process.platform === 'win32',
    maxBuffer: 10 * 1024 * 1024,
  });

  if (result.error) {
    throw new Error(`Failed to execute npm audit: ${result.error.message}`);
  }

  const raw = (result.stdout || '').trim();
  if (!raw) {
    throw new Error(
      `npm audit produced no JSON output: ${(result.stderr || '').trim()}`,
    );
  }

  return JSON.parse(raw);
}

function extractHighCriticalPackages(auditJson) {
  const vulns = auditJson.vulnerabilities || {};
  const flagged = [];

  for (const [name, info] of Object.entries(vulns)) {
    const severity = String(info?.severity || '').toLowerCase();
    if (severity === 'high' || severity === 'critical') {
      const fixAvailable = info?.fixAvailable;
      let fixLabel = 'No fix available';
      if (fixAvailable === true) {
        fixLabel = 'Fix available';
      } else if (fixAvailable && typeof fixAvailable === 'object') {
        fixLabel = fixAvailable.isSemVerMajor
          ? `Major update (${fixAvailable.name}@${fixAvailable.version})`
          : `Update (${fixAvailable.name}@${fixAvailable.version})`;
      }

      flagged.push({
        name,
        severity,
        range: info?.range || '*',
        fixLabel,
      });
    }
  }

  return flagged.sort((a, b) => {
    const order = { critical: 0, high: 1 };
    return (order[a.severity] ?? 2) - (order[b.severity] ?? 2);
  });
}

function buildMarkdown(counts, scope, flagged) {
  const lines = [
    `### Dependency Security Audit (${scope})`,
    '',
    '| Severity | Count |',
    '| --- | --- |',
    `| Critical | ${counts.critical || 0} |`,
    `| High | ${counts.high || 0} |`,
    `| Moderate | ${counts.moderate || 0} |`,
    `| Low | ${counts.low || 0} |`,
    '',
  ];

  if (flagged.length > 0) {
    lines.push(
      '#### High / Critical Packages',
      '',
      '| Package | Severity | Vulnerable Range | Fix |',
      '| --- | --- | --- | --- |',
    );
    for (const pkg of flagged) {
      lines.push(
        `| \`${pkg.name}\` | **${pkg.severity.toUpperCase()}** | \`${pkg.range}\` | ${pkg.fixLabel} |`,
      );
    }
    lines.push('');
  } else {
    lines.push('✅ Zero high or critical vulnerabilities detected.', '');
  }

  return lines.join('\n');
}

function shouldFail(counts, failOn) {
  if (failOn === 'none') return false;
  const thresholdIndex = SEVERITY_ORDER.indexOf(failOn);
  if (thresholdIndex === -1) {
    throw new Error(
      `Invalid --fail-on value "${failOn}". Expected critical|high|moderate|low|none.`,
    );
  }

  for (let i = thresholdIndex; i < SEVERITY_ORDER.length; i++) {
    const sev = SEVERITY_ORDER[i];
    if ((counts[sev] || 0) > 0) {
      return true;
    }
  }
  return false;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const scope = opts.all ? 'all dependencies' : 'production dependencies';
  console.log(`🔒 Running npm security audit (${scope})...`);

  const auditJson = getAuditData(opts.all);
  const counts = auditJson.metadata?.vulnerabilities || {
    critical: 0,
    high: 0,
    moderate: 0,
    low: 0,
    total: 0,
  };
  const flagged = extractHighCriticalPackages(auditJson);

  console.log(
    `📊 Summary (${scope}): critical=${counts.critical || 0}, high=${counts.high || 0}, moderate=${counts.moderate || 0}, low=${counts.low || 0}`,
  );

  if (flagged.length > 0) {
    console.log('\nHigh / Critical advisories:');
    for (const pkg of flagged) {
      console.log(
        `  - ${pkg.name} [${pkg.severity.toUpperCase()}] (${pkg.range}) -> ${pkg.fixLabel}`,
      );
    }
  }

  if (opts.markdownSummary) {
    const outPath = path.resolve(opts.markdownSummary);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, buildMarkdown(counts, scope, flagged), 'utf8');
  }

  if (shouldFail(counts, opts.failOn)) {
    console.error(
      `\n❌ Security audit failed: vulnerabilities found at or above "${opts.failOn}".`,
    );
    process.exit(1);
  }

  console.log('\n✅ Security audit check completed.');
}

main();
