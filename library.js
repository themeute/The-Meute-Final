/* Utilitaires + Bibliothèque de documents (accès automatique selon rôle : Fondateur/Membre vs Novice) */
(function(){
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const MU=window.MU=window.MU||{};
MU.$=$;MU.$$=$$;
MU.norm=s=>(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
MU.esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
MU.hash=async function(code,salt){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(code),'PBKDF2',false,['deriveBits']);
  const b=await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:120000,hash:'SHA-256'},k,256);
  return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,32);
};
MU.size=n=>n>1048576?(n/1048576).toFixed(1)+' Mo':Math.max(1,Math.round(n/1024))+' Ko';
let docs=[],cat='all',q='';

async function getJson(u){
  const sep=u.includes('?')?'&':'?';
  const url=navigator.onLine?(u+sep+'_t='+Date.now()):u;
  const r=await fetch(url,{cache:navigator.onLine?'no-store':'default'});
  if(!r.ok)throw 0;
  return r.json();
}

function getCurrentRole(){
  const sess=MU.getSession?MU.getSession():null;
  if(!sess||sess.mode==='guest')return 'invite';
  return sess.role==='novice'?'novice':'membre';
}

async function load(){
  docs=[];
  const byId=new Map();
  const role=getCurrentRole();

  const addDoc=(d,audienceList)=>{
    const key=d.id||d.file;
    const aud=Array.isArray(audienceList)?audienceList:(d.audience||d.lvls||[]);
    if(byId.has(key)){
      const ex=byId.get(key);
      for(const a of aud)if(a&&!ex.aud.includes(a))ex.aud.push(a);
    }else{
      const item=Object.assign({aud:[...aud]},d);
      byId.set(key,item);
      docs.push(item);
    }
  };

  try{
    const idx=await getJson('index.json');
    (idx.docs||[]).forEach(d=>addDoc(d,d.audience||d.lvls||[]));
  }catch(e){}

  if(role==='novice'){
    docs=docs.filter(d=>{
      const a=d.aud||[];
      if(!a.length)return true;
      return a.some(x=>/novice/i.test(String(x)));
    });
  }else if(role==='invite'){
    docs=docs.filter(d=>{
      const a=d.aud||[];
      return !a.length||a.some(x=>/invit/i.test(String(x)));
    });
  }

  render();
  if(navigator.onLine)setTimeout(()=>docs.forEach(d=>fetch(d.file).catch(()=>{})),4000);
}

function snippet(d,terms){
  const t=d.text||'',n=MU.norm(t);let i=-1;
  for(const w of terms){i=n.indexOf(w);if(i>=0)break;}
  if(i<0)return '';
  const a=Math.max(0,i-60),b=Math.min(t.length,i+110);
  return (a>0?'… ':'')+t.slice(a,b)+(b<t.length?' …':'');
}

function render(){
  const list=$('#d-list');if(!list)return;
  const cats=['all',...new Set(docs.map(d=>d.cat))];
  const catsEl=$('#d-cats');
  if(catsEl){
    catsEl.innerHTML=cats.map(c=>'<button type="button" data-c="'+MU.esc(c)+'" class="shrink-0 text-xs px-3 py-2 rounded-full border '+(c===cat?'bg-[#D4AF37] text-[#0B0B0B] border-[#D4AF37]':'border-[#D4AF37]/45 bg-[#0B1F44] text-[#EAEAEA]')+'">'+(c==='all'?'Tous':MU.esc(c))+'</button>').join('');
  }
  const terms=MU.norm(q).split(/\s+/).filter(Boolean);
  let r=docs.filter(d=>(cat==='all'||d.cat===cat)&&terms.every(w=>MU.norm(d.title+' '+d.text).includes(w)));
  r.sort((a,b)=>terms.filter(w=>MU.norm(b.title).includes(w)).length-terms.filter(w=>MU.norm(a.title).includes(w)).length);
  list.innerHTML=r.length?r.map(d=>{
    const sn=terms.length?snippet(d,terms):'';
    return '<a href="'+MU.esc(d.file)+'" target="_blank" rel="noopener" class="block rounded-xl p-4 bg-[#0B1F44] border border-[#D4AF37]/35"><div class="flex justify-between gap-3"><div class="font-semibold text-[#EAEAEA] text-sm no-justify-left">'+MU.esc(d.title)+'</div><div class="text-[#D4AF37] text-xs shrink-0">Ouvrir ›</div></div><div class="text-[11px] text-[#C0C0C0] mt-1">'+MU.esc(d.cat)+' · PDF '+MU.size(d.size||0)+'</div>'+(sn?'<div class="text-xs text-[#C0C0C0] mt-2 italic no-justify-left">'+MU.esc(sn)+'</div>':'')+'</a>';
  }).join(''):'<div class="text-sm text-[#C0C0C0] p-4">Aucun document disponible pour ton profil.</div>';
}

document.addEventListener('input',e=>{if(e.target.id==='d-q'){q=e.target.value;render();}});
document.addEventListener('click',e=>{
  const c=e.target.closest('#d-cats [data-c]');
  if(c){cat=c.dataset.c;render();}
});
MU.docsLoad=load;
document.addEventListener('DOMContentLoaded',load);
})();
