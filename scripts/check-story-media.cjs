// Local preflight. Requires ffmpeg and ffprobe. Never contacts a remote service.
// The generated strips are for visual review, not an automated content verdict.
'use strict';
const {execFileSync}=require('node:child_process');
const {mkdirSync,readFileSync}=require('node:fs');
const {join,resolve}=require('node:path');
const assert=require('node:assert/strict');
const root=resolve(__dirname,'..'), folder=join(root,'assets/discover');
const out=resolve(process.argv[2]||join(root,'work/story-review'));
mkdirSync(out,{recursive:true});
const source=readFileSync(join(root,'sota-deck-home.js'),'utf8');
const keys=JSON.parse(source.match(/var KEYS=(\[[^\]]+\])/)[1].replace(/'/g,'"'));
const cues=JSON.parse(source.match(/var lines=(.+);/)[1]);
const ff=(f,...args)=>execFileSync('ffmpeg',['-v','error','-xerror','-y','-threads','2','-i',f,...args]);
for(const [i,key] of keys.entries()){
  const full=join(folder,key+'.mp4');
  const probe=f=>JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',f])).streams;
  const [video,audio]=probe(full);
  assert.deepEqual([video.width,video.height,+video.duration,+video.nb_frames,audio.codec_name],[704,924,9,216,'aac'],key);
  assert.ok(Math.abs(+audio.duration-9)<.05,key+' voice length');
  const pcm=ff(full,'-vn','-ac','1','-ar','16000','-f','s16le','-');
  for(const [start,end] of [[0,4.4],[4.4,9]]){
    let loud=0;
    for(let j=Math.round(start*16000);j<Math.min(pcm.length/2,end*16000);j++){
      const sample=Math.abs(pcm.readInt16LE(j*2));
      assert.ok(sample<32767,key+' clipped');
      if(sample>800)loud++;
    }
    assert.ok(loud>2000,key+' missing voice in cue at '+start);
  }
  for(const [view,crop] of [['scene','704:528:0:0'],['demo','704:396:0:528']]){
    const [cover]=probe(join(folder,'covers',key+'-'+view+'.webp'));
    assert.deepEqual([cover.width,cover.height],[704,view==='scene'?528:396]);
    const frames=ff(full,'-an','-vf','crop='+crop+',scale=32:24,format=gray','-f','rawvideo','-');
    assert.equal(frames.length,216*768);
    let changed=0;
    for(let j=0;j<frames.length;j+=768){
      const frame=frames.subarray(j,j+768);
      assert.ok(Math.max(...frame)>48,key+' '+view+' black frame '+j/768);
      if(j&&frame.some((x,p)=>Math.abs(x-frames[j-768+p])>8))changed++;
    }
    assert.ok(changed>5,key+' '+view+' insufficient motion');
  }
  const preview=join(folder,'previews',key+'.mp4');
  assert.equal(probe(preview).length,1);
  for(const [file,suffix] of [[full,'film'],[preview,'preview']]){
    ff(file,'-an','-vf','fps=2,scale=300:-2,tile=6x3:padding=3','-frames:v','1',join(out,key+'-'+suffix+'.jpg'));
  }
  console.log(key,cues[i].join(' '));
}
console.log('Review the scene, demo and preview strips alongside both spoken cues in',out);
