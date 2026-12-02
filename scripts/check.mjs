import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { build, root } from './build.mjs';

const {pages, projects, output} = build();
const legacyPaths = JSON.parse(readFileSync(resolve(root, 'content/legacy-paths.json'), 'utf8'));
for (const path of legacyPaths) assert(pages.has(path), `Missing original URL: ${path}`);
assert.equal(projects.filter(p => p.archived).length, 39, 'Preserve the complete original project archive');
assert(pages.has('/teamflow/'), 'Teamflow must have a project page');
assert(pages.get('/').includes('href="/teamflow/"'), 'Teamflow must be discoverable on the homepage');

let references = 0;
for (const [path, html] of pages) {
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${path}: one main heading`);
  assert(html.includes('<html lang="en">'), `${path}: document language`);
  assert(html.includes('name="viewport"'), `${path}: responsive viewport`);
  assert(html.includes(`rel="canonical" href="https://mcgregor.codes${path}"`), `${path}: page-specific canonical`);
  assert.equal((html.match(/<script[\s>]/gi) || []).length, 1, `${path}: only the local enhancement script`);
  assert(html.includes('<script defer src="/assets/site.js"></script>'), `${path}: local progressive enhancements`);
  assert(!/undefined|\[object Object\]/.test(html), `${path}: no missing template data`);
  assert(!/Head of Engineering|job hunt|job search|Ashby|230,?000|60 major awards|current stack includes/i.test(html), `${path}: no private or obsolete profile copy`);
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]));
  assert.equal(ids.size, [...html.matchAll(/\sid="([^"]+)"/g)].length, `${path}: no duplicate IDs`);
  for (const match of html.matchAll(/\s(?:href|src|poster|data-src)="([^"]+)"/g)) {
    const value = match[1];
    if (value.startsWith('mailto:') || value.startsWith('https:')) continue;
    assert(value.startsWith('/') || value.startsWith('#'), `${path}: unexpected URL ${value}`);
    const [target, fragment] = value.split('#');
    if (target.startsWith('/assets/')) {
      assert(existsSync(resolve(output, `.${target}`)), `${path}: missing asset ${target}`);
    } else {
      const targetPage = target || path;
      assert(pages.has(targetPage), `${path}: broken internal link ${value}`);
      if (fragment) assert(pages.get(targetPage).includes(`id="${fragment}"`), `${path}: missing fragment ${value}`);
    }
    references++;
  }
  for (const match of html.matchAll(/<img\s([^>]+)>/g)) {
    assert(/\balt="[^"]*"/.test(match[1]), `${path}: images need an alt attribute`);
    assert(/\bwidth="[1-9]\d*"/.test(match[1]) && /\bheight="[1-9]\d*"/.test(match[1]), `${path}: images need dimensions`);
  }
  for (const match of html.matchAll(/srcset="([^"]+)"/g)) {
    for (const candidate of match[1].split(',')) {
      const source = candidate.trim().split(/\s+/)[0];
      assert(existsSync(resolve(output, `.${source}`)), `${path}: missing responsive image ${source}`);
    }
  }
  for (const match of html.matchAll(/<video\s([^>]+)>/g)) {
    assert(/\bcontrols\b/.test(match[1]) || /\bid="preview-/.test(match[1]), `${path}: accessible video or preview controls`);
    assert(/preload="none"/.test(match[1]), `${path}: defer video downloads`);
    assert(!/\bautoplay\b/.test(match[1]), `${path}: no automatic video playback`);
  }
}

const allowedAssets = /\.(webp|jpg|png|mp4|woff2|svg|css|js)$/;
function checkAssets(path) {
  for (const entry of readdirSync(path, {withFileTypes:true})) {
    const file = resolve(path, entry.name);
    if (entry.isDirectory()) checkAssets(file);
    else assert(allowedAssets.test(entry.name), `Unexpected published asset: ${file}`);
  }
}
checkAssets(resolve(output, 'assets'));
assert(!existsSync(resolve(output, '.env')), 'Credentials must never be published');
assert(!existsSync(resolve(output, 'temp')), 'Working exports must never be published');
const css = readFileSync(resolve(output, 'assets/site.css'), 'utf8');
assert(css.includes(':focus-visible') && css.includes('.skip-link:focus'), 'Keyboard focus and skip navigation');
assert(css.includes('prefers-reduced-motion'), 'Respect reduced-motion preferences');
console.log(`Verified ${pages.size} pages, ${legacyPaths.length} original URLs, ${references} local references, responsive media, metadata, and private-copy exclusions.`);
