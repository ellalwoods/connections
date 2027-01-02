{
const $=s=>document.querySelector(s),app=$('#app');
// Inside the app every date is a number of days from today: 0 is today, -7 a week ago. store.js keeps them right as days pass.
const DAY=n=>dayDate(Store.today+n);
const num=v=>{const[a,b,c]=v.split('-').map(Number);return Math.round(Date.UTC(a,b-1,c)/864e5)-Store.today};
const iso=n=>new Date((Store.today+n)*864e5).toISOString().slice(0,10);
const f=(n,o)=>new Intl.DateTimeFormat('en-AU',o).format(DAY(n)).replace(',','');
function fmt(n,k){
  if(k==='long')return f(n,{weekday:'long'})+' '+f(n,{day:'numeric',month:'long'});
  if(k==='short')return f(n,{weekday:'short'})+' '+DAY(n).getDate();
  if(k==='day')return n<=0?'Today':n===1?'Tomorrow':n<7?f(n,{weekday:'long'}):f(n,{day:'numeric',month:'short'});
  return f(n,{day:'numeric',month:'long',...(Math.abs(n)>300?{year:'numeric'}:{})});
}
const h=(t,d=null)=>({t,d,done:false});
let S,ui={pg:'door',q:'',g:'',sort:'due',id:null,focus:null,sheet:null,sel:null,ik:''},undo=null,toast='',tt;
const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const save=auto=>Store.commit(S,auto);
const who=id=>S.people.find(p=>p.id===id);
const paused=p=>p.often!=null&&p.often>=0;
const RH=[[7,'Every week'],[14,'Every 2 weeks'],[21,'Every 3 weeks'],[28,'Every month'],[42,'Every 6 weeks'],[60,'Every 2 months'],[90,'Every 3 months'],[120,'Every 4 months'],[182,'Every 6 months'],[365,'Once a year'],[0,'No reminders']];
const rh=n=>(RH.find(r=>r[0]===n)||[0,n%7?`Every ${n} days`:`Every ${n/7} weeks`])[1];
const span=n=>n<=0?'today':n===1?'yesterday':n<14?n+' days':n<70?Math.round(n/7)+' weeks':Math.round(n/30.4)+' months';
const isNew=p=>p.log.length===1&&p.log[0].t==='Added';
const ago=(p,long)=>{if(isNew(p))return long?'No catch-ups logged yet':'New';const s=span(-p.last);return long?(p.last>=0?'You spoke today':p.last===-1?'You spoke yesterday':`It’s been ${s}`):p.last>=0?'Today':p.last===-1?'Yesterday':s};
const lvl=p=>paused(p)?1:isNew(p)?.4:Math.max(.1,Math.min(1,1+p.last/((p.every||120)*1.25)));
const hook=p=>p.hooks.find(k=>!k.done&&(k.d==null||k.d<=0));
const line=p=>{const k=hook(p);return k?esc(k.t):ago(p,1)};
const clk=p=>{const c=clock(p.city);return c?`<span class="clk">, ${c} there</span>`:''};
const bnext=p=>{if(!p.bday)return 9999;const[m,d]=p.bday.split('-').map(Number),y=DAY(0).getFullYear();for(const k of[y,y+1]){const n=Math.round(Date.UTC(k,m-1,m===2&&d===29&&new Date(k,1,29).getMonth()!==1?28:d)/864e5)-Store.today;if(n>=0)return n}return 9999};
const load=()=>{let n=S.people.reduce((a,p)=>a+(p.every&&!paused(p)&&!p.close?7/p.every:0),0);for(const g in S.rem)if(S.rem[g].on&&S.rem[g].every>0)n+=members(g).length*7/S.rem[g].every;return n};
const uid=()=>[...crypto.getRandomValues(new Uint8Array(8))].map(b=>b.toString(36).padStart(2,'0')).join('');
const members=g=>S.people.filter(p=>p.groups.includes(g));
const ahead=p=>p.pri!=null,active=p=>(p.every||ahead(p))&&!paused(p);
// Dates: aim says when someone should ideally come up next, pinTo is a day you chose, and tidy lets the planner settle everyone
const aim=(p,n,set=1)=>{p.want=p.due=n;p.pin=p.nb=p.pri=null;if(set)p.set=1};
// prioritised: next in line, keeping the date they had (pri) in case you change your mind
const bump=(p,on)=>{if(on===ahead(p)||paused(p))return;if(on)p.pri=p.every?p.want??p.due:0;else{p.want=p.pri;p.pri=null}p.due=p.pin=null};
const pinTo=(p,n)=>{S.people.forEach(q=>{if(q.pin===n)q.pin=null});p.want=p.due=p.pin=n;p.nb=p.pri=null;p.set=1};
const lay=(days,still)=>{const on=new Set(S.people.flatMap(p=>p.hooks.filter(k=>!k.done&&k.d>0).map(k=>k.d)));
  return Plan.run({people:S.people.filter(active).map(p=>({id:p.id,every:p.every||3650,pri:ahead(p),due:p.due,want:p.want,pin:p.pin,pday:p.pday,nb:p.nb,fresh:isNew(p)&&!p.set})),rest,wday:n=>DAY(n).getDay(),busy:n=>on.has(n),days,still})};
function tidy(calm){const a=S.people.filter(active);if(S.low&&Object.values(S.low).every(x=>x[1]<=0))S.low=null;
  a.forEach(p=>{if(p.want==null){p.want=p.due;if(isNew(p)&&p.due>0)p.due=null}}); // from before there was a planner
  if(calm&&Plan.settled(a,rest,n=>DAY(n).getDay()))return;
  const r=lay(42);a.forEach(p=>{p.due=r.turns.get(p.id)[0];if(p.pin!=null&&p.pin!==p.due)p.pin=null;if(p.nb!=null&&p.nb<=0)p.nb=null})}
const full=()=>S.people.filter(p=>p.every&&!paused(p)).reduce((n,p)=>n+7/p.every,0)>(7-S.set.quiet.length)*.95;
const dueNow=()=>S.people.filter(p=>(active(p)&&p.due<=0)||(!paused(p)&&p.hooks.some(k=>!k.done&&k.d!=null&&k.d<=0))).sort((a,b)=>a.last-b.last);
function snap(msg){undo=undo_;toast=msg;clearTimeout(tt);tt=setTimeout(()=>{toast='';const t=$('.toast');if(t)t.remove()},7000)}
let undo_=null,undoP=null;const act=(msg,fn)=>{undoP=null;undo_=JSON.stringify(S);fn();tidy();save();snap(typeof msg==='function'?msg():msg);draw()};
const btn=(a,t,c='',o='')=>`<button class="btn ${c}" data-a="${a}" ${o}>${t}</button>`;
const acts=p=>`<div class="acts">${btn('done','Done','pri',`data-id="${p.id}"`)}${btn('snooze','Snooze','sec',`data-id="${p.id}"`)}${btn('skip','Skip','sec',`data-id="${p.id}"`)}</div>`;
const waiting=()=>S.people.filter(p=>p.wait!=null&&S.set.nudge&&!p.quietly&&-p.wait>=S.set.nudge&&!p.nudged);
const nudges=()=>waiting().map(p=>`<section class="nudge"><p><strong>${esc(p.name)} hasn’t replied.</strong> You messaged ${span(-p.wait)} ago.</p><div class="row">${btn('replied','They replied','sec',`data-id="${p.id}"`)}${btn('nudged','I followed up','sec',`data-id="${p.id}"`)}${btn('letgo','Leave it','txt',`data-id="${p.id}"`)}</div></section>`).join('');
const bds=n=>S.people.map(p=>Object.assign(Object.create(p),{b:bnext(p),id:p.id,name:p.name,city:p.city})).filter(p=>p.b<=n).sort((a,b)=>a.b-b.b);
const up=()=>S.people.filter(p=>active(p)&&p.due>0).sort((a,b)=>a.due-b.due);
const empty=()=>{const n=up()[0];return`<p class="emp">That’s everyone for today.${n?` Next is ${esc(n.name)}, ${n.due===1?'tomorrow':fmt(n.due,'day')}.`:''}</p>`};
const gdata=()=>Object.keys(S.rem).filter(g=>S.rem[g].on&&S.rem[g].start<=0).map(g=>{const r=S.rem[g],m=members(g).filter(p=>!paused(p)),on=id=>r.done.includes(id);return{g,m,on,d:m.filter(p=>on(p.id)).length}}).filter(g=>g.m.length);
const dated=n=>S.people.flatMap(p=>p.hooks.filter(k=>!k.done&&k.d>0&&k.d<=n).map(k=>({n:k.d,p,s:k.s||guess(k.t),t:k.t})));
const pm=()=>[DAY(0).getDate(),new Intl.DateTimeFormat('en-AU',{month:'short'}).format(DAY(0)).slice(0,3).toUpperCase()];
const X={fmt,acts,line,lvl,ago,nudges,empty,clk,hook,gdata,dated,pm,who:id=>who(id),any:()=>S.people.length,wide:()=>wide,folded:()=>ls.get('lylt-fold')!=='1'};
// ---------- pages
const head=(t,r='')=>`<div class="hd"><h1>${t}</h1>${r}</div>`;
function today(){const d=dueNow();let F=d.find(p=>p.id===ui.focus)||d[0];
  return head(fmt(0,'long'),`<button class="hm" data-a="go" data-p="door" aria-label="Switch between friends and professional">${logo()}</button>`)+(S.low?'<p class="lowb">Low energy week is on. Regular reminders have moved back a week. '+btn('low','End it early','txt')+'</p>':'')+T.today({f:F,rest:d.filter(p=>p!==F),bd:bds(14),nx:up()},X)}
const rest=n=>S.set.quiet.includes(DAY(n).getDay());
function soon(){const N=ui.days||35,tn=[...lay(N,true).turns].map(([id,d])=>[who(id),d.map(n=>Math.max(0,n))]),bb=bds(N);let o='';
 for(let n=0;n<N;n++){const a=tn.filter(t=>t[1].includes(n)).map(t=>[t[0],t[1][0]===n]),b=bb.filter(p=>p.b===n),k=S.people.flatMap(p=>p.hooks.filter(q=>!q.done&&q.d===n).map(q=>[p,q])),g=Object.keys(S.rem).filter(g=>S.rem[g].on&&n>0&&S.rem[g].start===n),none=!(a.length+b.length+k.length+g.length);
  if(!n||DAY(n).getDate()===1)o+=`${n?'</div>':''}<h2 class="mth">${f(n,{month:'long',year:'numeric'})}</h2><div class="days">`;
  o+=`<section class="day ${n?'':'now'} ${none?'none':''}"><h2><span>${n?f(n,{weekday:'short'}):'Today'}</span><b>${DAY(n).getDate()}</b></h2><div>${a.map(([p,first])=>`<div class="di">${ph(p)}<button class="lnk" data-a="open" data-id="${p.id}">${esc(p.name)}</button><span>${first?line(p):rh(p.every)}</span>${first?btn('snooze','Move','txt',`data-id="${p.id}"`):''}</div>`).join('')}${b.map(p=>`<div class="di bdy">${sym('cake')}<button class="lnk" data-a="open" data-id="${p.id}">${esc(p.name)}’s birthday</button></div>`).join('')}${k.map(([p,q])=>`<div class="di">${hsym(q)}<button class="lnk" data-a="open" data-id="${p.id}">${esc(p.name)}</button><span>${esc(q.t)}</span></div>`).join('')}${g.map(x=>`<div class="di">${sym('chat')}<b>${esc(x)}</b><span>Group reminder</span></div>`).join('')}${none?`<p class="mut">${rest(n)?'Rest day':'Nothing on'}</p>`:''}</div></section>`}
 return head('Calendar')+o+`</div><div class="row more">${btn('more','Show 4 more weeks','sec')}</div>`}
function list(){if(ui.tbl)return grid.html();let a=match();
  a.sort({due:(x,y)=>(active(x)?x.due:999)-(active(y)?y.due:999),old:(x,y)=>x.last-y.last,name:(x,y)=>x.name.localeCompare(y.name),close:(x,y)=>(y.close?1:0)-(x.close?1:0)||x.name.localeCompare(y.name),city:(x,y)=>(x.city||'~').localeCompare(y.city||'~')||x.name.localeCompare(y.name)}[ui.sort]);
  return`<div class="ppl">${a.map(p=>`<button data-a="${ui.sel?'pick':'open'}" data-id="${p.id}" class="${ui.sel?.includes(p.id)?'pk':''} ${ui.id===p.id?'cur':''}" ${ui.sel?`aria-pressed="${ui.sel.includes(p.id)}"`:''}>${tag(p,ahead(p)?'Prioritised':ago(p),lvl(p))}</button>`).join('')||`<p class="mut">${S.people.length?(ui.g&&!members(ui.g).length?'Nobody’s in this group yet. Tap Edit group to choose who.':'Nobody matches. Try another name or group.'):'Nobody here yet. Tap Add to paste in some names.'}</p>`}</div>`}
const WD=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],bdt=b=>b?new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'long'}).format(new Date(2028,b.slice(0,2)-1,+b.slice(3))):'';
// the spreadsheet: what each column shows, and what changing it does
const COLS=()=>[{k:'name',l:'Name',need:1,get:p=>p.name,set:(p,v)=>p.name=v},
  {k:'every',l:'How often',type:'pick',opts:p=>RH.concat(RH.some(r=>r[0]===p.every)?[]:[[p.every,rh(p.every)]]),get:p=>p.every,set:(p,v)=>setEvery(p,+v)},
  {k:'last',l:'Last spoke',type:'date',max:0,min:-9000,get:p=>isNew(p)?null:Math.min(0,p.last),set:(p,v)=>{p.last=v;p.log=p.log.filter(l=>l.x!==Store.today);p.log.push({d:v,t:'Caught up',x:Store.today});p.log.sort((a,b)=>b.d-a.d);if(p.every&&!paused(p))aim(p,Math.max(1,v+p.every))}},
  {k:'due',l:'Next reminder',type:'date',min:0,max:1500,off:p=>!active(p),get:p=>active(p)?Math.max(0,p.due):null,set:pinTo},
  {k:'pri',l:'Prioritise',type:'check',off:paused,get:ahead,set:bump},
  {k:'pday',l:'Best day',type:'pick',opts:()=>[['','Any day'],...[1,2,3,4,5,6,0].map(d=>[d,WD[d]])],get:p=>p.pday??'',set:(p,v)=>{p.pday=v===''?null:+v;if(active(p)&&p.due>0)p.due=null}},
  {k:'city',l:'City',get:p=>p.city,set:(p,v)=>p.city=v},{k:'bday',l:'Birthday',ph:'14 March',read:readDay,get:p=>p.bday?bdt(p.bday):'',set:(p,v)=>p.bday=v},
  {k:'close',l:'Close friend',type:'check',get:p=>!!p.close,set:(p,v)=>p.close=v},{k:'nud',l:'Nudge if no reply',type:'check',get:p=>!p.quietly,set:(p,v)=>p.quietly=!v},
  ...S.groups.map(g=>({k:'g:'+g,l:g,type:'check',get:p=>p.groups.includes(g),set:(p,v)=>p.groups=v?[...p.groups,g]:p.groups.filter(x=>x!==g)})),
  {k:'ask',l:'To ask about',type:'read',get:p=>p.hooks.filter(k=>!k.done).map(k=>k.t).join(', ')}];
