// The Everyday Tools links (25 Dec 2026): in both ☰ menus, and beside the places that refuse a big photo or need a song file.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=f=>fs.readFileSync(require('node:path').join(__dirname,'..',f),'utf8');
const row=/<a class="sx-menu-dimau sx-menu-tools" href="https:\/\/myfiji\.dimau-fintech\.com\/tools\/" target="_blank" rel="noopener">Everyday tools <span aria-hidden="true">↗<\/span><\/a><a class="sx-menu-dimau" /g;
test('both menus have the row, in the app and in the first-paint copy',()=>{assert.equal(read('sota-experience.js').match(row).length,2);const n=read('index.html').match(/class="sx-menu-dimau" /g).length;assert.equal(read('index.html').match(row).length,n);});
test('each upload links to the tool that fixes it',()=>{for(const f of ['profile-photos.js','space-design.js','sere-maker.js'])assert.match(read(f),/myfiji\.dimau-fintech\.com\/tools\/#shrink-photo"/);assert.match(read('sere-maker.js'),/tools\/#cut-sound"/);});
