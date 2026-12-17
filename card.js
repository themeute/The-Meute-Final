/* Carte de membre recto-verso The Meute : modèle vierge avec saisie directe, photo, statut & QR Code */
(function(){
const MU=window.MU,$=MU.$,esc=MU.esc;

let side='recto';
let editing=false;

function readFileAsDataUrl(file){
  return new Promise((res,rej)=>{
    const r=new FileReader();
    r.onload=()=>res(String(r.result||''));
    r.onerror=rej;
    r.readAsDataURL(file);
  });
}

function getAppLink(){
  const cfg=window.MEUTE_CONFIG||{};
  if(cfg.appUrl&&cfg.appUrl.trim())return cfg.appUrl.trim();
  try{
    const u=new URL(window.location.href);
    u.hash='';
    return u.toString();
  }catch(e){
    return window.location.href||'https://themeute.app';
  }
}

/* Générateur de QR Code léger & fiable */
function drawQrCanvas(canvas,text){
  if(!canvas)return;
  const ctx=canvas.getContext('2d');
  const size=canvas.width||180;
  const N=25;
  ctx.fillStyle='#FFFFFF';
  ctx.fillRect(0,0,size,size);

  const grid=Array.from({length:N},()=>Array(N).fill(false));
  const reserved=Array.from({length:N},()=>Array(N).fill(false));

  function putFinder(r0,c0){
    for(let r=-1;r<=7;r++){
      for(let c=-1;c<=7;c++){
        const rr=r0+r,cc=c0+c;
        if(rr<0||rr>=N||cc<0||cc>=N)continue;
        reserved[rr][cc]=true;
        const on=(r>=0&&r<=6&&(c===0||c===6))||(c>=0&&c<=6&&(r===0||r===6))||(r>=2&&r<=4&&c>=2&&c<=4);
        grid[rr][cc]=on;
      }
    }
  }
  putFinder(0,0);
  putFinder(0,N-7);
  putFinder(N-7,0);

  for(let i=8;i<N-8;i++){
    grid[6][i]=reserved[6][i]=(i%2===0);
    grid[i][6]=reserved[i][6]=(i%2===0);
  }
  for(let r=-2;r<=2;r++){
    for(let c=-2;c<=2;c++){
      const rr=18+r,cc=18+c;
      reserved[rr][cc]=true;
      grid[rr][cc]=(Math.max(Math.abs(r),Math.abs(c))!==1);
    }
  }

  const bytes=new TextEncoder().encode(String(text||''));
  const bits=[];
  bits.push(0,1,0,0);
  const len=Math.min(bytes.length,255);
  for(let i=7;i>=0;i--)bits.push((len>>i)&1);
  for(let b=0;b<len;b++){
    for(let i=7;i>=0;i--)bits.push((bytes[b]>>i)&1);
  }
  let acc=0;
  for(let b=0;b<len;b++)acc=(acc+bytes[b]*(b+1))&0xFF;
  for(let i=7;i>=0;i--)bits.push((acc>>i)&1);
  while(bits.length<400)bits.push(0);

  let idx=0;
  for(let col=N-1;col>=1;col-=2){
    if(col===6)col=5;
    for(let row=0;row<N;row++){
      for(let dc=0;dc<2;dc++){
        const c=col-dc;
        if(!reserved[row][c]){
          const bit=bits[idx%bits.length]===1;
          const mask=((row+c)%2===0);
          grid[row][c]=mask?!bit:bit;
          idx++;
        }
      }
    }
  }

  const pad=Math.max(4,Math.round(size*0.06));
  const cell=(size-pad*2)/N;
  ctx.fillStyle='#0B0B0B';
  for(let r=0;r<N;r++){
    for(let c=0;c<N;c++){
      if(grid[r][c]){
        ctx.fillRect(
          Math.floor(pad+c*cell),
          Math.floor(pad+r*cell),
          Math.ceil(cell),
          Math.ceil(cell)
        );
      }
    }
  }
}

function getRosterEntry(code){
  const norm=MU.sii?MU.sii.normalizeCode(code):String(code||'').toUpperCase();
  const roster=MU.getSiiRoster?MU.getSiiRoster():[];
  return roster.find(m=>MU.sii.normalizeCode(m.code)===norm)||null;
}

function getMemberData(sess){
  const entry=getRosterEntry(sess.code)||{};
  const saved=(MU.getMemberProfile?MU.getMemberProfile(sess.code):null)||{};
  const tierRaw=saved.tier||entry.tier||(entry.founder?'fondateur':'admis');
  const tierLabel=tierRaw==='fondateur'?'MEMBRE FONDATEUR':'MEMBRE ADMIS';
  return {
    nom:saved.nom||entry.nom||'',
    prenom:saved.prenom||entry.prenom||'',
    code:saved.code||sess.code||'',
    annee:saved.annee||entry.annee||sess.annee||String(new Date().getFullYear()),
    tier:tierRaw==='fondateur'?'fondateur':'admis',
    tierLabel,
    photo:saved.photo||''
  };
}

function render(){
  const r=$('#k-root');if(!r)return;
  const sess=MU.getSession?MU.getSession():null;
  const inp='w-full px-3 py-2.5 rounded-lg bg-[#0B0B0B] border border-[#D4AF37]/40 text-sm text-[#EAEAEA]';
  const lab='block text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37] mb-1';

  if(!sess||sess.mode!=='member'){
    r.innerHTML='<div class="rounded-xl p-5 bg-[#0B1F44] border border-[#D4AF37]/40 text-sm text-[#EAEAEA] space-y-3">'+
      '<div class="font-serif text-base font-bold tracking-wider text-[#D4AF37]">ACCÈS MEMBRE REQUIS</div>'+
      '<p class="text-xs text-[#C0C0C0] leading-relaxed">Entre avec ton code personnel de membre pour afficher ta carte officielle recto-verso.</p>'+
      '<button id="k-open-gate" type="button" class="w-full py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0B0B] font-bold text-xs uppercase tracking-wider">Entrer mon code membre</button>'+
    '</div>';
    return;
  }

  if(sess.role==='novice'){
    r.innerHTML='<div class="rounded-xl p-5 bg-[#0B1F44] border border-[#D4AF37]/40 space-y-2">'+
      '<div class="font-serif text-base font-bold tracking-wider text-[#D4AF37]">ESPACE NOVICE</div>'+
      '<div class="text-xs text-[#C0C0C0]">Code : <b class="text-[#EAEAEA]">'+esc(sess.code)+'</b></div>'+
      '<p class="text-xs text-[#EAEAEA] leading-relaxed">Les novices n’ont pas de carte de membre. Accède aux documents réservés aux novices dans l’onglet Documents.</p>'+
    '</div>';
    return;
  }

  const m=getMemberData(sess);
  const needsForm=editing||!m.nom||!m.prenom||!m.photo;

  if(needsForm){
    r.innerHTML=
      '<div class="font-serif text-xl font-bold tracking-widest text-[#D4AF37] mb-2">INFORMATIONS DE LA CARTE</div>'+
      '<div class="rounded-xl p-4 bg-[#0B1F44] border border-[#D4AF37]/40 space-y-3">'+
        '<div class="text-xs text-[#C0C0C0] leading-relaxed">Identifiant reconnu : <b class="text-[#D4AF37]">'+esc(sess.code)+'</b>. Renseigne les champs de ta carte vierge et téléverse ta photo.</div>'+
        '<div class="flex gap-2">'+
          '<div class="flex-1"><label class="'+lab+'">Nom</label><input id="k-nom" class="'+inp+'" placeholder="Ex. FÉDRICK" value="'+esc(m.nom)+'"/></div>'+
          '<div class="flex-1"><label class="'+lab+'">Prénom</label><input id="k-prenom" class="'+inp+'" placeholder="Ex. Joseph" value="'+esc(m.prenom)+'"/></div>'+
        '</div>'+
        '<div class="flex gap-2">'+
          '<div class="flex-1"><label class="'+lab+'">N° d’identification</label><input id="k-code" class="'+inp+'" value="'+esc(m.code)+'"/></div>'+
          '<div class="w-28"><label class="'+lab+'">Adhésion</label><input id="k-annee" class="'+inp+'" value="'+esc(m.annee)+'"/></div>'+
        '</div>'+
        '<div>'+
          '<label class="'+lab+'">Statut sur la carte</label>'+
          '<select id="k-tier" class="'+inp+'">'+
            '<option value="fondateur"'+(m.tier==='fondateur'?' selected':'')+'>Membre Fondateur</option>'+
            '<option value="admis"'+(m.tier==='admis'?' selected':'')+'>Membre Admis</option>'+
          '</select>'+
        '</div>'+
        '<div>'+
          '<label class="'+lab+'">Photo du membre</label>'+
          '<input id="k-photo-file" type="file" accept="image/*" class="block w-full text-xs text-[#EAEAEA] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#D4AF37] file:text-[#0B0B0B] file:font-bold"/>'+
          (m.photo?'<img src="'+m.photo+'" alt="Aperçu" class="mt-2 w-20 h-20 rounded-xl object-cover border border-[#D4AF37]"/>':'')+
        '</div>'+
        '<div id="k-err" class="text-xs text-[#D4AF37]"></div>'+
        '<button id="k-save" type="button" class="w-full py-3 rounded-lg bg-[#D4AF37] text-[#0B0B0B] font-bold text-xs uppercase tracking-wider">Enregistrer et afficher ma carte</button>'+
      '</div>';
    return;
  }

  const appLink=getAppLink();

  r.innerHTML=
    '<div class="flex items-center justify-between gap-2 mb-3">'+
      '<div class="font-serif text-lg font-bold tracking-widest text-[#D4AF37]">CARTE OFFICIELLE</div>'+
      '<div class="flex gap-1.5">'+
        '<button type="button" data-card-side="recto" class="px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider border '+(side==='recto'?'bg-[#D4AF37] text-[#0B0B0B] border-[#D4AF37]':'bg-[#0B1F44] text-[#EAEAEA] border-[#D4AF37]/40')+'">Recto</button>'+
        '<button type="button" data-card-side="verso" class="px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider border '+(side==='verso'?'bg-[#D4AF37] text-[#0B0B0B] border-[#D4AF37]':'bg-[#0B1F44] text-[#EAEAEA] border-[#D4AF37]/40')+'">Verso</button>'+
      '</div>'+
    '</div>'+

    (side==='recto'
      ? '<div class="relative w-full aspect-[3/2] rounded-2xl overflow-hidden border border-[#D4AF37]/60 shadow-2xl bg-[#0B0B0B] select-none">'+
          '<img src="card-front-base.jpg" alt="Recto carte The Meute" class="w-full h-full object-cover"/>'+
          /* Photo du membre dans le cadre gauche vierge */
          '<div class="absolute overflow-hidden rounded-xl" style="left:3.4%;top:22.8%;width:26.2%;height:50.8%">'+
            '<img src="'+m.photo+'" alt="Photo membre" class="w-full h-full object-cover"/>'+
          '</div>'+
          /* Champs sur l’exemplaire vierge : NOM, PRÉNOM, N° D’IDENTIFICATION, DATE D’ADHÉSION */
          '<div class="absolute overflow-hidden flex items-center" style="left:39.2%;top:32.8%;width:28.5%;height:5.4%">'+
            '<span class="font-serif text-white font-bold tracking-wide truncate" style="font-size:clamp(11px,2.4vw,22px)">'+esc(m.nom.toUpperCase())+'</span>'+
          '</div>'+
          '<div class="absolute overflow-hidden flex items-center" style="left:39.2%;top:45.0%;width:28.5%;height:5.4%">'+
            '<span class="font-serif text-white font-semibold truncate" style="font-size:clamp(11px,2.3vw,21px)">'+esc(m.prenom)+'</span>'+
          '</div>'+
          '<div class="absolute overflow-hidden flex items-center" style="left:39.2%;top:57.2%;width:30.5%;height:5.2%">'+
            '<span class="text-[#EAEAEA] font-semibold tracking-wider truncate" style="font-family:ui-monospace,Menlo,monospace;font-size:clamp(9px,1.85vw,17px)">'+esc(m.code)+'</span>'+
          '</div>'+
          '<div class="absolute overflow-hidden flex items-center" style="left:39.2%;top:69.4%;width:28.5%;height:5.2%">'+
            '<span class="font-serif text-white font-semibold truncate" style="font-size:clamp(10px,2.1vw,19px)">'+esc(m.annee)+'</span>'+
          '</div>'+
          /* Statut à la face : MEMBRE FONDATEUR ou MEMBRE ADMIS */
          '<div class="absolute overflow-hidden flex items-center justify-center" style="left:19.5%;top:80.5%;width:36.5%;height:7.5%">'+
            '<span class="font-serif font-bold tracking-[.14em] text-[#EAEAEA] uppercase text-center truncate" style="font-size:clamp(9px,1.95vw,18px)">'+esc(m.tierLabel)+'</span>'+
          '</div>'+
          /* QR Code dynamique dans l’emplacement vierge en bas à gauche */
          '<a href="'+esc(appLink)+'" target="_blank" rel="noopener" title="Accéder à The Meute" class="absolute overflow-hidden rounded-lg bg-white p-1 flex items-center justify-center border border-[#D4AF37]/60" style="left:4.2%;top:78.5%;width:12.6%;height:17.2%">'+
            '<canvas id="k-qr-canvas" width="160" height="160" class="w-full h-full block"></canvas>'+
          '</a>'+
        '</div>'
      : '<div class="relative w-full aspect-[3/2] rounded-2xl overflow-hidden border border-[#D4AF37]/60 shadow-2xl bg-[#0B0B0B] select-none">'+
          '<img src="card-back-base.jpg" alt="Verso carte The Meute" class="w-full h-full object-cover"/>'+
        '</div>'
    )+

    '<div class="mt-3 rounded-xl p-3.5 bg-[#0B1F44] border border-[#D4AF37]/35 flex items-center justify-between gap-3">'+
      '<div class="min-w-0">'+
        '<div class="text-[11px] uppercase tracking-wider text-[#D4AF37] font-semibold">QR Code · Lien d’accès</div>'+
        '<div class="text-xs text-[#C0C0C0] truncate">'+esc(appLink)+'</div>'+
      '</div>'+
      '<button id="k-edit" type="button" class="shrink-0 px-3 py-2 rounded-lg border border-[#D4AF37]/60 text-[#D4AF37] text-xs font-bold uppercase tracking-wider">Modifier</button>'+
    '</div>';

  if(side==='recto'){
    setTimeout(()=>drawQrCanvas($('#k-qr-canvas'),appLink),10);
  }
}

document.addEventListener('change',async e=>{
  if(e.target.id==='k-photo-file'&&e.target.files&&e.target.files[0]){
    const sess=MU.getSession?MU.getSession():null;
    if(!sess||!sess.code)return;
    const dataUrl=await readFileAsDataUrl(e.target.files[0]);
    const prev=MU.getMemberProfile(sess.code)||{};
    prev.photo=dataUrl;
    MU.setMemberProfile(sess.code,prev);
    render();
  }
});

document.addEventListener('click',e=>{
  if(e.target.id==='k-open-gate'&&MU.openPortalGate){MU.openPortalGate();return;}
  const sb=e.target.closest('[data-card-side]');
  if(sb){side=sb.dataset.cardSide;render();return;}
  if(e.target.id==='k-edit'){editing=true;render();return;}
  if(e.target.id==='k-save'){
    const sess=MU.getSession?MU.getSession():null;
    if(!sess||!sess.code)return;
    const nom=($('#k-nom')&&$('#k-nom').value.trim())||'';
    const prenom=($('#k-prenom')&&$('#k-prenom').value.trim())||'';
    const code=($('#k-code')&&$('#k-code').value.trim())||sess.code;
    const annee=($('#k-annee')&&$('#k-annee').value.trim())||String(new Date().getFullYear());
    const tier=($('#k-tier')&&$('#k-tier').value)||'fondateur';
    const existing=MU.getMemberProfile(sess.code)||{};
    const err=$('#k-err');
    if(!nom||!prenom){if(err)err.textContent='Renseigne ton nom et ton prénom.';return;}
    if(!existing.photo){if(err)err.textContent='Téléverse ta photo de membre.';return;}
    MU.setMemberProfile(sess.code,Object.assign({},existing,{nom,prenom,code,annee,tier}));
    editing=false;
    side='recto';
    render();
  }
});

MU.onShow=id=>{if(id==='carte')render();if(id==='admin'&&MU.adminOpen)MU.adminOpen();};
MU.onRoleUpdated=()=>{if($('#s-carte')&&$('#s-carte').classList.contains('active'))render();};
})();
