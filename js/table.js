// The spreadsheet view, used by both sides. Each side says which columns it has and how to save them.
// c: on() is this side showing, all() everyone, rows() who passes the search, cols() columns, pic(p) their picture,
// open(p) go to their page, edit(message, change) save without redrawing, so you can keep typing, iso/num turn dates into days and back
function Grid(c){
  const g={key:'',dir:1,order:[],pick:[],cmp:false},tid=(p,i)=>`tc-${p.id}-${i}`,app=document.querySelector('#app');
  const val=(k,p)=>{const v=k.get(p);return k.type==='date'?(v==null?'':c.iso(v)):v??''};
  const cell=(k,p,i)=>{const a=`id="${tid(p,i)}" data-tp="${p.id}" data-ti="${i}" aria-label="${esc(k.l)}, ${esc(p.name)}"`,v=val(k,p),off=k.off?.(p)?'disabled':'';
    if(k.type==='check')return`<label class="tck"><input type="checkbox" ${a} ${v?'checked':''} ${k.off?.(p)?'disabled':''}></label>`;
    if(k.type==='read')return`<span class="tro" id="${tid(p,i)}">${esc(v)}</span>`;
    if(k.type==='pick')return`<select ${a}>${k.opts(p).map(o=>`<option value="${esc(o[0])}" ${String(o[0])===String(v)?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`;
    return`<input type="${k.type||'text'}" ${a} ${off} value="${esc(v)}" ${k.type==='date'?`min="${k.min==null?'':c.iso(k.min)}" max="${c.iso(k.max)}"`:`autocomplete="off" placeholder="${esc(k.ph||'')}"`}>`};
  const face=p=>`<button class="tpic" data-t="open" data-id="${p.id}" aria-label="Open ${esc(p.name)}’s page">${c.pic(p)}</button>`;
  const rank=(k,p)=>{const v=k.get(p);return k.type==='check'?(v?0:1):k.type==='pick'?(v===0||v===''||v==null?9e9:+v):k.type==='date'?(v??9e9):(String(v||'').toLowerCase()||'\uffff')};
  const arrange=()=>{const all=c.all(),k=c.cols().find(k=>k.k===g.key)||c.cols()[0],ids=new Set(g.order);
    if(!g.order.length||g.again){g.again=false;g.order=[...all].sort((a,b)=>{const x=rank(k,a),y=rank(k,b);return(x<y?-1:x>y?1:0)*g.dir||a.name.localeCompare(b.name)}).map(p=>p.id)}else for(const p of all)if(!ids.has(p.id))g.order.push(p.id)};
  g.html=()=>{arrange();const cs=c.cols(),by=new Map(c.all().map(p=>[p.id,p]));g.pick=g.pick.filter(i=>by.has(i));if(g.pick.length<2)g.cmp=false;
    const on=new Set(c.rows().map(p=>p.id)),l=(g.cmp?g.order.filter(i=>g.pick.includes(i)):g.order.filter(i=>on.has(i))).map(i=>by.get(i)).filter(Boolean),n=g.pick.length;
    const bar=`<div class="tbar">${g.cmp?`<button class="btn sec" data-t="cmp">‹ Everyone</button><span>Comparing ${l.length} people</span>`:`<button class="btn ${n>1?'pri':'sec'}" id="tcmp" data-t="cmp" ${n>1?'':'disabled'}>${n>1?`Compare ${n} people`:'Compare'}</button><span id="thint">${n>1?'':'Tick two or more people to put them side by side.'}</span>${n?'<button class="btn txt" data-t="none">Untick all</button>':''}`}</div>`;
    if(!l.length)return bar+`<p class="mut">${c.all().length?'Nobody matches.':'Nobody here yet. Tap Add to start.'}</p>`;
    if(g.cmp)return bar+`<div class="tbw"><table class="tb cmp ${l.length===2?'duo':''}"><thead><tr><th scope="col"><span class="vh">Detail</span></th>${l.map(p=>`<th scope="col">${face(p)}${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${cs.map((k,i)=>!i?'':`<tr class="${new Set(l.map(p=>String(val(k,p)))).size>1?'dif':''}"><th scope="row">${esc(k.l)}</th>${l.map(p=>`<td>${cell(k,p,i)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="mut">Shaded rows are where they’re different.</p>`;
    return bar+`<div class="tbw"><table class="tb"><thead><tr>${cs.map(k=>`<th scope="col" class="c-${k.type||'text'}" ${g.key===k.k?`aria-sort="${g.dir>0?'ascending':'descending'}"`:''}><button data-t="sort" data-k="${esc(k.k)}">${esc(k.l)}${g.key===k.k?`<i>${g.dir>0?'▲':'▼'}</i>`:''}</button></th>`).join('')}</tr></thead><tbody>${l.map(p=>`<tr>${cs.map((k,i)=>i?`<td class="c-${k.type||'text'}">${cell(k,p,i)}</td>`:`<th scope="row"><div class="tn"><label class="tck"><input type="checkbox" id="tk-${p.id}" data-tpick="${p.id}" ${g.pick.includes(p.id)?'checked':''} aria-label="Compare ${esc(p.name)}"></label>${face(p)}${cell(k,p,0)}</div></th>`).join('')}</tr>`).join('')}</tbody></table></div>`};
  const where=()=>{const w=app.querySelector('.tbw');return w?[w.scrollLeft,w.scrollTop]:[0,0]};g.keep=()=>{const s=where();return()=>{const w=app.querySelector('.tbw');if(w){w.scrollLeft=s[0];w.scrollTop=s[1]}}};
  const person=id=>c.all().find(p=>p.id===id);
  // put saved values back into one person's row, leaving alone the cell being typed in
  const show=(id,typing)=>{const p=person(id);if(p)c.cols().forEach((k,i)=>{const e=document.getElementById(tid(p,i));if(!e||e===typing)return;if(k.type==='check'){e.checked=!!k.get(p);e.disabled=!!k.off?.(p)}else if(k.type==='read')e.textContent=val(k,p);else{const v=String(val(k,p));if(e.value!==v)e.value=v;if(k.off)e.disabled=k.off(p)}})};
  app.addEventListener('change',e=>{const t=e.target;if(!c.on())return;
    if(t.dataset.tpick){const i=t.dataset.tpick;g.pick=t.checked?[...g.pick,i]:g.pick.filter(x=>x!==i);return c.redraw()}
    if(!t.dataset.tp)return;const p=person(t.dataset.tp),k=c.cols()[t.dataset.ti];if(!p||!k)return;let v=k.type==='check'?t.checked:t.value.trim();
    if(k.type==='date'){if(!v)return;v=c.num(v);if(!(v<=k.max&&(k.min==null||v>=k.min)))return}
    if(k.read){v=k.read(v);if(v===undefined)return}
    if(k.need&&!v)return;if(String(v)===String(k.get(p)??''))return;
    c.edit(`${p.name}: ${k.l.toLowerCase()} changed`,()=>k.set(p,v));show(p.id,t);app.querySelectorAll('.tb tbody tr .tpic,.cmp .tpic').forEach(e=>e.dataset.id!==p.id&&show(e.dataset.id,t))});
  app.addEventListener('focusout',e=>{const t=e.target;if(c.on()&&t.dataset?.tp&&t.isConnected)setTimeout(()=>{show(t.dataset.tp,document.activeElement);if(g.stale&&!g.busy()){g.stale=false;c.redraw()}})});
  app.addEventListener('keydown',e=>{const t=e.target;if(e.key!=='Enter'||!c.on()||!t.dataset.tp||t.tagName!=='INPUT')return;e.preventDefault();const a=[...app.querySelectorAll(`[data-ti="${t.dataset.ti}"]`)],n=a[a.indexOf(t)+1];n?n.focus():t.blur()});
  app.addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(!b||!c.on())return;const d=b.dataset;
    if(d.t==='open')return c.open(d.id);if(d.t==='cmp')g.cmp=!g.cmp;if(d.t==='none')g.pick=[];if(d.t==='sort'){g.dir=g.key===d.k?-g.dir:1;g.key=d.k;g.again=true}c.redraw();if(d.t==='cmp'){const w=app.querySelector('.tbw');if(w)w.scrollLeft=w.scrollTop=0}});
  g.busy=()=>!!document.activeElement?.dataset?.tp;
  return g}
// "14 March", "14 Mar", "14/3" and "March 14" all become 03-14. Blank clears it, anything else is undefined.
const MON=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
function readDay(t){t=t.toLowerCase();if(!t)return'';const n=(t.match(/\d+/g)||[]).map(Number),w=MON.findIndex(m=>new RegExp('\\b'+m).test(t)),d=n[0],m=w>=0?w+1:n[1];
  if(!d||!m||m>12||d>new Date(2028,m,0).getDate())return undefined;return`${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`}
// top of the People page, kept the same height however many groups there are
const NEWG=' new',viewBtn=(t,z)=>`<button class="btn sec" data-${z}="view" data-n="${t?'':'1'}">${t?'Cards':'Spreadsheet'}</button>`;
const groupMenu=(id,groups,on,all,count)=>`<label class="fld"><span>Show</span><select id="${id}"><option value="">Everyone (${all})</option>${groups.map(g=>`<option value="${esc(g)}" ${g===on?'selected':''}>${esc(g)} (${count(g)})</option>`).join('')}<option value="${NEWG}">+ New group…</option></select></label>`;
