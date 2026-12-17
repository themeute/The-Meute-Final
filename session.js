/* Portail d'entrée (Invité / Membre), Algorithme SII Modulo 36 & Visibilité par rôle */
(function(){
const MU=window.MU=window.MU||{};
const q=s=>document.querySelector(s);
const SESSION_KEY='meute.session.v1';
const PROFILES_KEY='meute.member.profiles.v1';

function charVal(ch){
  const u=String(ch||'').toUpperCase();
  if(u>='0'&&u<='9')return u.charCodeAt(0)-48;
  if(u>='A'&&u<='Z')return u.charCodeAt(0)-65+10;
  return -1;
}
function valChar(n){
  const r=((n%36)+36)%36;
  return r<10?String(r):String.fromCharCode(65+r-10);
}
function normalizeCode(raw){
  return String(raw||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
}
function computeCheck(codeOrBase){
  const clean=normalizeCode(codeOrBase);
  const base=clean.length===15?clean.slice(0,14):clean;
  if(base.length!==14)return {ok:false,reason:'Longueur attendue : 14 caractères avant la clé.'};
  let sum=0;
  for(let i=0;i<14;i++){
    const v=charVal(base[i]);
    if(v<0)return {ok:false,reason:'Caractère invalide.'};
    sum+=v*(i+1);
  }
  const rem=sum%36;
  const check=valChar(rem);
  const formatted=base.slice(0,2)+'-'+base.slice(2,6)+'-'+base.slice(6,10)+'-'+base.slice(10,14)+'-'+check;
  return {ok:true,sum,rem,check,formatted,base};
}
function verifyFullCode(raw){
  const clean=normalizeCode(raw);
  if(clean.length!==15)return {valid:false,reason:'Format attendu : TM-AAAA-XXXX-NNNN-C'};
  const calc=computeCheck(clean.slice(0,14));
  if(!calc.ok)return {valid:false,reason:calc.reason};
  const given=clean[14];
  return {
    valid:given===calc.check,
    expected:calc.check,
    given,
    formatted:calc.formatted,
    reason:given===calc.check?'':'Clé de contrôle invalide.'
  };
}

MU.sii={normalizeCode,computeCheck,verifyFullCode};

function getRoster(){
  const cfg=window.MEUTE_CONFIG||{};
  let custom=[];
  try{
    const adm=JSON.parse(localStorage.getItem('meute.admin')||'{}');
    if(Array.isArray(adm.siiMembers))custom=adm.siiMembers;
  }catch(e){}
  const base=Array.isArray(cfg.siiMembers)?cfg.siiMembers:[];
  const map=new Map();
  for(const m of base){
    if(m&&m.code)map.set(normalizeCode(m.code),Object.assign({},m));
  }
  for(const m of custom){
    if(m&&m.code){
      const k=normalizeCode(m.code);
      map.set(k,Object.assign(map.get(k)||{},m));
    }
  }
  return [...map.values()];
}
MU.getSiiRoster=getRoster;

function getRoleScreens(){
  const cfg=window.MEUTE_CONFIG||{};
  const def=cfg.roleScreens||{
    invite:['accueil','symboles-anneaux','integration','admin'],
    novice:['accueil','textes-fondateurs','code-serment','symboles-anneaux','gouvernance','integration','docs','lupus','admin'],
    membre:['accueil','textes-fondateurs','code-serment','symboles-anneaux','gouvernance','integration','bibliotheque','messagerie','docs','carte','lupus','admin']
  };
  try{
    const adm=JSON.parse(localStorage.getItem('meute.admin')||'{}');
    if(adm.roleScreens&&typeof adm.roleScreens==='object'){
      return {
        invite:Array.isArray(adm.roleScreens.invite)?adm.roleScreens.invite:def.invite,
        novice:Array.isArray(adm.roleScreens.novice)?adm.roleScreens.novice:def.novice,
        membre:Array.isArray(adm.roleScreens.membre)?adm.roleScreens.membre:def.membre
      };
    }
  }catch(e){}
  return def;
}
MU.getRoleScreens=getRoleScreens;

function loadSession(){
  try{
    const s=JSON.parse(sessionStorage.getItem(SESSION_KEY)||localStorage.getItem(SESSION_KEY)||'null');
    if(s&&s.mode)return s;
  }catch(e){}
  return null;
}
function saveSession(s){
  try{
    sessionStorage.setItem(SESSION_KEY,JSON.stringify(s));
    localStorage.setItem(SESSION_KEY,JSON.stringify(s));
  }catch(e){}
}
function clearSession(){
  try{
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
  }catch(e){}
}

function getMemberProfile(code){
  const k=normalizeCode(code);
  try{
    const all=JSON.parse(localStorage.getItem(PROFILES_KEY)||'{}');
    return all[k]||null;
  }catch(e){return null;}
}
function setMemberProfile(code,prof){
  const k=normalizeCode(code);
  try{
    const all=JSON.parse(localStorage.getItem(PROFILES_KEY)||'{}');
    all[k]=prof;
    localStorage.setItem(PROFILES_KEY,JSON.stringify(all));
  }catch(e){}
}
MU.getMemberProfile=getMemberProfile;
MU.setMemberProfile=setMemberProfile;
MU.getSession=loadSession;

function applyRoleVisibility(){
  let sess=loadSession();
  if(sess&&sess.mode==='member'&&sess.code){
    const k=normalizeCode(sess.code);
    let admData={};
    try{admData=JSON.parse(localStorage.getItem('meute.admin')||'{}')||{};}catch(e){}
    const deletedSet=new Set(Array.isArray(admData.deletedCodes)?admData.deletedCodes.map(normalizeCode):[]);
    const roster=getRoster();
    const found=roster.find(m=>normalizeCode(m.code)===k);
    if(deletedSet.has(k)||!found||found.blocked===true||String(found.status||'').toLowerCase()==='bloqué'){
      clearSession();
      sess=null;
    }
  }
  const role=!sess?'invite':(sess.mode==='member'?(sess.role||'membre'):'invite');
  const map=getRoleScreens();
  const allowed=new Set(map[role]||map.invite||['accueil','symboles-anneaux','integration']);
  allowed.add('admin');

  document.querySelectorAll('[data-go]').forEach(el=>{
    const target=el.getAttribute('data-go');
    if(!target)return;
    el.classList.toggle('hidden',!allowed.has(target));
  });

  const activeScr=document.querySelector('.screen.active');
  if(activeScr){
    const sid=activeScr.id.replace(/^s-/,'');
    if(!allowed.has(sid)&&typeof MU.show==='function'){
      MU.show('accueil');
    }
  }
  if(MU.docsLoad)MU.docsLoad();
  if(MU.onRoleUpdated)MU.onRoleUpdated(sess);
}
MU.applyRoleVisibility=applyRoleVisibility;

function showGate(show){
  const g=q('#portal-gate');
  if(!g)return;
  g.style.display=show?'flex':'none';
  if(show){
    const inp=q('#gate-member-code');
    if(inp)setTimeout(()=>{try{inp.focus();}catch(e){}},60);
  }
}
MU.openPortalGate=()=>{
  const box=q('#gate-member-box');
  if(box)box.style.display='block';
  const msg=q('#gate-msg');
  if(msg)msg.textContent='';
  showGate(true);
};

function enterGuest(){
  saveSession({mode:'guest',role:'invite',at:Date.now()});
  showGate(false);
  applyRoleVisibility();
  if(typeof MU.show==='function')MU.show('accueil');
}

function enterMemberWithCode(rawCode){
  const msg=q('#gate-msg');
  const ver=verifyFullCode(rawCode);
  if(!ver.valid){
    if(msg)msg.textContent='Code invalide : '+(ver.reason||'Vérifie ton identifiant.');
    return;
  }
  let admData={};
  try{admData=JSON.parse(localStorage.getItem('meute.admin')||'{}')||{};}catch(e){}
  const deletedSet=new Set(Array.isArray(admData.deletedCodes)?admData.deletedCodes.map(normalizeCode):[]);
  if(deletedSet.has(normalizeCode(ver.formatted))){
    if(msg)msg.textContent='Ce code d’accès a été supprimé par l’administration.';
    return;
  }
  const roster=getRoster();
  const found=roster.find(m=>normalizeCode(m.code)===normalizeCode(ver.formatted));
  if(!found){
    if(msg)msg.textContent='Code non reconnu dans le registre officiel de The Meute.';
    return;
  }
  if(found.blocked===true||String(found.status||'').toLowerCase()==='bloqué'){
    if(msg)msg.textContent='Ce code d’accès est actuellement bloqué par l’administration.';
    return;
  }
  const role=found.role==='novice'?'novice':'membre';
  const sess={
    mode:'member',
    role,
    code:ver.formatted,
    label:found.label||(role==='novice'?'Novice':'Membre'),
    founder:Boolean(found.founder),
    num:found.num||'',
    annee:found.annee||String(new Date().getFullYear()),
    at:Date.now()
  };
  saveSession(sess);
  if(msg)msg.textContent='';
  showGate(false);
  applyRoleVisibility();
  if(role==='novice'){
    if(typeof MU.show==='function')MU.show('accueil');
  }else{
    if(typeof MU.show==='function')MU.show('carte');
  }
}

document.addEventListener('click',e=>{
  const t=e.target;
  if(!t)return;
  if(t.id==='gate-guest-btn'||(t.closest&&t.closest('#gate-guest-btn'))){
    enterGuest();
  }else if(t.id==='gate-member-toggle'||(t.closest&&t.closest('#gate-member-toggle'))){
    const box=q('#gate-member-box');
    if(box){
      const cur=window.getComputedStyle(box).display;
      box.style.display=(cur==='none')?'block':'none';
    }
    const inp=q('#gate-member-code');
    if(inp)setTimeout(()=>{try{inp.focus();}catch(err){}},40);
  }else if(t.id==='gate-member-submit'||(t.closest&&t.closest('#gate-member-submit'))){
    const inp=q('#gate-member-code');
    if(inp)enterMemberWithCode(inp.value);
  }else if(t.id==='session-switch-btn'||(t.closest&&t.closest('#session-switch-btn'))||t.id==='session-switch-menu-btn'||(t.closest&&t.closest('#session-switch-menu-btn'))){
    const more=q('#more');if(more)more.classList.remove('on');
    clearSession();
    const box=q('#gate-member-box');if(box)box.style.display='block';
    const msg=q('#gate-msg');if(msg)msg.textContent='';
    showGate(true);
  }
});

document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&e.target&&e.target.id==='gate-member-code'){
    e.preventDefault();
    enterMemberWithCode(e.target.value);
  }
});

function initGate(){
  const sess=loadSession();
  showGate(!sess);
  applyRoleVisibility();
}

if(document.readyState==='loading'){
  document.addEventListener('DOMContentLoaded',initGate);
}else{
  initGate();
}
})();
