export const AUDIO_BASE='https://xnxmumbvgtmlpenutlii.supabase.co/storage/v1/object/public/fiji-audio/';
export const CATALOGUE_URL='https://fijihistory.com/shared-music/catalogue.json';
/* Church songs live in the Fijian Bible's worship list. Sota Kece plays every song, church songs included
   (the owner, 12 Dec 2026), so that list is added as Church playlists. If it cannot load, the rest still plays. */
export const WORSHIP_URL='https://fijianbible.com/shared-music/worship-catalogue.json';
const WORSHIP_BASE='https://fijianbible.com/shared-music/';
const CHURCH={methodist:'Church · Methodist',catholic:'Church · Catholic'},CHURCH_OTHER='Church · Gospel';
const SONG=/^(?:fiji-default-soundtrack|fiji-(?:remix|song)-\d{2,3})\.mp3$/,HYMN=/^(?:worship\/)?worship-[a-z0-9][a-z0-9-]{0,79}\.mp3$/;
const mediaUrl=path=>path.startsWith('worship/')?WORSHIP_BASE+path:AUDIO_BASE+path;
const KEY='dimau.shared-music.catalogue.v1',TTL=300000;
let saved=null,pending=null;
export function validateCatalogue(value){
  if(!value||value.version!==1||!Array.isArray(value.tracks)||value.tracks.length<1||value.tracks.length>999)throw Error('Music catalogue unavailable.');
  const ids=new Set(),paths=new Set();
  return Object.freeze(value.tracks.map(t=>{
    if(!t||typeof t.id!=='string'||!/^[a-z0-9][a-z0-9-]{0,79}$/.test(t.id)||ids.has(t.id)||typeof t.title!=='string'||!t.title.trim()||t.title.length>250||typeof t.path!=='string'||!(SONG.test(t.path)||HYMN.test(t.path))||paths.has(t.path)||!Number.isSafeInteger(t.size)||t.size<1||t.size>262144000||t.type!=='audio/mpeg'||(t.fileName!==undefined&&(typeof t.fileName!=='string'||!t.fileName.trim()||t.fileName.length>250||/[\u0000-\u001f\u007f]/.test(t.fileName)))||(t.playlist!==undefined&&(typeof t.playlist!=='string'||!t.playlist.trim()||t.playlist.length>80||/[\u0000-\u001f\u007f]/.test(t.playlist)))||t.url!==undefined)throw Error('Music catalogue unavailable.');
    ids.add(t.id);paths.add(t.path);
    const cover=t.artworkUrl||t.coverUrl||t.artwork;
    const artwork=typeof cover==='string' && /^https:\/\//i.test(cover) && cover.length<2048 ? {artworkUrl:cover} : {};
    return Object.freeze({id:t.id,title:t.title.trim(),path:t.path,fileName:t.fileName?.trim()||t.path,size:t.size,type:t.type,playlist:t.playlist?.trim()||OTHER,url:mediaUrl(t.path),...artwork});
  }));
}
export const ALL='All songs',OTHER='Dimau Mix';
export function playlists(tracks){const names=[];for(const t of tracks)if(!names.includes(t.playlist))names.push(t.playlist);return names;}
/* The Bible's worship list, turned into Church playlists. Ids that clash with a song id are skipped. */
export function worshipTracks(value,taken=new Set(),usedPaths=new Set(),room=500){
  if(!value||value.version!==1||!Array.isArray(value.tracks)||value.tracks.length>500)return [];
  const out=[],paths=new Set(usedPaths);
  for(const t of value.tracks){
    if(out.length>=room)break;
    if(!t||typeof t.id!=='string'||!/^[a-z0-9][a-z0-9-]{0,79}$/.test(t.id)||taken.has(t.id)||typeof t.title!=='string'||!t.title.trim()||t.title.length>250||typeof t.path!=='string'||!HYMN.test(t.path)||paths.has(t.path)||!Number.isSafeInteger(t.size)||t.size<1||t.size>262144000||t.type!=='audio/mpeg')continue;
    taken.add(t.id);paths.add(t.path);
    out.push({id:t.id,title:t.title.trim(),path:t.path,...(typeof t.fileName==='string'&&t.fileName.trim()&&t.fileName.length<=250&&!/[\u0000-\u001f\u007f]/.test(t.fileName)?{fileName:t.fileName}:{}),size:t.size,type:'audio/mpeg',playlist:CHURCH[t.church]||CHURCH_OTHER});
  }
  return out;
}
async function worshipList(signal){
  try{const r=await globalThis.fetch(WORSHIP_URL,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache',signal});return r&&r.ok?await r.json():null;}catch(_){return null;}
}
const raw=tracks=>tracks.map(({id,title,path,fileName,size,type,playlist,artworkUrl})=>({id,title,path,fileName,size,type,playlist,...(artworkUrl?{artworkUrl}:{})}));
function cached(){
  if(saved)return saved;
  try{const value=JSON.parse(globalThis.localStorage.getItem(KEY));if(value&&Number.isFinite(value.savedAt)&&value.savedAt>0&&value.savedAt<=Date.now()){saved={tracks:validateCatalogue(value),savedAt:value.savedAt,partial:value.partial===true};}}catch(_){}
  return saved;
}
export async function loadCatalogue({force=false,onMain}={}){
  if(pending)return pending;
  const previous=cached();
  if(!force&&previous&&!previous.partial&&Date.now()-previous.savedAt<TTL)return {tracks:previous.tracks,source:'cache',stale:false};
  const request=(async()=>{
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
    try{
      let waiting=true;
      const hymns=worshipList(controller.signal).finally(()=>{waiting=false;});
      const response=await globalThis.fetch(CATALOGUE_URL,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache',signal:controller.signal});
      if(!response.ok)throw Error('Music catalogue unavailable.');
      const main=await response.json(),primary=validateCatalogue(main);
      // A slow optional feed must not block listening to validated main tracks.
      if(waiting)onMain?.(primary);
      const worship=await hymns;
      const church=worshipTracks(worship,new Set(main.tracks.map(t=>t.id)),new Set(main.tracks.map(t=>t.path)),999-main.tracks.length);
      let partial=worship?.version!==1||!Array.isArray(worship?.tracks)||worship.tracks.length>500;
      let tracks=primary;
      if(church.length){
        try{tracks=validateCatalogue({version:1,tracks:[...main.tracks,...church]});}catch(_){partial=true;}
      }else if(worship?.tracks?.length&&main.tracks.length<999)partial=true;
      // Do not replace a complete offline copy with a partial catalogue.
      if(!partial||!previous||previous.partial){
        saved={tracks,savedAt:Date.now(),partial};
        try{globalThis.localStorage.setItem(KEY,JSON.stringify({version:1,savedAt:saved.savedAt,partial,tracks:raw(tracks)}));}catch(_){}
      }
      return {tracks,source:'network',stale:false,partial};
    }catch(_){if(previous)return {tracks:previous.tracks,source:'cache',stale:true,partial:!!previous.partial};throw Error('Music could not connect. Please try again.');}
    finally{clearTimeout(timeout);}
  })();
  pending=request;
  try{return await request;}finally{if(pending===request)pending=null;}
}
