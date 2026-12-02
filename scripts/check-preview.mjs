import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function until(probe, description) {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const result = await probe();
    if (result) return result;
    await delay(50);
  }
  assert.fail(`Timed out waiting for ${description}`);
}

test('preview retains template edits after content and asset rebuilds', {timeout:20000}, async t => {
  const fixture = await mkdtemp(join(tmpdir(), 'mcgregor-preview-'));
  let child;
  t.after(async () => {
    if (child && child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
    await rm(fixture, {recursive:true, force:true});
  });

  await Promise.all(['scripts','content','assets'].map(name => mkdir(join(fixture, name))));
  await Promise.all([
    cp(join(root, 'scripts/preview.mjs'), join(fixture, 'scripts/preview.mjs')),
    cp(join(root, 'content/profile.json'), join(fixture, 'content/profile.json')),
    cp(join(root, 'content/projects.json'), join(fixture, 'content/projects.json')),
    cp(join(root, 'assets/site.css'), join(fixture, 'assets/site.css'))
  ]);

  const source = await readFile(join(root, 'scripts/build.mjs'), 'utf8');
  const renamed = source.replace('export function build() {', 'function buildPages() {');
  assert.notEqual(renamed, source, 'The fixture needs the exported page builder');
  function template(version) {
    return `${renamed}\nexport function build() {
      const result = buildPages();
      const about = resolve(result.output, 'about/index.html');
      const html = readFileSync(about, 'utf8').replace('</head>', '<!-- preview-template: ${version} --></head>');
      writeFileSync(about, html);
      return result;
    }\n`;
  }
  const templateFile = join(fixture, 'scripts/build.mjs');
  await writeFile(templateFile, template('one'));

  let logs = '';
  child = spawn(process.execPath, ['scripts/preview.mjs'], {
    cwd:fixture,
    env:{...process.env, PORT:'0'},
    stdio:['ignore','pipe','pipe']
  });
  child.stdout.on('data', data => {logs += data.toString();});
  child.stderr.on('data', data => {logs += data.toString();});
  const url = await until(() => {
    if (child.exitCode !== null) throw new Error(`Preview exited unexpectedly: ${logs}`);
    return logs.match(/Local: (http:\/\/127\.0\.0\.1:\d+)/)?.[1];
  }, 'the isolated preview to start');

  async function read(route) {
    try {
      const response = await fetch(new URL(route, url), {signal:AbortSignal.timeout(1000)});
      return response.ok ? response.text() : '';
    } catch {
      return '';
    }
  }
  assert((await read('/about/')).includes('preview-template: one'));

  await writeFile(templateFile, template('two'));
  await until(async () => (await read('/about/')).includes('preview-template: two'), 'a template edit to rebuild the preview');

  const profileFile = join(fixture, 'content/profile.json');
  const profile = JSON.parse(await readFile(profileFile, 'utf8'));
  profile.about[0] = 'Updated profile copy after a template edit.';
  await writeFile(profileFile, JSON.stringify(profile));
  await until(async () => {
    const html = await read('/about/');
    return html.includes(profile.about[0]) && html.includes('preview-template: two');
  }, 'a content edit to retain the latest template');

  const css = await readFile(join(fixture, 'assets/site.css'), 'utf8');
  await writeFile(join(fixture, 'assets/site.css'), `${css}\n/* asset reload probe */\n`);
  await until(async () => (await read('/assets/site.css')).includes('asset reload probe'), 'an asset edit to rebuild');
  assert((await read('/about/')).includes('preview-template: two'), 'Asset rebuilds must retain the latest template');
});
