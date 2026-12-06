import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';

const rootDir = process.cwd();
const distDir = resolve(rootDir, 'dist');
const distIndex = resolve(distDir, 'index.html');
const distGitDir = resolve(distDir, '.git');

if (!existsSync(distIndex)) {
  console.error('Error: dist/index.html not found. Run "npm run build" first.');
  process.exit(1);
}

function runGit(args, cwd) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

const originUrl = runGit(['remote', 'get-url', 'origin'], rootDir);
if (!originUrl) {
  console.error('Error: git remote "origin" is not configured.');
  process.exit(1);
}

if (existsSync(distGitDir)) {
  rmSync(distGitDir, { recursive: true, force: true });
}

try {
  runGit(['init', '-b', 'gh-pages'], distDir);
  runGit(['add', '-A'], distDir);
  runGit(['commit', '-m', 'deploy: update GitHub Pages'], distDir);
  execFileSync('git', ['push', '--force', originUrl, 'gh-pages:gh-pages'], {
    cwd: distDir,
    stdio: 'inherit',
  });
  console.log('Successfully pushed dist/ to gh-pages branch.');
} finally {
  if (existsSync(distGitDir)) {
    rmSync(distGitDir, { recursive: true, force: true });
  }
}
