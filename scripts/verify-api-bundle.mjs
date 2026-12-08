import { build } from 'esbuild';
import fs from 'fs';
import { builtinModules } from 'module';
import path from 'path';

const API_DIR = path.resolve('api');
const PKG_PATH = path.resolve('package.json');

const BUILTIN_SET = new Set([
  ...builtinModules,
  ...builtinModules.map((m) => `node:${m}`),
]);

// Framework packages provided at build/typecheck time or runtime by Vercel/Next
const FRAMEWORK_ALLOWED = new Set(['@vercel/node', 'next']);

function collectTsFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      files.push(fullPath);
    }
  }
  return files.sort();
}

function getPackageName(specifier) {
  if (specifier.startsWith('@')) {
    const parts = specifier.split('/');
    return parts.slice(0, 2).join('/');
  }
  return specifier.split('/')[0];
}

async function main() {
  if (!fs.existsSync(API_DIR)) {
    console.error('❌ api/ directory not found.');
    process.exit(1);
  }

  const pkg = JSON.parse(fs.readFileSync(PKG_PATH, 'utf8'));
  const prodDeps = new Set(Object.keys(pkg.dependencies || {}));
  const files = collectTsFiles(API_DIR);

  if (files.length === 0) {
    console.error('❌ No .ts files found under api/.');
    process.exit(1);
  }

  console.log(`🔍 Verifying ${files.length} serverless API bundle(s)...`);

  let failures = 0;

  for (const file of files) {
    const relPath = path.relative(process.cwd(), file).replace(/\\/g, '/');
    try {
      const result = await build({
        entryPoints: [file],
        bundle: true,
        platform: 'node',
        format: 'esm',
        packages: 'external',
        write: false,
        metafile: true,
        logLevel: 'silent',
      });

      const missingDeps = [];
      const outputs = Object.values(result.metafile?.outputs || {});
      for (const output of outputs) {
        for (const imp of output.imports || []) {
          if (imp.external) {
            const spec = imp.path;
            if (BUILTIN_SET.has(spec)) continue;
            const pkgName = getPackageName(spec);
            if (FRAMEWORK_ALLOWED.has(pkgName)) continue;
            if (!prodDeps.has(pkgName)) {
              missingDeps.push(pkgName);
            }
          }
        }
      }

      if (missingDeps.length > 0) {
        failures++;
        console.error(
          `  ❌ ${relPath} — missing or dev-only dependencies: ${[...new Set(missingDeps)].join(', ')}`,
        );
      } else {
        console.log(`  ✅ ${relPath}`);
      }
    } catch (err) {
      failures++;
      const message = err instanceof Error ? err.message : String(err);
      console.error(`  ❌ ${relPath} — bundle failed: ${message}`);
    }
  }

  if (failures > 0) {
    console.error(
      `\n❌ ${failures} serverless API file(s) failed verification.`,
    );
    process.exit(1);
  }

  console.log(`\n✅ All ${files.length} serverless API files bundled cleanly.`);
}

main();
