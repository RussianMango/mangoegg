/* The race weekend: practice, knockout qualifying, strategy, and the race itself (three sectors a lap) */
const AX=[['wing','Wings','More speed','More grip'],['susp','Suspension','Softer','Stiffer'],['gear','Gearing','Acceleration','Top speed']];
const wetPace=(d,w)=>d.pace*(1-w*.5)+(d.wet+(has(d,'rain')?5:0))*w*.5;
const form=d=>(d.team===G.me?(d.mor-62)*.055:0);
const isStreet=t=>!!t[9].st;

/* ---- practice ---- */
function newWeekend(){
 const t=trk();G.teams.forEach((x,i)=>{if(i!==G.me)fill(i);x.form=gs()*3.2});G.drv.forEach(d=>delete d.just);
 const base=[cl(18+t[4][0]*145-t[4][1]*30,8,92),cl(20+t[4][2]*130,10,92),cl(12+t[4][1]*135,8,92)];
 W={step:'practice',runs:0,max:G.rules.short?2:3,base,rain:rainPlan(t),
 cars:[0,1].map(s=>{const d=seat(s),f=(d.fb+skill('re'+(s+1)))/2;return{id:d.id,want:base.map(b=>cl(b+gs()*11,3,97)),set:base.map(b=>Math.round(cl(b+gs()*(20-G.hq.sim*2.6),2,98))),lo:[0,0,0],hi:[100,100,100],sat:0,rk:G.hq.sim*4,qk:G.hq.sim*4,prog:'set',fb:f,said:'',plan:'late',strat:0,fuel:1,soft:0}}),q:null,grid:null};
}
function rainPlan(t){const N=t[2],a=Array(N+8).fill(0);if(rnd()<t[7]){const st=ri(-6,N-4),len=ri(6,20),pk=rnd(.35,1);for(let i=0;i<a.length;i++){const x=(i-st)/len;if(x>0&&x<1)a[i]=Math.min(1,Math.sin(x*Math.PI)*1.5)*pk}}return a}
const satOf=c=>cl(100-c.set.reduce((a,x,i)=>a+Math.max(0,Math.abs(x-c.want[i])-1.5),0)*1.75,20,100);
function practiceRun(){W.runs++;W.cars.forEach((c,s)=>{const d=D(c.id),w=(c.prog==='set'?22:36)*(1.5-c.fb/100)/Math.sqrt(W.runs);c.sat=satOf(c);
 c.want.forEach((v,i)=>{const o=rnd(.25,.75)*w,lo=Math.round(cl(v-o,0,100)),hi=Math.round(cl(v+w-o,0,100));c.lo[i]=Math.max(c.lo[i],Math.min(lo,v));c.hi[i]=Math.min(c.hi[i],Math.max(hi,v))});
 c.rk=Math.min(100,c.rk+(c.prog==='long'?42:14));c.qk=Math.min(100,c.qk+(c.prog==='quick'?42:14));
 const bad=c.set.map((x,i)=>[Math.abs(x-c.want[i]),i,x>c.want[i]]).sort((a,b)=>b[0]-a[0])[0];
 const W1=[['It is sliding everywhere, I need more wing.','We are too slow on the straights, take wing off.'],['The front rolls too much, stiffen it.','It is skipping over the bumps, soften it.'],['I am hitting the limiter too early.','It is lazy out of the corners, shorten the gears.']];
 c.said=bad[0]<4?'The car feels great. Leave it alone.':W1[bad[1]][bad[2]?1:0];
 for(const k of PK){const p=fitted(s,k);p.cond=Math.max(5,p.cond-rnd(1,2.5))}});}
function autoPractice(){const mid=()=>W.cars.forEach(c=>c.set=c.set.map((x,i)=>c.hi[i]-c.lo[i]<100?Math.round((c.lo[i]+c.hi[i])/2):x));const P=['set','long','quick'];while(W.runs<W.max){W.cars.forEach(c=>c.prog=P[W.runs]);practiceRun();mid()}}

/* ---- qualifying ---- */
function startQuali(){W.cars.forEach(c=>{c.sat=satOf(c)});const ids=[];G.teams.forEach((t,i)=>i===G.me?ids.push(...G.seats):ids.push(...td(i).sort((a,b)=>ov(b)-ov(a)).map(d=>d.id)));
 W.step='quali';W.q={n:0,left:ids,out:[],res:null,wet:cl(W.rain[0]*1.2,0,1)}}
