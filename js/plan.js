// The planner: one person a day at most, never on a rest day. Everyone has a day they'd ideally come up ("want") and a gap ("every").
// Being a bit early is cheap, being late costs ten times as much, and both are measured against the gap,
// so someone you see every 4 months shifts by weeks before someone you see weekly shifts by a day.
// Anyone you haven't caught up with yet can come up early for free, so they fill the emptier weeks.
// Someone prioritised (pri) wants the soonest day going, and a wait counts as if they were a weekly person, whatever their gap.
// people: {id,every,due,want,pin,pday,nb,fresh,pri}  (pin: a day you chose yourself, pday: best weekday, nb: not before this day)
// A due of null means the planner can choose freely. still: keep everyone's next day and only work out the turns after it
// rest(n), wday(n): about day n from today.  busy(n): true if something else is already on that day
const Plan=(()=>{
  const OFFDAY=2; // missing a best day you picked, worth it only when that day is taken
  // if there isn't room for everyone, stretch the gaps, the longest ones most
  function gaps(ps,cap){const rate=a=>ps.reduce((s,p)=>s+7/(p.every*(1+a*p.every/28)),0);let a=0;
    if(rate(0)>cap){let lo=0,hi=1;while(rate(hi)>cap&&hi<1e4)hi*=2;for(let i=0;i<30;i++){const m=(lo+hi)/2;rate(m)>cap?lo=m:hi=m}a=hi}
    return{a,eff:p=>p.every*(1+a*p.every/28)}}
  function run({people,rest,wday,busy=()=>false,days=42,still=false}){
    const ps=[...people].sort((a,b)=>a.every-b.every||(a.id<b.id?-1:1)),work=[0,1,2,3,4,5,6].filter(i=>!rest(i)).length,G=gaps(ps,work*.95);
    const T=ps.map(p=>({p,e:G.eff(p),d:[],want:p.pri?Math.max(1,p.nb||0):p.want??p.due,min:Math.max(1,p.nb||0),pinned:p.pin!=null&&p.pin===p.due,was:p.due}));
    const can=(t,n)=>n>=t.min&&(!rest(n)||t.p.pday===wday(n));
    const late=(x,e,fresh)=>{const r=x/e;return r<0?r*r*(fresh?.03:1):10*r*r};
    const at=(t,i,n,prev)=>{if(i&&n<=prev)return 9;let c=late(n-(i?prev+t.e:t.want),!i&&t.p.pri?7:t.e,!i&&t.p.fresh);if(t.p.pday!=null&&t.p.pday!==wday(n))c+=OFFDAY;if(busy(n))c+=.03;if(!i&&!t.moved&&n!==t.was)c+=.015;return c};
    const used=new Map(),near=(n,t,i)=>{let c=0;for(let k=1;k<5;k++)c+=((used.has(n-k)?1:0)+(used.has(n+k)?1:0))*(k===1?.008:.006);return c*(t&&(i||!t.p.fresh)?.2:1)};
    const chain=t=>{let c=0;for(let i=0;i<t.d.length;i++)c+=at(t,i,t.d[i],t.d[i-1]);return c};
    const put=(t,i,n)=>{t.d[i]=n;used.set(n,[t,i])};
    const best=(t,i)=>{const w=i?t.d[i-1]+t.e:t.want,from=Math.max(i?t.d[i-1]+1:t.min,t.min,!i&&t.p.fresh?0:Math.floor(w-t.e*.5));let b=from,bc=1e9;for(let n=from;n<from+1500;n++){if(n>w&&late(n-w,!i&&t.p.pri?7:t.e)>bc)break;if(used.has(n)||!can(t,n))continue;const c=at(t,i,n,t.d[i-1])+near(n,t,i);if(c<bc){bc=c;b=n}}return b};
    // first turns: one person can stay on today, days you picked come next, then whoever has the shortest gap
    const open=[];const now=T.filter(t=>t.was!=null&&t.was<=0).sort((a,b)=>b.pinned-a.pinned||!!b.p.pri-!!a.p.pri||a.want-b.want||(a.p.id<b.p.id?-1:1))[0];
    if(now){now.fixed=true;put(now,0,now.was);used.delete(now.was);used.set(0,[now,0])}
    for(const t of T)if(t!==now&&t.pinned&&t.was>0&&!used.has(t.was)){t.fixed=true;put(t,0,t.was)}
    for(const t of T)if(!t.fixed){if(t.was>0&&!used.has(t.was)&&can(t,t.was))put(t,0,t.was);else{t.moved=true;open.push(t)}}
    open.sort((a,b)=>!!b.p.pri-!!a.p.pri);for(const t of open)put(t,0,best(t,0));
    // shortest gaps are laid down first and the longer ones fit in around them
    const fill=t=>{while(t.d.length){const x=Math.max(0,t.d.at(-1))+t.e;if(x>=days+Math.min(14,t.e*.5))break;put(t,t.d.length,best(t,t.d.length))}};
    const later=()=>{for(const t of T){for(const n of t.d.slice(1))used.delete(n);t.d.length=1}T.forEach(fill)};
    const afresh=()=>{used.clear();for(const t of T)if(t.fixed){t.d.length=1;put(t,0,t.d[0])}else t.d=[];if(now){used.delete(now.was);used.set(0,[now,0])}for(const t of T)if(t.p.pri&&!t.fixed)put(t,0,best(t,0));for(const t of T){if(!t.d.length)put(t,0,best(t,0));fill(t)}};
    // keep making small moves and swaps while they make the whole thing better
    const total=()=>T.reduce((s,t)=>s+chain(t),0)+[...used].reduce((s,[n,[t,i]])=>s+near(n,t,i)/2,0);
    const improve=firsts=>{for(let r=0,go=true;go&&r<25;r++){go=false;for(const t of T)for(let i=firsts&&!t.fixed?0:1;i<t.d.length;i++){const a=t.d[i],w=i?t.d[i-1]+t.e:t.want,span=Math.max(3,Math.min(30,t.e*.5));
      let bd=null,bg=1e-6;const c0=chain(t),n0=near(a,t,i);
      for(let n=!i&&t.p.fresh?t.min:Math.max(t.min,Math.floor(w-span));n<=w+span;n++){if(n===a||!can(t,n))continue;const o=used.get(n);if(o){const[u,j]=o;if(u===t||(!j&&(!firsts||u.fixed))||!can(u,a))continue;const c1=c0+chain(u);t.d[i]=n;u.d[j]=a;const g=c1-chain(t)-chain(u);t.d[i]=a;u.d[j]=n;if(g>bg){bg=g;bd=n}}
        else{t.d[i]=n;used.delete(a);const g=c0+n0-chain(t)-near(n,t,i);t.d[i]=a;used.set(a,[t,i]);if(g>bg){bg=g;bd=n}}}
      if(bd!=null){const o=used.get(bd);used.delete(a);if(o)put(o[0],o[1],a);put(t,i,bd);go=true}}}};
    const save=()=>T.map(t=>[...t.d]),load=s=>{used.clear();T.forEach((t,i)=>{t.d=[];s[i].forEach((n,j)=>put(t,j,n));if(t===now){used.delete(now.was);used.set(0,[now,0])}})};
    later();improve(false);if(!still){const a=save(),ca=total();improve(true);const b=save(),cb=total();afresh();improve(true);const cc=total();
    if(cb<=cc)load(b);if(!open.length&&ca-Math.min(cb,cc)<.05+.01*T.length)load(a)}
    return{turns:new Map(T.map(t=>[t.p.id,t.d.filter((n,i)=>!i||n<days).map(n=>n)])),tight:G.a>0}}
  // nothing clashes, so there's no reason to move anyone: dates only shift when you change something or they have to
  const settled=(ps,rest,wday)=>ps.every(p=>p.due!=null&&(p.due<=0||p.pin===p.due||!rest(p.due)||p.pday===wday(p.due)))&&new Set(ps.map(p=>Math.max(0,p.due))).size===ps.length;
  return{run,settled}})();
