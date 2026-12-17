/* Espace administrateur : CMS, Accès & Rôles, Registre des membres, Générateur de codes SII, Documents & Publication */
(function(){
const MU=window.MU,$=MU.$,esc=MU.esc;
const CATS=['Textes fondateurs','Procédures et outils','Symboles','Exemples','Autres'];
const KEY='meute.admin';
const GH_TOK_KEY='meute.gh.token';
let S={levels:[],docs:[],mail:'',imported:false,codeHash:'',gh:{owner:'',repo:'',branch:'main'},roleScreens:null,siiMembers:null,deletedCodes:[]},ok=false;
let tab='cms'; /* 'cms' | 'roles' | 'registre' | 'codes' | 'gen' | 'docs' | 'pub' */
let codeFilter='';
let cmsScreen='s-accueil';
let lastGenCode='';
let genRole='membre';
let genTier='fondateur';
let genNum='0009';
let genYear=String(new Date().getFullYear());

try{
  const saved=JSON.parse(localStorage.getItem(KEY)||'{}');
  S=Object.assign(S,saved);
  S.gh=Object.assign({owner:'',repo:'',branch:'main'},saved.gh||{});
}catch(e){}
if(Array.isArray(S.docs)){
  S.docs.forEach(d=>{
    if(!Array.isArray(d.levels))d.levels=d.level?[d.level]:[];
    if(!Array.isArray(d.roles))d.roles=[];
    delete d.level;
  });
}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}};
const getGhTok=()=>{try{return localStorage.getItem(GH_TOK_KEY)||'';}catch(e){return '';}};
const setGhTok=v=>{try{if(v)localStorage.setItem(GH_TOK_KEY,v);else localStorage.removeItem(GH_TOK_KEY);}catch(e){}};
const cfg=()=>window.MEUTE_CONFIG||{};
const cfgHash=()=>cfg().adminHash||S.codeHash||'';
const ghInfo=()=>{
  const c=(cfg().github)||{};
  return {
    owner:(S.gh.owner||c.owner||'').trim(),
    repo:(S.gh.repo||c.repo||'').trim(),
    branch:(S.gh.branch||c.branch||'main').trim()||'main'
  };
};
const rand=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(x=>(x%36).toString(36)).join('');
const slug=s=>MU.norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'doc';

function idb(){return new Promise((res,rej)=>{const r=indexedDB.open('meute-admin',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
async function idbSet(k,v){const d=await idb();return new Promise((res,rej)=>{const t=d.transaction('f','readwrite');t.objectStore('f').put(v,k);t.oncomplete=res;t.onerror=()=>rej(t.error);});}
async function idbGet(k){const d=await idb();return new Promise((res,rej)=>{const r=d.transaction('f').objectStore('f').get(k);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}

const T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=T[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;}
function makeZip(files){
  const enc=new TextEncoder(),parts=[],cd=[];let off=0;
  const d=new Date(),dt=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate())&0xFFFF,tm=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1))&0xFFFF;
  for(const f of files){
    const nm=enc.encode(f.name),crc=crc32(f.data),sz=f.data.length;
    const lh=new DataView(new ArrayBuffer(30));
    lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x0800,true);lh.setUint16(10,tm,true);lh.setUint16(12,dt,true);lh.setUint32(14,crc,true);lh.setUint32(18,sz,true);lh.setUint32(22,sz,true);lh.setUint16(26,nm.length,true);
    parts.push(lh.buffer,nm,f.data);
    const ch=new DataView(new ArrayBuffer(46));
    ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(12,tm,true);ch.setUint16(14,dt,true);ch.setUint32(16,crc,true);ch.setUint32(20,sz,true);ch.setUint32(24,sz,true);ch.setUint16(28,nm.length,true);ch.setUint32(42,off,true);
    cd.push(ch.buffer,nm);off+=30+nm.length+sz;
  }
  let cds=0;cd.forEach(b=>cds+=b.byteLength);
  const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cds,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cd,e.buffer],{type:'application/zip'});
}
MU.makeZip=makeZip;

function loadPdfjs(){return window.pdfjsLib?Promise.resolve():new Promise((res,rej)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';s.onload=()=>{pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';res();};s.onerror=rej;document.head.appendChild(s);});}
async function pdfText(buf){await loadPdfjs();const pdf=await pdfjsLib.getDocument({data:new Uint8Array(buf.slice(0))}).promise;let t='';for(let i=1;i<=pdf.numPages;i++){const p=await pdf.getPage(i);const c=await p.getTextContent();t+=c.items.map(x=>x.str).join(' ')+' ';}return t.replace(/\s+/g,' ').trim();}

const root=()=>$('#adm');
const st=t=>{const e=$('#a-st');if(e)e.textContent=t;};

async function importSite(){
  if(S.imported)return;
  try{
    const j=await (await fetch('index.json?t='+Date.now(),{cache:'no-store'})).json();
    (j.docs||[]).forEach(d=>S.docs.push({
      id:d.id,title:d.title,cat:d.cat,levels:[],roles:Array.isArray(d.audience)?d.audience:[],
      src:'site',file:d.file,out:d.file,size:d.size,text:d.text
    }));
    S.imported=true;save();
  }catch(e){}
}

function getEditableScreensList(){
  return [
    {id:'accueil',title:'Accueil'},
    {id:'textes-fondateurs',title:'Textes Fondateurs'},
    {id:'code-serment',title:'Code & Serment'},
    {id:'symboles-anneaux',title:'Symboles & Anneaux'},
    {id:'gouvernance',title:'Gouvernance'},
    {id:'integration',title:'Intégration'},
    {id:'bibliotheque',title:'Archives'},
    {id:'messagerie',title:'Messagerie'},
    {id:'docs',title:'Documents'},
    {id:'carte',title:'Ma carte'},
    {id:'lupus',title:'LUPUS'}
  ];
}

function getDeletedCodeSet(){
  return new Set((Array.isArray(S.deletedCodes)?S.deletedCodes:[]).map(c=>MU.sii.normalizeCode(c)));
}

