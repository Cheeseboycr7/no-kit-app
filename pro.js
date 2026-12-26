// tracking, body progress, goals, reminders and nutrition
const NAV=[["home","Home"],["train","Train"],["food","Food"],["progress","Progress"],["videos","Videos"]];
const obj=v=>v&&typeof v=="object"&&!Array.isArray(v)?v:{};
const arr=v=>Array.isArray(v)?v:[];
const blank=v=>{v=obj(v);return{body:arr(v.body),food:arr(v.food),water:obj(v.water),meals:obj(v.meals),target:obj(v.target),profile:obj(v.profile),goals:obj(v.goals),plan:v.plan?obj(v.plan):{1:"upper",3:"legs",5:"full"},rest:v.rest||60,remind:v.remind||"18:00",active:v.active||null}};
let D;try{D=blank(JSON.parse(localStorage.getItem("data")))}catch(e){D=blank()}
const keep=()=>save("data",JSON.stringify(D));
const iso=t=>{const d=new Date(t);return`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`};
const nice=t=>new Date(t).toLocaleDateString(undefined,{day:"numeric",month:"short"});
const num=v=>{const n=parseFloat(v);return Number.isFinite(n)&&n>0?n:0};
const round=n=>Math.round(n*10)/10;
const act=(a,label,arg="",cls="log")=>`<button type="button" class="${cls}" data-act="${a}" data-arg="${arg}">${label}</button>`;
const field=(name,label,val="",type="number")=>`<label>${label}<input name="${name}" type="${type}" ${type=="number"?'step="any" min="0" inputmode="decimal"':'maxlength="60"'} value="${esc(val??"")}"></label>`;
const select=(name,label,items,cur)=>`<label>${label}<select name="${name}">${items.map(([k,l])=>`<option value="${esc(k)}" ${String(k)==String(cur)?"selected":""}>${esc(l)}</option>`).join("")}</select></label>`;
const bar=(v,max)=>`<div class="bar"><i style="width:${Math.min(100,max?v/max*100:0)}%"></i></div>`;
const ALL=Object.values(S).flat();
let sub={train:"timer",progress:"stats"},foodDay=iso(Date.now()),month=0,planDay=new Date().getDay(),chartEx="",restEnd=0,flash="",photos=[],urls=[],cmp=[];

// weekly plan
const CHOICES=()=>[["","Rest"],["upper","Upper body and abs"],["legs","Legs and finisher"],["full","Full body"],["circuit","Full circuit"],...custom.map(c=>["c:"+c.name,c.name])];
function buildPlan(){const sets={upper:["Warm up","Upper body","Abs"],legs:["Warm up","Lower body","Finisher"],full:["Warm up","Upper body","Lower body","Abs"],circuit:Object.keys(S)};
PLAN={};for(const[d,k]of Object.entries(D.plan)){const found=CHOICES().find(c=>c[0]==k);if(!k||!found)continue;
const list=sets[k]?join(sets[k]):custom.find(c=>"c:"+c.name==k).list;PLAN[d]=[found[1],list]}}