function qualiLap(id,plan){const d=D(id),t=trk(),mine=d.team===G.me,c=mine&&W.cars.find(x=>x.id===id),s=mine?mySeat(id):td(d.team).sort((a,b)=>ov(b)-ov(a)).indexOf(d),w=W.q.wet;
 const one=()=>t[3]-1.4+(100-carPerf(d.team,s,weights(t)))*.055+(100-wetPace(d,w)-form(d)-(has(d,'qual')?3:0)-(has(d,'street')&&isStreet(t)?3:0))*.05+(mine?(88-c.sat)*.011+(45-c.qk)*.0032:0)+gs()*(.13+(100-d.cons)*.008)+w*9-W.q.n*.14;
 let x=one(),n='';if(plan==='bank')x+=.12;else if(plan==='late'){x-=.13;if(rnd()<.13){x+=rnd(.4,1.3);n='Traffic'}}else x=Math.min(x,one());
 if(rnd()<(plan==='bank'?.01:.03)*(1.7-d.cons/100)*(has(d,'ice')?.4:1)){x+=rnd(1,2.5);n='Mistake'}return{id,t:x,n}}
function runQ(){const q=W.q,cut=q.n===2?0:Math.floor((G.teams.length*2-10)/2);const r=q.left.map(id=>{const c=W.cars.find(x=>x.id===id);if(c&&c.plan==='two')c.soft+=11;return qualiLap(id,c?c.plan:pick(['late','late','two','bank']))}).sort((a,b)=>a.t-b.t);q.res=r;q.cut=cut}
function nextQ(){const q=W.q;if(q.cut){q.out=[...q.res.slice(-q.cut),...q.out];q.left=q.res.slice(0,-q.cut).map(r=>r.id);q.n++;q.res=null}
 else{let top=q.res;if(G.rules.rev)top=[...top].reverse();W.grid=[...top,...q.out];const m=Math.min(...W.grid.map(g=>g.t));W.pole=q.res[0].id;W.step='strategy';W.plans=stratPlans(m)}}

/* ---- strategy ---- */
function estPlan(tys,t,k=1){const N=t[2],inv=tys.map(x=>1/TY[x].w),S=inv.reduce((a,b)=>a+b);let left=N,s=(tys.length-1)*(14.5+3),laps=[];tys.forEach((x,i)=>{const L=i===tys.length-1?left:Math.round(N*inv[i]/S);left-=L;laps.push(L);for(let j=0;j<L;j++)s+=TY[x].o+tyrePen(j*TY[x].w*t[6]*k)});return{tys,laps,s}}
const tyrePen=w=>(w/100)**2*2.6+(w>100?(w-100)*.12:0);
function stratPlans(){const t=trk(),K=['S','M','H'],one=[],two=[];for(const a of K)for(const b of K){if(a!==b||G.rules.free)one.push(estPlan([a,b],t));for(const c of K)if(new Set([a,b,c]).size>1||G.rules.free)two.push(estPlan([a,b,c],t))}
 one.sort((a,b)=>a.s-b.s);two.sort((a,b)=>a.s-b.s);const o=one[0],w=two[0],alt=one.find(p=>p.tys[0]!==o.tys[0]),alt2=two.find(p=>p.tys[0]!==w.tys[0]);return[o,w,alt,alt2].sort((a,b)=>a.s-b.s)}

