/* Public examples only. These controls cannot submit forms or access account data. */
(() => {
  'use strict';
  const entries = {
  "people": [
    "How a connection starts",
    [
      "Find",
      "friends",
      "Check you have the right person."
    ],
    [
      "Invite",
      "music",
      "Send an invitation only to someone you recognise."
    ],
    [
      "Reply",
      "beach",
      "Let the other person decide whether to connect."
    ]
  ],
  "talanoa": [
    "Before a conversation",
    [
      "Room",
      "friends",
      "Find the group you want to speak to."
    ],
    [
      "People",
      "beach",
      "Check who is part of the conversation."
    ],
    [
      "Share",
      "music",
      "Share only what belongs in this group."
    ]
  ],
  "music": [
    "Build a listening session",
    [
      "Find",
      "music",
      "Start with a song in the library."
    ],
    [
      "Listen",
      "beach",
      "Use the player to listen before choosing another track."
    ],
    [
      "Queue",
      "friends",
      "Review the order before inviting others."
    ]
  ],
  "profile": [
    "Make a space yours",
    [
      "Look",
      "beach",
      "Choose a look for the room."
    ],
    [
      "Sound",
      "music",
      "Pick the music you want to hear."
    ],
    [
      "People",
      "friends",
      "Check who you want to welcome."
    ]
  ],
  "world": [
    "Explore the rooms",
    [
      "Place",
      "beach",
      "Find a space you want to explore."
    ],
    [
      "Music",
      "music",
      "Check what is playing."
    ],
    [
      "People",
      "friends",
      "Choose whether to join the conversation."
    ]
  ],
  "skins": [
    "Set a mood",
    [
      "Room",
      "beach",
      "Choose a room style."
    ],
    [
      "Preview",
      "music",
      "Check that you can still read the player controls."
    ],
    [
      "Choose",
      "friends",
      "Keep the style that works for you."
    ]
  ],
  "call": [
    "Before joining a call",
    [
      "Invite",
      "friends",
      "Check who shared this room."
    ],
    [
      "Audio",
      "music",
      "Choose whether to use your microphone."
    ],
    [
      "Picture",
      "beach",
      "Check the camera preview before joining."
    ]
  ],
  "communications": [
    "Choose the audience",
    [
      "Person",
      "friends",
      "Check the recipient."
    ],
    [
      "Village",
      "beach",
      "Review who belongs to the group."
    ],
    [
      "Message",
      "music",
      "Keep private details out of shared rooms."
    ]
  ],
  "motion": [
    "Build a motion study",
    [
      "Photo",
      "beach",
      "Choose a picture you have permission to use."
    ],
    [
      "Motion",
      "music",
      "Try one movement at a time."
    ],
    [
      "Review",
      "friends",
      "Preview the result before sharing."
    ]
  ],
  "song-scratch": [
    "Make a song reveal",
    [
      "Song",
      "music",
      "Start with a track you can share."
    ],
    [
      "Cover",
      "beach",
      "Pick a cover for the reveal."
    ],
    [
      "Try it",
      "friends",
      "Preview the scratch surface before sending it."
    ]
  ],
  "sere": [
    "Pair a voice and a photo",
    [
      "Picture",
      "beach",
      "Use a photo you have permission to animate."
    ],
    [
      "Sound",
      "music",
      "Choose a song you can use."
    ],
    [
      "Review",
      "friends",
      "Check the preview before sharing it."
    ]
  ],
  "link": [
    "Connecting to Mataka",
    [
      "Account",
      "friends",
      "Check the account on this phone."
    ],
    [
      "Access",
      "music",
      "Read what the connection shares."
    ],
    [
      "Choice",
      "beach",
      "Only continue if you want this link."
    ]
  ],
  "privacy": [
    "Follow a post",
    [
      "Create",
      "beach",
      "Review what information is stored."
    ],
    [
      "Audience",
      "friends",
      "See who can view what you share."
    ],
    [
      "Keep",
      "music",
      "Check retention and removal options."
    ]
  ],
  "data-deletion": [
    "Removing data",
    [
      "Review",
      "friends",
      "Check the account before you start."
    ],
    [
      "Keep",
      "music",
      "Save anything you want to retain."
    ],
    [
      "Remove",
      "beach",
      "Follow the steps below when you are ready."
    ]
  ],
  "terms": [
    "Before you share",
    [
      "Account",
      "friends",
      "Review your account responsibilities."
    ],
    [
      "Music",
      "music",
      "Check the rules for songs and recordings."
    ],
    [
      "Photos",
      "beach",
      "Check permissions before you post."
    ]
  ]
};
  const scenes = {
  "friends": "/assets/friends.jpg",
  "music": "/assets/music.jpg",
  "beach": "/assets/beach.jpg"
};
  const slot = 'room-story';
  const css = `
    :host{display:block;margin:14px auto 20px;min-width:0;width:min(100%,900px);grid-column:1/-1;flex-basis:100%;container-type:inline-size}
    *{box-sizing:border-box}
    .story{display:grid;align-items:center;gap:12px;padding:12px;color:#fff7e5;background:#142f39;border-radius:10px;text-align:left;font:400 16px/1.4 system-ui,sans-serif;letter-spacing:normal}
    .trail{display:flex;gap:6px;position:relative;align-items:stretch}
    button{position:relative;display:flex;flex:1;flex-direction:column;align-items:center;justify-content:center;min-width:0;min-height:46px;color:inherit;padding:0 1px 6px;border:2px solid transparent;border-radius:6px;background:transparent;font:650 clamp(12px,4cqw,16px)/1.2 system-ui,sans-serif;cursor:pointer;overflow-wrap:anywhere}
    button[aria-pressed=true]{color:#14242e;background:#ffd780;border-color:#ffd780}
    button:focus-visible{outline:3px solid #fff7e5;outline-offset:2px}
    button:hover{text-decoration:underline}
    img{display:block;width:100%;height:auto;object-fit:contain;border-radius:4px}
    button img{margin-bottom:6px}
    .mark{display:flex;width:100%;align-items:center;gap:3px;margin:4px 0 6px;font:700 12px/1.65 system-ui}
    .mark::before,.mark::after{content:'';height:2px;background:currentColor;opacity:.6;flex:1}
    button:first-child .mark::before,button:last-child .mark::after{visibility:hidden}
    .mark b{width:21px;border:1px solid;border-radius:50%}
    .copy strong{font:700 clamp(17px,3cqw,22px)/1.2 Georgia,serif}
    .copy p{margin:6px 0 0;font:400 16px/1.35 system-ui,sans-serif}
    .copy{padding:0 3px}
    .feature{display:none}
    .feature{display:block;max-height:200px;width:auto;max-width:100%;margin:auto}.mark{margin-bottom:4px}
 @container(min-width:550px){.story{grid-template-columns:minmax(0,.8fr) minmax(0,1.3fr);gap:10px 18px}.feature{grid-row:1/3;width:100%;max-height:220px}.trail{align-self:end}.copy{align-self:start}}
 .feature{max-height:166px}.mark b{border-radius:0;border:none}.story{border-top:3px solid #54cfba}
    @media print{ :host{display:none} }
  `;
  function showGuide(target, key) {
    if (!target || !Object.prototype.hasOwnProperty.call(entries,key)) return;
    const prev=target.querySelector(':scope > .'+slot);
    if (prev?.dataset.guide===key) return;
    const [heading,...choices]=entries[key];
    const holder=document.createElement('div');
    holder.className=slot;
    holder.dataset.guide=key;
    holder.lang='en';
    const root=holder.attachShadow({mode:'open'});
    const element=(tag,cls,text)=>{
      const node=document.createElement(tag);
      if(cls)node.className=cls;
      if(text)node.textContent=text;
      return node;
    };
    const style=element('style','',css);
    const story=element('div','story');
    story.setAttribute('role','group');
    story.setAttribute('aria-label',heading);
    const feature=element('img','feature');
    feature.alt='';
    const trail=element('div','trail');
    const copy=element('div','copy');
    const detail=element('p');
    detail.setAttribute('role','status');
    copy.append(element('strong','',heading),detail);
    const buttons=choices.map(([label,photo],i)=>{
      const option=element('button');
      option.type='button';
      const marker=element('span','mark');
      marker.setAttribute('aria-hidden','true');
      marker.append(element('b','',String(i+1)));
      if (!true) {
        const image=element('img');
        image.alt='';
        image.src=scenes[photo]||photo;
        image.loading='lazy';
        option.append(image);
      }
      option.append(marker,element('span','',label));
      option.addEventListener('click',()=>select(i));
      trail.append(option);
      return option;
    });
    function select(i){
      const [label,photo,explanation]=choices[i];
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      if (true) feature.src=scenes[photo]||photo;
      detail.textContent=explanation;
    }
    select(0);
    story.append(feature,trail,copy);
    root.append(style,story);
    if(prev)prev.replaceWith(holder);
    else target.prepend(holder);
  }
  const page=location.pathname.includes('/sere/')?'sere':location.pathname.split('/').pop().replace(/\.html$/,'');
  if (page&&page!=='index'){
    const host=document.querySelector('#crLobby,main');
    if(host){
      showGuide(host,page);
      if(page==='sere')new MutationObserver(()=>showGuide(host,page)).observe(host,{childList:true});
    }
    return;
  }
  function sync(){
    const root=document.getElementById('sx-content');
    if(root)for(const panel of root.querySelectorAll('[data-sx-page]'))showGuide(panel,panel.dataset.sxPage);
    const member=document.querySelector('#view.sx-member-content');
    if(member){
      const key=location.hash.slice(1).split('?')[0];
      showGuide(member,({pulse:'profile',friends:'people',wall:'talanoa',room:'profile'})[key]||key||'profile');
    }
  }
  const app=document.querySelector('#app');
  if(app)new MutationObserver(sync).observe(app,{childList:true,subtree:true});
  sync();
})();