// charts
function chart(points,unit){if(!points.length)return"<p>No entries yet.</p>";
const v=points.map(p=>p[1]),lo=Math.min(...v),hi=Math.max(...v),x=i=>points.length<2?160:12+i*296/(points.length-1),y=n=>hi==lo?65:105-(n-lo)/(hi-lo)*80;
return`<svg class="chart" viewBox="0 0 320 135" role="img" aria-label="${points.length} entries, latest ${round(v.at(-1))} ${unit}"><polyline fill="none" stroke="#c8f53c" stroke-width="3" points="${points.map((p,i)=>x(i)+","+y(p[1])).join(" ")}"/>${points.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p[1])}" r="4" fill="#c8f53c"/>`).join("")}<text x="4" y="13">High ${round(hi)} ${unit} · low ${round(lo)}</text><text x="4" y="130">${nice(points[0][0])}</text><text x="316" y="130" text-anchor="end">${nice(points.at(-1)[0])}: ${round(v.at(-1))}</text></svg>`}
function bars(items,unit){const hi=Math.max(1,...items.map(i=>i[1]));
return`<svg class="chart" viewBox="0 0 320 135" role="img" aria-label="${items.map(i=>i[0]+" "+i[1]+" "+unit).join(", ")}">${items.map(([l,v],i)=>{const w=320/items.length,h=v/hi*90;return`<rect x="${i*w+6}" y="${110-h}" width="${w-12}" height="${h}" rx="4" fill="#c8f53c"/><text x="${i*w+w/2}" y="${104-h}" text-anchor="middle">${v||""}</text><text x="${i*w+w/2}" y="128" text-anchor="middle">${l}</text>`}).join("")}</svg>`}
const monday=()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return d};
function weeks(){return[5,4,3,2,1,0].map(n=>{const a=monday();a.setDate(a.getDate()-7*n);const b=new Date(a);b.setDate(b.getDate()+7);const l=log.filter(e=>e.t>=a&&e.t<b);return[nice(a),l.reduce((s,e)=>s+e.m,0),l.length]})}
const allSets=()=>log.flatMap(e=>arr(e.sets).map(s=>({...s,t:e.t})));
const thisWeek=()=>log.filter(e=>e.t>=monday()).length;

// set and repetition logging
function restText(){const n=Math.ceil((restEnd-Date.now())/1000);return n>0?n:0}
function setsView(){const a=D.active;if(!a)return`<h2>Log sets and reps</h2><p>Record reps, any added weight and rest between sets. Leave weight empty for bodyweight.</p><div class="ctl actions">${act("begin","Start session","","btn")}</div>`;
const done=a.sets.map((s,i)=>`<div class="row"><div><span><b>${esc(s.x)}</b><small>Set ${a.sets.slice(0,i+1).filter(y=>y.x==s.x).length}: ${s.r} reps${s.w?` · ${s.w} kg`:""}</small></span></div>${act("unset","Remove",i)}</div>`).reverse().join("");
return`<h2>Session in progress</h2><p>Duration <b id="elapsed"></b></p>${restEnd>Date.now()?`<div class="restbar"><span>Rest <span id="rest">${restText()}</span>s</span>${act("skiprest","Skip")}</div>`:""}
<form data-form="set" class="card">${select("x","Exercise",ALL.map(x=>[x,x]),a.last||S["Lower body"][1]).replace("<label>",'<label class="full">')}${field("r","Reps")}${field("w","Added weight (kg)",a.w||"")}${select("rest","Rest after set",[30,60,90,120,180].map(n=>[n,n+" seconds"]),D.rest).replace("<label>",'<label class="full">')}<button class="btn">Add set</button></form><p role="status">${flash}</p>${done}
<div class="ctl actions">${act("endsession","Finish session","","btn")}${act("discard","Discard")}</div>`}
function tickSession(){const e=$("elapsed");if(e&&D.active){const s=Math.floor((Date.now()-D.active.t)/1000);e.textContent=`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`}
if(restEnd){const r=$("rest");if(r)r.textContent=restText();if(Date.now()>=restEnd){restEnd=0;beep(880);say("Rest over");if(tab=="train"&&sub.train=="sets")$("screen").querySelector(".restbar")?.remove()}}}
setInterval(tickSession,500);

// calendar and reminders
function calendar(){const first=new Date();first.setDate(1);first.setMonth(first.getMonth()+month);
const y=first.getFullYear(),m=first.getMonth(),len=new Date(y,m+1,0).getDate(),done=new Set(log.map(e=>iso(e.t))),now=iso(Date.now());
let cells=[..."MTWTFSS"].map(l=>`<span class="none">${l}</span>`).join("")+'<span class="none"></span>'.repeat((first.getDay()+6)%7);
for(let i=1;i<=len;i++){const d=new Date(y,m,i),k=iso(d);cells+=`<span class="${done.has(k)?"done":PLAN[d.getDay()]&&k>=now?"plan":""}" ${k==now?'style="outline:2px solid #fff"':""}>${i}</span>`}
return`<h2>Calendar</h2><div class="card"><div class="ctl" style="justify-content:space-between">${act("month","Earlier",-1)}<b>${first.toLocaleDateString(undefined,{month:"long",year:"numeric"})}</b>${act("month","Later",1)}</div><div class="cal" style="margin-top:12px">${cells}</div><p>Filled: trained. Outlined: planned.</p></div>
<h2>Weekly plan</h2><div class="card">${[1,2,3,4,5,6,0].map(d=>`<label class="pick"><span class="dayname">${DAYS[d]}</span><select data-plan="${d}">${CHOICES().map(([k,l])=>`<option value="${esc(k)}" ${k==(D.plan[d]||"")?"selected":""}>${esc(l)}</option>`).join("")}</select></label>`).join("")}</div>
<h2>Reminders</h2><div class="card"><p>Adds weekly alarms for your planned days to your phone's calendar. Do this again after changing the plan, and delete the old events.</p><label class="pick">Time <input type="time" id="rtime" value="${D.remind}"></label>${act("ics","Get reminder file","","btn")}<p role="status">${flash}</p></div>`}
function ics(){const days=Object.keys(PLAN);if(!days.length){flash="Plan at least one training day first.";return}
const[h,m]=D.remind.split(":"),stamp=new Date().toISOString().replace(/[-:]|\.\d+/g,"");
const events=days.map(d=>{const t=new Date();t.setDate(t.getDate()+(+d-t.getDay()+7)%7);const title="Workout: "+PLAN[d][0].replace(/[\\;,]/g,"\\$&").replace(/\s+/g," ");
return["BEGIN:VEVENT",`UID:nokit-${d}@no-kit-app`,`DTSTAMP:${stamp}`,`DTSTART:${iso(t).replace(/-/g,"")}T${h}${m}00`,`DURATION:PT${PLAN[d][1].length}M`,"RRULE:FREQ=WEEKLY",`SUMMARY:${title}`,"BEGIN:VALARM","ACTION:DISPLAY",`DESCRIPTION:${title}`,"TRIGGER:PT0M","END:VALARM","END:VEVENT"].join("\r\n")});
download("no-kit-reminders.ics","text/calendar",["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//No-kit//EN",...events,"END:VCALENDAR"].join("\r\n"));flash="Open the downloaded file and add it to your calendar."}
function download(name,type,text){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}

