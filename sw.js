// Always try for the newest version, and fall back to the saved one when offline
const C='lylt-15',F=['./','index.html','app.css','pro.css','manifest.webmanifest','js/config.js','js/art.js','js/cities.js','js/ui.js','js/open.js','js/store.js','js/sync.js','js/plan.js','js/table.js','js/pro.js','js/app.js','fonts/shrikhand.woff2','fonts/outfit.woff2','fonts/bricolage.woff2','icons/icon.svg','icons/icon-180.png'];
addEventListener('install',e=>{skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('lylt-')&&n!==C).map(n=>caches.delete(n)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
  e.respondWith((async()=>{const c=await caches.open(C);try{const t=new AbortController(),k=setTimeout(()=>t.abort(),4000),n=await fetch(r,{signal:t.signal,cache:'no-cache'});clearTimeout(k);if(n.ok)c.put(r,n.clone());return n}catch(x){return await c.match(r,{ignoreSearch:true})||(r.mode==='navigate'?c.match('./'):Response.error())}})())});
