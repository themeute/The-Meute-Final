/* CMS & Personnalisation du site — Réservé exclusivement à l'administrateur authentifié */
(function(){
const MU=window.MU=window.MU||{};
const DB_NAME='meute-cms';
const STORE='media';
const LS_KEY='meute.cms.draft';
let published={edits:{},additions:[],images:{}};
let draft=null;
let isAdmin=false;
let activeScreen='';

function openDb(){
  return new Promise((res,rej)=>{
    const r=indexedDB.open(DB_NAME,1);
    r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE);};
    r.onsuccess=()=>res(r.result);
    r.onerror=()=>rej(r.error);
  });
}
async function mediaSet(id,blob){
  const db=await openDb();
  return new Promise((res,rej)=>{
    const t=db.transaction(STORE,'readwrite');
    t.objectStore(STORE).put(blob,id);
    t.oncomplete=res;
    t.onerror=()=>rej(t.error);
  });
}
async function mediaGet(id){
  const db=await openDb();
  return new Promise((res,rej)=>{
    const r=db.transaction(STORE).objectStore(STORE).get(id);
    r.onsuccess=()=>res(r.result||null);
    r.onerror=()=>rej(r.error);
  });
}
async function mediaDel(id){
  const db=await openDb();
  return new Promise((res,rej)=>{
    const t=db.transaction(STORE,'readwrite');
    t.objectStore(STORE).delete(id);
    t.oncomplete=res;
    t.onerror=()=>rej(t.error);
  });
}

function loadDraft(){
  try{
    const raw=localStorage.getItem(LS_KEY);
    if(raw){
      const p=JSON.parse(raw);
      draft={
        edits:p.edits&&typeof p.edits==='object'?p.edits:{},
        additions:Array.isArray(p.additions)?p.additions:[],
        images:p.images&&typeof p.images==='object'?p.images:{}
      };
    }
  }catch(e){}
}
function saveDraft(){
  if(!draft)return;
  try{localStorage.setItem(LS_KEY,JSON.stringify(draft));}catch(e){}
}
function currentData(){
  return (isAdmin&&draft)?draft:published;
}

/* Attribution d'identifiants stables aux blocs modifiables et images de chaque écran */
function indexDom(){
  document.querySelectorAll('.screen').forEach(scr=>{
    const sid=scr.id||'screen';
    let ti=0;
    scr.querySelectorAll('h1,h2,h3,h4,p,.editorial-text,.article-body,.justified-block').forEach(el=>{
      if(el.closest('#adm')||el.closest('#l-msgs')||el.closest('#d-list')||el.closest('#k-root')||el.closest('.cms-added-block')||el.closest('#cms-toolbar'))return;
      if(el.querySelector('input,select,textarea'))return;
      const txt=(el.textContent||'').trim();
      if(!txt)return;
      if(!el.dataset.cmsId){
        el.dataset.cmsId=sid+':t:'+(ti++);
        el.dataset.cmsOrig=el.innerHTML;
      }
    });
  });
  let ii=0;
  document.querySelectorAll('img').forEach(img=>{
    if(img.closest('#adm')||img.closest('.cms-added-block'))return;
    if(!img.dataset.cmsImg){
      const parentScr=img.closest('.screen');
      const prefix=parentScr?parentScr.id:'global';
      img.dataset.cmsImg=prefix+':img:'+(ii++);
      img.dataset.cmsOrigSrc=img.getAttribute('src')||'';
      img.dataset.cmsOrigAlt=img.getAttribute('alt')||'';
    }
  });
}

const objectUrls=new Map();
async function resolveImgSrc(entry){
  if(!entry)return '';
  if(entry.mediaId){
    if(objectUrls.has(entry.mediaId))return objectUrls.get(entry.mediaId);
    try{
      const blob=await mediaGet(entry.mediaId);
      if(blob){
        const u=URL.createObjectURL(blob);
        objectUrls.set(entry.mediaId,u);
        return u;
      }
    }catch(e){}
  }
  return entry.src||'';
}

function getScreenContainer(scr){
  return scr.querySelector(':scope > div')||scr;
}