// records, goals, achievements
function records(){const best={};for(const s of allSets()){const b=best[s.x]||={r:0,w:0};b.r=Math.max(b.r,s.r);b.w=Math.max(b.w,s.w||0)}return best}
function longestStreak(){const days=[...new Set(log.map(e=>iso(e.t)))].sort();let best=0,n=0,prev;for(const d of days){const t=Date.parse(d);n=prev&&t-prev==864e5?n+1:1;prev=t;best=Math.max(best,n)}return best}
function stats(){const best=records(),names=Object.keys(best),sets=allSets(),total=log.reduce((s,e)=>s+e.m,0),g=D.goals,weights=D.body.filter(b=>b.weight);
if(!names.includes(chartEx))chartEx=names[0]||"";
const byDay={};for(const s of sets.filter(s=>s.x==chartEx)){const k=iso(s.t);byDay[k]=Math.max(byDay[k]||0,s.r)}
let goalCard="";if(g.perWeek)goalCard+=`<p>${thisWeek()} of ${g.perWeek} workouts this week</p>${bar(thisWeek(),g.perWeek)}`;
if(g.weight&&weights.length){const a=weights[0].weight,now=weights.at(-1).weight,span=a-g.weight,p=span?Math.max(0,(a-now)/span):Math.abs(now-g.weight)<.5?1:0;goalCard+=`<p>Weight ${now} kg, goal ${g.weight} kg</p>${bar(p,1)}`}
const badges=[["First workout",log.length>=1],["10 workouts",log.length>=10],["50 workouts",log.length>=50],["3 day streak",longestStreak()>=3],["7 day streak",longestStreak()>=7],["100 minutes",total>=100],["1,000 reps",sets.reduce((s,x)=>s+x.r,0)>=1000],["Weekly goal met",g.perWeek&&thisWeek()>=g.perWeek]];
return`<h2>Goals</h2><div class="card">${goalCard||"<p>Set a goal below.</p>"}</div><form data-form="goals" class="card">${field("perWeek","Workouts per week",g.perWeek)}${field("weight","Goal weight (kg)",g.weight)}<button class="btn">Save goals</button></form><p role="status">${flash}</p>
<h2>Workout minutes by week</h2><div class="card">${bars(weeks().map(w=>[w[0],w[1]]),"min")}</div>
<h2>Sessions by week</h2><div class="card">${bars(weeks().map(w=>[w[0],w[2]]),"sessions")}</div>
<h2>Best reps over time</h2><div class="card">${names.length?`<select data-chart aria-label="Exercise">${names.map(n=>`<option ${n==chartEx?"selected":""}>${esc(n)}</option>`).join("")}</select>${chart(Object.entries(byDay).sort().map(([k,v])=>[k,v]),"reps")}`:"<p>Log sets on the Train tab to see this.</p>"}</div>
<h2>Personal records</h2><div class="card"><p>Longest session: ${Math.max(0,...log.map(e=>e.m))} min</p><p>Longest streak: ${longestStreak()} days</p>${names.map(n=>`<p>${esc(n)}: ${best[n].r} reps${best[n].w?`, ${best[n].w} kg`:""}</p>`).join("")}</div>
<h2>Achievements</h2><div class="stats">${badges.map(([n,ok])=>`<div class="card ${ok?"earned":""}"><b style="font-size:15px">${n}</b><small>${ok?"Earned":"Locked"}</small></div>`).join("")}</div>`}