function getMergedRoster(){
  const base=Array.isArray(cfg().siiMembers)?cfg().siiMembers:[];
  const custom=Array.isArray(S.siiMembers)?S.siiMembers:[];
  const delSet=getDeletedCodeSet();
  const map=new Map();
  for(const m of base){
    if(m&&m.code){
      const k=MU.sii.normalizeCode(m.code);
      if(!delSet.has(k))map.set(k,Object.assign({},m));
    }
  }
  for(const m of custom){
    if(m&&m.code){
      const k=MU.sii.normalizeCode(m.code);
      if(!delSet.has(k))map.set(k,Object.assign(map.get(k)||{},m));
    }
  }
  return [...map.values()];
}

function toggleBlockRegistryCode(code){
  const k=MU.sii.normalizeCode(code);
  const current=getMergedRoster();
  const found=current.find(x=>MU.sii.normalizeCode(x.code)===k);
  if(!found)return false;
  const nextBlocked=!(found.blocked===true||String(found.status||'').toLowerCase()==='bloqué');
  setMemberRegistryItem(k,Object.assign({},found,{
    code:found.code||k,
    blocked:nextBlocked,
    status:nextBlocked?'Bloqué':'Actif'
  }));
  if(MU.applyRoleVisibility)MU.applyRoleVisibility();
  return nextBlocked;
}

function deleteRegistryCode(code){
  const k=MU.sii.normalizeCode(code);
  const delSet=getDeletedCodeSet();
  delSet.add(k);
  S.deletedCodes=[...delSet];
  if(Array.isArray(S.siiMembers)){
    S.siiMembers=S.siiMembers.filter(x=>MU.sii.normalizeCode(x.code)!==k);
  }
  save();
  if(MU.applyRoleVisibility)MU.applyRoleVisibility();
}

function setMemberRegistryItem(code,patch){
  const k=MU.sii.normalizeCode(code);
  const current=getMergedRoster();
  const idx=current.findIndex(x=>MU.sii.normalizeCode(x.code)===k);
  const item=Object.assign(idx>=0?current[idx]:{code,label:'Membre',role:'membre',tier:'admis',status:'Actif',annee:String(new Date().getFullYear())},patch);
  item.founder=(item.tier==='fondateur');
  item.role=(item.tier==='novice')?'novice':'membre';
  S.siiMembers=current.filter(x=>MU.sii.normalizeCode(x.code)!==k).concat([item]);
  save();
}

function renderRegistreTab(inp){
  const list=getMergedRoster();
  return '<div class="space-y-3">'+
    '<div class="text-xs text-[#C0C0C0] no-justify-left">Registre officiel des membres : indique pour chaque identifiant s’il s’agit d’un <b>Membre Fondateur</b>, d’un <b>Membre Admis</b> ou d’un <b>Novice</b>.</div>'+
    list.map((m,idx)=>{
      const tier=m.tier||(m.founder?'fondateur':(m.role==='novice'?'novice':'admis'));
      return '<div class="rounded-xl p-3.5 bg-[#0B1F44] border border-[#D4AF37]/35 space-y-2">'+
        '<div class="flex items-center justify-between gap-2">'+
          '<span class="text-xs font-bold text-[#D4AF37]" style="font-family:ui-monospace,Menlo,monospace">'+esc(m.code)+'</span>'+
          '<span class="text-[11px] px-2 py-0.5 rounded bg-[#0B0B0B] text-[#EAEAEA] border border-[#D4AF37]/30">'+(tier==='fondateur'?'Membre Fondateur':tier==='novice'?'Novice':'Membre Admis')+'</span>'+
        '</div>'+
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">'+
          '<input data-reg-code="'+esc(m.code)+'" data-reg-f="label" value="'+esc(m.label||'')+'" placeholder="Nom / libellé" class="'+inp+'"/>'+
          '<select data-reg-code="'+esc(m.code)+'" data-reg-f="tier" class="'+inp+'">'+
            '<option value="fondateur"'+(tier==='fondateur'?' selected':'')+'>Membre Fondateur</option>'+
            '<option value="admis"'+(tier==='admis'?' selected':'')+'>Membre Admis</option>'+
            '<option value="novice"'+(tier==='novice'?' selected':'')+'>Novice</option>'+
          '</select>'+
        '</div>'+
      '</div>';
    }).join('')+
  '</div>';
}

function renderGeneratorTab(inp){
  const lab='block text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37] mb-1';
  return '<div class="rounded-xl p-4 bg-[#0B1F44] border border-[#D4AF37]/40 space-y-3">'+
    '<div class="font-serif text-xs tracking-widest text-[#D4AF37] uppercase">Générateur de code SII (Modulo 36)</div>'+
    '<div class="grid grid-cols-2 gap-2">'+
      '<div><label class="'+lab+'">Année (AAAA)</label><input id="gen-year" value="'+esc(genYear)+'" class="'+inp+'"/></div>'+
      '<div><label class="'+lab+'">Matricule (NNNN)</label><input id="gen-num" value="'+esc(genNum)+'" class="'+inp+'"/></div>'+
    '</div>'+
    '<div class="grid grid-cols-2 gap-2">'+
      '<div><label class="'+lab+'">Type d’accès</label><select id="gen-role" class="'+inp+'"><option value="membre"'+(genRole==='membre'?' selected':'')+'>Membre</option><option value="novice"'+(genRole==='novice'?' selected':'')+'>Novice</option></select></div>'+
      '<div><label class="'+lab+'">Statut registre</label><select id="gen-tier" class="'+inp+'"><option value="fondateur"'+(genTier==='fondateur'?' selected':'')+'>Membre Fondateur</option><option value="admis"'+(genTier==='admis'?' selected':'')+'>Membre Admis</option><option value="novice"'+(genTier==='novice'?' selected':'')+'>Novice</option></select></div>'+
    '</div>'+
    '<button id="gen-create-btn" type="button" class="w-full py-3 rounded-lg bg-[#D4AF37] text-[#0B0B0B] font-bold text-xs uppercase tracking-wider">Générer un nouveau code</button>'+
    (lastGenCode
      ? '<div class="p-3 rounded-lg bg-[#0B0B0B] border border-[#D4AF37]/50 space-y-2">'+
          '<div class="text-sm font-bold text-[#D4AF37]" style="font-family:ui-monospace,Menlo,monospace">'+esc(lastGenCode)+'</div>'+
          '<div class="flex gap-2">'+
            '<button id="gen-copy-btn" type="button" class="flex-1 py-2 rounded-lg bg-[#0B1F44] border border-[#D4AF37]/50 text-xs text-[#EAEAEA] font-semibold">Copier</button>'+
            '<button id="gen-add-reg-btn" type="button" class="flex-1 py-2 rounded-lg bg-[#D4AF37] text-[#0B0B0B] text-xs font-bold">Ajouter au registre</button>'+
          '</div>'+
        '</div>'
      : '')+
  '</div>';
}