/* ---- the race ---- */
const TICKS=3;
function mkRace(){const t=trk(),r0=W.rain[0]>.25;
 R={tick:0,f:0,N:t[2],rain:W.rain,wet:cl(W.rain[0]*1.1,0,1),sc:0,feed:[],over:false,best:null,ask:null,hot:rnd(20,38),cars:W.grid.map((g,i)=>{const d=D(g.id),mine=d.team===G.me,c=mine&&W.cars.find(x=>x.id===g.id),p=mine?W.plans[c.strat]:pick(W.plans.filter((p,i)=>p.s<W.plans[0].s+(G.teams[d.team].rep<55?7:4)));let lap=0;const plan=p.tys.slice(1).map((ty,j)=>({lap:(lap+=p.laps[j])+(mine?0:ri(-2,2)),ty}));
 const ty=mine&&c.start?c.start:r0?(W.rain[0]>.65?'W':'I'):p.tys[0];
 return{id:g.id,tm:d.team,s:mine?mySeat(g.id):td(d.team).sort((a,b)=>ov(b)-ov(a)).indexOf(d),grid:i+1,t:i*.32,g0:i*.32,g1:i*.32,ty,used:[ty],wear:mine&&ty==='S'?c.soft:0,temp:50,style:1,eng:1,ers:1,bat:60,fuel:mine?[-.8,.4,1.8][c.fuel]:.6,plan,auto:true,req:null,crew:1,stops:0,pit:0,fault:null,out:0,why:'',hist:[],lap:0,sat:mine?c.sat:rnd(80,99),rk:mine?c.rk:62,pen:0,thr:rnd(74,96)}})};
 radio('Lights out and away they go.')}