// body measurements
const PARTS=[["weight","Weight","kg"],["waist","Waist","cm"],["chest","Chest","cm"],["arm","Arm","cm"],["leg","Thigh","cm"],["neck","Neck","cm"],["hip","Hips","cm"],["fat","Body fat estimate","%"]];
function bodyFat(b){const{sex,height}=D.profile;if(!height||!b.waist||!b.neck)return 0;
const g=sex=="female"?b.waist+(b.hip||0)-b.neck:b.waist-b.neck;if(g<=0||(sex=="female"&&!b.hip))return 0;
const f=sex=="female"?495/(1.29579-.35004*Math.log10(g)+.221*Math.log10(height))-450:495/(1.0324-.19077*Math.log10(g)+.15456*Math.log10(height))-450;return f>2&&f<70?round(f):0}
const profileForm=()=>{const p=D.profile;return`<h2>Your details</h2><form data-form="profile" class="card">${select("sex","Sex",[["male","Male"],["female","Female"]],p.sex||"male")}${field("age","Age",p.age)}${field("height","Height (cm)",p.height)}${select("activity","Daily activity",[[1.2,"Mostly sitting"],[1.375,"Lightly active"],[1.55,"Active"],[1.725,"Very active"]],p.activity||1.375)}<button class="btn">Save details</button></form>`};
function bodyView(){return`<h2>Add measurements</h2><p>Fill in any of them. Body fat needs height, neck and waist (and hips for women).</p><form data-form="body" class="card">${PARTS.slice(0,7).map(([k,l,u])=>field(k,`${l} (${u})`)).join("")}<button class="btn">Save today</button></form><p role="status">${flash}</p>
${profileForm()}
<h2>Progress</h2>${PARTS.map(([k,l,u])=>{const p=D.body.filter(b=>b[k]).map(b=>[b.t,b[k]]);return p.length?`<div class="card"><b>${l}</b>${chart(p,u)}</div>`:""}).join("")||"<p>Your charts appear after the first entry.</p>"}
<p>Body fat from tape measurements is a rough estimate and can be several points out.</p>
${D.body.map((b,i)=>`<div class="row"><div><span><b>${nice(b.t)}</b><small>${PARTS.filter(p=>b[p[0]]).map(([k,l,u])=>`${l} ${b[k]} ${u}`).join(" · ")}</small></span></div>${act("unbody","Remove",i)}</div>`).reverse().join("")}`}

