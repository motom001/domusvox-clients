// Checks the store listing against Athom's App Store guidelines, so a
// review does not bounce on things a test can catch.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (p) => readFileSync(join(root, p), 'utf8');
const json = (p) => JSON.parse(read(p));
const app = json('.homeycompose/app.json');
const LANGS = ['en', 'de'];
const URL_RE = /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:app|de|com|org|net|io)\b/i;
const EMOJI_RE = /\p{Extended_Pictographic}/u;

test('README has no URLs, headers or lists', () => {
  for (const file of ['README.txt', 'README.de.txt']) {
    const text = read(file);
    assert.doesNotMatch(text, URL_RE, `${file} contains a URL`);
    assert.doesNotMatch(text, /^\s*(?:[-*•#]|\d+\.)\s/m, `${file} contains a list or header`);
    const paragraphs = text.trim().split(/\n\s*\n/);
    assert.ok(paragraphs.length <= 2, `${file} has more than two paragraphs`);
  }
});

test('description is a short tagline without the app name', () => {
  for (const lang of LANGS) {
    const d = app.description[lang];
    assert.ok(d, `description.${lang} missing`);
    assert.ok(d.length <= 80, `description.${lang} too long`);
    assert.doesNotMatch(d, /domusvox|homey/i, `description.${lang} repeats a name`);
  }
});

test('name, description and tags are translated', () => {
  for (const lang of LANGS) {
    assert.ok(app.name[lang], `name.${lang} missing`);
    assert.ok(app.tags?.[lang]?.length, `tags.${lang} missing`);
  }
  assert.ok(app.brandColor, 'brandColor missing');
});

test('versions match and the changelog has the current version', () => {
  const pkg = json('package.json');
  assert.equal(pkg.version, app.version);
  const entry = json('.homeychangelog.json')[app.version];
  assert.ok(entry, `.homeychangelog.json has no entry for ${app.version}`);
  for (const lang of LANGS) {
    assert.ok(entry[lang], `changelog ${app.version}.${lang} missing`);
    assert.ok(entry[lang].length <= 400, `changelog ${app.version}.${lang} too long`);
    assert.doesNotMatch(entry[lang], EMOJI_RE);
  }
});

const md5 = (p) => createHash('md5').update(readFileSync(join(root, p))).digest('hex');
const drivers = readdirSync(join(root, 'drivers'));

test('every driver has its own icon and images, not the app ones', () => {
  const seen = new Map();
  const own = (p) => {
    const h = md5(p);
    assert.ok(!seen.has(h), `${p} is the same file as ${seen.get(h)}`);
    seen.set(h, p);
  };
  own('assets/icon.svg');
  for (const size of ['small', 'large', 'xlarge']) own(`assets/images/${size}.png`);
  for (const d of drivers) {
    own(`drivers/${d}/assets/icon.svg`);
    for (const size of ['small', 'large', 'xlarge']) own(`drivers/${d}/assets/images/${size}.png`);
  }
});

test('flow titles are translated and free of When/Then wording', () => {
  const dir = join(root, '.homeycompose', 'flow');
  if (!existsSync(dir)) return;
  for (const kind of readdirSync(dir)) {
    for (const f of readdirSync(join(dir, kind))) {
      const card = JSON.parse(readFileSync(join(dir, kind, f), 'utf8'));
      for (const lang of LANGS) {
        const t = card.titleFormatted?.[lang] ?? card.title?.[lang];
        assert.ok(t, `${kind}/${f} title.${lang} missing`);
        assert.doesNotMatch(t, /^(when|and|then|wenn|und|dann)\b|[()]/i, `${kind}/${f} title.${lang}`);
      }
    }
  }
});

test('locale files have the same keys', () => {
  const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v, `${p}${k}.`) : [`${p}${k}`]).sort();
  const [first, ...rest] = LANGS.map((l) => keys(json(`locales/${l}.json`)));
  for (const r of rest) assert.deepEqual(r, first);
});
