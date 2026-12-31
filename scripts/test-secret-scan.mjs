// Proves the pre-commit hook blocks secrets by making real commits in a
// throwaway repository. Fake secrets are assembled at runtime so that this
// file does not trigger the scanner itself.
import { spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const project = resolve(import.meta.dirname, '..');
const repo = mkdtempSync(join(tmpdir(), 'secret-scan-'));
const modulesLink = join(repo, 'node_modules');

const git = (...args) => spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
const mustGit = (...args) => {
  const result = git(...args);
  if (result.status !== 0) throw new Error(`git ${args.join(' ')}: ${result.stderr}`);
};
const write = (path, text) => {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), text);
};

const googleKey = ['AI', 'za', 'Sy', 'FAKE0fake1FAKE2fake3FAKE4fake5FAKE6'].join('').slice(0, 39);
const genericSecret = 'fake'.repeat(8);
// The scanner ignores malformed keys, so this one is real, unused and discarded.
const pemKey = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
}).privateKey;

const cases = [
  {
    name: 'ordinary file is allowed',
    blocked: false,
    run: () => write('notes.md', 'Fees are $5.\n'),
  },
  {
    name: 'Google key in source',
    blocked: true,
    run: () => write('app.py', `KEY="${googleKey}"\n`),
  },
  {
    name: 'Google key in a path with spaces',
    blocked: true,
    run: () => write('my docs/a b.txt', `${googleKey}\n`),
  },
  {
    name: 'Google key in a force-added .env',
    blocked: true,
    run: () => write('.env', `KEY=${googleKey}\n`),
  },
  {
    name: 'generic hardcoded credential',
    blocked: true,
    run: () => write('c.ts', `const apiKey = "${genericSecret}";\n`),
  },
  { name: 'private key', blocked: true, run: () => write('server.txt', pemKey) },
  {
    name: 'staged key hidden by a clean working copy',
    blocked: true,
    run: () => {
      write('hidden.txt', `${googleKey}\n`);
      mustGit('add', 'hidden.txt');
      write('hidden.txt', 'clean\n');
    },
    alreadyStaged: true,
  },
  {
    name: 'deleting a file is allowed',
    blocked: false,
    run: () => mustGit('rm', '-q', 'notes.md'),
    alreadyStaged: true,
  },
];

let failures = 0;
try {
  for (const path of ['.githooks', '.secretlintrc.json', '.secretlintignore', '.gitignore']) {
    cpSync(join(project, path), join(repo, path), { recursive: true });
  }
  symlinkSync(join(project, 'node_modules'), modulesLink, 'junction');
  mustGit('init', '-q');
  mustGit('config', 'user.name', 'Test');
  mustGit('config', 'user.email', 'test@example.invalid');
  mustGit('config', 'commit.gpgsign', 'false');
  mustGit('config', 'core.hooksPath', '.githooks');

  for (const { name, blocked, run, alreadyStaged } of cases) {
    run();
    if (!alreadyStaged) mustGit('add', '-f', '--all', '--', '.', ':!node_modules');
    const result = git('commit', '-q', '-m', 'test');
    const output = result.stdout + result.stderr;
    // A block must come from a finding, not from the hook crashing.
    const passed = blocked
      ? result.status !== 0 && output.includes('Commit blocked') && /\berror\b/.test(output)
      : result.status === 0;
    const leaked = output.includes(googleKey) || output.includes(genericSecret);
    if (!passed || leaked) {
      failures += 1;
      console.error(`FAIL ${name}${leaked ? ' (secret printed)' : ''}\n${leaked ? '' : output}`);
    } else {
      console.log(`ok   ${name}`);
    }
    if (blocked) {
      mustGit('reset', '-q', '--hard');
    }
  }
} finally {
  unlinkSync(modulesLink); // remove the link first so cleanup cannot follow it
  rmSync(repo, { recursive: true, force: true });
}
console.log(failures ? `${failures} failed` : `${cases.length} passed`);
process.exitCode = failures ? 1 : 0;
