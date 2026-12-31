// Syncing between phone and laptop. The key never leaves the device: it makes one secret that scrambles
// everything (AES-GCM) and a separate address to store it under, so the database only ever holds scrambled text.
const Sync=(()=>{
  const AB='0123456789ABCDEFGHJKMNPQRSTVWXYZ',enc=new TextEncoder(),dec=new TextDecoder();
  const O={key:null,onchange:()=>{},onstatus:()=>{}};let aes,vault,since=0,busy=null,again=false,timer,at=0,state='',gen=0;
  const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)},un=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const tidy=k=>String(k).toUpperCase().replace(/[^0-9A-Z]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1');
  const set=s=>{state=s;O.onstatus()};
  O.make=()=>[...crypto.getRandomValues(new Uint8Array(25))].map(b=>AB[b&31]).join('').match(/.{5}/g).join('-');
  O.status=()=>!CLOUD.url?'Syncing isn’t switched on yet.':!O.key?'Your friends are only on this device for now.':
    state==='busy'?'Syncing…':state==='offline'?'Offline. Changes are saved here and will sync later.':state==='setup'?'The database isn’t set up yet. Changes are saved on this device.':state==='error'?'Couldn’t sync just now. Changes are saved here and it’ll try again.':
    at?`Up to date at ${new Intl.DateTimeFormat('en-AU',{hour:'numeric',minute:'2-digit'}).format(at)}.`:'Syncing is on.';
  async function derive(k){const base=await crypto.subtle.importKey('raw',enc.encode(k),'HKDF',false,['deriveKey','deriveBits']),h=i=>({name:'HKDF',hash:'SHA-256',salt:enc.encode('love-you-long-time'),info:enc.encode(i)});
    aes=await crypto.subtle.deriveKey(h('data'),base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    vault=[...new Uint8Array(await crypto.subtle.deriveBits(h('address'),base,256))].map(b=>b.toString(16).padStart(2,'0')).join('')}
  const seal=async(id,m,o)=>{const iv=crypto.getRandomValues(new Uint8Array(12)),c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(id+'|'+m)},aes,enc.encode(JSON.stringify(o)))),u=new Uint8Array(12+c.length);u.set(iv);u.set(c,12);return b64(u)};
  const unseal=async(id,m,s)=>{const u=un(s);return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:u.subarray(0,12),additionalData:enc.encode(id+'|'+m)},aes,u.subarray(12))))};
  async function rpc(fn,body){const r=await fetch(`${CLOUD.url.replace(/\/$/,'')}/rest/v1/rpc/${fn}`,{method:'POST',headers:{'Content-Type':'application/json',apikey:CLOUD.key},body:JSON.stringify(body)});
    if(!r.ok){const e=Error('sync '+r.status);e.status=r.status;throw e}return r.json()}
  async function go(g){let changed=false;
    for(;;){const r=await rpc('lylt_pull',{p_vault:vault,p_since:since});if(g!==gen)return;
      for(const i of r.items){const m=Number(i.m);let x;try{x=await unseal(i.id,m,i.body)}catch(e){console.warn('Skipped a record that would not open');continue}if(g!==gen)return;if(Store.merge(i.id,{m,day:x.day,v:x.v}))changed=true;}
      if(r.items.length){since=Number(r.items.at(-1).seq);Store.meta.set('since',since)}
      if(!r.more)break}
    if(changed)O.onchange();
    for(;;){const out=[];let size=0;for(const[id,r]of Store.recs){if(r.s)continue;const b=await seal(id,r.m,{day:r.day,v:r.v});out.push({id,m:r.m,body:b});size+=b.length;if(out.length>=100||size>8e5)break}
      if(!out.length||g!==gen)break;await rpc('lylt_push',{p_vault:vault,p_items:out});if(g!==gen)return;out.forEach(o=>Store.synced(o.id,o.m))}}
  O.run=()=>{if(!O.key||!CLOUD.url)return Promise.resolve();if(busy){again=true;return busy}clearTimeout(timer);
    if(navigator.onLine===false){set('offline');return Promise.resolve()}
    set('busy');const g=gen;busy=go(g).then(()=>{at=Date.now();set('ok')},e=>{set(e.status===404?'setup':navigator.onLine===false?'offline':'error');if(e.status!==404)timer=setTimeout(O.run,60000)}).finally(()=>{busy=null;if(again){again=false;return O.run()}});return busy};
  const later=()=>{if(!O.key)return;clearTimeout(timer);timer=setTimeout(O.run,1200)};
  O.start=async k=>{k=tidy(k);if(k.length!==25||[...k].some(c=>!AB.includes(c)))return false;gen++;O.key=k.match(/.{5}/g).join('-');since=0;await derive(k);Store.meta.set('key',O.key);Store.meta.set('since',0);Store.unsync();O.run();return true};
  O.stop=()=>{gen++;clearTimeout(timer);O.key=null;state='';at=0;Store.meta.set('key',undefined);Store.meta.set('since',undefined);O.onstatus()};
  O.boot=async()=>{Store.onwrite=later;setInterval(()=>{if(!document.hidden)O.run()},120000);const k=await Store.meta.get('key');if(!k)return;since=await Store.meta.get('since')||0;await derive(tidy(k));O.key=k;O.onstatus();O.run()};
  return O})();
