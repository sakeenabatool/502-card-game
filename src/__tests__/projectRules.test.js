// Checks the CLAUDE.md project constraints over the source files: JavaScript only (no TypeScript),
// no gradients, no dark mode code, no emojis, and a pure engine with no React or Expo imports.
const fs = require('fs');
const path = require('path');

const ROOT = process.cwd(); // Jest runs from the project root
const SKIP = new Set(['node_modules', '.git', '.expo', 'dist', 'assets']);

function listFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP.has(entry.name)) return [];
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : [full];
  });
}

const all = listFiles(ROOT);
const code = all.filter((f) => /\.(js|json)$/.test(f) && !f.endsWith('package-lock.json'));
const read = (f) => fs.readFileSync(f, 'utf8');
const rel = (f) => path.relative(ROOT, f);
const THIS_FILE = path.join('src', '__tests__', 'projectRules.test.js');

describe('project constraints', () => {
  it('has no TypeScript files or tsconfig', () => {
    expect(all.filter((f) => /\.tsx?$|tsconfig/.test(f)).map(rel)).toEqual([]);
  });

  it('has no gradients and no dark mode code', () => {
    const offenders = code
      .filter((f) => rel(f) !== THIS_FILE)
      .filter((f) => /gradient|useColorScheme|prefers-color-scheme|"userInterfaceStyle":\s*"(dark|automatic)"/i.test(read(f)));
    expect(offenders.map(rel)).toEqual([]);
  });

  it('has no emojis in code', () => {
    const emoji = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;
    expect(code.filter((f) => emoji.test(read(f))).map(rel)).toEqual([]);
  });

  it('keeps the engine pure: only relative imports, no React or Expo', () => {
    const engine = code.filter((f) => rel(f).startsWith(path.join('src', 'engine')));
    const imports = engine.flatMap((f) => [...read(f).matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]));
    expect(imports.length).toBeGreaterThan(0);
    expect(imports.filter((source) => !source.startsWith('.'))).toEqual([]);
  });
});
