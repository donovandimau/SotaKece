'use strict';
// Red team 20 Dec 2026: the share card colour goes into a <style> block, so only a plain hex colour is used.
const test=require('node:test');const assert=require('node:assert/strict');
const share=require('../api/share.js');
const card={id:7,body:'hi',created_at:'2026-11-10T10:00:00Z',like_count:0,reply_count:0,handle:'lusi',display_name:'Lusi',avatar_emoji:'🌺'};
const css=a=>share.postPage({...card,accent:a},'0123456789abcdef0123456789abcdef',Date.parse('2026-11-10T12:00:00Z')).html.match(/<style>\.post[\s\S]*?<\/style>/)[0];
test('a real colour is kept',()=>{assert.match(css('#E76F51'),/background:#E76F5122;/);});
test('anything else falls back to the default colour',()=>{
  for(const bad of ['red;}body{display:none','#fff;background:url(//x)','#E76F51}*{x:y','#abc',null]){
    const c=css(bad);assert.match(c,/background:#4FA8D822;/,String(bad));assert.doesNotMatch(c,/display:none|url\(|\*\{x/);
  }
});