// progress photos
async function loadPhotos(){try{photos=(await store("readonly",o=>o.getAll(),"photos")).sort((a,b)=>a.t-b.t)}catch(e){}if(tab=="progress"&&sub.progress=="photos")render()}
async function addPhoto(f){try{const img=await createImageBitmap(f),k=Math.min(1,1280/Math.max(img.width,img.height)),c=document.createElement("canvas");c.width=img.width*k;c.height=img.height*k;c.getContext("2d").drawImage(img,0,0,c.width,c.height);
const file=await new Promise(r=>c.toBlob(r,"image/jpeg",.85));await store("readwrite",o=>o.add({t:Date.now(),file}),"photos");flash=""}catch(e){flash="Couldn't save that photo."}await loadPhotos()}
function photoView(){urls.forEach(URL.revokeObjectURL);urls=[];const src=p=>{const u=URL.createObjectURL(p.file);urls.push(u);return u};
const items=photos.map((p,i)=>[i,`${nice(p.t)} (photo ${i+1})`]);if(!photos[cmp[0]])cmp[0]=0;if(!photos[cmp[1]])cmp[1]=Math.max(0,photos.length-1);
return`<h2>Before and after</h2><p>Photos stay on this phone and are not in the backup file.</p><label class="btn add">Add photo<input type="file" id="photo" accept="image/*" hidden></label><p role="status">${flash}</p>
${photos.length?`<div class="pair">${[0,1].map(n=>`<div><select data-cmp="${n}" aria-label="${n?"After":"Before"} photo">${items.map(([i,l])=>`<option value="${i}" ${i==cmp[n]?"selected":""}>${l}</option>`).join("")}</select><p>${n?"After":"Before"}</p><img alt="${n?"After":"Before"}" src="${src(photos[cmp[n]])}"></div>`).join("")}</div><div class="ctl actions">${act("unphoto","Remove the after photo",photos[cmp[1]].id)}</div>`:""}`}