const match=()=>S.people.filter(p=>(!ui.g||p.groups.includes(ui.g))&&(p.name+' '+(p.city||'')).toLowerCase().includes(ui.q.toLowerCase()));
// save a change without redrawing the page, so typing isn't interrupted
const edit=(msg,fn)=>{undoP=null;undo_=JSON.stringify(S);fn();tidy();save();snap(msg);$('.toast')?.remove();app.insertAdjacentHTML('beforeend',bread())};
const bread=()=>`<div class="toast" role="status"><span>${esc(toast)}</span>${undo?'<button data-a="undo">Undo</button>':''}</div>`;
const grid=Grid({on:()=>ui.pg==='people'&&ui.tbl,all:()=>S.people,rows:match,cols:COLS,pic:p=>ph(p),open:id=>A.open({id}),edit,redraw:()=>draw(),iso,num});
ui.tbl=ls.get('lylt-table')==='1';
function people(){const r=S.rem[ui.g];
  return head('People',`<div class="hb">${viewBtn(ui.tbl,'a')}${btn('sheet','Add','pri','data-k="add"')}</div>`)+`<div class="tools"><input id="q" type="search" placeholder="Search names or cities" aria-label="Search people" value="${esc(ui.q)}"><div class="flds">${groupMenu('grp',S.groups,ui.g,S.people.length,g=>members(g).length)}${ui.tbl?'':`<label class="fld"><span>Sort by</span><select id="sort"><option value="due">Next due</option><option value="old">Haven’t spoken in a while</option><option value="name">Name</option><option value="close">Close friends first</option><option value="city">City</option></select></label>`}</div></div>
  ${ui.g?`<div class="gr">${r&&r.on?`<span>Reach out to everyone here: ${r.every<0?'just once':rh(r.every).toLowerCase()}</span>`:''}${`<div class="row">${btn('sheet','Edit group','sec','data-k="gedit"')}${btn('sheet',r&&r.on?'Change reminder':'Remind me','sec','data-k="rem"')}</div>`}</div>`:''}
  <div class="row kr" ${ui.tbl?'hidden':''}>${ui.sel?`<span>${ui.sel.length} selected</span>${btn('sheet','Set rhythm','sec','data-k="bulk"')}${btn('sheet','Add to group','sec','data-k="bulkg"')}${btn('selx','Cancel','txt')}`:(S.people.length?btn('sheet','Prioritise','sec','data-k="pri"')+btn('selon','Select several','txt'):'')}</div><div id="list">${list()}</div>`}