const lapNo=()=>Math.min(R.N,Math.floor(Math.max(0,R.tick-1)/TICKS)+1);
function radio(s,k=''){R.feed.unshift({l:lapNo(),s,k});if(R.feed.length>40)R.feed.pop()}
const running=()=>R.cars.filter(c=>!c.out),pos=c=>R.cars.indexOf(c)+1;
function askMe(key,c,q,acts){if(R.ask||R.quiet)return;R['a_'+key]=1;R.ask={id:c?c.id:null,q,acts}}
function wetOff(ty,w){return ty==='I'?Math.abs(w-.45)*6+(w<.2?1:0):ty==='W'?(1-w)*6.5:w*8+(w>.35?2:0)}
function bestTyre(w,rl,t,c){if(w>.72)return'W';if(w>.24)return'I';for(const k of['S','M','H'])if(rl*TY[k].w*t[6]<88&&(G.rules.free||!c||c.used.some(u=>u!==k)))return k;return'H'}
function sector(){const t=trk(),wt=weights(t),sec=R.tick%TICKS;R.tick++;const lap=lapNo(),rl=R.N-lap,endLap=sec===TICKS-1;
 if(sec===0){const r=R.rain[lap-1]||0,was=R.wet;R.wet=cl(R.wet+(r*1.15-R.wet)*(r>R.wet?.4:.2),0,1);if(r>.1&&!R.a_r){R.a_r=1;radio('Rain is falling.','w')}if(R.a_r&&r<=.05&&was>.3&&!R.a_d){R.a_d=1;radio('The rain has stopped. The track will dry.','w')}}
 const prev=running();let crash=false;
 prev.forEach((c,i)=>{const d=D(c.id),mine=c.tm===G.me,w=R.wet,ahead=prev[i-1],gap=ahead?c.t-ahead.t:99,beh=prev[i+1]?prev[i+1].t-c.t:99;c.g0=c.g1;c.pit=0;
  const rel=mine?PK.reduce((a,k)=>{const p=fitted(c.s,k);return a+Math.max(0,p.rel-(p.cond<50?(50-p.cond)*.7:0))/6},0):G.teams[c.tm].rel;
  if(!mine){c.style=c.wear>70&&rl>2?0:gap<1.4||beh<1?2:1;if(rl<5&&c.wear<70)c.style=2;c.ers=gap<1.3&&c.bat>25?2:c.bat<30?0:1;c.eng=1}
  if(c.ers===2&&c.bat<=2)c.ers=1;
  // pit wall
  if(sec===0&&lap>1&&rl>0){const next=c.plan[0];
   if(!mine||R.quiet){const b=bestTyre(w,rl,t,c),slick=!'IW'.includes(c.ty);if((w>.3&&slick)||(w<.2&&!slick)||(w>.8&&c.ty==='I')||(w<.6&&w>.2&&c.ty==='W')){if(rnd()<.45)c.req=b}
    else if(slick&&w<.24&&((next&&(lap>=next.lap||(R.sc&&next.lap-lap<8)))||c.wear>c.thr+8)&&rl>1){c.req=next?next.ty:b;c.plan.shift()}}
   else if(c.auto&&next&&lap>=next.lap&&w<.24&&!'IW'.includes(c.ty)&&!c.req){c.req=next.ty;radio(`Box this lap, ${last(d)}. ${TY[next.ty].n}s, as planned.`,'me')}}
  // lap time
  let s=t[3]+(100-carPerf(c.tm,c.s,wt))*.055+(100-wetPace(d,w)-form(d)-(has(d,'street')&&isStreet(t)?3:0))*.05+(88-c.sat)*.008+gs()*(.2+(100-d.cons)*.014);
  s+=TY[c.ty].o+wetOff(c.ty,w)+tyrePen(c.wear);
  const heat=[30,52,80][c.style]+(c.ty==='S'?8:c.ty==='H'?-9:0)+(R.hot-28)*.6-w*12;c.temp+=(heat-c.temp)*.16;if(R.sc)c.temp-=3;
  s+=c.temp>76?(c.temp-76)*.035:c.temp<30?(30-c.temp)*.03:0;
  s+=[.5,0,-.4][c.style]+[.32,0,-.3][c.eng]+(c.ers===2?-.42:c.ers===0?.24:0)+c.fuel*.02+rl*.028;
  c.bat=cl(c.bat+(c.ers===2?-6.5:c.ers===0?4.2:.5)+(R.sc?4:0),0,100);c.fuel-=([-.075,0,.085][c.eng]+(R.sc?-.4:0))/TICKS*1.0;if(c.fuel<-.35&&rl<6)s+=2.6;
  if(c.fault)s+=c.fault.loss;
  const care=(d.tyre-80)*.006+(has(d,'tyre')?.12:0)+(c.rk-45)*.0018+(c.sat-85)*.002;
  c.wear+=TY[c.ty].w*t[6]*[.68,1,1.42][c.style]*(1-care)*(R.sc?.35:1)*(c.temp>76?1.25:1)*('IW'.includes(c.ty)?1+(1-w)*2:1+w*.2)*(gap<1&&!R.sc?1.06:1)*rnd(.9,1.1)/TICKS;
  s/=TICKS;
  if(R.tick===1)s+=rnd(0,1.5)-(d.race-80)*.03-(has(d,'start')?.6:0);
  // parts wear, faults and crashes
  if(mine)for(const k of PK){const p=fitted(c.s,k);p.cond=Math.max(0,p.cond-(k==='eng'||k==='gbx'?[.6,1,1.7][c.eng]:[.75,1,1.3][c.style])*rnd(.12,.34)*(1.55-p.rel/100))}
  const pf=(100-rel)/100*.0052*[.6,1,1.7][c.eng];
  if(rnd()<pf&&lap>1){if(rnd()<.42){c.out=lap;c.why='Mechanical';crash=crash||rnd()<.35;radio(`${d.name} is out with a mechanical failure.`,mine?'bad':'')}
   else if(!c.fault){const k=pick(PK);c.fault={k,loss:rnd(.35,1.1)};if(mine){radio(`${last(d)}: something is wrong with the ${PT[k].toLowerCase()}.`,'bad');askMe('f'+c.id,c,`${d.name} has a ${PT[k].toLowerCase()} problem and is losing ${c.fault.loss.toFixed(1)}s a lap. A repair adds about 6s to a stop.`,[['Box now and fix it','fix'],['Nurse it home','nurse']])}}}
  else if(rnd()<(118-d.cons)/100*.00085*[.55,1,1.9][c.style]*(has(d,'ice')?.5:1)*(has(d,'hot')?1.35:1)*(1+w*('IW'.includes(c.ty)?1.2:6))*(c.wear>100?3:1)*(R.tick<3?3:1)){
   if(rnd()<.4){c.out=lap;c.why='Accident';crash=true;radio(`${d.name} crashes out.`,mine?'bad':'')}else{s+=rnd(2,7);if(mine||rnd()<.4)radio(`${d.name} runs wide and loses time.`,mine?'bad':'')}}
  // stops happen at the end of the lap
  if(endLap&&c.req&&rl>0&&!c.out){const cw=mine?skill('cc')*.55+G.hq.pit*9:G.teams[c.tm].rep*.85;let st=4.6-cw*.024+Math.abs(gs())*.7+(mine?[.9,0,-.55][c.crew]:0);const bad=rnd()<(mine?[.01,.05,.16][c.crew]*(1.6-cw/100):.05);if(bad)st+=rnd(2,7);if(c.fault&&c.rep!==false){st+=rnd(4.5,7.5);c.fault=null}
   s+=(R.sc?7.5:14.5)+st;c.ty=c.req;c.used.push(c.ty);c.wear=0;c.temp=42;c.stops++;c.pit=1;c.req=null;c.thr=rnd(74,96);if(mine){if(c.plan[0]&&c.plan[0].lap<=lap+2)c.plan.shift();radio(`${last(d)} stops for ${TY[c.ty].n.toLowerCase()}s: ${st.toFixed(1)}s${bad?'. A wheel stuck!':'.'}`,bad?'bad':'me')}}
  c.acc=(c.acc||0)+s;if(endLap){if(!c.pit&&!R.sc&&lap>1&&!c.out&&(!R.best||c.acc<R.best.t))R.best={t:c.acc,n:d.name};c.acc=0}
  c.t+=s});
 // overtaking
 const L=[];for(const c of prev.filter(c=>!c.out)){let i=L.length;while(i>0&&L[i-1].t>c.t){const a=L[i-1],da=D(a.id),dc=D(c.id),mate=a.tm===G.me&&c.tm===G.me;
   const p=t[5]*.17+(dc.race+(has(dc,'brake')?7:0)-da.race)*.006+(a.t-c.t)*.4+(c.ers===2?.13:0)-(a.ers===2?.1:0)+(R.tick<4?.3:0);
   if(a.pit||c.t+2.5<a.t||(!R.sc&&(mate&&R.orders===c.id||(!(mate&&R.orders===a.id)&&rnd()<p)))){if((c.tm===G.me||a.tm===G.me)&&!a.pit&&R.tick>3)radio(`${last(dc)} passes ${last(da)} for P${i}.`,c.tm===G.me&&!mate?'good':a.tm===G.me&&!mate?'bad':'me');i--}else{c.t=a.t+rnd(.15,.4);break}}
  L.splice(i,0,c);for(let k=1;k<L.length;k++)if(L[k].t<L[k-1].t+.1)L[k].t=L[k-1].t+.1}
 if(crash&&!R.sc&&rl>3&&rnd()<.75){R.sc=12;radio('Safety car deployed.','w');const m=L.filter(c=>c.tm===G.me);if(m.length)askMe('sc'+lap,null,'Safety car! The field is slow, so a stop costs about half the usual time.',[['Box both cars','sc2'],...(m.length>1?m.map(c=>[`Box ${last(D(c.id))} only`,'sc'+c.id]):[]),['Stay out','no']])}
 if(R.sc){R.sc--;const b=L[0]?.t;L.forEach((c,i)=>c.t=Math.min(c.t,b+i*.7+(c.pit?5:0)+Math.max(0,(c.t-b-i*.7)*.55)));L.sort((a,b)=>a.t-b.t);if(!R.sc)radio('Safety car in this lap. Racing again.','w')}
 const b=L[0]?L[0].t:0;L.forEach((c,i)=>{c.g1=c.t-b;c.lap=lap;if(endLap)c.hist.push(i+1)});
 R.cars=[...L,...R.cars.filter(c=>c.out).sort((a,b)=>b.out-a.out)];
 // calls from the pit wall
 const my=L.filter(c=>c.tm===G.me);
 if(sec===1&&rl>3&&my.length){const soon=R.rain[lap+2]||0,slick=my.filter(c=>!'IW'.includes(c.ty)),wets=my.filter(c=>'IW'.includes(c.ty));
  if(soon>.3&&R.wet<.2&&slick.length&&!R.a_rs)askMe('rs',null,'Rain is about three laps away. We can prepare or gamble on staying out.',[['Box for inters next lap','inter'],['Wait and see','no']]);
  else if(R.wet>.42&&slick.length&&!R.a_rw)askMe('rw',null,`The track is wet and ${slick.map(c=>last(D(c.id))).join(' and ')} ${slick.length>1?'are':'is'} still on slicks.`,[[R.wet>.7?'Box for wets':'Box for inters',R.wet>.7?'wet':'inter'],['Stay out','no']]);
  else if(R.wet<.2&&wets.length&&!R.a_rd)askMe('rd',null,'A dry line has formed. Slicks should be faster now.',[['Box for slicks','slick'],['Not yet','no']]);
  for(const c of my)if(c.wear>88&&!c.req&&!R['a_w'+c.id+c.stops]&&!(c.auto&&c.plan[0]&&c.plan[0].lap-lap<3))askMe('w'+c.id+c.stops,c,`${D(c.id).name}: "These tyres are finished." They are ${Math.round(c.wear)}% worn.`,[['Box this lap','box'],['Stay out','no']]);
  if(my.length>1&&!R.sc){const[a,z]=my,i=L.indexOf(a);if(L[i+1]===z&&z.t-a.t<1.1&&!R.orders&&a.wear-z.wear>14&&!R.a_to)askMe('to',z,`${last(D(z.id))} has fresher tyres and is stuck behind ${last(D(a.id))}. Swap them?`,[['Let '+last(D(z.id))+' through','swap'],['Hold positions','hold'],['Let them race','no']])}}
 if(lap>=R.N&&endLap||!L.length){R.over=true;R.ask=null;for(const c of L)if(!G.rules.free&&!c.used.some(x=>'IW'.includes(x))&&new Set(c.used).size<2){c.t+=30;c.pen=30;if(c.tm===G.me)radio(`${last(D(c.id))} used only one tyre type: 30 second penalty.`,'bad')}
  L.sort((a,b)=>a.t-b.t);const b2=L[0]?.t;L.forEach(c=>c.g1=c.t-b2);R.cars=[...L,...R.cars.filter(c=>c.out)];if(L[0])radio(`${D(L[0].id).name} wins in ${t[0]}!`,L[0].tm===G.me?'good':'')}}
