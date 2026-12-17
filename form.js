/* Fiche de renseignement : candidat Novice + envoi par e-mail */
(function(){
const MU=window.MU,$=MU.$,esc=MU.esc;
const CFG=window.MEUTE_CONFIG||{};
const DEF=CFG.formEmail||'flsderkaiser@gmail.com';
const inp='w-full px-4 py-3 rounded-lg bg-[#0B0B0B] border border-[#D4AF37]/40 text-sm text-[#EAEAEA] focus:outline-none focus:border-[#D4AF37]';
const lab='block text-xs font-semibold uppercase tracking-wider text-[#D4AF37] mb-1.5';
const sec='font-serif text-sm tracking-widest text-[#D4AF37] pt-2';
const f=(id,l,extra)=>'<div><label for="'+id+'" class="'+lab+'">'+l+'</label><input id="'+id+'" '+(extra||'')+' class="'+inp+'"/></div>';
const ta=(id,l,req)=>'<div><label for="'+id+'" class="'+lab+'">'+l+'</label><textarea id="'+id+'" rows="3"'+(req?' required':'')+' class="'+inp+'"></textarea></div>';
const chk=(id,t)=>'<label class="flex items-start gap-3 text-sm text-[#EAEAEA] leading-snug"><input id="'+id+'" type="checkbox" required class="mt-1 shrink-0"/><span>'+t+'</span></label>';
const CLAUSES=[
 ['x1','<strong>Adhésion à l’Article 2 bis (Avenant n° 01) :</strong> Je reconnais le fondement spirituel chrétien de The Meute confessant Jésus-Christ comme seul Seigneur et seul Dieu, et m’engage à en respecter l’esprit et les usages.'],
 ['x2','<strong>Acceptation du corpus normatif :</strong> J’adhère librement à la Constitution (V1.1), à la Charte en 26 articles, au Code du Loup et au devoir absolu de confidentialité (Art. 24). J’ai reçu et lu ces textes.'],
 ['x3','<strong>Parcours Novice :</strong> J’accepte la période probatoire de 45 jours (prolongeable de 15 jours), le port du bracelet cuir de recrue et la règle de régularisation sous 30 jours en cas d’appartenance antérieure.'],
 ['x4','<strong>Candidature libre :</strong> Ma candidature est libre et volontaire, et je sais que je peux la retirer à tout moment.'],
 ['x5','<strong>Entretien :</strong> J’accepte un entretien avec deux membres et la vérification limitée des informations pertinentes.']
];
function html(){
  const mail=(function(){try{return localStorage.getItem('meute.formMail')||DEF;}catch(e){return DEF;}})();
  return '<div class="surface-navy rounded-2xl p-5 border border-[#D4AF37]/50"><span class="text-xs font-bold uppercase tracking-[0.25em] text-[#D4AF37]">Pôle Recrutement</span>'+
  '<h3 class="font-serif text-xl font-bold text-[#EAEAEA] mt-1 mb-2 no-justify-left">Fiche de renseignement : candidat Novice</h3>'+
  '<p class="text-xs text-[#C0C0C0] leading-relaxed mb-5 no-justify-left">À remplir par le candidat (Constitution, articles 53, 54, 62 à 64). Une fois la fiche envoyée, le pôle de recrutement la reçoit par e-mail.</p>'+
  '<form id="f-form" class="space-y-4"><div class="'+sec+'">A. IDENTITÉ ET COORDONNÉES</div>'+
  '<div class="grid grid-cols-2 gap-3">'+f('f-nom','Nom *','required')+f('f-prenom','Prénom *','required')+'</div>'+
  f('f-ville','Ville *','required')+f('f-tel','Téléphone joignable *','type="tel" inputmode="tel" required placeholder="06 12 34 56 78"')+
  f('f-gmail','Compte Gmail *','type="email" required pattern="[A-Za-z0-9._%+\\-]+@(gmail|googlemail)\\.com" placeholder="prenom.nom@gmail.com"')+
  f('f-parrain','Loup / Louve parrain ou canal d’invitation','placeholder="Nom du parrain ou « Candidature spontanée »"')+
  '<div class="'+sec+'">B. MOTIVATIONS</div>'+ta('f-why','Pourquoi rejoindre The Meute ?',1)+ta('f-bring','Ce que j’apporte',1)+
  '<div class="'+sec+'">C. COMPÉTENCES ET DISPONIBILITÉS</div>'+ta('f-skills','Compétences')+
  '<div class="grid grid-cols-2 gap-3">'+f('f-hours','Heures par semaine')+f('f-days','Jours préférés')+'</div>'+
  '<div class="'+sec+'">D. APPARTENANCES ORGANISATIONNELLES ACTUELLES (ART. 64)</div>'+
  '<label class="flex gap-2 text-sm text-[#EAEAEA]"><input type="radio" name="f-app" value="aucune" checked/> Aucune appartenance extérieure active</label>'+
  '<label class="flex gap-2 text-sm text-[#EAEAEA]"><input type="radio" name="f-app" value="autre"/> J’appartiens à une autre organisation</label>'+
  '<div id="f-app-box" class="hidden space-y-2">'+[1,2].map(i=>'<div class="grid grid-cols-3 gap-2"><input id="f-org'+i+'" placeholder="Organisation" class="'+inp+'"/><input id="f-sta'+i+'" placeholder="Statut" class="'+inp+'"/><input id="f-dep'+i+'" placeholder="Depuis" class="'+inp+'"/></div>').join('')+'<div class="text-xs text-[#C0C0C0] no-justify-left">Si une appartenance est incompatible, je m’engage à régulariser ma situation dans un délai normal de 30 jours (art. 65).</div></div>'+
  '<div class="'+sec+'">E. DÉCLARATIONS</div><div class="space-y-3">'+CLAUSES.map(c=>chk('f-'+c[0],c[1])).join('')+'</div>'+
  '<div class="text-xs text-[#C0C0C0] leading-relaxed no-justify-left">The Meute ne demande ni origine, ni santé, ni situation financière. Seule l’adhésion libre et sincère à la foi chrétienne (reconnaissance de Jésus-Christ comme seul Dieu) est requise au titre du fondement statutaire (Constitution, art. 2 bis et 53).</div>'+
  f('f-sign','Signature : nom et prénom *','required')+
  '<details class="rounded-lg border border-[#D4AF37]/30 p-3"><summary class="text-xs text-[#D4AF37] uppercase tracking-wider cursor-pointer">Adresse de réception de la fiche</summary><div class="mt-3">'+f('f-mail','Envoyer la fiche à','type="email" required value="'+esc(mail)+'"')+'</div></details>'+
  '<button id="f-send" type="submit" class="w-full py-3.5 rounded-lg bg-[#D4AF37] text-[#0B0B0B] font-bold text-sm uppercase tracking-wider">Envoyer</button><div id="f-res" class="text-sm text-[#EAEAEA] no-justify-left"></div></form></div>';
}
function build(){
  const v=id=>($('#f-'+id).value||'').trim(),now=new Date();
  const ref='TM-NOV-'+now.getFullYear()+'-'+Math.floor(1000+Math.random()*9000);
  const autre=document.querySelector('input[name="f-app"]:checked').value==='autre';
  const orgs=autre?[1,2].map(i=>[v('org'+i),v('sta'+i),v('dep'+i)]).filter(o=>o.some(Boolean)).map(o=>'  - '+o.join(' · ')).join('\n')||'  - (à préciser)':'  Aucune appartenance extérieure active';
  const text=['THE MEUTE — FICHE DE RENSEIGNEMENT : CANDIDAT NOVICE','Référence : '+ref,'Date : '+now.toLocaleDateString('fr-FR',{year:'numeric',month:'long',day:'numeric'}),'',
  'A. IDENTITÉ ET COORDONNÉES','Nom : '+v('nom'),'Prénom : '+v('prenom'),'Ville : '+v('ville'),'Téléphone joignable : '+v('tel'),'Compte Gmail : '+v('gmail'),'Parrain / canal d’invitation : '+(v('parrain')||'Candidature spontanée'),'',
  'B. MOTIVATIONS','Pourquoi rejoindre : '+v('why'),'Ce que j’apporte : '+v('bring'),'',
  'C. COMPÉTENCES ET DISPONIBILITÉS','Compétences : '+v('skills'),'Heures par semaine : '+v('hours'),'Jours préférés : '+v('days'),'',
  'D. APPARTENANCES ORGANISATIONNELLES ACTUELLES (ART. 64)',orgs,'',
  'E. DÉCLARATIONS','[x] Article 2 bis (Avenant n° 01) : fondement spirituel chrétien reconnu','[x] Corpus normatif accepté (Constitution, Charte, Code du Loup, confidentialité)','[x] Parcours Novice accepté (45 jours + 15 jours)','[x] Candidature libre et volontaire, retrait possible à tout moment','[x] Entretien avec deux membres et vérification limitée acceptés','',
  'Signature du candidat : '+v('sign')].join('\n');
  return {ref:ref,text:text,nom:v('prenom')+' '+v('nom'),gmail:v('gmail')};
}
async function send(e){
  e.preventDefault();
  const b=build(),mail=$('#f-mail').value.trim(),res=$('#f-res'),btn=$('#f-send');
  try{localStorage.setItem('meute.formMail',mail);}catch(err){}
  const mailto='mailto:'+mail+'?subject='+encodeURIComponent('Candidature Novice — '+b.nom+' ('+b.ref+')')+'&body='+encodeURIComponent(b.text.slice(0,1800));
  const fallback='<div class="mt-3 space-y-2"><a href="'+esc(mailto)+'" class="block text-center py-3 rounded-lg border border-[#D4AF37] text-[#D4AF37] text-sm font-bold">Envoyer avec mon application mail</a><button type="button" id="f-copy" class="w-full py-3 rounded-lg border border-[#D4AF37]/50 text-[#C0C0C0] text-sm">Copier la fiche</button></div>';
  if(!navigator.onLine){res.innerHTML='Connexion requise pour envoyer. Tu peux aussi utiliser ton application mail :'+fallback;wire(b);return;}
  btn.disabled=true;btn.textContent='Envoi…';
  try{
    const r=await fetch('https://formsubmit.co/ajax/'+encodeURIComponent(mail),{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({_subject:'Candidature Novice — '+b.nom+' ('+b.ref+')',_captcha:'false',_template:'box',name:b.nom,email:b.gmail,message:b.text})});
    const j=await r.json().catch(()=>({}));
    if(r.ok&&(j.success===true||j.success==='true')){res.innerHTML='<div class="p-4 rounded-lg border border-[#D4AF37] bg-[#0B1F44]"><b>✓ Fiche envoyée.</b><br>Référence : '+esc(b.ref)+'<br>Le pôle de recrutement te contactera.</div>';$('#f-form').reset();}
    else{res.innerHTML=esc(j.message||'L’envoi automatique n’a pas abouti.')+' Tu peux envoyer la fiche autrement :'+fallback;wire(b);}
  }catch(err){res.innerHTML='L’envoi automatique n’a pas abouti. Tu peux envoyer la fiche autrement :'+fallback;wire(b);}
  btn.disabled=false;btn.textContent='Envoyer';
}
function wire(b){const c=$('#f-copy');if(c)c.onclick=()=>{(navigator.clipboard?navigator.clipboard.writeText(b.text):Promise.reject()).then(()=>{c.textContent='✓ Copiée';}).catch(()=>{c.textContent='Copie impossible';});};}
function init(){
  const h=$('#candidature');if(!h)return;h.innerHTML=html();
  $('#f-form').addEventListener('submit',send);
  document.querySelectorAll('input[name="f-app"]').forEach(r=>r.addEventListener('change',()=>$('#f-app-box').classList.toggle('hidden',document.querySelector('input[name="f-app"]:checked').value!=='autre')));
}
document.addEventListener('DOMContentLoaded',init);
})();
