// Storage. Each person, photo and idea is its own record, saved with the day it was written,
// so "7 days ago" is still right tomorrow and two devices can change different things without clashing.
const dayDate=d=>{const x=new Date(d*864e5);return new Date(x.getUTCFullYear(),x.getUTCMonth(),x.getUTCDate(),12)};
const dayNow=()=>{const n=new Date();return Math.round(Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())/864e5)};
const Store=(()=>{
  const GROUPS=['Exchange','Clerkship','Uni','School'],SET={nudge:7,warn:4,quiet:[0]};
  let db=null,recs=new Map(),snap={};
  const O={today:dayNow(),recs,onwrite:()=>{}};
  const add=(o,k,n)=>{if(o[k]!=null)o[k]+=n};
  // move a record's dates by n days
  function shift(id,v,n){if(!n||v==null)return v;
    if(id[0]==='p'){for(const k of['last','due','want','pri','pin','nb','often','wait','plan'])add(v,k,n);v.hooks.forEach(h=>add(h,'d',n));v.log.forEach(l=>add(l,'d',n))}
    if(id==='x:rem')for(const g in v)add(v[g],'start',n);
    if(id==='x:low')for(const p in v)v[p]=v[p].map(d=>d+n);
    return v}
  const split=S=>{const o={};
    for(const p of S.people){const{photo,...r}=p;o['p:'+p.id]=r;if(photo)o['f:'+p.id]=photo}
    for(const i of S.ideas)o['i:'+i.id]=i;
    o['x:groups']=S.groups;o['x:rem']=S.rem;o['x:set']=S.set;o['x:low']=S.low;o['x:stamps']=S.stamps;return o};
  const text=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,JSON.stringify(v)]));
  const tx=(s,f)=>{if(!db)return;try{f(db.transaction(s,'readwrite').objectStore(s))}catch(e){console.warn('Could not save',e)}};
  const put=(id,r)=>{recs.set(id,r);tx('recs',s=>s.put(r,id))};
  O.open=()=>new Promise(done=>{let q;try{q=indexedDB.open('lylt',1)}catch(e){return done()}
    q.onupgradeneeded=()=>{q.result.createObjectStore('recs');q.result.createObjectStore('meta')};q.onerror=()=>done();
    q.onsuccess=()=>{db=q.result;const c=db.transaction('recs').objectStore('recs').openCursor();c.onerror=()=>done();c.onsuccess=()=>{const r=c.result;if(!r)return done();recs.set(r.key,r.value);r.continue()}};
    navigator.storage?.persist?.().catch(()=>{})});
  O.meta={get:k=>new Promise(r=>{if(!db)return r();const q=db.transaction('meta').objectStore('meta').get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>r()}),set:(k,v)=>tx('meta',s=>v===undefined?s.delete(k):s.put(v,k))};
  O.state=()=>{const S={people:[],groups:[...GROUPS],rem:{},ideas:[],set:{...SET},low:null,stamps:{}},photo={};
    for(const[id,r]of recs){if(r.v==null||PRO.includes(id[0]))continue;const v=shift(id,structuredClone(r.v),r.day-O.today),k=id.slice(2);
      if(id[0]==='p')S.people.push(v);else if(id[0]==='f')photo[k]=v;else if(id[0]==='i')S.ideas.push(v);else if(k==='set')S.set={...SET,...v};else S[k]=v}
    for(const p of S.people){if(photo[p.id])p.photo=photo[p.id];if(p.often!=null&&p.often<0){p.last=Math.max(p.last,p.often);p.often=null}}
    S.ideas.sort((a,b)=>a.id<b.id?1:-1);snap=text(split(S));return S};
  // Dates the planner shuffled by itself (only "due" differs, or auto is set) barely move a record's time on,
  // so they still sync but can never win over something really done on another device.
  const nodue=t=>{const o=JSON.parse(t);delete o.due;return JSON.stringify(o)};
  const shuffled=(id,a,b)=>'pc'.includes(id[0])&&a!==undefined&&b!==undefined&&nodue(a)===nodue(b);
  const write=(old,now,auto)=>{let n=0;
    for(const id of new Set([...Object.keys(old),...Object.keys(now)])){if(old[id]===now[id])continue;n++;
      const m=recs.get(id)?.m||0;put(id,{m:m&&(auto||shuffled(id,old[id],now[id]))?m+1+Math.floor(Math.random()*999):Math.max(Date.now(),m+1),day:O.today,v:now[id]===undefined?null:JSON.parse(now[id]),s:false})}
    if(n)O.onwrite();return now};
  O.commit=(S,auto)=>{snap=write(snap,text(split(S)),auto)};
  // The professional side: c: contacts, h: their photos, a: applications, y: groups and settings. Never mixed with friends.
  const PRO='chay',PSET={nudge:14,warn:2,lead:3,quiet:[0,6],sign:''};let psnap={};
  function pshift(id,v,n){if(!n||v==null)return v;if(id[0]==='c'){for(const k of['last','due','want','pri','pin','nb','wait','thanks'])add(v,k,n);if(v.plan)add(v.plan,'d',n);v.next.forEach(x=>add(x,'d',n));v.log.forEach(l=>add(l,'d',n))}if(id[0]==='a')add(v,'d',n);return v}
  const psplit=P=>{const o={'y:groups':P.groups,'y:set':P.set};for(const c of P.people){const{photo,...r}=c;o['c:'+c.id]=r;if(photo)o['h:'+c.id]=photo}for(const a of P.apps)o['a:'+a.id]=a;return o};
  O.pro={state(){const P={people:[],apps:[],groups:['Clerkship','Mentors','Alumni'],set:{...PSET}},photo={};
    for(const[id,r]of recs){if(r.v==null||!PRO.includes(id[0]))continue;const v=pshift(id,structuredClone(r.v),r.day-O.today),k=id.slice(2);
      if(id[0]==='c')P.people.push(v);else if(id[0]==='h')photo[k]=v;else if(id[0]==='a')P.apps.push(v);else if(k==='set')P.set={...PSET,...v};else if(k==='groups')P.groups=v}
    for(const c of P.people)if(photo[c.id])c.photo=photo[c.id];psnap=text(psplit(P));return P},
    commit(P,auto){psnap=write(psnap,text(psplit(P)),auto)}};
  // a record from another device: the newest change wins
  O.merge=(id,r)=>{const mine=recs.get(id);if(mine&&mine.m>=r.m)return false;put(id,{...r,s:true});return true};
  O.synced=(id,m)=>{const r=recs.get(id);if(r&&r.m===m)put(id,{...r,s:true})};
  O.unsync=()=>{for(const[id,r]of recs)if(r.s)put(id,{...r,s:false})};
  O.roll=()=>{const d=dayNow();if(d===O.today)return false;O.today=d;return true};
  O.dump=()=>JSON.stringify({app:'love-you-long-time',day:O.today,S:O.state(),P:O.pro.state()});
  O.restore=t=>{const f=JSON.parse(t),S=f.S;if(f.app!=='love-you-long-time'||!Array.isArray(S?.people)||!Array.isArray(S.ideas)||S.people.some(p=>!/^[\w-]+$/.test(p.id)||!Array.isArray(p.hooks)||!Array.isArray(p.log)||!Array.isArray(p.groups)))throw Error('not a backup');
    const n=f.day-O.today;S.people.forEach(p=>shift('p',p,n));shift('x:rem',S.rem,n);shift('x:low',S.low,n);
    const P=f.P||null,okid=x=>/^[\w-]+$/.test(x.id);if(P){if(![P.people,P.apps,P.groups].every(Array.isArray)||!P.set||!P.people.every(c=>okid(c)&&[c.next,c.log,c.groups].every(Array.isArray))||!P.apps.every(okid))throw Error('not a backup');P.people.forEach(c=>pshift('c',c,n));P.apps.forEach(a=>pshift('a',a,n))}
    return{S,P}};
  return O})();