function person(p){if(!p)return'<p class="mut pick">Choose someone to see their page.</p>';
  const steps=[['Reached out',p.last>=-60],['Waiting',p.wait!=null],['Replied',p.log[0]?.t==='Replied'],['Plan made',p.plan!=null],['Caught up',p.log[0]?.t==='Caught up']];
  let cur=p.plan!=null?3:p.wait!=null?1:p.log[0]?.t==='Replied'?2:p.log[0]?.t==='Caught up'?4:0;
  return`<article class="person">${T.big(p,X)}
  <p class="due">${paused(p)?`You’re seeing ${esc(p.name)} often. Reminders restart after ${fmt(p.often)}.`:active(p)?`${ago(p,1)}. ${p.due<=0?'Reach out today.':'Next reminder: '+fmt(p.due,'day')+'.'}`:`${ago(p,1)}. No reminders set.`}</p>${paused(p)?'':acts(p)+`<div class="row">${btn('bump',ahead(p)?'Stop prioritising':'Prioritise','sec',`data-id="${p.id}" aria-pressed="${ahead(p)}"`)}${ahead(p)?'<span class="mut">At the front of the queue</span>':''}</div>`}
  <section class="sec"><h2>Where things are</h2><div class="steps">${steps.map((s,i)=>`<button data-a="step" data-i="${i}" data-id="${p.id}" aria-pressed="${i===cur}">${s[0]}</button>`).join('')}</div>${p.plan!=null?`<p>Plan: ${fmt(p.plan)}</p>`:''}</section>
  <section class="sec"><h2>Things to ask about</h2>${p.hooks.map((k,i)=>`<div class="hk ${k.done?'dn':''}"><button data-a="hk" data-i="${i}" data-id="${p.id}" aria-pressed="${k.done}" aria-label="Done: ${esc(k.t)}" class="ck">${k.done?'✓':''}</button>${hsym(k)}<span>${esc(k.t)}<small>${k.d==null?'Next time you message':'Reminder '+fmt(k.d)}</small></span>${btn('hkx','Remove','txt',`data-i="${i}" data-id="${p.id}"`)}</div>`).join('')||'<p class="mut">Save something they mentioned and it’ll be in your next reminder.</p>'}${btn('sheet','Add something','sec','data-k="hook"')}</section>
  <section class="sec"><h2>How often</h2><p><label class="sel"><span class="vh">Rhythm</span><select id="every" data-id="${p.id}">${RH.concat(RH.some(r=>r[0]===p.every)?[]:[[p.every,rh(p.every)]]).map(r=>`<option value="${r[0]}" ${r[0]===p.every?'selected':''}>${r[1]}</option>`).join('')}<option value="c">Custom…</option></select></label></p><p><label class="sel">Best day <select id="pday" data-id="${p.id}"><option value="">Any day</option>${[1,2,3,4,5,6,0].map(d=>`<option value="${d}" ${p.pday===d?'selected':''}>${['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][d]}</option>`).join('')}</select></label></p><label class="tog"><input type="checkbox" id="close" data-id="${p.id}" ${p.close?'checked':''}> Close friend (doesn’t count towards my weekly pace)</label><label class="tog"><input type="checkbox" id="nud" data-id="${p.id}" ${p.quietly?'':'checked'}> Nudge me if they don’t reply</label>${meter()}<div class="row">${paused(p)?btn('oftx','Restart reminders now','sec',`data-id="${p.id}"`):btn('sheet','I’m seeing them often','sec','data-k="often"')}</div></section>
  <section class="sec"><h2>About</h2><dl><dt>Groups</dt><dd>${S.groups.map(g=>`<button class="chip" data-a="tg" data-g="${esc(g)}" data-id="${p.id}" aria-pressed="${p.groups.includes(g)}">${esc(g)}</button>`).join('')}<button class="chip" data-a="sheet" data-k="group" data-id="${p.id}">+ New group</button></dd><dt>Birthday</dt><dd>${p.bday?new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'long'}).format(new Date(2028,p.bday.slice(0,2)-1,+p.bday.slice(3))):'Not added'}</dd><dt>City</dt><dd>${esc(p.city||'Not added')}</dd></dl><div class="row">${btn('sheet','Edit details','sec','data-k="edit"')}${btn('sheet','Remove','txt','data-k="del"')}</div></section>
  <section class="sec"><h2>History</h2><ol class="log">${p.log.map(l=>`<li><b>${esc(l.t)}</b><span>${l.d>=0?'Today':fmt(l.d)}</span></li>`).join('')}</ol></section></article>`}
const meter=()=>{const n=load(),w=S.set.warn;return`<div class="meter ${n>w?'over':''}"><i style="width:${Math.min(100,n/(w*1.5)*100)}%"></i><u style="left:${100/1.5}%"></u></div><p class="mut">${n>w?`Heads up: that’s about ${n.toFixed(1)} messages a week. You wanted around ${w}.`:`About ${n.toFixed(1)} messages a week in total, within your ${w}.`}${full()?' That’s more than one person a day, so gaps will stretch, starting with the longest.':''}</p>`};
function ideas(){const k=[...new Set(S.ideas.map(i=>i.k))].filter(Boolean),a=S.ideas.filter(i=>!ui.ik||i.k===ui.ik);
  return head('Catch-up ideas',btn('sheet','Add','pri','data-k="idea"'))+`<div class="chips">${['',...k].map(c=>`<button class="chip" data-a="ik" data-g="${esc(c)}" aria-pressed="${ui.ik===c}">${esc(c||'All')}</button>`).join('')}</div><div class="idl">${a.map(i=>`<div class="idea ${i.done?'dn':''}">${hsym({s:i.s,t:i.t+' '+(i.k||'')})}<h2>${esc(i.t)}</h2><p>${esc(i.k||'')}${i.tag?`<span class="tag">${esc(i.tag)}</span>`:''}</p><div class="row">${btn('idone',i.done?'Do it again':'Did it','sec',`data-id="${i.id}"`)}${btn('idel','Remove','txt',`data-id="${i.id}"`)}</div></div>`).join('')}</div>`}
function settings(){const s=S.set,W=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],k=Sync.key;
  return head('Settings')+`<div class="sets"><section class="sec"><h2>Phone and laptop</h2><p id="sync">${esc(Sync.status())}</p>${k?`<div class="row">${btn('copykey','Copy my key','sec')}${btn('syncnow','Sync now','sec')}${btn('sheet','Stop syncing here','txt','data-k="unsync"')}</div><p class="mut">Paste this key on your other device to join them up. Keep a copy in your passwords app: without it, nobody can open your lists, including you. It covers both friends and professional.</p>`:`<div class="row">${btn('newkey','Start syncing','pri')}${btn('sheet','I already have a key','sec','data-k="key"')}</div>`}</section>
  <section class="sec"><h2>Low energy week</h2><p>${S.low?'On. Regular reminders moved back a week. Birthdays stayed put.':'Moves regular reminders back a week. Birthdays stay put.'}</p>${btn('low',S.low?'End it early':'Start a low energy week',S.low?'sec':'pri')}</section>
  <section class="sec"><h2>Pace</h2>${meter()}<label class="sel">Warn me above <input type="number" id="warn" min="1" max="30" value="${s.warn}"> a week</label><p class="mut">You’ll get one person a day at most. Longer gaps move around to fit.</p><p>Rest days</p><div class="chips">${W.map((d,i)=>`<button class="chip" data-a="quiet" data-i="${i}" aria-pressed="${s.quiet.includes(i)}">${d}</button>`).join('')}</div></section>
  <section class="sec"><h2>If they don’t reply</h2><label class="sel">Nudge me once <select id="nudge">${[[0,'never'],[3,'after 3 days'],[7,'after a week'],[14,'after 2 weeks']].map(n=>`<option value="${n[0]}" ${n[0]===s.nudge?'selected':''}>${n[1]}</option>`).join('')}</select></label></section>
  <section class="sec"><h2>Backup</h2><p>Save everything to a file, or bring it back from one.</p><div class="row">${btn('backup','Save a copy','sec')}<label class="btn sec">Restore a copy<input type="file" class="vh" id="restore" accept="application/json,.json"></label></div></section></div>`}
// ---------- sheets
const rsel=(id,v=28,once)=>`<select id="${id}" name="every">${(once?[[-1,'Just once'],...RH]:RH).map(r=>`<option value="${r[0]}" ${r[0]===v?'selected':''}>${r[1]}</option>`).join('')}</select>`;
const gck=(on=[])=>`<div class="chips">${S.groups.map((g,i)=>`<label class="tog"><input type="checkbox" name="g" id="g${i}" value="${esc(g)}" ${on.includes(g)?'checked':''}> ${esc(g)}</label>`).join('')}</div>`;
let pend='';
const picker=p=>`<div class="pk1" id="pk1"><span id="ppic">${ph(p)}</span><div><label class="btn sec"><span id="plab">${p.photo?'Change photo':'Add a photo'}</span><input type="file" accept="image/*" class="vh" id="pphoto"></label><p class="mut" id="pmsg">${p.photo?'':'Until then they get a drawing.'}</p></div></div>`;
const newg='<label for="ng">New group</label><div class="ngr"><input id="ng" name="ng" maxlength="30" placeholder="Type a group name" autocomplete="off" enterkeyhint="done"><button class="btn sec" type="button" data-a="ngadd">Add group</button></div>';
// adds a group typed into a form, unless there's already one with that name, and gives back its name
const addGroup=n=>{if(!n)return'';const had=S.groups.find(x=>x.toLowerCase()===n.toLowerCase());if(!had)S.groups.push(n);return had||n};
function sheet(){const k=ui.sheet;if(!k)return'';const p=who(ui.sid||ui.id);let t='',b='',ok='Save';
  if(k==='snooze'){t=`Move ${esc(p.name)} to`;ok='Move';b=`<div class="opts">${[[1,'Tomorrow'],[3,'In 3 days'],[7,'Next week'],[14,'In 2 weeks']].map(o=>btn('snz',`${o[1]} <small>${fmt(o[0],'short')}</small>`,'sec',`type="button" data-n="${o[0]}" data-id="${p.id}"`)).join('')}</div><label>Or pick a day<input type="date" id="fd" name="d" min="${iso(1)}" value="${iso(5)}"></label>`}
  if(k==='add'){t='Add friends';ok='Add';b=`<label>Names, one per line<textarea id="fn" name="n" rows="2" required placeholder="Alex&#10;Jordan"></textarea></label>${picker({name:'New friend'})}<label>City<input id="fc" name="c" list="cities"></label><datalist id="cities">${Object.keys(TZ).map(c=>`<option value="${c}">`).join('')}</datalist><label>How often${rsel('fe')}</label><fieldset class="mem"><legend>Groups</legend>${gck(ui.g?[ui.g]:[])}${newg}</fieldset>`}
  if(k==='edit'){t='Edit details';b=`${picker(p)}<label>Name<input id="fn" name="n" required value="${esc(p.name)}"></label><label>City<input id="fc" name="c" value="${esc(p.city||'')}"></label><label>Birthday<input type="date" id="fb" name="b" value="${p.bday?'2028-'+p.bday:''}"></label><p class="mut">Any year is fine.</p><fieldset class="mem"><legend>Groups</legend>${gck(p.groups)}${newg}</fieldset>`}
  if(k==='hook'){t=`Something about ${esc(p.name)}`;b=`<label>What did they mention?<input id="fh" name="t" required placeholder="Trial starts, new job, holiday"></label><label>Remind me<select id="fw" name="w"><option value="">Next time I message them</option><option value="7">In a week</option><option value="14">In 2 weeks</option><option value="28">In a month</option><option value="d">On the date below</option></select></label><label>Date<input type="date" id="fd" name="d" min="${iso(0)}" value="${iso(8)}"></label>${symPick()}`}
  if(k==='often'){t=`Seeing ${esc(p.name)} often`;ok='Pause reminders';b=`<p>No reminders until this date. They restart by themselves after it.</p><label>Until<input type="date" id="fd" name="d" required min="${iso(1)}" value="${iso(90)}"></label>`}
  if(k==='custom'){t='Custom rhythm';b=`<label>Every how many days?<input type="number" id="fe" name="n" min="1" max="1000" required value="${p.every||10}"></label>`}
  if(k==='plan'){t=`Plan with ${esc(p.name)}`;b=`<label>When?<input type="date" id="fd" name="d" required min="${iso(0)}" value="${iso(5)}"></label>`}
  if(k==='group'||k==='gedit'){const g=k==='gedit'?ui.g:'',i=S.groups.indexOf(g);t=g?`Edit ${esc(g)}`:'New group';b=`<label>Name<input id="fn" name="n" required maxlength="30" placeholder="Netball, old housemates" value="${esc(g)}"></label>${S.people.length?`<fieldset class="mem"><legend>Who’s in it?</legend>${S.people.length>8?'<input id="mq" type="search" placeholder="Find a name" aria-label="Find a name">':''}<div class="mls">${[...S.people].sort((a,b)=>b.groups.includes(g)-a.groups.includes(g)||(b.id===ui.sid)-(a.id===ui.sid)||a.name.localeCompare(b.name)).map(p=>`<label class="tog" data-n="${esc(p.name.toLowerCase())}"><input type="checkbox" name="m" id="m-${p.id}" value="${p.id}" ${(g?p.groups.includes(g):p.id===ui.sid)?'checked':''}>${ph(p)}<span>${esc(p.name)}</span></label>`).join('')}</div></fieldset>`:''}${g?`<div class="row">${i>0?btn('gup','Move earlier in the list','txt','type="button"'):''}${btn('gdel','Delete group','txt','type="button"')}</div>`:''}`}
  if(k==='stamp'){const now=STAMPS[ckey(p.city)]||'',opt=(v,l,pic)=>`<label><input type="radio" name="s" id="st-${v||'own'}" value="${v}" ${now===v?'checked':''}><span>${mstamp(p.city,'',pic)}${l}</span></label>`;t=`${esc(p.city)} stamp`;b=`<p>Everyone in ${esc(p.city)} gets the same stamp.</p><fieldset class="sp st"><legend class="vh">Picture</legend>${drawn(p.city)?opt('',esc(p.city),'own'):''}${Object.entries(SCENES).map(([v,s])=>opt(!drawn(p.city)&&v===sceneFor(p.city)?'':v,s[0],v)).join('')}${now.startsWith('data:')?opt(now,'Your photo',now):''}</fieldset><label class="btn sec">Use a photo instead<input type="file" accept="image/*" class="vh" id="sphoto"></label>`}
  if(k==='rem'){const r=S.rem[ui.g];t=`Reach out to everyone in ${esc(ui.g)}`;b=`<p>You’ll get one checklist with ${members(ui.g).length} people on it.</p><label>How often${rsel('fe',r?.every||28,1)}</label>`}
  if(k==='idea'){t='New idea';b=`<label>What?<input id="ft" name="t" required placeholder="Picnic at the park"></label><label>Type<input id="fk" name="k" placeholder="Food, outdoors, long distance"></label><label>For a person or group<select id="fg" name="g"><option value="">Anyone</option>${[...S.groups,...S.people.map(p=>p.name)].map(g=>`<option>${esc(g)}</option>`).join('')}</select></label>${symPick()}`}
  if(k==='pri'){t='Who would you like to see sooner?';ok='Save';const l=S.people.filter(p=>!paused(p)).sort((a,b)=>ahead(b)-ahead(a)||(b.every?b.due:9999)-(a.every?a.due:9999));b=`<p>They go to the front of the queue. After that, they’re back to their usual gap.</p>${l.length>8?'<input id="mq" type="search" placeholder="Find a name" aria-label="Find a name">':''}<div class="mls">${l.map(p=>`<label class="tog" data-n="${esc(p.name.toLowerCase())}"><input type="checkbox" name="m" value="${p.id}" ${ahead(p)?'checked':''}>${ph(p)}<span>${esc(p.name)}<small>${active(p)?(p.due<=0?'Today':f(p.due,{weekday:'short',day:'numeric',month:'short'})):'No reminders'}${p.every?`, ${rh(p.every).toLowerCase()}`:''}</small></span></label>`).join('')}</div>`}
  if(k==='bulk'){t=`Rhythm for ${ui.sel.length} people`;b=`<label>How often${rsel('fe')}</label>`}
  if(k==='bulkg'){t=`Add ${ui.sel.length} people to`;b=gck()}
  if(k==='key'){t='Join your other device';ok='Join';b='<label>Your key<input id="fk" name="k" type="password" autocomplete="current-password" required placeholder="Paste it here"></label><p class="mut">Find it on the other device in Settings, under Phone and laptop.</p>'}
  if(k==='unsync'){t='Stop syncing here?';ok='Stop syncing';b='<p>Your friends stay on this device. Save your key first if you want to join up again later.</p>'}
  if(k==='del'){t=`Remove ${esc(p.name)}?`;ok='Remove';b='<p>Their notes and history go too. You can undo it straight after.</p>'}
  return`<div class="scrim" data-a="close"><form class="sheet" role="dialog" aria-modal="true" aria-label="${t}" data-k="${k}"><h2>${t}</h2>${b}<div class="row end">${btn('close','Cancel','txt','type="button"')}<button class="btn pri" type="submit">${ok}</button></div></form></div>`}
// ---------- draw
const NAV=[['today','Today'],['soon','Calendar'],['people','People'],['ideas','Ideas'],['settings','Settings']];
let wide=false,lastPg='';
// Names never split mid-word: any word too wide for its space makes the whole name a little smaller instead.
function fitNames(){const l=[...app.querySelectorAll('.tk b,.ht strong,.huge,.pcm b,.pname,.big')];l.forEach(e=>e.style.fontSize='');
  l.map(e=>[e,e.clientWidth,e.scrollWidth,parseFloat(getComputedStyle(e).fontSize)]).forEach(([e,w,sw,f])=>{if(w&&sw>w)e.style.fontSize=Math.max(9,Math.floor(f*w/sw*9.8)/10)+'px'})}
document.fonts?.ready.then(fitNames);document.fonts?.addEventListener?.('loadingdone',fitNames);
function draw(){
  const pro=ui.pg==='pro',tint=pro?'#fff':'#ffc2cf';document.body.style.background=tint;$('meta[name=theme-color]').content=tint;if(pro)return Pro.draw();
  STAMPS=S.stamps||{};if(ui.g&&!S.groups.includes(ui.g))ui.g='';
  bid=0;const a=document.activeElement,aid=a&&app.contains(a)?a.id:'',ss=a&&a.selectionStart!=null&&a.type!=='date'?[a.selectionStart,a.selectionEnd]:null,m=$('.main'),d=$('.detail'),l=$('.lst'),st=m?m.scrollTop:0,sd=d?d.scrollTop:0,sl=l?l.scrollTop:0;
  wide=innerWidth>=820;app.className=wide?'wide':'slim';
  let body='';const pp=ui.pg==='people',p=who(ui.id);
  if(pp&&p&&ui.tbl)body=`<div class="hd bk">${btn('back','‹ Spreadsheet','txt')}</div>${person(p).replace('class="person"','class="person solo"')}`;
  else if(pp&&wide&&!ui.tbl)body=`<div class="split"><div class="lst">${people()}</div><div class="detail">${person(p)}</div></div>`;
  else if(pp&&p)body=`<div class="hd bk">${btn('back','‹ People','txt')}</div>${person(p)}`;
  else if(ui.pg!=='door')body={today,soon,people,ideas,settings}[ui.pg]();
  const over=`${toast?bread():''}${sheet()}`,tks=grid.keep();
  if(ui.pg==='door')app.innerHTML=door(Pro.due(),Pro.any(),dueNow().length,S.people.filter(p=>p.photo).concat(S.people.filter(p=>!p.photo)).slice(0,3),S.people.length)+over;
  else app.innerHTML=`<nav class="nav" aria-label="Pages">${NAV.map(n=>`<button data-a="go" data-p="${n[0]}" ${ui.pg===n[0]?'aria-current="page"':''}>${icon(n[0])}<span>${n[1]}</span></button>`).join('')}</nav><div class="main pg-${ui.pg}${pp&&ui.tbl?'-t':''}">${body}</div>${over}`;
  fitNames();tks();
  if($('#sort'))$('#sort').value=ui.sort;
  const key=ui.pg+(wide?'':ui.id||'');$('.main').scrollTop=key===lastPg?st:0;lastPg=key;if($('.detail'))$('.detail').scrollTop=sd;if($('.lst'))$('.lst').scrollTop=sl;
  if(ui.sheet&&!(aid&&$('.sheet').contains(document.getElementById(aid))))((ui.sheet!=='snooze'&&$('.sheet input:not([type=checkbox]),.sheet textarea,.sheet select'))||$('.sheet .btn')).focus({preventScroll:true});
  else if(aid){const e=document.getElementById(aid);if(e){e.focus({preventScroll:true});if(ss)try{e.setSelectionRange(...ss)}catch(_){}}}
}
const note=m=>{undo=null;toast=m;clearTimeout(tt);tt=setTimeout(()=>{toast='';$('.toast')?.remove()},7000);draw()};
function reached(p,t='Reached out'){p.last=0;p.log.unshift({d:0,t});p.wait=t==='Reached out'?0:null;p.nudged=false;p.plan=null;p.pri=null;if(p.every&&!paused(p))aim(p,p.every);const k=hook(p);if(k)k.done=true;for(const g in S.rem)if(p.groups.includes(g)&&!S.rem[g].done.includes(p.id))S.rem[g].done.push(p.id)}
const A={
 pro:()=>{ui.pg='pro';draw();Pro.home()},
 more:()=>{ui.days=(ui.days||35)+28;draw()},fold:()=>{const o=ls.get('lylt-fold')==='1';ls.set('lylt-fold',o?'0':'1');draw()},
 view:e=>{ui.tbl=!!e.n;ui.sel=null;ui.id=null;ls.set('lylt-table',e.n?'1':'0');draw()},
 go:e=>{ui.pg=e.p;ui.sel=null;if(e.p!=='people'||!wide)ui.id=null;draw()},back:()=>{ui.id=null;draw()},
 open:e=>{ui.pg='people';ui.id=e.id;draw();const d=$('.detail');if(d)d.scrollTop=0},focus:e=>{ui.focus=e.id;draw();$('.main').scrollTop=0},
 done:e=>{const p=who(e.id);act(`${p.name} is done for now`,()=>reached(p))},
 bump:e=>{const p=who(e.id),on=!ahead(p);act(()=>`${p.name} ${on?'is next up on':'is back to'} ${p.every||on?f(p.due,{weekday:'short',day:'numeric',month:'short'}):'no reminders'}`,()=>bump(p,on))},
 snooze:e=>{ui.sid=e.id;ui.sheet='snooze';draw()},snz:e=>{const p=who(e.id);ui.sheet=null;act(`${p.name} moved to ${fmt(+e.n,'short')}`,()=>pinTo(p,+e.n))},
 skip:e=>{const p=who(e.id);act(`Skipped ${p.name} this time`,()=>{p.pri=null;if(p.every)aim(p,p.every);else p.due=0;p.hooks.forEach(k=>{if(!k.done&&k.d!=null&&k.d<=0)k.d=null})})},
 tick:e=>{const p=who(e.id),r=S.rem[e.g];if(r.done.includes(e.id))act(`${p.name} is back on the list`,()=>r.done=r.done.filter(i=>i!==e.id));else act(`${p.name} ticked off`,()=>{reached(p);if(!r.done.includes(p.id))r.done.push(p.id)})},
 closegrp:e=>S.rem[e.g].every<0?act(`${e.g} is finished`,()=>{S.rem[e.g].on=false;S.rem[e.g].done=[]}):act(`${e.g} is back ${rh(S.rem[e.g].every).toLowerCase().replace('every','in').replace('once a year','in a year')}`,()=>{const r=S.rem[e.g];r.start=r.every;r.done=[]}),
 replied:e=>{const p=who(e.id);act(`${p.name} replied`,()=>{p.wait=null;p.log.unshift({d:0,t:'Replied'})})},
 nudged:e=>{const p=who(e.id);act(`Followed up with ${p.name}`,()=>{p.nudged=true;p.log.unshift({d:0,t:'Followed up'})})},
 letgo:e=>{const p=who(e.id);act(`${p.name} goes back to normal`,()=>{p.wait=null;p.log.unshift({d:0,t:'No reply'})})},
 step:e=>{const p=who(e.id),i=+e.i;if(i===3){ui.sid=p.id;ui.sheet='plan';return draw()}act(['Marked as reached out','Waiting for a reply','Marked as replied','','Marked as caught up'][i],()=>{if(i===0)reached(p);if(i===1){p.wait=p.last;p.plan=null}if(i===2){p.wait=null;p.plan=null;p.log.unshift({d:0,t:'Replied'})}if(i===4)reached(p,'Caught up')})},
 hk:e=>{const k=who(e.id).hooks[e.i];act(k.done?'Back on the list':'Ticked off',()=>k.done=!k.done)},hkx:e=>act('Removed',()=>who(e.id).hooks.splice(e.i,1)),
 tg:e=>{const p=who(e.id),on=p.groups.includes(e.g);act(on?`Removed from ${e.g}`:`Added to ${e.g}`,()=>p.groups=on?p.groups.filter(g=>g!==e.g):[...p.groups,e.g])},
 oftx:e=>{const p=who(e.id);act('Reminders are back on',()=>{p.often=null;p.last=Math.max(p.last,-1);aim(p,p.every||28)})},
 group:e=>{ui.g=e.g;draw()},ik:e=>{ui.ik=e.g;draw()},selon:()=>{ui.sel=[];draw()},selx:()=>{ui.sel=null;draw()},pick:e=>{ui.sel=ui.sel.includes(e.id)?ui.sel.filter(i=>i!==e.id):[...ui.sel,e.id];draw()},
 sheet:e=>{if((e.k==='bulk'||e.k==='bulkg')&&!ui.sel.length)return;ui.sid=e.id||null;ui.sheet=e.k;pend='';draw()},close:()=>{ui.sheet=null;ui.stale=false;draw()},
 ngadd:()=>{const i=$('#ng'),n=i.value.trim();if(!n)return i.focus();const c=i.closest('fieldset').querySelector('.chips'),had=[...c.querySelectorAll('input')].find(x=>x.value.toLowerCase()===n.toLowerCase());if(had)had.checked=true;else c.insertAdjacentHTML('beforeend',`<label class="tog"><input type="checkbox" name="g" value="${esc(n)}" checked> ${esc(n)}</label>`);i.value='';i.focus();c.scrollIntoView({block:'nearest'})},
 gup:()=>{const i=S.groups.indexOf(ui.g);act('Moved',()=>S.groups.splice(i-1,0,...S.groups.splice(i,1)))},
 gdel:()=>{const g=ui.g;ui.sheet=null;ui.g='';act(`${g} deleted. Everyone in it is still here`,()=>{S.groups=S.groups.filter(x=>x!==g);S.people.forEach(p=>p.groups=p.groups.filter(x=>x!==g));delete S.rem[g]})},
 idone:e=>{const i=S.ideas.find(i=>i.id===e.id);act(i.done?'Back in your ideas':'Nice one',()=>i.done=!i.done)},idel:e=>act('Idea removed',()=>S.ideas=S.ideas.filter(i=>i.id!==e.id)),
 quiet:e=>{const i=+e.i,q=S.set.quiet;if(!q.includes(i)&&q.length>5)return;act('Rest days updated',()=>S.set.quiet=q.includes(i)?q.filter(d=>d!==i):[...q,i])},
 low:()=>S.low?act('Back to normal',()=>{for(const id in S.low){const p=who(id);if(p&&p.nb){p.want=S.low[id][0];if(p.due>0)p.due=null}}S.people.forEach(p=>p.nb=null);S.low=null}):act('Low energy week started',()=>{const o={};S.people.filter(active).forEach(p=>{p.want??=p.due;if(p.due<7){o[p.id]=[p.want,7];p.want=Math.max(p.due,0)+7;p.due=null;p.pin=null}p.nb=7});S.low=o}),
 undo:()=>{if(undo){S=JSON.parse(undo);undo=null;toast='';save();if(undoP){Pro.replace(undoP);undoP=null}draw()}},
 newkey:async()=>{await Sync.start(Sync.make());note('Syncing is on. Save your key somewhere safe.')},
 copykey:async()=>{try{await navigator.clipboard.writeText(Sync.key);note('Key copied')}catch(e){note('Your key: '+Sync.key)}},
 syncnow:()=>Sync.run(),
 backup:()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([Store.dump()],{type:'application/json'}));a.download='long-time-'+iso(0)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;if(b.classList.contains('scrim')&&e.target!==b)return;A[b.dataset.a]?.({...b.dataset,i:b.dataset.i})});
document.addEventListener('touchstart',()=>{},{passive:true}); // iPhones only show the pressed look when something listens for touches
// On a phone the keyboard slides over the page without resizing it, so fit the open form into the part you can still see.
const vv=window.visualViewport;
function fit(){const r=document.documentElement,kb=!!vv&&vv.height*vv.scale<r.clientHeight-120;r.classList.toggle('kb',kb);if(kb){r.style.setProperty('--vt',vv.pageTop+'px');r.style.setProperty('--vh',vv.height+'px');see()}}
function see(){const f=document.activeElement;if(f&&f.closest?.('.sheet')&&f.matches('input,textarea,select'))requestAnimationFrame(()=>f.scrollIntoView({block:'center'}))}
if(vv){vv.addEventListener('resize',fit);vv.addEventListener('scroll',()=>{if(document.documentElement.classList.contains('kb'))document.documentElement.style.setProperty('--vt',vv.pageTop+'px')})}
document.addEventListener('focusin',()=>{if(document.documentElement.classList.contains('kb'))see()});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='ng'){e.preventDefault();return A.ngadd()}if(e.key==='Escape'&&ui.sheet)A.close();if(e.key==='Tab'&&ui.sheet){const l=[...$('.sheet').querySelectorAll('button,input,select,textarea')],i=l.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();l.at(-1).focus()}else if(!e.shiftKey&&i===l.length-1){e.preventDefault();l[0].focus()}}});
function shrink(file,w,h,done,fail){const im=new Image(),u=URL.createObjectURL(file);im.onload=()=>{const c=document.createElement('canvas'),k=Math.min(im.width/w,im.height/h);c.width=w;c.height=h;c.getContext('2d').drawImage(im,(im.width-w*k)/2,(im.height-h*k)/2,w*k,h*k,0,0,w,h);URL.revokeObjectURL(u);done(c.toDataURL('image/jpeg',.8))};im.onerror=()=>{if(fail)return fail();ui.sheet=null;note('That photo couldn’t be opened. Try a JPEG or PNG.')};im.src=u}
app.addEventListener('input',e=>{if(e.target.id==='fn'&&e.target.tagName==='TEXTAREA')$('#pk1').hidden=e.target.value.trim().includes('\n');if(e.target.id==='mq'){const q=e.target.value.toLowerCase();app.querySelectorAll('.mls label').forEach(l=>l.hidden=!l.dataset.n.includes(q))}if(e.target.id==='q'){ui.q=e.target.value;$('#list').innerHTML=list()}});
app.addEventListener('change',e=>{const t=e.target,v=t.value;
  if(t.id==='grp'){if(v===NEWG){ui.sid=null;ui.sheet='group'}else ui.g=v;draw()}
  if(t.id==='sort'){ui.sort=v;$('#list').innerHTML=list()}
  if(t.id==='every'){const p=who(t.dataset.id);if(v==='c'){ui.sheet='custom';ui.sid=p.id;return draw()}act('Rhythm updated',()=>setEvery(p,+v))}
  if(t.id==='pday')act('Best day saved',()=>{const p=who(t.dataset.id);p.pday=v===''?null:+v;if(active(p)&&p.due>0)p.due=null});
  if(t.id==='close')act(t.checked?'Marked as a close friend':'No longer marked as close',()=>who(t.dataset.id).close=t.checked);
  if(t.id==='nud')act('Saved',()=>who(t.dataset.id).quietly=!t.checked);
  if(t.id==='restore'&&t.files[0])t.files[0].text().then(x=>{const old=JSON.stringify(S);const r=Store.restore(x);S=r.S;tidy();save();undoP=null;if(r.P){undoP=JSON.parse(JSON.stringify(Pro.state()));Pro.replace(r.P)}undo_=old;snap('Copy restored');draw()}).catch(()=>note('That file isn’t a copy from this app.'));
  if(t.id==='warn'&&+v>0){S.set.warn=+v;save();draw()}if(t.id==='nudge'){S.set.nudge=+v;save()}
  if(t.id==='photo'&&t.files[0]){const id=t.dataset.id;shrink(t.files[0],300,300,x=>act('Photo added',()=>who(id).photo=x))}
  if(t.id==='pphoto'&&t.files[0])shrink(t.files[0],300,300,x=>{if(!$('#ppic'))return;pend=x;$('#ppic').innerHTML=ph({name:'Chosen photo',photo:x});$('#plab').textContent='Change photo';$('#pmsg').textContent=''},()=>{if($('#pmsg'))$('#pmsg').textContent='That photo couldn’t be opened. Try a JPEG or PNG.'});
  if(t.id==='sphoto'&&t.files[0]){const c=ckey(who(ui.sid||ui.id).city);shrink(t.files[0],150,184,x=>{ui.sheet=null;act('Stamp changed',()=>S.stamps[c]=x)})}});
function setEvery(p,n){const on=ahead(p);p.every=n;if(n&&!paused(p)){aim(p,Math.max(0,p.last+n),0);if(on)bump(p,true)}}
app.addEventListener('submit',e=>{if(ui.pg==='pro')return;e.preventDefault();const k=e.target.dataset.k,d=new FormData(e.target),v=n=>(d.get(n)||'').toString().trim(),p=who(ui.sid||ui.id);ui.sheet=null;
  const go={
   snooze:()=>v('d')&&act(`${p.name} moved to ${fmt(num(v('d')),'short')}`,()=>pinTo(p,num(v('d')))),
   add:()=>{const n=v('n').split('\n').map(s=>s.trim()).filter(Boolean);if(!n.length)return;act(n.length>1?`${n.length} friends added`:`${n[0]} added`,()=>{const gs=[...new Set([...d.getAll('g'),v('ng')].map(addGroup))].filter(Boolean);n.forEach((m,i)=>{const ev=+v('every');S.people.push({id:uid(),name:m,city:v('c'),groups:gs,...(n.length===1&&pend?{photo:pend}:{}),every:ev,last:0,due:ev?null:0,want:ev?Math.max(1,Math.round(ev*(i+1)/n.length)):0,hooks:[],log:[{d:0,t:'Added'}]})})})},
   edit:()=>v('n')&&act('Saved',()=>{p.name=v('n');p.city=v('c');p.bday=v('b')?v('b').slice(5):'';p.groups=[...new Set([...d.getAll('g'),v('ng')].map(addGroup))].filter(Boolean);if(pend)p.photo=pend}),
   hook:()=>v('t')&&act('Saved',()=>p.hooks.unshift({t:v('t'),s:v('s'),d:v('w')===''?null:v('w')==='d'?(v('d')?num(v('d')):null):+v('w'),done:false})),
   often:()=>v('d')&&act(`Paused until ${fmt(num(v('d')))}`,()=>{p.often=num(v('d'));aim(p,p.often+(p.every||28))}),
   custom:()=>+v('n')>0&&act('Rhythm updated',()=>setEvery(p,Math.round(+v('n')))),
   plan:()=>v('d')&&act('Plan saved',()=>{p.plan=num(v('d'));p.wait=null;p.log.unshift({d:0,t:'Made a plan'})}),
   group:()=>{const g=v('n');if(!g)return;if(S.groups.some(x=>x.toLowerCase()===g.toLowerCase()))return note(`You already have a group called ${g}.`);act(`${g} added`,()=>{S.groups.push(g);ui.g=g;const m=d.getAll('m');S.people.forEach(p=>{if(m.includes(p.id))p.groups=[...p.groups,g]})})},
   gedit:()=>{const old=ui.g,g=v('n');if(!g)return;if(S.groups.some(x=>x!==old&&x.toLowerCase()===g.toLowerCase()))return note(`You already have a group called ${g}.`);act('Group saved',()=>{const m=d.getAll('m');S.groups=S.groups.map(x=>x===old?g:x);S.people.forEach(p=>{const r=p.groups.filter(x=>x!==old);p.groups=m.includes(p.id)?[...r,g]:r});S.ideas.forEach(i=>{if(i.tag===old)i.tag=g});if(g!==old&&S.rem[old]){S.rem[g]=S.rem[old];delete S.rem[old]}ui.g=g})},
   stamp:()=>{const c=ckey(p.city),s=v('s');act('Stamp changed',()=>{if(s)S.stamps[c]=s;else delete S.stamps[c]})},
   rem:()=>act('Group reminder saved',()=>{const n=+v('every');S.rem[ui.g]={every:n,start:0,done:S.rem[ui.g]?.on?S.rem[ui.g].done:[],on:!!n}}),
   idea:()=>v('t')&&act('Idea saved',()=>S.ideas.unshift({id:Date.now().toString(36)+uid().slice(0,4),s:v('s'),t:v('t'),k:v('k'),tag:v('g')})),
   pri:()=>{const on=d.getAll('m'),l=S.people.filter(p=>!paused(p)&&on.includes(p.id)!==ahead(p)),up=l.filter(p=>!ahead(p));if(l.length)act(()=>up.length===1?`${up[0].name} is next up on ${fmt(up[0].due,'short')}`:up.length?`${up.length} friends brought forward`:'Back to their usual dates',()=>l.forEach(p=>bump(p,!ahead(p))))},
   bulk:()=>act('Rhythm updated',()=>{ui.sel.map(who).forEach(q=>setEvery(q,+v('every')));ui.sel=null}),
   bulkg:()=>act('Groups updated',()=>{const g=d.getAll('g');ui.sel.map(who).forEach(q=>q.groups=[...new Set([...q.groups,...g])]);ui.sel=null}),
   key:()=>{Sync.start(v('k')).then(ok=>note(ok?'Joined up':'That doesn’t look like a key. Copy it again from your other device.'))},
   unsync:()=>{Sync.stop();note('Syncing is off on this device')},
   del:()=>act(`${p.name} removed`,()=>{S.people=S.people.filter(q=>q!==p);ui.id=null})}[k];
  go&&go();draw()});
addEventListener('resize',()=>{if((innerWidth>=820)!==(ui.pg==='pro'?Pro.wide():wide))draw();else fitNames()});
// The rest of the app calls this when another device changed something, or a new day began
function refresh(){S=Store.state();tidy(1);save(true);undo=null;Pro.refresh();if(ui.pg==='pro')return;if(!who(ui.id))ui.id=null;if(ui.sel)ui.sel=ui.sel.filter(who);if($('#sp')||ui.sheet)ui.stale=true;else if(grid.busy())grid.stale=true;else draw()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;if(Store.roll())refresh();Sync.run()});
setInterval(()=>{if(Store.roll())refresh()},60000);
addEventListener('online',()=>Sync.run());
(async()=>{await Store.open();S=Store.state();tidy(1);save(true);Pro.init({DAY,num,iso,f,fmt,span,uid,ls,shrink,fitNames,on:()=>ui.pg==='pro'});await Promise.race([document.fonts.load('58px Shrikhand'),new Promise(r=>setTimeout(r,800))]).catch(()=>{});
  draw();splash(app);Sync.onchange=refresh;Sync.onstatus=()=>{const e=$('#sync');if(e)e.textContent=Sync.status()};await Sync.boot();
  if('serviceWorker'in navigator&&isSecureContext)navigator.serviceWorker.register('sw.js').catch(()=>{})})();
}