// nutrition
const MEALS=["Breakfast","Lunch","Supper","Snack"];
const sum=list=>list.reduce((s,f)=>({k:s.k+f.k,p:s.p+f.p,c:s.c+f.c,f:s.f+f.f}),{k:0,p:0,c:0,f:0});
function estimate(goal){const{sex,age,height,activity}=D.profile,w=[...D.body].reverse().find(b=>b.weight)?.weight;
if(!age||!height||!w)return"Save your age and height here, and your weight under Progress, Body.";
if(age<18)return"Calorie estimates are for adults. Ask a doctor or dietitian.";
if(goal=="lose"&&w/(height/100)**2<18.5)return"A weight-loss target isn't suitable at this height and weight. Please speak to a doctor.";
const base=10*w+6.25*height-5*age+(sex=="female"?-161:5);
const k=Math.max(sex=="female"?1200:1500,Math.round((base*activity+({lose:-300,keep:0,gain:250})[goal])/10)*10),p=Math.round(w*1.6),f=Math.round(k*.25/9);
D.target={...D.target,k,p,f,c:Math.max(0,Math.round((k-p*4-f*9)/4))};keep();return"Target updated. It's an estimate, so adjust it with how you feel and progress."}
function foodView(){const list=D.food.filter(f=>f.d==foodDay),t=D.target,s=sum(list),water=D.water[foodDay]||0,goalW=t.water||2000,wd=new Date(foodDay+"T12:00").getDay(),recent=[...new Map(D.food.map(f=>[f.n,f])).values()].slice(-6).reverse();
const line=(l,v,m,u)=>`<p>${l}: <b>${Math.round(v)}</b>${m?` of ${m}`:""} ${u}</p>${m?bar(v,m):""}`;
return`<h1>Food</h1><div class="ctl actions" style="justify-content:space-between">${act("fday","Previous",-1)}<b>${foodDay==iso(Date.now())?"Today":nice(foodDay+"T12:00")}</b>${act("fday","Next",1)}</div>
<div class="card">${line("Calories",s.k,t.k,"kcal")}${line("Protein",s.p,t.p,"g")}${line("Carbs",s.c,t.c,"g")}${line("Fat",s.f,t.f,"g")}</div>
<h2>Water</h2><div class="card">${line("Water",water,goalW,"ml")}<div class="ctl">${act("water","+250 ml",250)}${act("water","+500 ml",500)}${act("water","Undo 250",-250)}</div></div>
<h2>Food diary</h2>${list.map(f=>`<div class="row"><div><span><b>${esc(f.n)}</b><small>${f.meal} · ${f.k} kcal · P ${f.p} C ${f.c} F ${f.f}</small></span></div>${act("unfood","Remove",D.food.indexOf(f))}</div>`).join("")||"<p>Nothing logged for this day.</p>"}
<form data-form="food" class="card">${field("n","Food","","text")}${select("meal","Meal",MEALS.map(m=>[m,m]),"Breakfast")}${field("k","Calories (kcal)")}${field("p","Protein (g)")}${field("c","Carbs (g)")}${field("f","Fat (g)")}<button class="btn">Add food</button></form><p role="status">${flash}</p>
${recent.length?`<p>Add again:</p><div class="chips">${recent.map(f=>act("again",esc(f.n),D.food.indexOf(f))).join("")}</div>`:""}
<h2>Meal plan for ${DAYS[wd]}</h2><form data-form="meals" data-day="${wd}" class="card">${MEALS.map(m=>`<label class="full">${m}<input name="${m}" maxlength="80" value="${esc(D.meals[wd]?.[m]||"")}"></label>`).join("")}<button class="btn">Save meal plan</button></form>
<h2>Calories, last 7 days</h2><div class="card">${bars([6,5,4,3,2,1,0].map(n=>{const d=new Date();d.setDate(d.getDate()-n);return[DAYS[d.getDay()].slice(0,3),Math.round(sum(D.food.filter(f=>f.d==iso(d))).k)]}),"kcal")}</div>
<h2>Daily targets</h2><form data-form="target" class="card">${field("k","Calories (kcal)",t.k)}${field("p","Protein (g)",t.p)}${field("c","Carbs (g)",t.c)}${field("f","Fat (g)",t.f)}${field("water","Water (ml)",t.water||2000)}<button class="btn">Save targets</button></form>
<h2>Estimate my targets</h2><div class="ctl actions">${act("est","Lose slowly","lose")}${act("est","Maintain","keep")}${act("est","Gain","gain")}</div>
${profileForm()}`}

// screens
const subnav=(key,items)=>`<div class="chips">${items.map(([k,l])=>`<button data-act="sub" data-arg="${key}:${k}" aria-pressed="${sub[key]==k}">${l}</button>`).join("")}</div>`;
const timerScreen=screens.train,homeScreen=screens.home,historyScreen=screens.history;
screens.home=()=>{buildPlan();const s=sum(D.food.filter(f=>f.d==iso(Date.now()))),w=D.water[iso(Date.now())]||0;
return homeScreen().replace("<h2>Video of the day</h2>",`<h2>Today</h2><div class="card"><p>Food: <b>${Math.round(s.k)}</b>${D.target.k?` of ${D.target.k}`:""} kcal</p><p>Water: <b>${w}</b> of ${D.target.water||2000} ml</p>${D.goals.perWeek?`<p>Weekly goal: <b>${thisWeek()}</b> of ${D.goals.perWeek} workouts</p>`:""}</div><h2>Video of the day</h2>`)};
screens.train=()=>{buildPlan();if(draft)return builder();
const demo=x=>`<p><a href="https://www.youtube.com/results?search_query=${encodeURIComponent("Rowan Row "+x+" exercise")}" target="_blank" rel="noopener"><u>Find a demo video for ${x}</u></a> (needs internet)</p>`;
const views={timer:()=>timerScreen().replace("<h1>Timed workouts</h1>","").replace(/<h2>Exercise guide[\s\S]*$/,""),sets:setsView,plan:calendar,
guide:()=>`<h2>Exercise guide</h2>${Object.keys(S).map(k=>`<details class="card"><summary>${k}</summary>${S[k].map(x=>`<h3>${x}</h3><p>${G[x][0]}</p><p>Easier: ${G[x][1]}</p>${demo(x)}`).join("")}</details>`).join("")}<p>General guidance. Stop if anything hurts.</p>`};
return`<h1>Train</h1>${subnav("train",[["timer","Timer"],["sets","Log sets"],["plan","Calendar"],["guide","Demos"]])}${views[sub.train]()}`};
screens.food=foodView;
screens.progress=()=>`<h1>Progress</h1>${subnav("progress",[["stats","Stats"],["body","Body"],["photos","Photos"],["history","History"]])}${{stats,body:bodyView,photos:photoView,history:()=>historyScreen().replace("<h1>History</h1>","")}[sub.progress]()}`;