function boxFor(c,ty){c.req=ty;c.rep=true}
function reply(k){const q=R.ask,c=R.cars.find(x=>x.id===q.id),my=running().filter(x=>x.tm===G.me),rl=R.N-lapNo(),t=trk(),auto=c=>c.plan[0]?.ty&&R.wet<.24?(c.plan[0].ty):bestTyre(R.wet,rl,t,c),pop=c=>{boxFor(c,auto(c));if(R.wet<.24)c.plan.shift()};
 if(k==='fix'||k==='box')pop(c);else if(k==='nurse'){c.eng=0;c.style=0}else if(k==='sc2')my.forEach(pop);else if(k[0]==='s'&&k[1]==='c')pop(R.cars.find(x=>x.id===+k.slice(2)));
 else if(k==='inter'||k==='wet')my.filter(c=>!'IW'.includes(c.ty)).forEach(c=>boxFor(c,k==='wet'?'W':'I'));else if(k==='slick')my.filter(c=>'IW'.includes(c.ty)).forEach(c=>boxFor(c,bestTyre(0,rl,t,c)));
 else if(k==='swap'){const o=my.find(x=>x!==c),d=D(o.id);if(has(d,'diva')&&rnd()<.6){radio(`${last(d)} ignores the order!`,'bad');mood(D(c.id),-7)}else{R.orders=c.id;const x=o.t;o.t=c.t+.3;c.t=x;R.cars.splice(R.cars.indexOf(c),1);R.cars.splice(R.cars.indexOf(o),0,c);const b=R.cars[0].t;R.cars.forEach(q=>{if(!q.out)q.g1=q.t-b});mood(d,has(d,'team')?-1:-8);mood(D(c.id),5);radio(`${last(d)} moves aside.`,'me')}}
 else if(k==='hold'){const o=my.find(x=>x!==c);R.orders=o.id;mood(D(c.id),has(D(c.id),'team')?-1:-6);radio('Hold positions, please.','me')}
 R.ask=null}

