// Discover deck (Donovan approved 13 Dec 2026, pilot FijiLearn #504): the shared dimau-deck.js, byte for byte,
// on Home only, with the public pages' own photos at their own shape (1200x800), loaded, preloaded and cached offline.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html'), sw = read('sw.js'), home = read('sota-deck-home.js');

test('dimau-deck.js is the shared copy, unchanged (git blob 10d30a5)', () => {
  const buf = fs.readFileSync(path.join(root, 'dimau-deck.js'));
  const blob = crypto.createHash('sha1').update('blob ' + buf.length + '\0').update(buf).digest('hex');
  assert.equal(blob, '10d30a50192696ee82ad7e035014b8edfc91ae36');
});

test('the page loads the deck after the shared files, preloads it and the worker keeps it', () => {
  const pre = html.match(/var pre="([^"]+)"/)[1];
  for (const f of ['/dimau-deck.js?v=20261223-deck33', '/sota-deck-home.js?v=20270101-pairs']) {
    assert.ok(pre.split(' ').includes(f), f + ' is preloaded');
    assert.ok(html.includes('<script src="' + f + '" defer></script>'), f + ' is loaded');
  }
  assert.ok(html.indexOf('/dimau-deck.js?v=') < html.indexOf('/sota-deck-home.js?v='), 'component before the mount');
  assert.match(sw, /'\/dimau-deck\.js','\/sota-deck-home\.js'\];/);
});

test('Home only, real page photos at their own shape, each card opens its page', () => {
  assert.match(home, /data-world-page'\)==='home'&&app\.getAttribute\('data-front-page'\)==='home'/);
  assert.match(home, /ratio:800\/1200/);
  const keys = JSON.parse(home.match(/var KEYS=(\[[^\]]+\])/)[1].replace(/'/g, '"'));
  assert.ok(keys.length >= 5);
  for (const k of keys) {
    const f = path.join(root, 'assets/page-scenes-dec01b', k + '-1200.webp');
    assert.ok(fs.existsSync(f), k + ' photo exists');
    const b = fs.readFileSync(f); // WebP VP8 / VP8L / VP8X size check: every photo is 1200x800
    const t = b.toString('ascii', 12, 16); let w, h;
    if (t === 'VP8X') { w = 1 + b.readUIntLE(24, 3); h = 1 + b.readUIntLE(27, 3); }
    else if (t === 'VP8 ') { w = b.readUInt16LE(26) & 0x3fff; h = b.readUInt16LE(28) & 0x3fff; }
    else { const n = b.readUInt32LE(21); w = 1 + (n & 0x3fff); h = 1 + ((n >> 14) & 0x3fff); }
    assert.deepEqual([w, h], [1200, 800], k + ' is 1200x800');
  }
  assert.match(home, /href:'#'\+k/);
  assert.doesNotMatch(home, /\.svg/);
});

test('every Discover destination has a fast-start film with video, narration and two caption cues', () => {
  const keys = JSON.parse(home.match(/var KEYS=(\[[^\]]+\])/)[1].replace(/'/g, '"'));
  const lines = JSON.parse(home.match(/var lines=(.+);/)[1]);
  assert.equal(lines.length, keys.length);
  keys.forEach((key, i) => {
    const data = fs.readFileSync(path.join(root, 'assets/discover', key + '.mp4'));
    assert.ok(data.indexOf('moov') > 0 && data.indexOf('moov') < data.indexOf('mdat'), key);
    assert.ok(data.includes('avc1') && data.includes('mp4a') && data.includes('soun'), key);
    assert.equal(lines[i].length, 2);
    assert.ok(lines[i].every(line => line.trim().length > 0));
  });
});

test('the six stories have distinct scene and demonstration posters with no background streams',()=>{
  const keys = JSON.parse(home.match(/var KEYS=(\[[^\]]+\])/)[1].replace(/'/g, '"'));
  const seen=new Set();
  for(const key of keys) for(const view of ['scene','demo']){
    const image=fs.readFileSync(path.join(root,'assets/discover/covers',key+'-'+view+'.webp'));
    assert.equal(image.toString('ascii',8,12),'WEBP');
    seen.add(crypto.createHash('sha256').update(image).digest('hex'));
  }
  assert.equal(seen.size,12);
  assert.doesNotMatch(home,/discover\/previews/);
});

test('legacy silent previews stay small and playable for older installed clients',()=>{
  for(const key of ['people','talanoa','music','profile','skins','world']){
    const clip=fs.readFileSync(path.join(root,'assets/discover/previews',key+'.mp4'));
    assert.ok(clip.indexOf('moov')>0&&clip.indexOf('moov')<clip.indexOf('mdat'),key);
    assert.ok(clip.includes('avc1')&&!clip.includes('soun'),key);
    assert.ok(clip.length<300000,key);
  }
});
