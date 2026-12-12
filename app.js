{
const VERSION="2.3";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const JOURS=["dim.","lun.","mar.","mer.","jeu.","ven.","sam."];
const MOIS=["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];
const nice=n=>String(n).toLowerCase().replace(/(^|[\s'\/-])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase()).replace(/\bV\.b\./i,"V.B.").replace(/\bVolley-Ball\b/,"VB").replace(/\b(Cov|Pgvb|Pdfvb|Aslm|Us|As|Vb|Var|Rc)\b/g,m=>m.toUpperCase()).replace(/\b(De|Du|Des|La|Le|Les|Sur|En)\b(?!$)/g,m=>m.toLowerCase()).replace(/^./,c=>c.toUpperCase());
const hh=h=>h.replace(":","h");
const fmtD=dt=>`${JOURS[dt.getDay()]} ${dt.getDate()} ${MOIS[dt.getMonth()]}`;
let today=new Date();today.setHours(0,0,0,0);

let DATA=null, COMPS={}, TEAMS=[], filt={};

function prepare(data){
  DATA=data;COMPS={};
  TEAMS=data.teams.map(t=>({...t,nom:t.nom_ffvb}));
  for(const c of data.comps){
    COMPS[c.key]=c;
    for(const g of c.groups){
      let lastD="",lastH="";
      g.list=g.m.map(x=>{const [dd,mm,yy]=x.d.split("/").map(Number);let h=x.h,plateau=false;
        if(!h&&x.d===lastD&&lastH&&g.lab!=="Journée"){h=lastH;plateau=true}if(x.h)lastH=x.h;lastD=x.d;
        return {...x,h,plateau,dt:new Date(2000+yy,mm-1,dd),comp:c.key,group:g}});
    }
  }
}

function teamMatches(t,only){
  return t.comps.filter(k=>COMPS[k]&&(!only||only===k)).flatMap(k=>COMPS[k].groups.flatMap(g=>g.list)).filter(m=>m.dom===t.nom||m.ext===t.nom).map(m=>{
    const home=m.dom===t.nom, opp=home?m.ext:m.dom, played=m.sd!=="";
    const my=home?m.sd:m.se, their=home?m.se:m.sd;
    let win=null;if(played){const a=my==="P"?-1:+my,b=their==="P"?-1:+their;win=a>b}
    const sets=played&&m.sets?m.sets.split(",").map(s=>{const [x,y]=s.trim().split(":").map(Number);return home?[x,y]:[y,x]}):[];
    return {...m,team:t,home,opp,exempt:opp==="xxxxx",played,my,their,win,setsMine:sets};
  }).sort((a,b)=>a.dt-b.dt||a.h.localeCompare(b.h)||a.code.localeCompare(b.code));
}
const ctag=k=>`<span class="ct" style="background:${esc(COMPS[k].couleur)}">${esc(COMPS[k].nom)}</span>`;
const jlab=m=>m.group.lab==="Plateau"?"Plateau":`${m.group.lab} ${String(m.j).replace(/^0/,"")}`;

function rowMatch(m,showTeam){
  const time=m.h?(m.plateau?"dès "+hh(m.h):hh(m.h)):"";
  const date=`<div class="d">${m.dt.getDate()} ${esc(MOIS[m.dt.getMonth()])}<small>${esc(JOURS[m.dt.getDay()])}${time?" "+esc(time):""}</small></div>`;
  const who=showTeam?`<small>${esc(m.team.court)} · ${esc(m.team.categorie)}</small>`:"";
  if(m.exempt) return `<div class="m">${date}<div class="opp"><div class="tags">${ctag(m.comp)}</div><span class="nm">Exempt</span><small>${esc(jlab(m))} · pas de match</small>${who}</div></div>`;
  const tag=`<span class="tag ${m.home?"dom":""}">${m.home?"Dom.":"Ext."}</span>`;
  let res="";
  if(m.played){
    const forf=m.my==="P"||m.their==="P";
    res=`<div class="res"><span class="sc ${m.win?"W":"L"}">${esc(m.my==="P"?"F":m.my)}–${esc(m.their==="P"?"F":m.their)}</span></div><div class="sets">${forf?"<i>forfait</i>":m.setsMine.map(([a,b])=>`<i class="${a>b?"w":""}">${a}-${b}</i>`).join("")}</div>`;
  } else if(m.dt<today) res=`<div class="res"><span class="sc N">?</span></div><div class="sets"><i>score non saisi</i></div>`;
  const info=[m.salle?nice(m.salle):"",jlab(m),m.plateau?"plateau":""].filter(Boolean).map(esc).join(" · ");
  return `<div class="m">${date}<div class="opp"><div class="tags">${ctag(m.comp)}${tag}</div><span class="nm">${esc(nice(m.opp))}</span><small>${info}</small>${who}</div>${res}</div>`;
}

function table(g,team){
  if(g.todo) return `<p>Pas encore joué. Équipes de la poule : ${g.st.map(r=>`<b>${esc(nice(r[0]))}</b>`).join(", ")}.</p>`;
  return `<div class="scroll"><table><thead><tr><th>#</th><th>Équipe</th><th>Pts</th><th>J</th><th>V</th><th>D</th><th>Sets</th><th>Points</th></tr></thead><tbody>${
    g.st.map((r,i)=>`<tr class="${r[0]===team?"me":""}"><td>${i+1}</td><td>${esc(nice(r[0]))}</td><td>${+r[1]}</td><td>${+r[2]}</td><td>${+r[3]}</td><td>${+r[4]}</td><td>${+r[5]}/${+r[6]}</td><td>${+r[7]}/${+r[8]}</td></tr>`).join("")
  }</tbody></table></div>`;
}

function board(next){
  if(!next) return `<div class="lab">Prochain match</div><div class="when">Rien de programmé</div>`;
  const t=next.team, a=next.home?t.court:nice(next.opp), b=next.home?nice(next.opp):t.court;
  const time=next.h?(next.plateau?" · plateau dès "+hh(next.h):" · "+hh(next.h)):"";
  const where=next.group.lab==="Journée"?"journée "+String(next.j).replace(/^0/,""):next.group.label;
  return `<div class="lab">Prochain match · ${esc(t.court)} · ${esc(COMPS[next.comp].nom)} · ${esc(where)}</div>
  <div class="when">${esc(fmtD(next.dt))}${esc(time)}</div>
  <div class="vs"><div class="t ${next.home?"me":""}">${esc(a)}</div><div class="x">VS</div><div class="t ${next.home?"":"me"}">${esc(b)}</div></div>
  <div class="where">${next.home?"À domicile":"À l'extérieur"}${next.salle?" · "+esc(nice(next.salle)):""}</div>`;
}

function summary(t,k,prefix){
  const c=COMPS[k], g=c&&c.groups[0];
  if(!g) return "";
  const pre=prefix?esc(t.court)+" · ":"";
  if(g.todo) return `<div><b>${esc(g.label.split(" · ")[0])}</b><span>${pre}${esc(c.nom)} · à jouer</span></div>`;
  const i=g.st.findIndex(r=>r[0]===t.nom); if(i<0) return "";
  const r=g.st[i];
  const where=c.groups.length>1||g.lab==="Tour"?g.label.split(" · ")[0]+" · ":"";
  return `<div><b>${i+1}<small style="font-size:.55em">e/${g.st.length}</small></b><span>${pre}${esc(c.nom)}</span><span>${esc(where)}${+r[1]} pts · ${+r[3]}V ${+r[4]}D</span></div>`;
}

const upcoming=ms=>ms.filter(m=>!m.played&&!m.exempt&&m.dt>=today);

function viewTeam(t){
  const comps=t.comps.filter(k=>COMPS[k]&&COMPS[k].groups.length);
  const only=comps.includes(filt[t.id])?filt[t.id]:"";
  const ms=teamMatches(t,only);
  const up=ms.filter(m=>!m.played&&m.dt>=today);
  const past=ms.filter(m=>m.played||m.dt<today).reverse();
  const chips=comps.length>1?`<div class="chips" id="chips">${[["","Toutes"],...comps.map(k=>[k,COMPS[k].nom])].map(([k,n])=>`<button type="button" data-k="${esc(k)}" aria-pressed="${k===only}">${esc(n)}</button>`).join("")}</div>`:"";
  return `<div class="board">${board(upcoming(teamMatches(t))[0])}
    <div class="sumc">${comps.map(k=>summary(t,k)).join("")}</div></div>
  ${chips}
  <div class="grid" style="margin-top:18px">
    <section class="panel"><h2>À venir</h2>${up.length?up.map(m=>rowMatch(m)).join(""):`<p class="empty">Aucun match à venir publié.</p>`}</section>
    <section class="panel"><h2>Résultats</h2>${past.length?past.map(m=>rowMatch(m)).join(""):`<p class="empty">Pas encore de résultat.</p>`}</section>
    <section class="panel full"><h2>Classements</h2>${comps.filter(k=>!only||only===k).map(k=>COMPS[k].groups.map(g=>`<div class="grp"><h3>${ctag(k)}${esc(g.label)}</h3><p>${esc(COMPS[k].titre)} · <a href="${esc(g.url)}" target="_blank" rel="noopener">voir sur le site FFVB</a></p>${table(g,t.nom)}</div>`).join("")).join("")}</section>
  </div>`;
}

function viewAgenda(){
  const all=TEAMS.flatMap(t=>teamMatches(t)).filter(m=>!m.exempt);
  const up=upcoming(all).sort((a,b)=>a.dt-b.dt||a.h.localeCompare(b.h));
  const last=all.filter(m=>m.played).sort((a,b)=>b.dt-a.dt||b.h.localeCompare(a.h)).slice(0,10);
  const items=[...up.map(m=>({dt:m.dt,h:m.h,html:rowMatch(m,true)})),...allPersoUpcoming().map(persoAgendaRow)].sort((a,b)=>a.dt-b.dt||a.h.localeCompare(b.h));
  const champs=TEAMS.flatMap(t=>t.comps.filter(k=>COMPS[k]&&COMPS[k].groups.length&&COMPS[k].groups[0].lab==="Journée").map(k=>summary(t,k,true)));
  return `<div class="board">${board(up[0])}<div class="sumc">${champs.join("")}</div></div>
  <div class="grid">
    <section class="panel"><h2>Agenda</h2>${items.length?items.map(x=>x.html).join(""):`<p class="empty">Aucun match à venir publié.</p>`}</section>
    <section class="panel"><h2>Derniers résultats</h2>${last.length?last.map(m=>rowMatch(m,true)).join(""):`<p class="empty">Pas encore de résultat.</p>`}</section>
  </div>`;
}

/* ---------- Agendas perso (onglets Steph et Clémence) ---------- */
const TYPES={darts:{nom:"Darts",color:"#b91c1c"},astreinte:{nom:"Astreinte",color:"#0e7490"},autre:{nom:"Autre",color:"#78716c"},clemence:{nom:"Clémence",color:"#7c3aed"}};
const AGENDAS={
  steph:{label:"Steph",sub:"Tournois et astreintes",dir:"steph",key:"perso",typed:true},
  clemence:{label:"Clémence",sub:"Agenda",dir:"clemence",key:"clemence",typed:false}
};
const typeOf=(e,who)=>who==="clemence"?"clemence":(TYPES[e.type]&&e.type!=="clemence"?e.type:"darts");
let gestion=false;try{gestion=localStorage.getItem("volley-gestion")==="1"}catch(e){}
const pd=s=>{const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
function persoEvents(who="steph"){
  const src=who==="steph"?(DATA.perso||DATA.darts||[]):(DATA[AGENDAS[who].key]||[]);
  return src.map(e=>({...e,who,type:typeOf(e,who),dt:pd(e.debut),dtEnd:pd(e.fin||e.debut)})).sort((a,b)=>a.dt-b.dt||(a.heure_debut||"").localeCompare(b.heure_debut||""));
}
function dRange(e){
  const a=e.dt,b=e.dtEnd;
  if(+a===+b) return fmtD(a);
  if(a.getMonth()===b.getMonth()&&a.getFullYear()===b.getFullYear()) return `${JOURS[a.getDay()]} ${a.getDate()} – ${JOURS[b.getDay()]} ${b.getDate()} ${MOIS[b.getMonth()]}`;
  return `${fmtD(a)} – ${fmtD(b)}`;
}
function hRange(e){
  if(e.heure_debut&&e.heure_fin) return `${hh(e.heure_debut)} – ${hh(e.heure_fin)}`;
  if(e.heure_debut) return `dès ${hh(e.heure_debut)}`;
  if(e.heure_fin) return `jusqu'à ${hh(e.heure_fin)}`;
  return "";
}
function nDays(e){let n=Math.round((e.dtEnd-e.dt)/864e5)+1;if(n>1&&e.heure_debut&&e.heure_fin&&e.heure_fin<=e.heure_debut)n--;return n}
function whenText(e){
  if(+e.dt===+e.dtEnd){const h=hRange(e);return fmtD(e.dt)+(h?" · "+h:"")}
  if(!e.heure_debut&&!e.heure_fin) return dRange(e);
  if(e.type!=="astreinte"){const h=hRange(e);return dRange(e)+(h?" · "+h:"")}
  return `${fmtD(e.dt)}${e.heure_debut?" "+hh(e.heure_debut):""} → ${fmtD(e.dtEnd)}${e.heure_fin?" "+hh(e.heure_fin):""}`;
}
const ptag=e=>`<span class="ct" style="background:${TYPES[e.type].color}">${TYPES[e.type].nom}</span>`;
const repo=()=>DATA.repo||"Darts06/Volley";
const details=e=>[e.lieu,e.infos].filter(Boolean).map(esc).join(" · ");
function rowPerso(e,manage){
  const days=nDays(e), dir=e.dir||AGENDAS[e.who].dir;
  const lot=(e.lot||1)>1, gh=`https://github.com/${esc(repo())}`, f=encodeURIComponent(e.file);
  const links=manage?`<div class="dlinks"><a href="${gh}/edit/main/${esc(dir)}/${f}" target="_blank" rel="noopener">${lot?"Modifier la liste":"Modifier"}</a><a href="${gh}/delete/main/${esc(dir)}/${f}" target="_blank" rel="noopener">${lot?`Supprimer la liste (${e.lot})`:"Supprimer"}</a></div>${lot?`<small>Envoyé dans une liste de ${e.lot} événements : pour n'en retirer qu'un, « Modifier la liste » et effacez son bloc { }.</small>`:""}`:"";
  return `<div class="m">
    <div class="d">${e.dt.getDate()} ${esc(MOIS[e.dt.getMonth()])}<small>${esc(JOURS[e.dt.getDay()])}${days>1?` · ${days} jours`:""}</small></div>
    <div class="opp"><div class="tags">${ptag(e)}</div><span class="nm">${esc(e.nom)}</span><small>${esc(whenText(e))}</small>${details(e)?`<small>${details(e)}</small>`:""}${links}</div></div>`;
}
function persoAgendaRow(e){
  const days=nDays(e);
  return {dt:e.dt,h:e.heure_debut||"",html:`<div class="m"><div class="d">${e.dt.getDate()} ${esc(MOIS[e.dt.getMonth()])}<small>${esc(JOURS[e.dt.getDay()])}${days>1?` · ${days} jours`:""}</small></div><div class="opp"><div class="tags">${ptag(e)}</div><span class="nm">${esc(e.nom)}</span><small>${esc(whenText(e))}</small><small>${e.lieu?esc(e.lieu)+" · ":""}${esc(AGENDAS[e.who].label)}</small></div></div>`};
}
const allPersoUpcoming=()=>Object.keys(AGENDAS).flatMap(w=>persoEvents(w)).filter(e=>e.dtEnd>=today);
let pfilt="";
function formHtml(who){
  const A=AGENDAS[who];
  return `<form id="dform" class="dform" data-who="${who}" novalidate>
      ${A.typed?`<label class="w2">Type<select name="type">${["darts","astreinte","autre"].map(k=>`<option value="${k}">${TYPES[k].nom}</option>`).join("")}</select></label>`:""}
      <label class="w2">Nom de l'événement<input name="nom" maxlength="120" placeholder="${A.typed?"Open de Cannes, Astreinte…":"Match, concert, sortie…"}" autocomplete="off"></label>
      <label class="w2">Lieu <em>${A.typed?"(obligatoire pour un tournoi)":"(facultatif)"}</em><input name="lieu" maxlength="160" placeholder="Salle, adresse, ville" autocomplete="off"></label>
      <label>Date de début<input type="date" name="debut" required></label>
      <label>Date de fin <em>(si plusieurs jours)</em><input type="date" name="fin"></label>
      <label>Heure de début <em>(facultatif)</em><input type="time" name="heure_debut"></label>
      <label>Heure de fin <em>(facultatif)</em><input type="time" name="heure_fin"></label>
      <label class="w2">Infos <em>(facultatif)</em><input name="infos" maxlength="200" autocomplete="off"></label>
      <p class="ferr w2" id="ferr" role="alert"></p>
      <div class="w2"><button class="btn primary" type="submit">${A.typed?"Préparer la fiche":"Ajouter à ma liste"}</button></div>
    </form>
    <div id="dres" class="dres" hidden></div>`;
}
const panierKey=who=>"volley-panier-"+who;
function getPanier(who){try{return JSON.parse(localStorage.getItem(panierKey(who))||"[]")}catch(e){return []}}
function setPanier(who,p){try{localStorage.setItem(panierKey(who),JSON.stringify(p))}catch(e){}}
const b64url=s=>{const b=new TextEncoder().encode(s);let bin="";b.forEach(c=>bin+=String.fromCharCode(c));return btoa(bin).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")};
function panierLink(who,p){
  /* Lien « incassable » : la fiche est encodée en base64 (lettres, chiffres, - et _ seulement),
     pour qu'aucune application de messagerie ne coupe le lien. update.py la décode. */
  const A=AGENDAS[who];
  const json=JSON.stringify(p.length===1?p[0]:p);
  const sorted=[...p].sort((x,y)=>x.debut.localeCompare(y.debut));
  const rnd=Math.random().toString(36).slice(2,6);
  const file=`${A.dir}/${sorted[0].debut}-${p.length===1?slug(p[0].nom):"liste-"+p.length}-${rnd}.txt`;
  const pretty=JSON.stringify(p.length===1?p[0]:p,null,2)+"\n";
  const msg=p.length===1?`${A.label} : ${p[0].nom}`:`${A.label} : ${p.length} événements`;
  return {file:file.replace(/\.txt$/,".json"),json:pretty,url:`https://github.com/${repo()}/new/main?filename=${encodeURIComponent(file.replace(/\.txt$/,".json"))}&value=${encodeURIComponent(pretty)}&message=${encodeURIComponent(msg)}`};
}
/* Lien envoyé par message : il ouvre l'application (pas GitHub). Seulement lettres, chiffres, - et _ après « ?ajout= ».
   La charge commence par le nombre d'événements pour détecter un lien coupé. */
const appBase=()=>location.href.split(/[?#]/)[0];
function importLink(who,p){return `${appBase()}?ajout=${b64url(JSON.stringify({w:who,n:p.length,e:p}))}`}
function decodeImport(s){
  const b=s.replace(/[^A-Za-z0-9_-]/g,"").replace(/-/g,"+").replace(/_/g,"/");
  const bin=atob(b+"=".repeat((4-b.length%4)%4));
  const o=JSON.parse(new TextDecoder().decode(Uint8Array.from(bin,c=>c.charCodeAt(0))));
  if(!o||!AGENDAS[o.w]||!Array.isArray(o.e)||o.e.length!==o.n||!o.e.every(x=>x&&x.nom&&/^\d{4}-\d{2}-\d{2}$/.test(x.debut))) throw new Error("incomplet");
  return o;
}
let pendingImport=null;
try{const q=new URLSearchParams(location.search).get("ajout");if(q!==null){try{pendingImport=decodeImport(q)}catch(e){pendingImport={error:true}}}}catch(e){}
function closeImport(){pendingImport=null;try{history.replaceState(null,"",appBase()+"#"+(AGENDAS.clemence?"clemence":""))}catch(e){}render()}
function viewImport(){
  const back=`<p class="calbtns"><button type="button" class="btn" id="impclose">Retour à l'application</button></p>`;
  if(pendingImport.error) return `<div class="board"><div class="lab">Événements reçus</div><div class="when">Lien incomplet</div><div class="where">Le lien a été coupé en chemin. Demande à l'expéditeur de renvoyer sa liste : dans son onglet, « Le remettre dans ma liste » puis « Envoyer à Steph ».</div></div>${back}`;
  const {w,e:p}=pendingImport, A=AGENDAS[w], L=panierLink(w,p);
  const rows=[...p].sort((x,y)=>x.debut.localeCompare(y.debut)).map(e=>rowPerso({...e,who:w,type:typeOf(e,w),dt:pd(e.debut),dtEnd:pd(e.fin||e.debut)},false)).join("");
  return `<div class="board"><div class="lab">Événements reçus · ${esc(A.label)}</div><div class="when">${p.length} événement${p.length>1?"s":""} à ajouter</div>
    <div class="where">Vérifiez la liste, puis touchez « Enregistrer sur GitHub » et validez avec « Commit changes ».</div></div>
  <div class="grid"><section class="panel full"><h2>À ajouter</h2>${rows}
    <p class="calbtns" style="margin-top:14px"><a class="btn primary" href="${esc(L.url)}" target="_blank" rel="noopener" id="impgo">Enregistrer sur GitHub</a><button type="button" class="btn" id="impclose">Retour à l'application</button></p>
    <p class="note">Sur GitHub : bouton vert « Commit changes… », puis de nouveau « Commit changes ». Les événements apparaissent une à deux minutes plus tard ; touchez alors Actualiser.</p></section></div>`;
}

function panierText(who,p){
  const A=AGENDAS[who];
  const lines=[p.length===1?`📅 Nouvel événement pour ${A.label}`:`📅 ${p.length} nouveaux événements pour ${A.label}`,""];
  [...p].sort((x,y)=>x.debut.localeCompare(y.debut)).forEach((e,i)=>{const ev={...e,dt:pd(e.debut),dtEnd:pd(e.fin||e.debut)};
    lines.push(`${p.length>1?(i+1)+". ":""}${e.nom}`,`   ${whenText(ev)}${e.lieu?" · "+e.lieu:""}${e.infos?" · "+e.infos:""}`)});
  lines.push("",`Pour ${p.length===1?"l'ajouter":"les ajouter tous d'un coup"} à l'appli Sport en famille, ouvre ce lien :`,importLink(who,p));
  return lines.join("\n");
}
function panierHtml(who){
  const p=getPanier(who);
  if(!p.length){let last=[];try{last=JSON.parse(localStorage.getItem("volley-dernier-"+who)||"[]")}catch(e){}
    return last.length?`<p class="note">Dernier envoi : ${last.length} événement${last.length>1?"s":""}. <button type="button" class="linkbtn" id="drestore">Le remettre dans ma liste</button> (pour le renvoyer si Steph ne l'a pas reçu).</p>`:"";}
  const rows=p.map((e,i)=>{const ev={...e,dt:pd(e.debut),dtEnd:pd(e.fin||e.debut)};return `<li><span><b>${esc(e.nom)}</b><small>${esc(whenText(ev))}${e.lieu?" · "+esc(e.lieu):""}</small></span><button type="button" class="linkbtn" data-rm="${i}" aria-label="Retirer ${esc(e.nom)}">Retirer</button></li>`}).join("");
  const L=panierLink(who,p);
  return `<div class="panier" id="panier"><h3>Ma liste à envoyer (${p.length})</h3><ul>${rows}</ul>
    <p class="calbtns"><button type="button" class="btn primary" id="dshare">Envoyer à Steph</button><a class="btn" href="sms:?&body=${encodeURIComponent(panierText(who,p))}">Par SMS</a><button type="button" class="btn" id="dcopymsg">Copier le message</button><button type="button" class="btn" id="dclear">Vider la liste</button></p>
    <p class="note">Ajoute tous tes événements à la liste, puis envoie-les en un seul message.${gestion?"":" Steph les ajoutera tous d'un coup."}</p>
    ${gestion?`<p><a class="btn primary" href="${esc(L.url)}" target="_blank" rel="noopener">Enregistrer la liste sur GitHub</a></p>`:""}</div>`;
}
function viewPerso(who="steph"){
  const A=AGENDAS[who];
  const all=persoEvents(who);
  const present=A.typed?["darts","astreinte","autre"].filter(k=>all.some(e=>e.type===k)):[];
  const ev=present.includes(pfilt)?all.filter(e=>e.type===pfilt):all;
  const up=ev.filter(e=>e.dtEnd>=today), past=ev.filter(e=>e.dtEnd<today).reverse();
  const next=up[0], now=next&&next.dt<=today;
  const where=next?[next.lieu,next.infos].filter(Boolean).map(esc).join(" · "):"";
  const empty=A.typed?(gestion?"Ajoutez un tournoi, une astreinte ou un autre événement avec le formulaire ci-dessous.":"Les prochains tournois et astreintes apparaîtront ici."):"Les prochains événements de Clémence apparaîtront ici.";
  const brd=next?`<div class="lab">${now?"En cours":"Prochain événement"}${A.typed?" · "+TYPES[next.type].nom:" · "+A.label}</div>
    <div class="when">${esc(next.nom)}</div>
    <div class="t me">${esc(whenText(next))}</div>
    ${where?`<div class="where">${where}</div>`:""}`
    :`<div class="lab">${esc(A.label)}</div><div class="when">Rien de prévu</div><div class="where">${empty}</div>`;
  const errList=DATA[A.key+"_errors"]||[];
  const errs=gestion&&errList.length?`<div class="warn">Fiches ignorées car incomplètes : ${esc(errList.join(" ; "))}</div>`:"";
  const chips=present.length>1?`<div class="chips" id="pchips">${[["","Tout"],...present.map(k=>[k,TYPES[k].nom])].map(([k,n])=>`<button type="button" data-k="${k}" aria-pressed="${k===(present.includes(pfilt)?pfilt:"")}">${esc(n)}</button>`).join("")}</div>`:"";
  const showForm=A.typed?gestion:true;
  const form=showForm?`<section class="panel full" id="dform-panel"><h2>Ajouter un événement</h2>
    ${A.typed?"":`<p class="note" style="margin:0 0 12px">Ajoute un ou plusieurs événements à ta liste, puis envoie-la à Steph en un seul message : il les ajoutera tous d'un coup. Pour modifier ou supprimer un événement déjà dans l'application, préviens Steph.</p>`}
    ${formHtml(who)}${A.typed?"":panierHtml(who)}</section>`:"";
  return `${errs}<div class="board">${brd}</div>${chips}
  <div class="grid" style="margin-top:18px">
    <section class="panel"><h2>À venir</h2>${up.length?up.map(e=>rowPerso(e,gestion)).join(""):`<p class="empty">Rien à venir.</p>`}</section>
    <section class="panel"><h2>Passés</h2>${past.length?past.map(e=>rowPerso(e,gestion)).join(""):`<p class="empty">Rien pour l'instant.</p>`}</section>
    ${form}
  </div>
  <p class="gtoggle"><button type="button" class="linkbtn" id="gtoggle">${gestion?"Quitter le mode gestion":(A.typed?"Gérer mon agenda":"Gérer (Steph)")}</button></p>`;
}
const slug=s=>s.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40)||"evenement";
let lastShare=null;
function onPersoSubmit(f){
  const who=f.dataset.who||"steph", A=AGENDAS[who];
  const v=k=>(f.elements[k]?.value||"").trim();
  const type=A.typed?(v("type")||"darts"):"";
  const e={type,nom:v("nom")||(type==="astreinte"?"Astreinte":""),lieu:v("lieu"),debut:v("debut"),fin:v("fin")||v("debut"),heure_debut:v("heure_debut"),heure_fin:v("heure_fin"),infos:v("infos")};
  const err=document.getElementById("ferr"), probs=[];
  if(!e.nom)probs.push("le nom");if(type==="darts"&&!e.lieu)probs.push("le lieu");if(!e.debut)probs.push("la date de début");
  if(probs.length){err.textContent="Il manque "+probs.join(", ")+".";return}
  if(e.fin<e.debut){err.textContent="La date de fin est avant la date de début.";return}
  if(e.fin===e.debut&&e.heure_debut&&e.heure_fin&&e.heure_fin<=e.heure_debut){err.textContent="L'heure de fin est avant l'heure de début.";return}
  err.textContent="";
  const out=A.typed?{type:e.type,nom:e.nom}:{nom:e.nom};if(e.lieu)out.lieu=e.lieu;out.debut=e.debut;out.fin=e.fin;
  if(e.heure_debut)out.heure_debut=e.heure_debut;if(e.heure_fin)out.heure_fin=e.heure_fin;if(e.infos)out.infos=e.infos;
  const json=JSON.stringify(out,null,2)+"\n";
  const file=`${A.dir}/${e.debut}-${A.typed?type+"-":""}${slug(e.nom)}.json`;
  const label=A.typed?TYPES[type].nom:A.label;
  const url=`https://github.com/${repo()}/new/main?filename=${encodeURIComponent(file)}&value=${encodeURIComponent(json)}&message=${encodeURIComponent(label+" : "+e.nom)}`;
  if(!A.typed){
    const p=getPanier(who);p.push(out);setPanier(who,p);
    render();say(`Ajouté à ta liste (${p.length}).`);
    document.getElementById("panier")?.scrollIntoView({behavior:"smooth",block:"nearest"});
    return;
  }
  const ev={...e,dt:pd(e.debut),dtEnd:pd(e.fin)};
  const res=document.getElementById("dres");res.hidden=false;
  const ghBlock=`<p><a class="btn primary" href="${esc(url)}" target="_blank" rel="noopener">Enregistrer sur GitHub</a></p>
    <details><summary>Si la fiche arrive vide sur GitHub</summary><p>Nom du fichier : <code>${esc(file)}</code></p><pre id="djson">${esc(json)}</pre><button type="button" class="btn" id="dcopy">Copier la fiche</button></details>`;
  if(A.typed){
    res.innerHTML=`<p><b>Fiche prête.</b> Touchez le bouton ci-dessous : GitHub s'ouvre avec la fiche déjà remplie. Cliquez sur <b>Commit changes</b> (deux fois si GitHub le redemande). L'événement apparaît ici une à deux minutes plus tard ; touchez alors Actualiser.</p>${ghBlock}`;
  }else{
    const text=[`📅 Nouvel événement pour ${A.label}`,`${e.nom}`,whenText(ev),e.lieu?`Lieu : ${e.lieu}`:"",e.infos?`Infos : ${e.infos}`:"","",`Pour l'ajouter à l'appli Sport en famille, ouvre ce lien puis « Commit changes » :`,url].filter((x,i)=>x!==""||i===5).join("\n");
    lastShare={title:`Événement pour ${A.label}`,text};
    res.innerHTML=`<p><b>Message prêt.</b> Touche <b>Envoyer à Steph</b> et choisis WhatsApp, SMS ou e-mail. Steph recevra l'événement avec un lien pour l'ajouter à l'application.</p>
      <p class="calbtns"><button type="button" class="btn primary" id="dshare">Envoyer à Steph</button><a class="btn" href="sms:?&body=${encodeURIComponent(text)}">Par SMS</a><button type="button" class="btn" id="dcopymsg">Copier le message</button></p>
      ${gestion?`<p class="note">Mode gestion : vous pouvez aussi l'enregistrer directement.</p>${ghBlock}`:""}`;
  }
  res.scrollIntoView({behavior:"smooth",block:"nearest"});
}

const tabs=document.getElementById("tabs"), app=document.getElementById("app"), maj=document.getElementById("maj");
function views(){return [{id:"agenda",label:"Agenda",sub:"Toutes les équipes"},...TEAMS.map(t=>({id:t.id,label:t.court,sub:t.categorie})),...Object.entries(AGENDAS).map(([id,g])=>({id,label:g.label,sub:g.sub}))]}
function ago(iso){
  const d=new Date(iso);if(isNaN(d))return "";
  const min=Math.round((Date.now()-d)/60000);
  if(min<1)return "à l'instant";if(min<60)return `il y a ${min} min`;
  const h=Math.round(min/60);if(h<24)return `il y a ${h} h`;
  return `le ${d.toLocaleDateString("fr-FR",{day:"numeric",month:"long"})} à ${d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})}`;
}
function status(){
  if(!DATA)return;
  maj.textContent=`Site FFVB vérifié ${ago(DATA.checked)} · saison 2026/2027`;
}
function render(){
  if(!DATA)return;
  today=new Date();today.setHours(0,0,0,0);
  const V=views();let id=(location.hash||"").slice(1);if(id==="darts")id="steph";const v=V.find(x=>x.id===id)||V[0];
  tabs.innerHTML=V.map(x=>`<button role="tab" type="button" id="tab-${esc(x.id)}" aria-selected="${x===v}" data-id="${esc(x.id)}">${esc(x.label)}<small>${esc(x.sub)}</small></button>`).join("");
  const warn=DATA.errors&&DATA.errors.length?`<div class="warn">Certaines pages FFVB n'ont pas pu être relues lors de la dernière vérification : les données affichées pour ${esc(DATA.errors.map(e=>e.split(" : ")[0]).join(", "))} sont peut-être anciennes.</div>`:"";
  app.innerHTML=pendingImport?viewImport():(AGENDAS[v.id]?viewPerso(v.id):warn+(v.id==="agenda"?viewAgenda():viewTeam(TEAMS.find(t=>t.id===v.id))));
  status();
}
tabs.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(pendingImport){pendingImport=null;try{history.replaceState(null,"",appBase()+"#"+b.dataset.id)}catch(_){}render();return}if(location.hash==="#"+b.dataset.id)render();else location.hash=b.dataset.id;});
app.addEventListener("click",e=>{const b=e.target.closest("#chips button");if(!b)return;filt[(location.hash||"#agenda").slice(1)]=b.dataset.k;render();});
app.addEventListener("click",e=>{
  if(e.target.id==="impclose"){closeImport();return}
  if(e.target.id==="gtoggle"){gestion=!gestion;try{localStorage.setItem("volley-gestion",gestion?"1":"0")}catch(_){}render();if(gestion)document.getElementById("dform-panel")?.scrollIntoView({behavior:"smooth"});return}
  const pc=e.target.closest("#pchips button");if(pc){pfilt=pc.dataset.k;render();return}
  const curWho=(location.hash||"").slice(1);
  if(AGENDAS[curWho]&&!AGENDAS[curWho].typed){
    const p=getPanier(curWho);
    const rm=e.target.closest("[data-rm]");if(rm){p.splice(+rm.dataset.rm,1);setPanier(curWho,p);render();return}
    if(e.target.id==="drestore"){try{setPanier(curWho,JSON.parse(localStorage.getItem("volley-dernier-"+curWho)||"[]"))}catch(_){}render();return}
    if(e.target.id==="dclear"){setPanier(curWho,[]);render();say("Liste vidée.");return}
    if(e.target.id==="dshare"&&p.length){const text=panierText(curWho,p);
      if(navigator.share){navigator.share({title:"Événements pour "+AGENDAS[curWho].label,text}).then(()=>{try{localStorage.setItem("volley-dernier-"+curWho,JSON.stringify(p))}catch(_){}setPanier(curWho,[]);render();say("Liste envoyée à Steph.")}).catch(()=>{})}
      else{navigator.clipboard?.writeText(text).then(()=>say("Message copié : colle-le dans un message à Steph."),()=>say("Copie impossible."))}return}
    if(e.target.id==="dcopymsg"&&p.length){navigator.clipboard?.writeText(panierText(curWho,p)).then(()=>say("Message copié."),()=>say("Copie impossible."));return}
  }
  if(e.target.id==="dcopy"){const t=document.getElementById("djson").textContent;navigator.clipboard?.writeText(t).then(()=>say("Fiche copiée."),()=>say("Copie impossible : sélectionnez le texte à la main."));}
});
app.addEventListener("submit",e=>{if(e.target.id==="dform"){e.preventDefault();onPersoSubmit(e.target)}});
addEventListener("hashchange",render);

const toast=document.getElementById("toast");let tt;
function say(msg){toast.textContent=msg;toast.classList.add("on");clearTimeout(tt);tt=setTimeout(()=>toast.classList.remove("on"),3500)}

async function load(manual){
  const btn=document.getElementById("refresh");btn.classList.add("busy");btn.disabled=true;
  try{
    const r=await fetch("data.json?t="+Date.now(),{cache:"no-store"});
    if(!r.ok)throw new Error(r.status);
    const data=await r.json();
    const before=DATA&&DATA.updated;
    prepare(data);render();
    try{localStorage.setItem("volley-data",JSON.stringify(data))}catch(e){}
    if(manual)say(before&&before!==data.updated?"Nouvelles informations chargées.":"Vous avez déjà les dernières informations.");
  }catch(e){
    if(!DATA){
      try{const c=localStorage.getItem("volley-data");if(c){prepare(JSON.parse(c));render();say("Hors ligne : affichage des dernières données enregistrées.")}}catch(_){}
      if(!DATA)maj.textContent="Impossible de charger les données. Vérifiez la connexion puis touchez Actualiser.";
    }else if(manual)say("Pas de connexion : réessayez dans un instant.");
  }finally{btn.classList.remove("busy");btn.disabled=false}
}
document.getElementById("refresh").addEventListener("click",()=>load(true));
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&DATA){load(false)}});
setInterval(status,60000);
document.getElementById("foot").innerHTML=`Données lues automatiquement sur le site de gestion sportive de la FFVB, toutes les heures de 10h à 23h le week-end, et à 8h, 13h et 23h en semaine. Les scores et horaires peuvent changer : la page FFVB fait foi. « F » = forfait ou pénalité. Coupe et Challenge de France se jouent en plateaux de 3 équipes, en 2 sets gagnants.<br><span class="copy">Version ${VERSION} · © 2026 - Steph D</span>`;
load(false);
}