/* ---- flag to books ---- */
function finishRace(){const t=trk(),me=T(),notes=[],exp=rank().indexOf(G.me)*2+1.5;let dsq=null;
 // scrutineering
 for(const c of running().filter(c=>c.tm===G.me)){const bad=PK.map(k=>fitted(c.s,k)).find(p=>p.risk&&rnd()<p.risk);if(bad&&!dsq){dsq=c;const fine=G.rules.strict?6:3;me.cash-=fine;bad.risk=0;bad.perf=+(bad.perf-7).toFixed(1);bad.top=bad.perf+2;notes.push(`Scrutineers found ${D(c.id).name}'s ${pname(bad)} illegal. Disqualified, fined ${mon(fine)}, and the part loses 7 performance.`);G.board.pat-=6}}
 if(dsq){dsq.out=R.N;dsq.why='Disqualified';R.cars=[...running(),...R.cars.filter(c=>c.out)]}
 const pts=G.rules.deep?[25,20,16,13,11,10,9,8,7,6,5,4,3,2,1]:PTS,x2=G.rules.dbl&&G.round===NR()-1?2:1;let prize=0,best=99,got=0;
 R.cars.forEach((c,i)=>{const d=D(c.id),tm=G.teams[c.tm],p=c.out?0:(pts[i]||0)*x2;c.p=p;d.pts+=p;tm.pts+=p;if(!i&&!c.out){d.wins++;tm.wins++}if(c.tm===G.me){got+=p;if(!c.out)best=Math.min(best,i+1);prize+=(c.out?.1:PZ[i])*K()}});
 const fl=[['Prize money',prize]];for(const s in G.spon){const o=G.spon[s];fl.push([o.n,o.b]);if(best<=o.t)fl.push([`${o.n} bonus for P${o.t} or better`,o.x])}
 [0,1].forEach(i=>{const d=seat(i);if(d&&has(d,'pay'))fl.push([`${last(d)}'s backers`,1.2*K()])});
 fl.push(['Driver salaries',-[0,1].reduce((a,i)=>a+(seat(i)?.sal||0),0)/NR()-juniors().length*.05*K()]);fl.push(['Staff salaries',-G.staff.filter(s=>s.job).reduce((a,s)=>a+s.sal,0)/NR()]);
 fl.push(['Travel and operations',-Math.max(1.8,me.rep*.052-.5)*K()]);fl.push(['Building upkeep',-Object.values(G.hq).reduce((a,b)=>a+b)*.07*K()]);
 const crash=R.cars.filter(c=>c.tm===G.me&&c.why==='Accident');if(crash.length)fl.push(['Crash repairs',-crash.length*1.3]);crash.forEach(c=>PK.slice(2).forEach(k=>{const p=fitted(c.s,k);p.cond=Math.max(0,p.cond-25)}));
 const net=fl.reduce((a,x)=>a+x[1],0);me.cash+=net;me.rep=cl(me.rep+cl((exp-Math.min(best,20))*.2,-1.2,2)*K(),15,99);
 // moods
 const my=R.cars.filter(c=>c.tm===G.me);my.forEach(c=>{const d=D(c.id),i=R.cars.indexOf(c)+1;let m=c.out?(c.why==='Mechanical'?-8:-4):cl((exp+1-i)*1.1,-6,8)+(i<4?6:0);const o=my.find(x=>x!==c);if(o&&!c.out&&R.cars.indexOf(o)<i-1)m-=has(d,'diva')?4:1.5;if(o&&has(D(o.id),'team'))m+=2;mood(d,m)});
 for(const s in G.spon)if(--G.spon[s].left<=0){mail(`The ${G.spon[s].n} deal has run its course.`);delete G.spon[s]}
 const w=D(R.cars[0].id);G.res[G.round]={w:w.name,b:best>30?'–':best};mail(`${w.name} wins in ${t[0]} for ${G.teams[w.team].name}.`);
 G.last={place:t[0],N:R.N,rows:R.cars.map((c,i)=>({id:c.id,n:D(c.id).name,tm:c.tm,g:c.out?c.why:i?'+'+c.g1.toFixed(1)+'s':'Winner',p:c.p,gr:c.grid,o:!!c.out,st:c.stops,h:c.tm===G.me?[c.grid,...c.hist]:null})),fl,net,notes,best:R.best};
 const up=afterRace();G.last.up=up.map(p=>`New ${pname(p)}: performance ${p.perf.toFixed(0)}, reliability ${p.rel}.`);
 const cp=cons().indexOf(G.me)+1,tg=G.board.t;G.board.pat=cl(G.board.pat+K()*(cl((tg-cp)*1.4,-6,2)+(cp<=tg?.5:-1.5)+(best<=3?1.5:0)),0,100);
 G.round++;G.st='result';R=null;W=null;
 if(me.cash<-20)G.st='broke';else if(G.board.pat<=0)G.st='sacked';save()}