// backup covers everything except photos and imported videos
backup=()=>download("no-kit-backup.json","application/json",JSON.stringify({log,custom,data:{...D,active:null}}));
const text=(v,n=60)=>String(v??"").slice(0,n);
const cleanSet=s=>({x:text(s.x),r:Math.round(num(s.r)),w:num(s.w)});
restore=async f=>{try{const d=JSON.parse(await f.text()),seen=new Set(log.map(e=>e.t));
const L=d.log.filter(e=>e&&typeof e.n=="string"&&Number.isFinite(e.t)&&Number.isFinite(e.m)&&!seen.has(e.t)).map(e=>({n:e.n,m:e.m,t:e.t,...(e.sets?{sets:arr(e.sets).filter(s=>ALL.includes(s?.x)).map(cleanSet)}:{})}));
log=log.concat(L).sort((a,b)=>b.t-a.t);write();
for(const w of arr(d.custom)){if(w&&typeof w.name=="string"&&Array.isArray(w.list)){const list=w.list.filter(x=>ALL.includes(x));if(list.length&&!custom.some(c=>c.name==w.name))custom.push({name:w.name,list})}}
save("custom",JSON.stringify(custom));
if(d.data){const n=blank(d.data),nums=(o,keys)=>Object.fromEntries(keys.map(k=>[k,num(o?.[k])]));
for(const b of n.body)if(Number.isFinite(b?.t)&&!D.body.some(x=>x.t==b.t))D.body.push({t:b.t,...Object.fromEntries(PARTS.map(([k])=>[k,num(b[k])]).filter(p=>p[1]))});
D.body.sort((a,b)=>a.t-b.t);
for(const x of n.food)if(x&&Number.isFinite(x.id)&&/^\d{4}-\d\d-\d\d$/.test(x.d)&&!D.food.some(y=>y.id==x.id))D.food.push({id:x.id,d:x.d,n:text(x.n),meal:MEALS.includes(x.meal)?x.meal:"Snack",...nums(x,["k","p","c","f"])});
for(const[k,v]of Object.entries(n.water))if(/^\d{4}-\d\d-\d\d$/.test(k))D.water[k]??=num(v);
for(let i=0;i<7;i++)if(n.meals[i])D.meals[i]??=Object.fromEntries(MEALS.map(m=>[m,text(n.meals[i][m],80)]));
if(!D.target.k)D.target=nums(n.target,["k","p","c","f","water"]);
if(!D.profile.age)D.profile={sex:n.profile.sex=="female"?"female":"male",...nums(n.profile,["age","height","activity"])};
if(!D.goals.perWeek&&!D.goals.weight)D.goals=nums(n.goals,["perWeek","weight"]);
for(let i=0;i<7;i++){const k=n.plan[i];D.plan[i]=typeof k=="string"?k:""}
keep()}
msg=`Restored ${L.length} sessions.`}catch(e){msg="That file isn't a No-kit backup."}render()};

