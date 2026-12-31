// Opening: the stamp lands, gets its postmark, the name hops in, then splits into the two doors
const NAME='Love You Long Time',HALVES=['Love You','Long Time'];
const logo=()=>{return svg('8 4 112 112',`<g class="lb"><g transform="rotate(-6 60 60)"><rect x="28" y="16" width="64" height="86" fill="#fffdf9"/><rect x="28" y="16" width="64" height="86" fill="none" stroke="#c8102e" stroke-width="11" stroke-dasharray="0 9.375" stroke-linecap="round"/><rect x="28" y="16" width="64" height="86" fill="none" stroke="#fffdf9" stroke-width="7" stroke-dasharray="0 9.375" stroke-linecap="round"/><rect x="28" y="16" width="64" height="86" fill="#fffdf9"/><rect x="35" y="23" width="50" height="72" fill="#ffd84a"/></g></g><g class="lh"><g transform="rotate(-6 60 60)"><path d="M60 80Q38 65 38 51q0-11 11-11 8 0 11 8 3-8 11-8 11 0 11 11 0 14-22 29z" fill="#c8102e"/><path d="M45 50q1-4 5-4" fill="none" stroke="#ffb3c4" stroke-width="3.500" stroke-linecap="round"/></g></g><g class="lm" fill="none" stroke="#7d0c1f" stroke-width="3.200" stroke-linecap="round"><circle cx="95" cy="88" r="17"/><circle cx="95" cy="88" r="11.500" stroke-width="1.800"/><path d="M44 103q8-6 16 0t16 0M42 93q8-6 16 0t17 0M42 83q8-6 16 0t18 0"/></g>`,'logo')};
function door(pdue,pany,due,faces,any){const t=HALVES;
 return`<div class="main door"><header>${logo()}<h1>${NAME}</h1></header><div class="drs"><button class="dr a" data-a="go" data-p="today"><span class="dt"><b>${t[0]}</b></span><span class="ds">Friends</span><span class="dn">${due?`${due} to reach out to today`:any?'All caught up today':'Start by adding your friends'}</span><span class="da">${faces.map(p=>ph(p)).join('')}${sym('heart')}</span></button><button class="dr b" data-a="pro"><span class="dt"><b>${t[1]}</b></span><span class="ds">Professional</span><span class="dn">${pdue?`${pdue} to get in touch with today`:pany?'All caught up today':'Start by adding people you’ve met'}</span><span class="da">${sym('work')}</span></button></div></div>`}
let spT;
function splash(app){
 app.querySelector('#sp')?.remove();clearTimeout(spT);if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
 const d=document.createElement('div');let c=0;d.id='sp';
 d.innerHTML=`<div class="spb"></div><div class="spw"><div class="sps">${logo()}</div><div class="spn" role="img" aria-label="${NAME}">${HALVES.map(l=>`<div><b aria-hidden="true">${[...l].map(x=>`<span style="animation-delay:${(1250+55*c++)}ms">${x}</span>`).join('')}</b></div>`).join('')}</div></div>`;
 app.append(d);let gone=false;
 const land=()=>{if(gone)return;gone=true;clearTimeout(spT);const E='cubic-bezier(.6,0,.2,1)',D=640,ts=[...app.querySelectorAll('.dt b')],hd=app.querySelector('.door .logo');if(!ts.length)return d.remove();
  d.classList.add('go');const fly=(a,b,o={})=>{const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();b.style.visibility='hidden';a.style.transformOrigin='0 0';return a.animate([{transform:'none',color:getComputedStyle(a).color},{color:getComputedStyle(b).color,transform:`translate(${y.left-x.left}px,${y.top-x.top}px) scale(${y.width/x.width})`}],{duration:D,easing:E,fill:'forwards',...o}).finished.then(()=>b.style.visibility='')};
  // measure everything before anything moves
  const ln=[...d.querySelectorAll('.spn b')],jobs=ln.map((e,i)=>fly(e,ts[i]));jobs.push(fly(d.querySelector('.sps .logo'),hd));
  d.querySelector('.spb').animate([{opacity:1},{opacity:0}],{duration:D*.8,fill:'forwards'});
  app.querySelectorAll('.dr>span:not(.dt),.door h1').forEach((e,i)=>e.animate([{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:360,delay:D*.7+i*45,fill:'backwards',easing:'ease-out'}));
  Promise.allSettled(jobs).then(()=>d.remove())};
 d.addEventListener('click',land);spT=setTimeout(land,3100)}