function renderCodesTab(inp){
  const qNorm=MU.sii.normalizeCode(codeFilter||'');
  const all=getMergedRoster();
  const filtered=qNorm?all.filter(m=>MU.sii.normalizeCode(m.code).includes(qNorm)||String(m.label||'').toUpperCase().includes(codeFilter.toUpperCase())):all;
  const deleted=Array.isArray(S.deletedCodes)?S.deletedCodes:[];
  const lab='block text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37] mb-1';

  return '<div class="space-y-4">'+
    '<div class="rounded-xl p-4 bg-[#0B1F44] border border-[#D4AF37]/40 space-y-3">'+
      '<div class="font-serif text-xs tracking-widest text-[#D4AF37] uppercase">Blocage & Suppression de codes d’accès</div>'+
      '<div class="text-xs text-[#C0C0C0] no-justify-left">Bloque temporairement un code (accès refusé au portail) ou supprime-le définitivement du registre.</div>'+
      '<div>'+
        '<label class="'+lab+'">Filtrer ou cibler un code SII</label>'+
        '<input id="adm-code-filter" value="'+esc(codeFilter)+'" placeholder="Ex. TM-2026-... ou nom" class="'+inp+'"/>'+
      '</div>'+
    '</div>'+
    '<div class="space-y-2.5">'+
      (filtered.length
        ? filtered.map(m=>{
            const isBlocked=(m.blocked===true||String(m.status||'').toLowerCase()==='bloqué');
            return '<div class="rounded-xl p-3.5 bg-[#0B1F44] border '+(isBlocked?'border-red-500/50':'border-[#D4AF37]/35')+' space-y-2.5">'+
              '<div class="flex items-center justify-between gap-2">'+
                '<div>'+
                  '<div class="text-xs font-bold text-[#D4AF37]" style="font-family:ui-monospace,Menlo,monospace">'+esc(m.code)+'</div>'+
                  '<div class="text-xs text-[#C0C0C0]">'+esc(m.label||'Sans libellé')+'</div>'+
                '</div>'+
                '<span class="text-[11px] px-2 py-0.5 rounded font-bold '+(isBlocked?'bg-red-950 text-red-300 border border-red-500/40':'bg-[#0B0B0B] text-[#EAEAEA] border border-[#D4AF37]/30')+'">'+(isBlocked?'BLOQUÉ':'ACTIF')+'</span>'+
              '</div>'+
              '<div class="flex gap-2">'+
                '<button type="button" data-code-block="'+esc(m.code)+'" class="flex-1 py-2 px-3 rounded-lg text-xs font-bold uppercase tracking-wider '+(isBlocked?'bg-[#D4AF37] text-[#0B0B0B]':'bg-[#0B0B0B] text-[#D4AF37] border border-[#D4AF37]/60')+'">'+(isBlocked?'Débloquer':'Bloquer')+'</button>'+
                '<button type="button" data-code-delete="'+esc(m.code)+'" class="py-2 px-3 rounded-lg text-xs font-bold uppercase tracking-wider bg-red-950/80 text-red-200 border border-red-500/50">Supprimer</button>'+
              '</div>'+
            '</div>';
          }).join('')
        : '<div class="rounded-xl p-4 bg-[#0B1F44] border border-[#D4AF37]/30 text-xs text-[#C0C0C0]">Aucun code correspondant.</div>')+
    '</div>'+
    (deleted.length
      ? '<div class="rounded-xl p-4 bg-[#0B1F44] border border-[#D4AF37]/30 space-y-2">'+
          '<div class="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">Codes supprimés ('+deleted.length+')</div>'+
          deleted.map(dc=>'<div class="flex items-center justify-between gap-2 py-1 border-b border-[#D4AF37]/15 last:border-b-0">'+
            '<span class="text-xs text-[#C0C0C0]" style="font-family:ui-monospace,Menlo,monospace">'+esc(dc)+'</span>'+
            '<button type="button" data-code-restore="'+esc(dc)+'" class="text-[11px] px-2.5 py-1 rounded bg-[#0B0B0B] text-[#D4AF37] border border-[#D4AF37]/40 font-semibold">Restaurer</button>'+
          '</div>').join('')+
        '</div>'
      : '')+
  '</div>';
}

function renderRolesTab(){
  const map=MU.getRoleScreens?MU.getRoleScreens():{invite:[],novice:[],membre:[]};
  const screens=getEditableScreensList();
  const roles=[
    {key:'invite',title:'Invité (aperçu, symboles, admission)'},
    {key:'novice',title:'Novice (sans carte, documents dédiés)'},
    {key:'membre',title:'Membre / Fondateur (accès complet)'}
  ];
  return '<div class="space-y-4">'+
    roles.map(r=>{
      const cur=new Set(map[r.key]||[]);
      return '<div class="rounded-xl p-4 bg-[#0B1F44] border border-[#D4AF37]/40 space-y-2.5">'+
        '<div class="font-serif text-xs font-bold tracking-wider text-[#D4AF37] uppercase">'+esc(r.title)+'</div>'+
        '<div class="flex flex-wrap gap-1.5">'+
          screens.map(sc=>{
            const on=cur.has(sc.id);
            return '<button type="button" data-role-toggle="'+r.key+'" data-scr="'+sc.id+'" class="px-2.5 py-1.5 rounded-lg border text-xs '+(on?'bg-[#D4AF37] text-[#0B0B0B] border-[#D4AF37] font-bold':'bg-[#0B0B0B] text-[#C0C0C0] border-[#D4AF37]/30')+'">'+(on?'✓ ':'')+esc(sc.title)+'</button>';
          }).join('')+
        '</div>'+
      '</div>';
    }).join('')+
  '</div>';
}