async function applyCms(){
  indexDom();
  const data=currentData();

  /* 1. Textes existants modifiés */
  document.querySelectorAll('[data-cms-id]').forEach(el=>{
    const id=el.dataset.cmsId;
    if(Object.prototype.hasOwnProperty.call(data.edits,id)){
      el.textContent=data.edits[id];
    }else if(el.dataset.cmsOrig!==undefined){
      el.innerHTML=el.dataset.cmsOrig;
    }
  });

  /* 2. Images existantes modifiées */
  for(const img of document.querySelectorAll('[data-cms-img]')){
    const id=img.dataset.cmsImg;
    const ov=data.images[id];
    if(ov){
      const src=await resolveImgSrc(ov);
      if(src)img.src=src;
      if(ov.alt!==undefined)img.alt=ov.alt;
    }else if(img.dataset.cmsOrigSrc){
      img.src=img.dataset.cmsOrigSrc;
      img.alt=img.dataset.cmsOrigAlt||'';
    }
  }

  /* 3. Blocs de texte et d'images ajoutés par l'administrateur */
  document.querySelectorAll('.cms-added-block').forEach(n=>n.remove());
  for(const item of (data.additions||[])){
    const scr=document.getElementById(item.screen);
    if(!scr)continue;
    const host=getScreenContainer(scr);
    const wrap=document.createElement('div');
    wrap.className='cms-added-block rounded-xl p-5 my-4 bg-[#0B1F44] border border-[#D4AF37]/35 space-y-3';
    wrap.dataset.addId=item.id;

    if(item.title){
      const h=document.createElement('h3');
      h.className='font-serif text-base font-bold tracking-wider text-[#D4AF37] no-justify-left';
      h.textContent=item.title;
      wrap.appendChild(h);
    }
    if(item.mediaId||item.src){
      const src=await resolveImgSrc(item);
      if(src){
        const figure=document.createElement('div');
        figure.className='overflow-hidden rounded-lg border border-[#D4AF37]/30 bg-[#0B0B0B]';
        const im=document.createElement('img');
        im.src=src;
        im.alt=item.alt||item.title||'Illustration The Meute';
        im.className='w-full max-h-96 object-contain mx-auto block';
        figure.appendChild(im);
        wrap.appendChild(figure);
      }
    }
    if(item.body){
      item.body.split(/\n{2,}/).forEach(para=>{
        const clean=para.trim();
        if(!clean)return;
        const p=document.createElement('p');
        p.className='text-sm text-[#EAEAEA] leading-relaxed editorial-text';
        p.textContent=clean;
        wrap.appendChild(p);
      });
    }
    if(item.position==='top'){
      const firstChild=host.firstElementChild;
      if(firstChild&&firstChild.nextSibling)host.insertBefore(wrap,firstChild.nextSibling);
      else host.prepend(wrap);
    }else{
      host.appendChild(wrap);
    }
  }
  updateToolbar();
}

/* Barre flottante réservée uniquement quand l'administrateur est connecté */
function updateToolbar(){
  let bar=document.getElementById('cms-toolbar');
  if(!isAdmin){
    if(bar)bar.remove();
    return;
  }
  if(!bar){
    bar=document.createElement('div');
    bar.id='cms-toolbar';
    bar.className='fixed bottom-20 right-4 z-50 flex items-center gap-2 rounded-full bg-[#0B1F44] border border-[#D4AF37] px-3.5 py-2 shadow-2xl';
    bar.innerHTML='<span class="w-2 h-2 rounded-full bg-[#D4AF37] animate-pulse"></span>'+
      '<button type="button" id="cms-quick-edit" class="text-xs font-bold text-[#D4AF37] tracking-wider uppercase">Éditer cette page</button>';
    document.body.appendChild(bar);
    bar.querySelector('#cms-quick-edit').onclick=()=>{
      const scr=document.querySelector('.screen.active')||document.querySelector('.screen:not(.hidden)');
      const sid=scr?scr.id:'s-accueil';
      if(typeof MU.adminOpenCms==='function')MU.adminOpenCms(sid);
    };
  }
}

async function init(){
  loadDraft();
  try{
    const url=navigator.onLine?('site-content.json?_t='+Date.now()):'site-content.json';
    const r=await fetch(url,{cache:navigator.onLine?'no-store':'default'});
    if(r.ok){
      const j=await r.json();
      published={
        edits:j.edits&&typeof j.edits==='object'?j.edits:{},
        additions:Array.isArray(j.additions)?j.additions:[],
        images:j.images&&typeof j.images==='object'?j.images:{}
      };
    }
  }catch(e){}
  await applyCms();
}

