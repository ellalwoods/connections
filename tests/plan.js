// The planner: one person a day, never a rest day, weekly people hold steady. Then in the app, on lists made before it existed.
const fs=require('fs'),path=require('path'),root=path.join(__dirname,'..'),{chromium}=require('playwright');
const Plan=eval(fs.readFileSync(root+'/js/plan.js','utf8')+';Plan');let bad=0;const ok=(n,c)=>{console.log((c?'ok   ':'FAIL ')+n);if(!c)bad++};
const wd=n=>(6+n%7+7)%7; // today is a Saturday
const run=(L,q=[0],days=42,still)=>Plan.run({people:L,rest:n=>q.includes(wd(n)),wday:wd,days,still});
const mk=(ev,o={})=>ev.map((e,i)=>{const d=Math.max(1,Math.round(e*(i+1)/ev.length));return{id:'p'+i,every:e,due:d,want:d,...o}});
const sane=(n,L,q=[0],days=42)=>{const r=run(L,q,days),all=[...r.turns.values()].flat();ok(n+': one a day',new Set(all).size===all.length);ok(n+': no rest days',!all.some(d=>d>0&&q.includes(wd(d))));return r};
let r=sane('like hers',mk([7,7,14,14,14,14,28,28,28,28,28,28,60],{fresh:true}));
ok('weekly people stay within a day',['p0','p1'].every(i=>{const d=r.turns.get(i);return d.slice(1).every((n,k)=>Math.abs(n-d[k]-7)<=1)}));
ok('no empty fortnight while people are waiting',(()=>{const a=[...r.turns.values()].flat().filter(n=>n<42).sort((x,y)=>x-y);return a.every((n,i)=>!i||n-a[i-1]<=4)})());
r=sane('six on one day',[1,2,3,4,5,6].map(i=>({id:'s'+i,every:[7,14,28,28,60,120][i-1],due:28,want:28})));
ok('longer gaps move further',Math.abs(r.turns.get('s1')[0]-28)<=Math.abs(r.turns.get('s6')[0]-28));ok('mostly early, not late',[...r.turns.values()].filter(d=>d[0]>29).length<=1);
sane('two rest days',mk([90,90,28,28,60,182,14]),[0,6]);r=sane('too many for one a day',mk(Array.from({length:100},(_,i)=>[14,28,28,60,90][i%5])),[0],91);ok('says it’s tight',r.tight);
r=sane('overdue pile',mk([7,14,28,28,60]).map(p=>({...p,due:-3,want:-3})));ok('only one on today',[...r.turns.values()].filter(d=>d[0]<=0).length===1);
const pin=mk([28,28,28]);pin[1].pin=pin[1].due=pin[1].want=9;pin[0].due=pin[0].want=9;ok('a day you chose is kept',run(pin).turns.get('p1')[0]===9&&run(pin).turns.get('p0')[0]!==9);
ok('best day is used when there’s room',wd(run([{id:'a',every:28,due:null,want:20,pday:3}]).turns.get('a')[0])===3);
const pr=mk([7,7,14,14,28,28,28,60,120]);Object.assign(pr[8],{due:null,pri:true});r=sane('someone prioritised',pr);ok('prioritised comes up within days, then keeps their gap',r.turns.get('p8')[0]<=4&&r.turns.get('p8').length===1);
const st=mk([7,14,28,60]);const a=run(st);st.forEach(p=>p.due=a.turns.get(p.id)[0]);ok('doesn’t keep reshuffling',st.every(p=>run(st).turns.get(p.id)[0]===p.due));
(async()=>{const b=await chromium.launch();try{
 const p=await b.newPage({viewport:{width:1280,height:1900}});p.setDefaultTimeout(5000);p.on('pageerror',e=>{console.log(e.message);bad++});await p.clock.setFixedTime(new Date('2027-01-02T09:00:00'));await p.goto('file://'+root+'/index.html');await p.waitForSelector('#sp');await p.waitForTimeout(300);
 // a list saved before the planner: six on one day, two on another
 await p.evaluate(()=>{const S=Store.state();[['Ann',7,2],['Bo',7,5],['Cy',14,28],['Di',14,28],['Ed',28,28],['Flo',28,28],['Gus',28,28],['Hal',60,28],['Ivy',14,9],['Jo',14,9]].forEach(([name,every,due],i)=>S.people.push({id:'x'+i,name,city:'',groups:[],hooks:[],log:[{d:-3,t:'Added'}],last:-3,every,due,often:null,wait:null,plan:null}));Store.commit(S);for(const[k,r]of Store.recs)if(k[0]==='p')r.m=1000});
 const before=await p.evaluate(()=>[...Store.recs].filter(([k])=>k[0]==='p').map(([k,r])=>r.m));await p.evaluate(()=>refresh());
 const S=()=>p.evaluate(()=>Store.state().people.map(x=>[x.name,x.due]));let s=await S(),d=s.map(x=>x[1]);ok('old list spreads out when opened',new Set(d).size===d.length);
 const ms=await p.evaluate(()=>[...Store.recs].filter(([k])=>k[0]==='p').map(([k,r])=>r.m));ok('shuffling doesn’t count as a new change',before.every(m=>m===1000)&&ms.every(m=>m<5000));
 ok('a real change elsewhere still wins',await p.evaluate(()=>Store.merge('p:x0',{m:9000,day:Store.today,v:{...Store.recs.get('p:x0').v,city:'Rome'}})));await p.evaluate(()=>refresh());
 s=await S();await p.evaluate(()=>{refresh();refresh()});ok('reopening moves nobody',JSON.stringify(await S())===JSON.stringify(s));
 await p.click('#sp');await p.waitForTimeout(900);await p.click('.dr.a');await p.click('[data-p=soon]');await p.waitForTimeout(300);
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/plan-calendar.png',fullPage:true});
 ok('calendar shows one a day at most, none on rest days',await p.$$eval('.day',l=>l.length===35&&l.every(d=>d.querySelectorAll('.di').length<=(/Sun/.test(d.textContent)?0:1))&&l.filter(d=>d.querySelector('.di')).length>=18));
 // prioritise from the People page, a person's page and the spreadsheet
 const P=n=>p.evaluate(n=>Store.state().people.find(x=>x.name===n),n),uniq=async()=>{const d=(await S()).map(x=>x[1]);return new Set(d).size===d.length};
 await p.evaluate(()=>{const S=Store.state();S.people.push({id:'far',name:'Far',city:'',groups:[],hooks:[],log:[{d:-3,t:'Caught up'}],last:-3,every:120,due:117,want:117,often:null,wait:null,plan:null},{id:'non',name:'Never',city:'',groups:[],hooks:[],log:[{d:-3,t:'Caught up'}],last:-3,every:0,due:0,often:null,wait:null,plan:null});Store.commit(S);refresh()});
 await p.click('[data-p=people]');const far=(await P('Far')).due;await p.click('[data-k=pri]');if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/pri-sheet.png'});
 await p.check('.sheet input[value=far]');await p.check('.sheet input[value=non]');await p.click('.sheet [type=submit]');let q=await P('Far');ok('prioritise brings them forward',far>100&&q.due>=1&&q.due<=5&&q.every===120);ok('works without a rhythm',(await P('Never')).due<=5&&(await P('Never')).due>0);ok('still one a day',await uniq());
 ok('marked on their tag',await p.locator('.ppl button:has-text("Prioritised")').count()===2);if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/pri-list.png'});
 await p.click('.ppl [data-id=far]');await p.click('[data-a=bump]');q=await P('Far');ok('can stop prioritising',q.pri==null&&q.due>=100);await p.click('[data-a=bump]');await p.click('.person [data-a=done]');q=await P('Far');ok('done goes back to the usual gap',q.pri==null&&q.due>=90&&q.last===0);
 await p.click('.ppl [data-id=non]');await p.click('.person [data-a=done]');q=await P('Never');ok('no rhythm means no more reminders',q.pri==null&&!(await p.evaluate(()=>/Never/.test(document.querySelector('.person .due').textContent)))&&/No reminders set/.test(await p.textContent('.person .due')));
 await p.click('[data-a=view]');const box=p.locator('tr:has([data-id=far]) input[type=checkbox][data-tp]').first();await box.check();ok('works in the spreadsheet',(await P('Far')).pri!=null&&(await P('Far')).due<=5);
 // professional
 await p.click('[data-p=today]');await p.click('.hm');await p.click('.dr.b');await p.click('.bc [data-k=add]');await p.fill('#zn','Priya Raman\nJun Park');await p.click('.sheet [type=submit]');await p.click('[data-z=go][data-p=people]');
 await p.click('[data-k=pri]');await p.check('.mls .tog:has-text("Jun Park") input');await p.click('.sheet [type=submit]');const J=()=>p.evaluate(()=>Store.pro.state().people.find(x=>x.name==='Jun Park'));let j=await J();ok('professional: brought forward',j.pri!=null&&j.due>=1&&j.due<=4);if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/pri-pro.png'});
 await p.click('.pc:has-text("Jun Park")');await p.click('[data-z=bump]');ok('professional: can stop',(await J()).pri==null);
}catch(e){console.log('FAIL',e.message.slice(0,400));bad++}await b.close();console.log(bad?bad+' problem(s)':'All good');process.exit(bad?1:0)})();