function renderDocAccess(d,i){
  const roles=Array.isArray(d.roles)?d.roles:[];
  const opts=[
    {k:'membre',lbl:'Membres / Fondateurs'},
    {k:'novice',lbl:'Novices'},
    {k:'invite',lbl:'Invités'}
  ];
  return '<div class="pt-1">'+
    '<div class="text-[11px] uppercase tracking-wider text-[#D4AF37] font-semibold mb-1.5">Public autorisé (si vide : tous)</div>'+
    '<div class="flex flex-wrap gap-1.5">'+
      opts.map(o=>{
        const on=roles.includes(o.k);
        return '<button type="button" data-doc-role-i="'+i+'" data-doc-role="'+o.k+'" class="px-2.5 py-1.5 rounded-lg border text-xs '+(on?'bg-[#D4AF37] text-[#0B0B0B] border-[#D4AF37] font-bold':'bg-[#0B0B0B] text-[#EAEAEA] border-[#D4AF37]/35')+'">'+(on?'✓ ':'')+esc(o.lbl)+'</button>';
      }).join('')+
    '</div>'+
  '</div>';
}

function renderCmsTab(inp){
  const cms=MU.cms;
  if(!cms)return '<div class="text-xs text-[#C0C0C0]">Module éditeur en cours de chargement…</div>';
  const screens=cms.getScreens();
  if(!screens.some(s=>s.id===cmsScreen)&&screens.length)cmsScreen=screens[0].id;
  const texts=cms.getEditableTexts(cmsScreen);
  const additions=cms.getAdditions(cmsScreen);
  const images=cms.getImages();

  return ''+
  '<div class="rounded-xl p-4 mb-5 bg-[#0B1F44] border border-[#D4AF37]/40 space-y-3">'+
    '<div class="flex items-center justify-between gap-2">'+
      '<span class="font-serif text-xs tracking-widest text-[#D4AF37] uppercase">1. Page du site à modifier</span>'+
      '<button type="button" id="cms-preview-page" class="text-[11px] underline text-[#D4AF37]">Voir cette page ›</button>'+
    '</div>'+
    '<select id="cms-screen-sel" class="'+inp+'">'+
      screens.map(s=>'<option value="'+esc(s.id)+'"'+(s.id===cmsScreen?' selected':'')+'>'+esc(s.title)+'</option>').join('')+
    '</select>'+
  '</div>'+

  '<div class="rounded-xl p-4 mb-5 bg-[#0B1F44] border border-[#D4AF37]/40 space-y-3">'+
    '<div class="font-serif text-xs tracking-widest text-[#D4AF37] uppercase">2. Ajouter un nouveau texte ou une image</div>'+
    '<input id="cms-add-title" placeholder="Titre du bloc (optionnel)" class="'+inp+'"/>'+
    '<textarea id="cms-add-body" rows="4" placeholder="Saisis ton nouveau texte ici (il sera automatiquement justifié sur la page)…" class="'+inp+' leading-relaxed"></textarea>'+
    '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">'+
      '<label class="flex items-center justify-center py-2.5 px-3 rounded-lg border border-dashed border-[#D4AF37]/70 text-xs text-[#D4AF37] cursor-pointer text-center">'+
        '<span id="cms-add-file-lbl">＋ Joindre une image (optionnel)</span>'+
        '<input id="cms-add-file" type="file" accept="image/*" class="hidden"/>'+
      '</label>'+
      '<select id="cms-add-pos" class="'+inp+'">'+
        '<option value="bottom">Placer en bas de la page</option>'+
        '<option value="top">Placer en haut de la page</option>'+
      '</select>'+
    '</div>'+
    '<button type="button" id="cms-add-btn" class="w-full py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0B0B] font-bold text-xs uppercase tracking-wider">Ajouter ce bloc à la page</button>'+
    (additions.length?
      '<div class="pt-3 border-t border-[#D4AF37]/20 space-y-2">'+
        '<div class="text-[11px] uppercase tracking-wider text-[#C0C0C0]">Blocs ajoutés sur cette page ('+additions.length+')</div>'+
        additions.map(a=>'<div class="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-[#0B0B0B] border border-[#D4AF37]/25 text-xs">'+
          '<div class="min-w-0">'+
            '<div class="font-semibold text-[#D4AF37] truncate">'+esc(a.title||'(Bloc sans titre)')+'</div>'+
            '<div class="text-[#C0C0C0] line-clamp-2 no-justify-left">'+esc(a.body||(a.src?'Image ajoutée':''))+'</div>'+
          '</div>'+
          '<button type="button" data-cms-del-add="'+esc(a.id)+'" class="shrink-0 text-[#C0C0C0] underline">Supprimer</button>'+
        '</div>').join('')+
      '</div>'
    :'')+
  '</div>'+

  '<div class="rounded-xl p-4 mb-5 bg-[#0B1F44] border border-[#D4AF37]/40 space-y-3">'+
    '<div class="font-serif text-xs tracking-widest text-[#D4AF37] uppercase">3. Modifier les textes existants de cette page ('+texts.length+')</div>'+
    (texts.length?texts.map(t=>'<div class="p-3 rounded-lg bg-[#0B0B0B] border '+(t.modified?'border-[#D4AF37]':'border-[#D4AF37]/25')+' space-y-2">'+
      '<div class="flex items-center justify-between text-[11px]">'+
        '<span class="uppercase tracking-wider text-[#C0C0C0]">Bloc &lt;'+esc(t.tag)+'&gt;'+(t.modified?' · <b class="text-[#D4AF37]">Modifié</b>':'')+'</span>'+
        (t.modified?'<button type="button" data-cms-reset-txt="'+esc(t.id)+'" class="text-[#D4AF37] underline">Rétablir l’original</button>':'')+
      '</div>'+
      '<textarea data-cms-txt="'+esc(t.id)+'" rows="'+(t.value.length>120?4:2)+'" class="'+inp+' leading-relaxed">'+esc(t.value)+'</textarea>'+
    '</div>').join(''):'<div class="text-xs text-[#C0C0C0]">Aucun bloc de texte fixe détecté sur cet écran.</div>')+
  '</div>'+

  '<div class="rounded-xl p-4 mb-5 bg-[#0B1F44] border border-[#D4AF37]/40 space-y-3">'+
    '<div class="font-serif text-xs tracking-widest text-[#D4AF37] uppercase">4. Modifier les images & visuels du site</div>'+
    images.map(im=>'<div class="p-3 rounded-lg bg-[#0B0B0B] border '+(im.modified?'border-[#D4AF37]':'border-[#D4AF37]/25')+' space-y-2.5">'+
      '<div class="flex items-center gap-3">'+
        '<img src="'+esc(im.currentSrc)+'" alt="" class="w-14 h-14 object-contain rounded-lg bg-[#0B1F44] border border-[#D4AF37]/30 shrink-0"/>'+
        '<div class="min-w-0 flex-1">'+
          '<div class="text-xs font-semibold text-[#EAEAEA] truncate">'+esc(im.alt||im.origSrc)+'</div>'+
          '<div class="text-[11px] text-[#C0C0C0] truncate">'+esc(im.origSrc)+'</div>'+
          (im.modified?'<button type="button" data-cms-reset-img="'+esc(im.id)+'" class="text-[11px] text-[#D4AF37] underline mt-1">Rétablir l’image d’origine</button>':'')+
        '</div>'+
      '</div>'+
      '<div class="flex gap-2">'+
        '<label class="flex-1 text-center py-2 px-3 rounded-lg bg-[#0B1F44] border border-[#D4AF37]/50 text-xs text-[#D4AF37] font-semibold cursor-pointer">Remplacer l’image<input type="file" accept="image/*" data-cms-img-file="'+esc(im.id)+'" class="hidden"/></label>'+
      '</div>'+
    '</div>').join('')+
  '</div>';
}