/* API exposée uniquement à admin.js */
MU.cms={
  enableAdmin:async function(){
    isAdmin=true;
    if(!draft){
      draft=JSON.parse(JSON.stringify(published));
      saveDraft();
    }
    await applyCms();
  },
  disableAdmin:async function(){
    isAdmin=false;
    await applyCms();
  },
  isAdmin:()=>isAdmin,
  getScreens:function(){
    indexDom();
    return [...document.querySelectorAll('.screen')]
      .filter(s=>s.id&&s.id!=='s-admin')
      .map(s=>({id:s.id,title:s.dataset.title||s.id.replace(/^s-/,'')}));
  },
  getEditableTexts:function(screenId){
    indexDom();
    const scr=document.getElementById(screenId);
    if(!scr)return [];
    const data=currentData();
    return [...scr.querySelectorAll('[data-cms-id]')].map(el=>{
      const id=el.dataset.cmsId;
      const orig=el.dataset.cmsOrig||'';
      const tmp=document.createElement('div');tmp.innerHTML=orig;
      const origText=(tmp.textContent||'').trim();
      const val=Object.prototype.hasOwnProperty.call(data.edits,id)?data.edits[id]:origText;
      return {
        id,
        tag:el.tagName.toLowerCase(),
        original:origText,
        value:val,
        modified:Object.prototype.hasOwnProperty.call(data.edits,id)
      };
    });
  },
  setText:async function(id,val){
    if(!isAdmin)return;
    draft.edits[id]=val;
    saveDraft();
    await applyCms();
  },
  resetText:async function(id){
    if(!isAdmin)return;
    delete draft.edits[id];
    saveDraft();
    await applyCms();
  },
  getAdditions:function(screenId){
    const data=currentData();
    return (data.additions||[]).filter(a=>!screenId||a.screen===screenId);
  },
  addBlock:async function({screen,title,body,file,alt,position}){
    if(!isAdmin)return;
    const id='blk-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    let mediaId='',ext='';
    if(file){
      ext=(file.name.split('.').pop()||'png').toLowerCase().replace(/[^a-z0-9]/g,'')||'png';
      mediaId='m-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)+'.'+ext;
      await mediaSet(mediaId,file);
    }
    draft.additions.push({
      id,
      screen:screen||'s-accueil',
      title:(title||'').trim(),
      body:(body||'').trim(),
      mediaId,
      src:mediaId?mediaId:'',
      alt:(alt||'').trim(),
      position:position==='top'?'top':'bottom'
    });
    saveDraft();
    await applyCms();
  },
  removeAddition:async function(id){
    if(!isAdmin)return;
    const idx=draft.additions.findIndex(a=>a.id===id);
    if(idx>=0){
      const item=draft.additions[idx];
      if(item.mediaId){try{await mediaDel(item.mediaId);}catch(e){}}
      draft.additions.splice(idx,1);
      saveDraft();
      await applyCms();
    }
  },
  getImages:function(){
    indexDom();
    const data=currentData();
    return [...document.querySelectorAll('[data-cms-img]')].map(img=>{
      const id=img.dataset.cmsImg;
      const ov=data.images[id];
      return {
        id,
        origSrc:img.dataset.cmsOrigSrc||'',
        currentSrc:img.getAttribute('src')||'',
        alt:ov&&ov.alt!==undefined?ov.alt:(img.dataset.cmsOrigAlt||''),
        modified:Boolean(ov)
      };
    });
  },
  replaceImage:async function(id,file,alt){
    if(!isAdmin)return;
    const prev=draft.images[id];
    let mediaId=prev?prev.mediaId:'';
    let src=prev?prev.src:'';
    if(file){
      if(mediaId){try{await mediaDel(mediaId);}catch(e){}}
      const ext=(file.name.split('.').pop()||'png').toLowerCase().replace(/[^a-z0-9]/g,'')||'png';
      mediaId='img-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)+'.'+ext;
      await mediaSet(mediaId,file);
      src=mediaId;
    }
    draft.images[id]={
      mediaId,
      src,
      alt:alt!==undefined?alt:(prev?prev.alt:'')
    };
    saveDraft();
    await applyCms();
  },
  resetImage:async function(id){
    if(!isAdmin)return;
    const prev=draft.images[id];
    if(prev&&prev.mediaId){try{await mediaDel(prev.mediaId);}catch(e){}}
    delete draft.images[id];
    saveDraft();
    await applyCms();
  },
  resetAllDraft:async function(){
    if(!isAdmin)return;
    draft=JSON.parse(JSON.stringify(published));
    saveDraft();
    await applyCms();
  },
  /* Prépare site-content.json et tous les fichiers média pour le ZIP ou la publication GitHub */
  exportPackage:async function(){
    const data=JSON.parse(JSON.stringify(currentData()));
    const mediaFiles=[];
    const activeMedia=new Set();

    for(const imgId of Object.keys(data.images||{})){
      const entry=data.images[imgId];
      if(entry&&entry.mediaId){
        const path=entry.mediaId;
        entry.src=path;
        activeMedia.add(path);
        const blob=await mediaGet(entry.mediaId);
        if(blob){
          mediaFiles.push({name:path,data:new Uint8Array(await blob.arrayBuffer()),binary:true});
        }
        delete entry.mediaId;
      }else if(entry&&entry.src&&entry.src){
        activeMedia.add(entry.src);
      }
    }

    for(const item of (data.additions||[])){
      if(item.mediaId){
        const path=item.mediaId;
        item.src=path;
        activeMedia.add(path);
        const blob=await mediaGet(item.mediaId);
        if(blob){
          mediaFiles.push({name:path,data:new Uint8Array(await blob.arrayBuffer()),binary:true});
        }
        delete item.mediaId;
      }else if(item.src&&item.src){
        activeMedia.add(item.src);
      }
    }

    return {
      jsonText:JSON.stringify(data,null,2),
      mediaFiles,
      activeMedia
    };
  }
};

document.addEventListener('DOMContentLoaded',init);
})();
