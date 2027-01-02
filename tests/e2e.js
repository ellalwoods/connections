// End-to-end check. Needs Playwright, and a local Postgres with supabase/lylt.sql loaded (PGHOST, PGPORT, PGUSER set).
// Nothing here talks to the real database: calls to it are caught and answered by the local one.
const http=require('http'),fs=require('fs'),path=require('path'),{spawn}=require('child_process'),{chromium}=require('playwright');
const ROOT=path.join(__dirname,'..'),MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const bad=[],ok=(n,c)=>{if(!c)bad.push(n);console.log(c?'ok  ':'FAIL',n)};
const sql=q=>new Promise((r,j)=>{const p=spawn('psql',['-qAtX','-v','ON_ERROR_STOP=1']);let o='',e='';p.stdout.on('data',d=>o+=d);p.stderr.on('data',d=>e+=d);p.on('close',c=>c?j(Error(e)):r(o.trim()));p.stdin.end(q)});
const lit=s=>`'${String(s).replace(/'/g,"''")}'`;
(async()=>{
  const srv=http.createServer((q,s)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{s.writeHead(e?404:200,{'Content-Type':MIME[path.extname(f)]||'text/plain'});s.end(d)})}).listen(0);
  const URL_=`http://localhost:${srv.address().port}/`,b=await chromium.launch(),T0=new Date('2027-03-04T10:00:00');let seen='';
  const device=async(w,h,o={})=>{const c=await b.newContext({viewport:{width:w,height:h},timezoneId:'Australia/Sydney',serviceWorkers:'block',permissions:['clipboard-read','clipboard-write'],...o});
    await c.route('https://*.supabase.co/**',async r=>{const fn=r.request().url().split('/').pop(),a=r.request().postDataJSON();seen+=r.request().postData();const h={'access-control-allow-origin':'*','access-control-allow-headers':'*'};
      if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:h});
      try{const q=fn==='lylt_pull'?`lylt_pull(${lit(a.p_vault)},${+a.p_since})`:`lylt_push(${lit(a.p_vault)},${lit(JSON.stringify(a.p_items))}::jsonb)`;r.fulfill({status:200,headers:h,contentType:'application/json',body:await sql(`set role anon; select ${q};`)})}catch(e){console.log(e.message);r.fulfill({status:400,headers:h,body:'{}'})}});
    const p=await c.newPage();p.setDefaultTimeout(6000);p.on('pageerror',e=>bad.push('page error '+e.message)&&console.log(e.message));p.on('console',m=>m.type()==='error'&&console.log('console:',m.text()));await p.clock.setFixedTime(T0);p.enter=async()=>{await p.goto(URL_);await p.click('#sp');await p.waitForSelector('#sp',{state:'detached'});await p.click('.dr.a')};return p};
  const st=p=>p.evaluate(()=>Store.state()),who=async(p,n)=>(await st(p)).people.find(x=>x.name===n),idle=p=>p.waitForFunction(()=>/Up to date/.test(Sync.status())&&[...Store.recs.values()].every(r=>r.s));
  const save=p=>p.click('.sheet [type=submit]'),go=(p,x)=>p.click(`[data-p=${x}]`);
  const A=await device(390,844);await A.enter();
  ok('empty start invites adding friends',/Who do you love/.test(await A.textContent('.main')));
  await A.click('.hero [data-k=add]');await A.fill('#fn','Alex\nJo <b>x</b>\nKit\n'+Array.from({length:30},(_,i)=>'Friend '+i).join('\n'));await A.fill('#fc','Copenhagen');await save(A);
  let S=await st(A);ok('33 added from a list',S.people.length===33);ok('spread out, never more than 3 a day',Math.max(...Object.values(S.people.reduce((o,p)=>(o[p.due]=(o[p.due]||0)+1,o),{})))<=3);
  ok('names are not treated as code',await A.locator('.main b b').count()===0);
  ok('every drawn face has its colours',await A.evaluate(()=>Array.from({length:500},(_,i)=>face({name:'N'+i})+mstamp('C'+i)).every(s=>!/undefined|NaN/.test(s))));
  await go(A,'people');await A.fill('#q','alex');await A.click('.ppl button');await A.click('[data-k=hook]');await A.fill('#fh','Flight to Rome');await A.selectOption('#fw','7');await save(A);
  ok('plane picked for a flight',await A.evaluate(()=>guess('Flight to Rome'))==='plane');
  await A.selectOption('#every','120');ok('every 4 months',(await who(A,'Alex')).every===120&&(await who(A,'Alex')).due>=90&&(await who(A,'Alex')).due<=122);await A.selectOption('#every','60');ok('every 2 months',(await who(A,'Alex')).every===60);
  await A.selectOption('#every','14');await A.selectOption('#pday','2');let al=await who(A,'Alex');ok('best day respected',await A.evaluate(d=>dayDate(Store.today+d).getDay(),al.due)===2);
  await A.check('#close');await A.click('.acts [data-a=done]');al=await who(A,'Alex');ok('done sets next turn',al.last===0&&al.want===14&&al.due>=5&&al.due<=21);
  await A.setInputFiles('#photo',path.join(ROOT,'icons/icon-512.png'));await A.waitForFunction(()=>Store.state().people.some(p=>p.photo));
  // days pass
  await A.clock.setFixedTime(new Date('2027-03-07T09:00:00'));await A.enter();const a2=await who(A,'Alex');ok('three days later, dates moved',a2.last===-3&&a2.want===al.want-3&&a2.due>0&&a2.hooks[0].d===4);ok('photo kept',!!a2.photo);
  // sync
  await go(A,'settings');await A.click('[data-a=newkey]');await idle(A);const key=await A.evaluate(()=>Sync.key);ok('key shape',/^(\w{5}-){4}\w{5}$/.test(key));
  const B=await device(1280,860);await B.clock.setFixedTime(new Date('2027-03-08T09:00:00'));await B.enter();await go(B,'settings');await B.click('[data-k=key]');await B.fill('#fk','nope');await save(B);ok('bad key refused',await B.evaluate(()=>Sync.key===null));
  await B.click('[data-k=key]');await B.fill('#fk',key.toLowerCase());await save(B);await idle(B);S=await st(B);ok('laptop has everyone',S.people.length===33);const ab=await who(B,'Alex');ok('laptop a day ahead still agrees',ab.last===-4&&!!ab.photo&&ab.close===true);
  // both change different people at once
  await B.evaluate(()=>{});await go(B,'people');await B.fill('#q','kit');await B.click('.ppl button');await B.click('[data-k=edit]');await B.fill('#fc','Paris');await save(B);
  await go(A,'people');await A.fill('#q','jo');await A.click('.ppl button');await A.click('[data-k=del]');await save(A);await idle(A);await idle(B);await A.evaluate(()=>Sync.run());await B.evaluate(()=>Sync.run());await idle(A);await idle(B);
  ok('edit reached phone',(await who(A,'Kit')).city==='Paris');ok('removal reached laptop',(await st(B)).people.length===32);
  // offline then back
  await B.context().setOffline(true);await B.click('.acts [data-a=done]');await B.waitForFunction(()=>/Offline/.test(Sync.status()));await B.context().setOffline(false);await idle(B);await A.evaluate(()=>Sync.run());await idle(A);ok('offline change arrives later',(await who(A,'Kit')).last===1||(await who(A,'Kit')).last===0||(await who(A,'Kit')).log[0].t==='Reached out');
  await B.click('[data-a=undo]');await idle(B);ok('undo syncs too',(await who(B,'Kit')).log.length===1);
  const raw=await sql('select string_agg(id||body,\' \') from lylt_items');const rows=(await sql('select body from lylt_items')).split('\n'),plain=/"(name|city|log|hooks|people|v|day)"|Copenhagen/;
  ok('database holds only scrambled text',rows.length>5&&rows.every(r=>/^[A-Za-z0-9+/=]+$/.test(r)&&!plain.test(Buffer.from(r,'base64').toString('latin1')))&&!/Copenhagen|"name"|Friend 1/.test(raw+seen)&&raw.length>1000);ok('key never sent',!seen.includes(key)&&!seen.includes(key.replace(/-/g,'')));
  const C=await device(390,800);await C.enter();await go(C,'settings');await C.evaluate(()=>Sync.start(Sync.make()));await idle(C);ok('a different key sees nothing',(await st(C)).people.length===0);
  // group, ideas, low week, backup
  await go(A,'people');await A.fill('#q','');await A.click('[data-a=selon]');for(let i=0;i<3;i++)await A.locator('.ppl button').nth(i).click();await A.click('[data-k=bulkg]');await A.check('.sheet [value=Exchange]');await save(A);await A.selectOption('#grp','Exchange');await A.click('[data-k=rem]');await A.selectOption('#fe','-1');await save(A);await go(A,'today');ok('group box shows',await A.locator('.ckr').count()===3);await A.click('.ckr >> nth=0');ok('ticking counts',/1 of 3/.test(await A.textContent('.cnt')));await A.click('[data-a=closegrp]');ok('one-off group finishes',await A.locator('.gp').count()===0);
  await go(A,'people');await A.selectOption('#grp',' new');await A.fill('#fn','Netball');await A.fill('#mq','kit');await A.click('.mls label:visible');await save(A);ok('new group with people',(await who(A,'Kit')).groups.join()==='Netball');
  await A.click('[data-k=gedit]');await A.fill('#fn','Exchange');await save(A);ok('two groups can’t share a name',(await st(A)).groups.includes('Netball'));
  await A.click('[data-k=gedit]');await A.fill('#fn','Thursday netball');await A.click('.mls label >> nth=1');await save(A);S=await st(A);ok('rename keeps people, and adds one',S.people.filter(p=>p.groups.includes('Thursday netball')).length===2&&!S.groups.includes('Netball'));
  await A.click('[data-k=gedit]');await A.click('[data-a=gdel]');S=await st(A);ok('delete group keeps the people',S.people.length===32&&!S.groups.includes('Thursday netball')&&S.people.every(p=>!p.groups.includes('Thursday netball')));
  await A.click('.hd [data-k=add]');await A.setInputFiles('#pphoto',path.join(ROOT,'icons/icon-192.png'));await A.waitForSelector('#ppic img');await A.fill('#fn','Robin\nRemy');ok('photo hidden for a list',!await A.isVisible('#pk1'));await A.fill('#fn','Robin');ok('typing keeps the photo',await A.locator('#ppic img').count()===1);await A.fill('#ng','Choir');await A.click('[data-a=ngadd]');ok('new group shows ticked',await A.locator('.chips input[value=Choir]').isChecked()&&await A.inputValue('#ng')==='');await save(A);let ro=await who(A,'Robin');ok('added with a photo and a new group',/^data:image/.test(ro.photo)&&ro.groups.includes('Choir')&&(await st(A)).groups.includes('Choir'));
  await A.fill('#q','robin');await A.click('.ppl button');await A.click('[data-k=edit]');await A.fill('#ng','choir');await save(A);ro=await who(A,'Robin');ok('typing an existing group reuses it',ro.groups.filter(g=>/choir/i.test(g)).length===1&&!!ro.photo);
  await A.click('[data-k=del]');await save(A);
  await A.fill('#q','kit');await A.click('.ppl button');await A.click('button.stb');await A.click('.st label:has(#st-beach)');await save(A);ok('stamp picture chosen',(await st(A)).stamps.paris==='beach');
  await A.click('button.stb');await A.setInputFiles('#sphoto',path.join(ROOT,'icons/icon-512.png'));await A.waitForFunction(()=>/^data:image/.test(Store.state().stamps.paris));await idle(A);await B.evaluate(()=>Sync.run());await idle(B);ok('stamp photo reaches laptop',/^data:image/.test((await st(B)).stamps.paris));
  await A.click('[data-a=back]');await A.fill('#q','');
  await go(A,'ideas');await A.click('[data-k=idea]');await A.fill('#ft','Dumplings');await A.fill('#fk','Food');await save(A);ok('idea saved',await A.locator('.idea').count()===1);
  await go(A,'soon');ok('every day listed',await A.locator('.day').count()===35);
  await go(A,'settings');await A.click('.sec [data-a=low]');ok('low week on',!!(await st(A)).low);
  const [dl]=await Promise.all([A.waitForEvent('download'),A.click('[data-a=backup]')]);const f=path.join(require('os').tmpdir(),'lylt-test.json');await dl.saveAs(f);await C.setInputFiles('#restore',f);await C.waitForFunction(()=>Store.state().people.length===32);ok('backup restores',true);fs.unlinkSync(f);
  for(const p of[A,B])for(const g of['today','soon','people','ideas','settings']){await go(p,g);const o=await p.evaluate(()=>[...document.querySelectorAll('.main,.lst,.detail')].map(m=>m.scrollWidth-m.clientWidth));ok('fits '+g,o.every(x=>x<=0));if(process.env.SHOTS)await p.screenshot({path:`${process.env.SHOTS}/${p===A?'a':'b'}-${g}.png`})}
  // works with no connection at all
  const D=await device(390,800,{serviceWorkers:'allow'});await D.enter();await D.evaluate(()=>navigator.serviceWorker.ready);await D.waitForTimeout(800);await D.context().setOffline(true);await D.enter();ok('opens offline',await D.locator('.nav').count()===1);if(process.env.SHOTS){const E=await device(390,844);await E.goto(URL_);await E.waitForTimeout(4300);await E.screenshot({path:process.env.SHOTS+'/c-doors.png'});await E.click('.dr.a');await E.screenshot({path:process.env.SHOTS+'/c-empty.png'})}
  await b.close();srv.close();console.log(bad.length?`${bad.length} problem(s): ${bad.join('; ')}`:'All good');process.exit(bad.length?1:0)
})().catch(e=>{console.log('CRASH',e.message);process.exit(1)});