// events
const ACTS={
sub(a){const[k,v]=a.split(":");sub[k]=v;scrollTo(0,0)},
begin(){D.active={t:Date.now(),sets:[]};try{audio=audio||new AudioContext();audio.resume()}catch(e){}},
unset(i){D.active.sets.splice(+i,1)},
skiprest(){restEnd=0},
endsession(){const a=D.active;if(!a.sets.length){flash="Add a set first, or discard the session.";return}
log.unshift({n:"Strength session",m:Math.max(1,Math.round((Date.now()-a.t)/60000)),t:Date.now(),sets:a.sets});write();D.active=null;restEnd=0;sub.train="timer";tab="progress";sub.progress="history"},
discard(a,t){if(t.textContent!="Tap again"){t.textContent="Tap again";return false}D.active=null;restEnd=0},
month(a){month+=+a},
ics,
unbody(i,t){if(t.textContent!="Tap again"){t.textContent="Tap again";return false}D.body.splice(+i,1)},
unphoto(id,t){if(t.textContent!="Tap again"){t.textContent="Tap again";return false}store("readwrite",o=>o.delete(+id),"photos").then(loadPhotos);return false},
fday(n){const d=new Date(foodDay+"T12:00");d.setDate(d.getDate()+ +n);foodDay=iso(d)},
water(n){D.water[foodDay]=Math.max(0,(D.water[foodDay]||0)+ +n)},
unfood(i){D.food.splice(+i,1)},
again(i){D.food.push({...D.food[+i],id:Date.now(),d:foodDay})},
est(g){flash=estimate(g)}};
const FORMS={
set(v){const r=Math.round(num(v.r));if(!r){flash="Enter the reps.";return}D.active.sets.push({x:v.x,r,w:num(v.w)});D.active.last=v.x;D.active.w=num(v.w)||"";D.rest=+v.rest;restEnd=Date.now()+D.rest*1000},
goals(v){const w=num(v.weight),h=D.profile.height;if(w&&h&&w/(h/100)**2<18.5){flash="That goal weight is below the healthy range for your height.";return}D.goals={perWeek:Math.min(14,Math.round(num(v.perWeek))),weight:w};flash="Goals saved."},
body(v){const b={t:Date.now()};for(const[k]of PARTS.slice(0,7))if(num(v[k]))b[k]=num(v[k]);if(Object.keys(b).length<2){flash="Enter at least one measurement.";return}const fat=bodyFat(b);if(fat)b.fat=fat;D.body.push(b);flash=fat?`Saved. Estimated body fat ${fat}%.`:"Saved."},
profile(v){D.profile={sex:v.sex,age:num(v.age),height:num(v.height),activity:num(v.activity)};flash="Details saved."},
food(v){const n=v.n.trim();if(!n){flash="Name the food.";return}D.food.push({id:Date.now(),d:foodDay,n,meal:v.meal,k:num(v.k),p:num(v.p),c:num(v.c),f:num(v.f)})},
meals(v,f){D.meals[f.dataset.day]=v;flash=""},
target(v){const k=num(v.k);if(k&&k<1200){flash="Targets under 1200 kcal need a doctor or dietitian.";return}D.target={k,p:num(v.p),c:num(v.c),f:num(v.f),water:num(v.water)};flash="Targets saved."}};
// redraw without jumping to the top
function redraw(){const y=scrollY;render();scrollTo(0,y)}
document.addEventListener("click",e=>{const t=e.target.closest("button");if(!t)return;
if(t.dataset.tab){flash="";return}
const fn=ACTS[t.dataset.act];if(!fn)return;flash="";if(fn(t.dataset.arg,t)===false)return;keep();if(t.dataset.act=="sub")render();else redraw();tickSession()});
document.addEventListener("submit",e=>{e.preventDefault();const f=e.target,fn=FORMS[f.dataset.form];if(!fn)return;flash="";fn(Object.fromEntries(new FormData(f)),f);keep();redraw();tickSession()});
document.addEventListener("change",e=>{const t=e.target,d=t.dataset;
if(d.plan!=null){D.plan[d.plan]=t.value;keep();redraw()}
else if("chart"in d){chartEx=t.value;redraw()}
else if(d.cmp!=null){cmp[d.cmp]=+t.value;redraw()}
else if(t.id=="rtime"&&t.value){D.remind=t.value;keep()}
else if(t.id=="photo"&&t.files[0])addPhoto(t.files[0])});
buildPlan();render();load();loadPhotos();