function renderDocsTab(inp){
  return ''+
  '<h3 class="font-serif text-[#D4AF37] tracking-widest text-sm mb-2">DOCUMENTS PDF PAR RÔLE</h3>'+
  '<div class="text-xs text-[#C0C0C0] mb-3 no-justify-left">Les 8 membres fondateurs ont accès à tous les documents. Coche <b>Novices</b>, <b>Membres / Fondateurs</b> ou <b>Invités</b> pour cibler chaque document.</div>'+
  S.docs.map((d,i)=>'<div class="rounded-xl p-3 mb-3 bg-[#0B1F44] border border-[#D4AF37]/30 space-y-2.5">'+
    '<input data-i="'+i+'" data-f="title" value="'+esc(d.title)+'" class="'+inp+'"/>'+
    '<select data-i="'+i+'" data-f="cat" class="'+inp+'">'+CATS.map(c=>'<option'+(c===d.cat?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select>'+
    renderDocAccess(d,i)+
    '<div class="pt-1 border-t border-[#D4AF37]/15 flex justify-end"><button type="button" data-del="'+i+'" class="text-xs text-[#C0C0C0] underline">Retirer ce document</button></div>'+
  '</div>').join('')+
  '<label class="block w-full text-center py-3 rounded-lg border border-dashed border-[#D4AF37] text-[#D4AF37] text-sm mb-6 cursor-pointer">＋ Ajouter des PDF<input id="a-file" type="file" accept="application/pdf" multiple class="hidden"/></label>';
}

function renderPubTab(inp){
  const gh=ghInfo();
  const tok=getGhTok();
  return ''+
  '<h3 class="font-serif text-[#D4AF37] tracking-widest text-sm mb-2">FORMULAIRE DE CANDIDATURE</h3><div class="text-xs text-[#C0C0C0] mb-2">Adresse de réception par défaut.</div><input id="a-mail" type="email" value="'+esc(S.mail||cfg().formEmail||'')+'" class="'+inp+' mb-6"/>'+
  '<h3 class="font-serif text-[#D4AF37] tracking-widest text-sm mb-2">CONNEXION GITHUB (PUBLICATION DIRECTE)</h3>'+
  '<div class="rounded-xl p-3.5 mb-6 bg-[#0B1F44] border border-[#D4AF37]/35 space-y-2.5">'+
    '<div class="grid grid-cols-2 gap-2">'+
      '<input id="a-gh-owner" value="'+esc(gh.owner)+'" placeholder="Utilisateur GitHub" class="'+inp+'"/>'+
      '<input id="a-gh-repo" value="'+esc(gh.repo)+'" placeholder="Nom du dépôt" class="'+inp+'"/>'+
    '</div>'+
    '<div class="grid grid-cols-3 gap-2">'+
      '<input id="a-gh-branch" value="'+esc(gh.branch)+'" placeholder="Branche (main)" class="'+inp+'"/>'+
      '<input id="a-gh-tok" type="password" value="'+esc(tok)+'" placeholder="Jeton GitHub" class="'+inp+' col-span-2"/>'+
    '</div>'+
  '</div>'+
  '<h3 class="font-serif text-[#D4AF37] tracking-widest text-sm mb-2">PUBLIER LES CHANGEMENTS</h3>'+
  '<div class="space-y-2.5">'+
    '<button id="a-pub-gh" type="button" class="w-full py-3.5 rounded-lg bg-[#D4AF37] text-[#0B0B0B] font-bold text-xs uppercase tracking-wider shadow-lg">Publier en direct pour tous les membres</button>'+
    '<button id="a-gen" type="button" class="w-full py-2.5 rounded-lg bg-[#0B1F44] border border-[#D4AF37]/50 text-[#D4AF37] font-semibold text-xs uppercase tracking-wider">Télécharger une sauvegarde complète (.zip)</button>'+
  '</div>';
}

function view(){
  const r=root();if(!r)return;
  if(!ok){
    const first=!cfgHash();
    r.innerHTML='<div class="rounded-xl p-5 bg-[#0B1F44] border border-[#D4AF37]/40"><div class="text-sm text-[#EAEAEA] mb-3 no-justify-left">'+(first?'Première utilisation : crée ton code administrateur (8 caractères minimum). Garde-le précieusement.':'Entre le code administrateur.')+'</div><input id="a-code" type="password" autocomplete="off" class="w-full px-4 py-3 rounded-lg bg-[#0B0B0B] border border-[#D4AF37]/45 text-sm text-[#EAEAEA]" placeholder="Code administrateur"/><button id="a-go" type="button" class="mt-3 w-full py-3 rounded-lg bg-[#D4AF37] text-[#0B0B0B] font-bold text-xs uppercase tracking-wider">'+(first?'Créer le code':'Ouvrir')+'</button><div id="a-msg" class="text-xs text-[#C0C0C0] mt-2"></div></div>';
    return;
  }
  const inp='w-full px-3 py-2 rounded-lg bg-[#0B0B0B] border border-[#D4AF37]/40 text-sm text-[#EAEAEA]';
  const tabBtn=(id,label)=>'<button type="button" data-adm-tab="'+id+'" class="py-2 px-2 rounded-lg text-[11px] font-bold uppercase tracking-wider transition '+(tab===id?'bg-[#D4AF37] text-[#0B0B0B]':'bg-[#0B1F44] text-[#EAEAEA] border border-[#D4AF37]/30')+'">'+label+'</button>';

  r.innerHTML=
  '<div class="flex items-center justify-between gap-2 mb-3 p-3 rounded-xl bg-[#0B1F44] border border-[#D4AF37]/40">'+
    '<div class="text-xs text-[#EAEAEA] no-justify-left"><b class="text-[#D4AF37]">Mode Administrateur actif</b></div>'+
    '<button type="button" id="a-logout" class="text-xs px-2.5 py-1 rounded border border-[#C0C0C0]/40 text-[#C0C0C0] hover:text-[#EAEAEA]">Verrouiller</button>'+
  '</div>'+
  '<div class="grid grid-cols-3 gap-1.5 mb-5">'+
    tabBtn('cms','Pages & Images')+
    tabBtn('roles','Accès & Rôles')+
    tabBtn('registre','Registre')+
    tabBtn('codes','Codes')+
    tabBtn('gen','Générateur')+
    tabBtn('docs','Documents')+
    tabBtn('pub','Publier')+
  '</div>'+
  (tab==='cms'?renderCmsTab(inp):tab==='roles'?renderRolesTab():tab==='registre'?renderRegistreTab(inp):tab==='codes'?renderCodesTab(inp):tab==='gen'?renderGeneratorTab(inp):tab==='docs'?renderDocsTab(inp):renderPubTab(inp))+
  '<div id="a-st" class="text-xs text-[#C0C0C0] mt-3 leading-relaxed no-justify-left"></div>';
}

async function prepareBundle(includeStatic){
  const enc=new TextEncoder(),files=[];
  if(includeStatic){
    st('Préparation des fichiers du site…');
    const sf=await (await fetch('sitefiles.json',{cache:'no-store'})).json();
    for(const n of sf){
      if(n==='site-content.json')continue;
      const r=await fetch(n,{cache:'no-store'});
      if(!r.ok)throw new Error('Fichier introuvable : '+n);
      files.push({name:n,data:new Uint8Array(await r.arrayBuffer()),binary:true});
    }
    files.push({name:'sitefiles.json',data:enc.encode(JSON.stringify(sf)),binary:false});
  }
  const gh=ghInfo();
  const baseCfg=cfg();
  const c=Object.assign({},baseCfg,{
    adminHash:cfgHash(),
    formEmail:S.mail||baseCfg.formEmail||'',
    github:{owner:gh.owner,repo:gh.repo,branch:gh.branch},
    roleScreens:S.roleScreens||baseCfg.roleScreens,
    deletedCodes:S.deletedCodes||[],
    siiMembers:getMergedRoster()
  });
  files.push({name:'config.js',data:enc.encode('/* Réglages de The Meute */\nwindow.MEUTE_CONFIG = '+JSON.stringify(c,null,2)+';\n'),binary:false});

  const activePaths=new Set(['index.json','site-content.json','config.js']);
  if(MU.cms){
    st('Préparation des textes et images personnalisés…');
    const cmsPkg=await MU.cms.exportPackage();
    files.push({name:'site-content.json',data:enc.encode(cmsPkg.jsonText),binary:false});
    for(const mf of cmsPkg.mediaFiles){
      files.push(mf);
      activePaths.add(mf.name);
    }
    for(const am of cmsPkg.activeMedia)activePaths.add(am);
  }

  const pub=[];
  for(let k=0;k<S.docs.length;k++){
    const d=S.docs[k];st('Préparation document '+(k+1)+' / '+S.docs.length+'…');
    let buf=null;
    try{buf=await idbGet(d.id);}catch(e){}
    if(!buf){const r=await fetch(d.file,{cache:'no-store'});if(!r.ok)throw new Error('Document introuvable : '+d.title);buf=await r.arrayBuffer();await idbSet(d.id,buf);}
    d.src='idb';
    if(!d.out)d.out=slug(d.title)+'-'+rand(4)+'.pdf';
    const data=new Uint8Array(buf);
    files.push({name:d.out,data,binary:true});
    activePaths.add(d.out);
    pub.push({
      id:d.id,title:d.title,cat:d.cat,
      audience:Array.isArray(d.roles)?d.roles:[],
      file:d.out,size:data.length,text:d.text||''
    });
  }
  files.push({name:'index.json',data:enc.encode(JSON.stringify({docs:pub})),binary:false});
  save();
  return {files,activePaths,skipped:0};
}

function toBase64(u8){
  let bin='';const chunk=0x8000;
  for(let i=0;i<u8.length;i+=chunk){
    bin+=String.fromCharCode.apply(null,u8.subarray(i,i+chunk));
  }
  return btoa(bin);
}

async function publishGitHub(){
  const gh=ghInfo();
  const tok=getGhTok().trim();
  if(!gh.owner||!gh.repo)throw new Error('Renseigne l’utilisateur et le nom du dépôt GitHub ci-dessus.');
  if(!tok)throw new Error('Renseigne ton jeton d’accès GitHub.');

  const {files,activePaths}=await prepareBundle(false);
  const apiBase='https://api.github.com/repos/'+encodeURIComponent(gh.owner)+'/'+encodeURIComponent(gh.repo);
  const headers={
    'Authorization':'Bearer '+tok,
    'Accept':'application/vnd.github+json',
    'Content-Type':'application/json',
    'X-GitHub-Api-Version':'2022-11-28'
  };

  async function ghReq(path,opts){
    const r=await fetch(apiBase+path,Object.assign({headers},opts||{}));
    const txt=await r.text();
    let data=null;try{data=txt?JSON.parse(txt):null;}catch(e){}
    if(!r.ok)throw new Error('GitHub : '+((data&&data.message)?data.message:('HTTP '+r.status)));
    return data;
  }

  st('Connexion au dépôt GitHub ('+gh.owner+'/'+gh.repo+')…');
  const refData=await ghReq('/git/ref/heads/'+encodeURIComponent(gh.branch));
  const headSha=refData.object.sha;
  const commitData=await ghReq('/git/commits/'+headSha);
  const baseTreeSha=commitData.tree.sha;
  const fullTree=await ghReq('/git/trees/'+baseTreeSha+'?recursive=1');
  const existingManaged=new Map();
  (fullTree.tree||[]).forEach(item=>{
    if(item.type==='blob'&&!item.path.includes('/')&&(item.path.endsWith('.pdf')||item.path==='index.json')){
      existingManaged.set(item.path,item.sha);
    }
  });

  const treeEntries=[];
  for(let i=0;i<files.length;i++){
    const f=files[i];
    if((f.name.endsWith('.pdf')||/\.(png|jpe?g|webp|gif|svg)$/i.test(f.name))&&existingManaged.has(f.name)){
      treeEntries.push({path:f.name,mode:'100644',type:'blob',sha:existingManaged.get(f.name)});
      continue;
    }
    st('Envoi vers GitHub ('+(i+1)+'/'+files.length+') : '+f.name+'…');
    const blobRes=await ghReq('/git/blobs',{method:'POST',body:JSON.stringify({content:toBase64(f.data),encoding:'base64'})});
    treeEntries.push({path:f.name,mode:'100644',type:'blob',sha:blobRes.sha});
  }
  for(const oldPath of existingManaged.keys()){
    if(!activePaths.has(oldPath))treeEntries.push({path:oldPath,mode:'100644',type:'blob',sha:null});
  }

  const newTree=await ghReq('/git/trees',{method:'POST',body:JSON.stringify({base_tree:baseTreeSha,tree:treeEntries})});
  const newCommit=await ghReq('/git/commits',{method:'POST',body:JSON.stringify({message:'Mise à jour The Meute',tree:newTree.sha,parents:[headSha]})});
  await ghReq('/git/refs/heads/'+encodeURIComponent(gh.branch),{method:'PATCH',body:JSON.stringify({sha:newCommit.sha})});
  st('Publié en direct pour tous les utilisateurs.');
}

async function buildZip(){
  const {files}=await prepareBundle(true);
  st('Création de l’archive ZIP…');
  const blob=makeZip(files),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='the-meute-app.zip';document.body.appendChild(a);a.click();a.remove();
  st('Archive téléchargée : the-meute-app.zip ('+MU.size(blob.size)+').');
}

document.addEventListener('click',async e=>{
  const t=e.target;if(!t.closest||!t.closest('#s-admin'))return;
  if(t.id==='a-go'){
    const code=$('#a-code').value,m=$('#a-msg');if(code.length<8&&!cfgHash()){m.textContent='8 caractères minimum.';return;}
    m.textContent='Vérification…';const h=await MU.hash(code,'meute-admin-v1');
    if(!cfgHash()){S.codeHash=h;save();}
    if(h===cfgHash()){
      ok=true;
      if(MU.cms)await MU.cms.enableAdmin();
      await importSite();
      view();
    }else m.textContent='Code incorrect.';
    return;
  }
  if(t.id==='a-logout'){ok=false;if(MU.cms)await MU.cms.disableAdmin();view();return;}
  if(t.dataset.admTab){tab=t.dataset.admTab;view();return;}

  if(t.dataset.roleToggle){
    const rKey=t.dataset.roleToggle;
    const scrId=t.dataset.scr;
    const curMap=Object.assign({},MU.getRoleScreens?MU.getRoleScreens():{});
    const list=new Set(curMap[rKey]||[]);
    if(list.has(scrId))list.delete(scrId);
    else list.add(scrId);
    curMap[rKey]=[...list];
    S.roleScreens=curMap;
    save();
    if(MU.applyRoleVisibility)MU.applyRoleVisibility();
    view();
    return;
  }

  if(t.id==='gen-create-btn'){
    const yr=(($('#gen-year')&&$('#gen-year').value.trim())||genYear).replace(/[^0-9]/g,'').slice(0,4).padEnd(4,'2026');
    const nm=(($('#gen-num')&&$('#gen-num').value.trim())||genNum).replace(/[^0-9A-Z]/gi,'').toUpperCase().slice(0,4).padStart(4,'0');
    const r4=rand(4).toUpperCase();
    const calc=MU.sii.computeCheck('TM'+yr+r4+nm);
    if(calc.ok){
      lastGenCode=calc.formatted;
      genYear=yr;genNum=nm;
      view();
      st('Code généré avec clé Modulo 36 : '+lastGenCode);
    }
    return;
  }

  if(t.id==='gen-copy-btn'&&lastGenCode){
    try{await navigator.clipboard.writeText(lastGenCode);st('Code copié : '+lastGenCode);}catch(err){st('Code : '+lastGenCode);}
    return;
  }

  if(t.dataset.codeBlock){
    const blockedNow=toggleBlockRegistryCode(t.dataset.codeBlock);
    view();
    st((blockedNow?'Code bloqué : ':'Code débloqué : ')+t.dataset.codeBlock);
    return;
  }

  if(t.dataset.codeDelete){
    const cDel=t.dataset.codeDelete;
    deleteRegistryCode(cDel);
    view();
    st('Code supprimé du registre : '+cDel);
    return;
  }

  if(t.dataset.codeRestore){
    const kRest=MU.sii.normalizeCode(t.dataset.codeRestore);
    S.deletedCodes=(S.deletedCodes||[]).filter(x=>MU.sii.normalizeCode(x)!==kRest);
    save();
    view();
    st('Code restauré dans le registre : '+t.dataset.codeRestore);
    return;
  }

    if(t.id==='gen-add-reg-btn'&&lastGenCode){
    const rRole=($('#gen-role')&&$('#gen-role').value)||genRole;
    const rTier=($('#gen-tier')&&$('#gen-tier').value)||genTier;
    setMemberRegistryItem(lastGenCode,{
      code:lastGenCode,
      label:rTier==='fondateur'?'Membre Fondateur':rTier==='novice'?'Novice':'Membre Admis',
      role:rRole,
      tier:rTier,
      num:genNum,
      annee:genYear
    });
    st('Ajouté au registre : '+lastGenCode);
    return;
  }

  if(t.dataset.docRole){
    const d=S.docs[+t.dataset.docRoleI];
    if(d){
      if(!Array.isArray(d.roles))d.roles=[];
      const rk=t.dataset.docRole;
      if(d.roles.includes(rk))d.roles=d.roles.filter(x=>x!==rk);
      else d.roles.push(rk);
      save();
      if(MU.docsLoad)MU.docsLoad();
      view();
    }
    return;
  }

  if(t.id==='cms-preview-page'){if(typeof MU.show==='function')MU.show(cmsScreen.replace(/^s-/,''));return;}
  if(t.id==='cms-add-btn'){
    if(!MU.cms)return;
    const title=$('#cms-add-title').value;
    const body=$('#cms-add-body').value;
    const pos=$('#cms-add-pos').value;
    const fileInp=$('#cms-add-file');
    const file=fileInp&&fileInp.files&&fileInp.files[0]?fileInp.files[0]:null;
    if(!title.trim()&&!body.trim()&&!file){st('Saisis au moins un titre, un texte ou une image.');return;}
    await MU.cms.addBlock({screen:cmsScreen,title,body,file,position:pos});
    view();st('Bloc ajouté à la page.');return;
  }
  if(t.dataset.cmsDelAdd){if(MU.cms)await MU.cms.removeAddition(t.dataset.cmsDelAdd);view();return;}
  if(t.dataset.cmsResetTxt){if(MU.cms)await MU.cms.resetText(t.dataset.cmsResetTxt);view();return;}
  if(t.dataset.cmsResetImg){if(MU.cms)await MU.cms.resetImage(t.dataset.cmsResetImg);view();return;}
  if(t.dataset.del!==undefined){S.docs.splice(+t.dataset.del,1);save();if(MU.docsLoad)MU.docsLoad();view();}
  if(t.id==='a-pub-gh'){t.disabled=true;try{await publishGitHub();}catch(err){st('Échec : '+(err&&err.message||err));}t.disabled=false;}
  if(t.id==='a-gen'){t.disabled=true;try{await buildZip();}catch(err){st('Échec : '+(err&&err.message||err));}t.disabled=false;}
});

document.addEventListener('input',e=>{
  const t=e.target;if(!t||!t.closest||!t.closest('#s-admin'))return;
  if(t.id==='adm-code-filter'){
    codeFilter=t.value;
    const pos=t.selectionStart;
    view();
    const ni=$('#adm-code-filter');
    if(ni){ni.focus();try{ni.setSelectionRange(pos,pos);}catch(err){}}
  }
});
document.addEventListener('change',async e=>{
  const t=e.target;if(!t.closest||!t.closest('#s-admin'))return;
  if(t.dataset.regCode&&t.dataset.regF){
    const patch={};
    patch[t.dataset.regF]=t.value;
    setMemberRegistryItem(t.dataset.regCode,patch);
    view();
    st('Registre mis à jour.');
    return;
  }
  if(t.id==='gen-year'){genYear=t.value.trim();return;}
  if(t.id==='gen-num'){genNum=t.value.trim();return;}
  if(t.id==='gen-role'){genRole=t.value;return;}
  if(t.id==='gen-tier'){genTier=t.value;return;}
  if(t.id==='cms-screen-sel'){cmsScreen=t.value;view();return;}
  if(t.id==='cms-add-file'){const lbl=$('#cms-add-file-lbl');if(lbl)lbl.textContent=(t.files&&t.files[0])?('✓ '+t.files[0].name):'＋ Joindre une image (optionnel)';return;}
  if(t.dataset.cmsTxt){if(MU.cms)await MU.cms.setText(t.dataset.cmsTxt,t.value);view();return;}
  if(t.dataset.cmsImgFile){const f=t.files&&t.files[0];if(f&&MU.cms){await MU.cms.replaceImage(t.dataset.cmsImgFile,f);view();st('Image mise à jour.');}return;}
  if(t.dataset.f){const d=S.docs[+t.dataset.i];d[t.dataset.f]=t.value;save();if(MU.docsLoad)MU.docsLoad();if(t.dataset.f!=='title')view();}
  if(t.id==='a-mail'){S.mail=t.value.trim();save();}
  if(t.id==='a-gh-owner'){S.gh.owner=t.value.trim();save();}
  if(t.id==='a-gh-repo'){S.gh.repo=t.value.trim();save();}
  if(t.id==='a-gh-branch'){S.gh.branch=t.value.trim()||'main';save();}
  if(t.id==='a-gh-tok'){setGhTok(t.value.trim());}
  if(t.id==='a-file'){
    for(const f of [...t.files]){
      st('Lecture de '+f.name+'…');
      const buf=await f.arrayBuffer(),id='u'+Date.now().toString(36)+rand(3);await idbSet(id,buf);
      const d={id,title:f.name.replace(/\.pdf$/i,'').replace(/[_-]+/g,' '),cat:'Autres',roles:[],levels:[],src:'idb',size:f.size,text:''};
      S.docs.push(d);save();if(MU.docsLoad)MU.docsLoad();view();
      try{st('Extraction du texte pour la recherche…');d.text=await pdfText(buf);save();st('');}catch(err){st('Texte non extrait (connexion requise) : la recherche se fera sur le titre seulement.');}
    }
  }
});

MU.adminOpen=()=>{view();};
MU.adminOpenCms=(screenId)=>{if(!ok)return;if(screenId)cmsScreen=screenId;tab='cms';if(typeof MU.show==='function')MU.show('admin');view();};
})();
