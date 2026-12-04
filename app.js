{
const VERSION="1.2";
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
  const time=m.h?(m.plateau?"plateau dès "+hh(m.h):hh(m.h)):"";
  const date=`<div class="d">${m.dt.getDate()} ${esc(MOIS[m.dt.getMonth()])}<small>${esc(JOURS[m.dt.getDay()])}${time?" "+esc(time):""}</small></div>`;
  const who=showTeam?`<small>${esc(m.team.court)} · ${esc(m.team.categorie)}</small>`:"";
  if(m.exempt) return `<div class="m">${date}<div class="opp">${ctag(m.comp)}Exempt<small>${esc(jlab(m))} · pas de match</small>${who}</div><div></div></div>`;
  const tag=`<span class="tag ${m.home?"dom":""}">${m.home?"Dom.":"Ext."}</span>`;
  let res="";
  if(m.played){
    const forf=m.my==="P"||m.their==="P";
    res=`<div class="res"><span class="sc ${m.win?"W":"L"}">${esc(m.my==="P"?"F":m.my)}–${esc(m.their==="P"?"F":m.their)}</span><div class="sets">${forf?"<i>forfait</i>":m.setsMine.map(([a,b])=>`<i class="${a>b?"w":""}">${a}-${b}</i>`).join("")}</div></div>`;
  } else if(m.dt<today) res=`<div class="res"><span class="sc N">?</span><div class="sets"><i>score non saisi</i></div></div>`;
  return `<div class="m">${date}<div class="opp">${ctag(m.comp)}${tag}${esc(nice(m.opp))}<small>${m.salle?esc(nice(m.salle))+" · ":""}${esc(jlab(m))}</small>${who}</div>${res}</div>`;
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
  const champs=TEAMS.flatMap(t=>t.comps.filter(k=>COMPS[k]&&COMPS[k].groups.length&&COMPS[k].groups[0].lab==="Journée").map(k=>summary(t,k,true)));
  return `<div class="board">${board(up[0])}<div class="sumc">${champs.join("")}</div></div>
  <div class="grid">
    <section class="panel"><h2>Agenda des équipes</h2>${up.length?up.map(m=>rowMatch(m,true)).join(""):`<p class="empty">Aucun match à venir publié.</p>`}</section>
    <section class="panel"><h2>Derniers résultats</h2>${last.length?last.map(m=>rowMatch(m,true)).join(""):`<p class="empty">Pas encore de résultat.</p>`}</section>
  </div>`;
}

const tabs=document.getElementById("tabs"), app=document.getElementById("app"), maj=document.getElementById("maj");
function views(){return [{id:"agenda",label:"Agenda",sub:"Toutes les équipes"},...TEAMS.map(t=>({id:t.id,label:t.court,sub:t.categorie}))]}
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
  const V=views();const id=(location.hash||"").slice(1);const v=V.find(x=>x.id===id)||V[0];
  tabs.innerHTML=V.map(x=>`<button role="tab" type="button" id="tab-${esc(x.id)}" aria-selected="${x===v}" data-id="${esc(x.id)}">${esc(x.label)}<small>${esc(x.sub)}</small></button>`).join("");
  const warn=DATA.errors&&DATA.errors.length?`<div class="warn">Certaines pages FFVB n'ont pas pu être relues lors de la dernière vérification : les données affichées pour ${esc(DATA.errors.map(e=>e.split(" : ")[0]).join(", "))} sont peut-être anciennes.</div>`:"";
  app.innerHTML=warn+(v.id==="agenda"?viewAgenda():viewTeam(TEAMS.find(t=>t.id===v.id)));
  status();
}
tabs.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(location.hash==="#"+b.dataset.id)render();else location.hash=b.dataset.id;});
app.addEventListener("click",e=>{const b=e.target.closest("#chips button");if(!b)return;filt[(location.hash||"#agenda").slice(1)]=b.dataset.k;render();});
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
