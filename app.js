const $=id=>document.getElementById(id);
const read=()=>{try{return JSON.parse(localStorage.getItem("log"))||[]}catch(e){return[]}};
let log=read(),tab="home",area="all",max=99,P=null,tick=null,lock=null,audio=null;
const write=()=>{try{localStorage.setItem("log",JSON.stringify(log))}catch(e){}};
const day=t=>new Date(t).toDateString();
const add=(n,m)=>{log.unshift({n,m,t:Date.now()});write()};
const esc=t=>String(t).replace(/[&<>"]/g,c=>`&#${c.charCodeAt(0)};`);
// videos the person imports are kept on this phone in IndexedDB
let mine=[],note="",url=null;
const db=new Promise((ok,no)=>{const r=indexedDB.open("nokit",1);r.onupgradeneeded=()=>r.result.createObjectStore("videos",{keyPath:"id",autoIncrement:true});r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
async function store(mode,fn){const d=await db;return new Promise((ok,no)=>{const t=d.transaction("videos",mode),r=fn(t.objectStore("videos"));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error)})}
async function load(){try{mine=await store("readonly",o=>o.getAll())}catch(e){note="This browser can't save videos."}if(tab=="videos")render()}
async function importFiles(files){note="Saving, keep the app open...";render();try{navigator.storage.persist()}catch(e){}
try{for(const f of files)await store("readwrite",o=>o.add({name:f.name.replace(/\.[^.]+$/,""),file:f}));note=""}catch(e){note="Couldn't save that video. Your phone may be low on space."}await load()}
function play(id){const v=mine.find(v=>v.id==id);if(!v)return;url=URL.createObjectURL(v.file);const b=$("player");b.hidden=false;
history.pushState({player:1},"");
b.innerHTML=`<div><h1>${esc(v.name)}</h1></div><video controls autoplay playsinline src="${url}"></video><p id="verr">&nbsp;</p><button class="btn" data-close>Close</button>`;
const el=b.querySelector("video");el.onended=()=>{add(v.name,Math.round(el.duration/60)||1);$("verr").textContent="Workout logged"};el.onerror=()=>{$("verr").textContent="This phone can't play this file. Try an MP4."}}
const myVideos=()=>`<h2>On this phone</h2><p>Play your own video files without internet.</p><label class="btn add">Add videos<input type="file" id="file" accept="video/*" multiple hidden></label><p role="status">${note}</p>${mine.map(v=>`<div class="row"><button class="open" data-play="${v.id}"><span class="thumb">PLAY</span><span><b>${esc(v.name)}</b><small>${Math.round(v.file.size/1048576)} MB · works offline</small></span></button><button class="log" data-drop="${v.id}">Remove</button></div>`).join("")}`;
const AREAS={all:"All",full:"Full body",upper:"Upper",lower:"Lower",abs:"Abs"};
const mins=k=>S[k].length; // every level is 60 s per exercise
const LEVELS={easy:["Beginner",20,40],standard:["Standard",30,30],hard:["Hard",40,20]};
const pref=(k,d)=>{try{return localStorage.getItem(k)||d}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
let level=pref("level","standard"),voice=pref("voice","on")=="on";
if(!LEVELS[level])level="standard";
function say(t){if(!voice)return;try{speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(t))}catch(e){}}
const timing=()=>`${chips(Object.entries(LEVELS).map(([k,v])=>[k,v[0]]),level,"level")}<p>${LEVELS[level][1]} seconds work, ${LEVELS[level][2]} seconds rest.</p>${chips([["on","Voice on"],["off","Voice off"]],voice?"on":"off","voice")}`;
function streak(){const s=new Set(log.map(e=>day(e.t)));const d=new Date();if(!s.has(d.toDateString()))d.setDate(d.getDate()-1);let n=0;while(s.has(d.toDateString())){n++;d.setDate(d.getDate()-1)}return n}
function week(){const now=new Date(),d=new Date(now);d.setDate(d.getDate()-(d.getDay()+6)%7);return[..."MTWTFSS"].map(l=>{const on=log.some(e=>day(e.t)===d.toDateString());const h=`<div>${l}<span class="${on?"on":""}">${d.getDate()}</span></div>`;d.setDate(d.getDate()+1);return h}).join("")}
const video=([n,a,m,id])=>`<div class="row"><a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener"><span class="thumb" style="background-image:url(https://i.ytimg.com/vi/${id}/mqdefault.jpg)"></span><span><b>${n}</b><small>${m} min · ${AREAS[a]}</small></span></a><button class="log" data-log="${id}">Done</button></div>`;
const setRow=k=>`<button class="row" data-set="${k}"><span class="thumb">${mins(k)} MIN</span><div><span><b>${k}</b><small>${S[k].length} exercises · works offline</small></span></div></button>`;
const chips=(items,cur,key)=>`<div class="chips">${items.map(([k,l])=>`<button data-${key}="${k}" aria-pressed="${k==cur}">${l}</button>`).join("")}</div>`;
const get=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return Array.isArray(v)?v:d}catch(e){return d}};
let custom=get("custom",[]),draft=null,msg="";
// weekday (0 is Sunday): name and sets
const PLAN={1:["Upper body and abs",["Warm up","Upper body","Abs"]],3:["Legs and finisher",["Warm up","Lower body","Finisher"]],5:["Full body",["Warm up","Upper body","Lower body","Abs"]]};
const DAYS=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const join=keys=>keys.flatMap(k=>S[k]);
function today(){const d=new Date().getDay(),p=PLAN[d];if(p)return`<div class="hero"><p>Today's plan</p><b>${p[0]}<br>${join(p[1]).length} minutes</b><button class="btn" data-set="plan">Start workout</button></div>`;
let n=d;do n=(n+1)%7;while(!PLAN[n]);return`<div class="hero"><p>Rest day</p><b>Next: ${PLAN[n][0]}<br>on ${DAYS[n]}</b><button class="btn" data-set="all">Train anyway, ${join(Object.keys(S)).length} min</button></div>`}
const planList=()=>`<h2>Weekly plan</h2><div class="card">${Object.entries(PLAN).map(([d,p])=>`<p>${DAYS[d]}: ${p[0]}, ${join(p[1]).length} min</p>`).join("")}<p>Other days: rest.</p></div>`;
const builder=()=>`<h2>New workout</h2><input id="wname" maxlength="30" placeholder="Name your workout" aria-label="Workout name" value="${esc(draft.name)}">${Object.keys(S).map(k=>`<h3>${k}</h3>${S[k].map(x=>`<label class="pick"><input type="checkbox" value="${x}" ${draft.list.includes(x)?"checked":""}> ${x}</label>`).join("")}`).join("")}<p role="status">${msg}</p><div class="ctl actions"><button class="btn" data-savew>Save workout</button><button data-cancel>Cancel</button></div>`;
const mineSets=()=>`<h2>My workouts</h2>${custom.map((w,i)=>`<div class="row"><button class="open" data-set="custom:${i}"><span class="thumb">${w.list.length} MIN</span><span><b>${esc(w.name)}</b><small>${w.list.length} exercises</small></span></button><button class="log" data-dropw="${i}">Remove</button></div>`).join("")}<button class="btn" data-new>Create workout</button>`;
const guide=()=>`<h2>Exercise guide</h2>${Object.keys(S).map(k=>`<details class="card"><summary>${k}</summary>${S[k].map(x=>`<h3>${x}</h3><p>${G[x][0]}</p><p>Easier: ${G[x][1]}</p>`).join("")}</details>`).join("")}<p>General guidance. Stop if anything hurts.</p>`;
function backup(){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify({log,custom})],{type:"application/json"}));a.download="no-kit-backup.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function restore(f){try{const d=JSON.parse(await f.text()),seen=new Set(log.map(e=>e.t));
const L=d.log.filter(e=>e&&typeof e.n=="string"&&Number.isFinite(e.t)&&Number.isFinite(e.m)&&!seen.has(e.t));log=log.concat(L).sort((a,b)=>b.t-a.t);write();
for(const w of d.custom||[]){if(w&&typeof w.name=="string"&&Array.isArray(w.list)){const list=w.list.filter(x=>Object.hasOwn(G,x));if(list.length&&!custom.some(c=>c.name==w.name))custom.push({name:w.name,list})}}
save("custom",JSON.stringify(custom));msg=`Restored ${L.length} sessions.`}catch(e){msg="That file isn't a No-kit backup."}render()}
const screens={
home(){const pick=V[Math.floor(Date.now()/864e5)%V.length];return`<h1>Let's train</h1><p>No equipment needed.</p>
${today()}
<h2>This week</h2><div class="card week">${week()}</div>
<div class="stats"><div class="card"><b>${streak()}</b><small>day streak</small></div><div class="card"><b>${log.length}</b><small>sessions</small></div><div class="card"><b>${log.reduce((t,e)=>t+(e.m||0),0)}</b><small>minutes</small></div></div>
${planList()}<h2>Video of the day</h2>${video(pick)}`},
train(){if(draft)return builder();return`<h1>Timed workouts</h1>${timing()}<h2>Pick a set</h2>${Object.keys(S).map(setRow).join("")}${mineSets()}${guide()}`},
videos(){const l=V.filter(v=>(area=="all"||v[1]==area)&&v[2]<=max);return`<h1>Videos</h1>${myVideos()}<h2>Rowan Row on YouTube</h2><p>Needs internet.</p>${chips(Object.entries(AREAS),area,"area")}${chips([[99,"Any length"],[15,"Up to 15 min"],[30,"Up to 30 min"]],max,"max")}${l.map(video).join("")||"<p>No videos match. Try a longer length.</p>"}`},
history(){return`<h1>History</h1><p>Saved on this phone.</p><div class="ctl actions"><button class="btn" data-backup>Save backup</button><label class="log">Restore<input type="file" id="restore" accept=".json,application/json" hidden></label></div><p role="status">${msg}</p><h2>${log.length} sessions</h2>${log.map((e,i)=>`<div class="row"><div><span><b>${esc(e.n)}</b><small>${new Date(e.t).toLocaleDateString(undefined,{weekday:"short",day:"numeric",month:"short"})} · ${e.m} min</small></span></div><button class="log" data-del="${i}">Remove</button></div>`).join("")||"<p>Finish a workout and it shows up here.</p>"}`}};
function render(){$("screen").innerHTML=screens[tab]();$("nav").innerHTML=[["home","Home"],["train","Train"],["videos","Videos"],["history","History"]].map(([k,l])=>`<button data-tab="${k}" ${k==tab?'aria-current="page"':""}><i></i>${l}</button>`).join("")}
function beep(f){try{const o=audio.createOscillator();o.frequency.value=f;o.connect(audio.destination);o.start();o.stop(audio.currentTime+.18)}catch(e){}try{navigator.vibrate(150)}catch(e){}}
function start(key){const p=PLAN[new Date().getDay()],c=key.startsWith("custom:")&&custom[key.slice(7)];
const [name,list]=c?[esc(c.name),c.list]:key=="plan"&&p?[p[0],join(p[1])]:key=="all"||key=="plan"?["Full circuit",join(Object.keys(S))]:[key,S[key]];
P={name,list,i:0,phase:"ready",len:5,left:5,end:Date.now()+5000,paused:false,work:LEVELS[level][1],rest:LEVELS[level][2]};
history.pushState({player:1},"");say("Get ready. "+P.list[0]);
try{audio=audio||new AudioContext();audio.resume()}catch(e){}wake();$("player").hidden=false;clearInterval(tick);tick=setInterval(step,200);draw()}
async function wake(){try{lock=await navigator.wakeLock.request("screen")}catch(e){}}
function phase(p,s){P.phase=p;P.len=P.left=s;P.end=Date.now()+s*1000}
function next(){if(P.phase=="work"){if(P.i==P.list.length-1)return finish();P.i++;phase("rest",P.rest);beep(440);say("Rest. Next, "+P.list[P.i])}else{phase("work",P.work);beep(880);say(P.list[P.i])}if(P.paused)P.end=0;draw()}
function step(){if(P.paused||P.phase=="done")return;const n=Math.ceil((P.end-Date.now())/1000);if(n<=0)next();else if(n!=P.left){P.left=n;if(n<=3)beep(660);draw()}}
const c_name=n=>{const t=document.createElement("textarea");t.innerHTML=n;return t.value};
function finish(){add(c_name(P.name),P.list.length);P.phase="done";clearInterval(tick);beep(990);say("Workout complete. Well done.");draw()}
function close(){if(history.state&&history.state.player)history.back();else shut()}
function shut(){try{speechSynthesis.cancel()}catch(e){}clearInterval(tick);P=null;try{lock.release()}catch(e){}$("player").hidden=true;$("player").innerHTML="";if(url){URL.revokeObjectURL(url);url=null}render()}
function draw(){const b=$("player");if(P.phase=="done"){b.innerHTML=`<span></span><div><h1>Workout complete</h1><p>${P.name} · ${P.list.length} minutes</p></div><button class="btn" data-close>Done</button>`;return}
const w=P.phase=="work";b.innerHTML=`<div class="top"><button data-close>Quit</button><p>${P.name} · ${P.i+1} of ${P.list.length}</p></div><div><p style="color:var(${w?"--acc":"--rest"});font-weight:800">${w?"WORK":P.phase=="rest"?"REST, UP NEXT":"GET READY"}</p><h1>${P.list[P.i]}</h1></div>
<div class="ring" style="--p:${P.left/P.len*100};--c:var(${w?"--acc":"--rest"})"><div>${P.left}</div></div>
<div class="how"><p>${G[P.list[P.i]][0]}</p><p>Easier: ${G[P.list[P.i]][1]}</p>${w&&P.list[P.i+1]?`<p>Next: ${P.list[P.i+1]}</p>`:""}</div><div class="ctl"><button data-back ${P.i?"":"disabled"}>Back</button><button class="btn" data-pause>${P.paused?"Resume":"Pause"}</button><button data-skip>Skip</button></div>`}
function jump(){phase("rest",P.rest);say("Rest. Next, "+P.list[P.i]);draw()}
addEventListener("popstate",()=>{if(!$("player").hidden)shut()});
document.addEventListener("click",e=>{const t=e.target.closest("button");if(!t)return;const d=t.dataset;
if(d.tab){msg="";draft=null;tab=d.tab;scrollTo(0,0);render()}else if(d.set)start(d.set);else if(d.area){area=d.area;render()}else if(d.max){max=+d.max;render()}
else if(d.log){const v=V.find(v=>v[3]==d.log);add(v[0],v[2]);t.textContent="Logged";t.disabled=true}
else if(d.del){log.splice(+d.del,1);write();render()}
else if("close"in d)close();
else if("new"in d){draft={name:"",list:[]};msg="";scrollTo(0,0);render()}
else if("cancel"in d){draft=null;msg="";render()}
else if("savew"in d){if(!draft.list.length){msg="Pick at least one exercise.";render()}else{custom.push({name:draft.name.trim()||"My workout",list:join(Object.keys(S)).filter(x=>draft.list.includes(x))});save("custom",JSON.stringify(custom));draft=null;msg="";scrollTo(0,0);render()}}
else if(d.dropw){if(t.textContent=="Remove")t.textContent="Tap again";else{custom.splice(+d.dropw,1);save("custom",JSON.stringify(custom));render()}}
else if("backup"in d)backup();
else if(d.play)play(d.play);
else if(d.drop){if(t.textContent=="Remove")t.textContent="Tap again";else store("readwrite",o=>o.delete(+d.drop)).then(load)}
else if(d.level){level=d.level;save("level",level);render()}
else if(d.voice){voice=d.voice=="on";save("voice",d.voice);if(voice)say("Voice on");else try{speechSynthesis.cancel()}catch(e){}render()}
else if("pause"in d){P.paused=!P.paused;if(P.paused)try{speechSynthesis.cancel()}catch(e){}else P.end=Date.now()+P.left*1000;draw()}
else if("back"in d){if(P.i){P.i--;jump()}}
else if("skip"in d){if(P.i==P.list.length-1)close();else{P.i++;jump()}}});
document.addEventListener("input",e=>{if(!draft)return;const t=e.target;if(t.id=="wname")draft.name=t.value;else if(t.type=="checkbox")draft.list=t.checked?[...draft.list,t.value]:draft.list.filter(x=>x!=t.value)});
document.addEventListener("change",e=>{if(e.target.id=="restore"&&e.target.files[0])restore(e.target.files[0]);if(e.target.id=="file"&&e.target.files.length)importFiles([...e.target.files])});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&P)wake()});
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});
render();load();
