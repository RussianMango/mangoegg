/* Career: state, people, parts, money, politics, winter */
const $=s=>document.querySelector(s),rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a),ri=(a,b)=>Math.floor(rnd(a,b+1)),pick=a=>a[ri(0,a.length-1)],cl=(x,a,b)=>Math.max(a,Math.min(b,x)),gs=()=>(rnd()+rnd()+rnd()-1.5)*1.4;
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const mon=x=>(x<-.049?'−':'')+'$'+Math.abs(x).toFixed(1)+'M';
const lum=h=>{const n=[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*n[0]+.7152*n[1]+.0722*n[2]};
const on=h=>lum(h)>.2?'#111':'#fff';
const ord=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
const fmt=t=>`${t/60|0}:${(t%60).toFixed(3).padStart(6,'0')}`;
const KEY='gpboss2';
let G=null;          // the career
let W=null;          // the current weekend: practice, qualifying, strategy
let R=null;          // the live race

/* ---- look-ups ---- */
const T=()=>G.teams[G.me],D=i=>G.drv.find(d=>d.id===i),trk=()=>TRK[G.cal[G.round]],NR=()=>G.cal.length,K=()=>14/G.cal.length,td=t=>G.drv.filter(d=>d.team===t),has=(d,k)=>d.tr.includes(k);
const ov=d=>Math.round(d.pace*.5+d.race*.2+d.cons*.2+d.wet*.1);
const val=d=>+Math.max(.8,(Math.max(0,ov(d)-66)/28)**2.1*38*(d.age<24&&d.pot>88?1.25:1)).toFixed(1);
const last=d=>d.name.split(' ').slice(1).join(' ');
const seat=i=>G.seats[i]!=null?D(G.seats[i]):null,mySeat=id=>G.seats.indexOf(id);
const staff=r=>G.staff.find(s=>s.job===r),skill=r=>staff(r)?.skill||45;
const part=id=>G.parts.find(p=>p.id===id),fitted=(s,ty)=>G.parts.find(p=>p.fit===s&&p.ty===ty);
const weights=t=>({eng:t[4][1]*.62,gbx:t[4][1]*.38,fw:t[4][0]*.45,rw:t[4][0]*.55,sus:t[4][2]*.58,brk:t[4][2]*.42});
const FLAT={eng:.2,gbx:.14,fw:.16,rw:.18,sus:.18,brk:.14};
const condK=p=>p.cond<45?(45-p.cond)*.12:0;
function carPerf(tm,s,w=FLAT){const t=G.teams[tm];let x=t.form||0;for(const k of PK){const p=tm===G.me?fitted(s,k):null;x+=w[k]*(tm===G.me?(p?p.perf-condK(p):40):t.p[k]-(s?t.gap:0))}return x}
const teamRate=i=>(carPerf(i,0)+carPerf(i,1))/2-(G.teams[i].form||0);
const rank=()=>G.teams.map((t,i)=>i).sort((a,b)=>teamRate(b)-teamRate(a));
const cons=()=>G.teams.map((t,i)=>i).sort((a,b)=>G.teams[b].pts-G.teams[a].pts||G.teams[b].wins-G.teams[a].wins||G.teams[b].rep-G.teams[a].rep);
const dst=()=>G.drv.filter(d=>d.team>=0||d.pts).sort((a,b)=>b.pts-a.pts||b.wins-a.wins||ov(b)-ov(a));

/* ---- set-up ---- */
const hash=(a,b)=>{const x=Math.sin(a*127.1+b*311.7)*43758.5;return x-Math.floor(x)};
function dress(d,tr){d.fb=Math.round(cl(d.cons-8+hash(d.id,1)*22,40,97));d.tyre=Math.round(cl(d.cons-10+hash(d.id,2)*22,40,97));d.mk=Math.round(cl(ov(d)-32+hash(d.id,3)*45,15,97));d.mor=65;d.tr=tr;d.next=null;d.seen=[];if(has(d,'fan'))d.mk=Math.min(99,d.mk+18);return d}
function parseD(){return DRV.map((l,id)=>{const p=l.split('|');return dress({id,name:p[0],nat:p[1],age:+p[2],pace:+p[3],race:+p[4],cons:+p[5],wet:+p[6],pot:+p[7],team:p[8]===''?-1:+p[8],pts:0,wins:0,sal:0,until:0,jun:false},DT[id].split(' '))})}
function mkTeam(a,i=0){const[ae,po,ch,re]=a[6],j=k=>(hash(i+1,k)-.5)*5;return{name:a[0],base:a[1],c1:a[2],c2:a[3],rep:a[4],cash:a[5],p:{eng:po+j(1),gbx:po+j(2),fw:ae+j(3),rw:ae+j(4),sus:ch+j(5),brk:ch+j(6)},rel:re,gap:.6+hash(i,9)*1.6,form:0,pts:0,wins:0}}
const newId=()=>++G.nid;
const mkPart=(ty,perf,rel,fit,risk=0,nm='')=>({id:newId(),ty,perf:+perf.toFixed(1),top:+Math.min(99,perf+3).toFixed(1),rel:Math.round(rel),fit,risk,cond:100,nm});
function mkStaff(role,sk){let n;do n=pick(FN)+' '+pick(LN);while(G.staff.some(s=>s.name===n)||G.drv.some(d=>d.name===n));return{id:newId(),name:n,nat:pick(CN),role,skill:Math.round(sk),sal:+Math.max(.4,((sk-45)/50)**1.8*7).toFixed(1),job:null}}
let calPick=24;
function newGame(me,own){
 G={v:2,real:1,cal:calPick===14?CAL14:CAL24,nid:1000,year:1,round:0,me,teams:TEAMS.map(mkTeam),drv:parseD(),seats:[],parts:[],staff:[],des:[],hq:{},build:null,focus:50,ny:0,nyv:0,mail:[],spon:{},offers:[],board:null,rules:{},vote:null,ref:{},res:[],hist:[],last:null,lead:null,st:'',seen:{}};
 HQ.forEach(h=>G.hq[h[0]]=1);
 if(own){const p=[[70,63,64,66],[63,70,64,66],[65,65,65,70]][own.ph];G.teams.push(mkTeam([own.name,own.base,own.c1,own.c2,40,60,p],11));G.me=G.teams.length-1}
 const t=T();if(t.rep>60)for(const k of['design','factory','pit','mkt'])G.hq[k]=2;if(t.rep>80)G.hq.design=G.hq.tunnel=3;
 G.drv.forEach(d=>{if(d.team>=0){d.sal=val(d);d.until=1+d.id%3}});
 G.seats=td(G.me).map(d=>d.id);while(G.seats.length<2)G.seats.push(null);
 for(const k of PK)for(const s of[0,1])G.parts.push(mkPart(k,t.p[k]-(s?t.gap*.6:0),t.rel-2+rnd(-4,4),s));
 for(const r of['td','re','re','cc'])for(let i=0;i<4;i++)G.staff.push(mkStaff(r,rnd(48,93)));
 const base=44+t.rep*.42;for(const j of['td','re1','re2','cc']){const s=mkStaff(j.slice(0,2),base+rnd(-5,5));s.job=j;G.staff.push(s)}
 for(let i=0;i<3;i++)offer1(SLOT[i][0]);offer1('title');
 mail(own?`Welcome to the grid. ${t.name} has a slow car, no drivers and everything to prove. Start in People.`:`You are now in charge of ${t.name}. Agree a target with the board before the first race.`);
}
function mail(txt,ev){G.mail.unshift({id:newId(),t:txt,ev:ev||null,w:`Y${G.year} R${Math.min(G.round+1,NR())}`});G.mail=G.mail.filter((m,i)=>i<30||m.ev)}
function save(){try{localStorage.setItem(KEY,JSON.stringify(G))}catch(e){}}
function modern(g){if(g&&!g.cal)g.cal=CAL14;if(!g||g.real)return g;let s=JSON.stringify(g);OLD.forEach((o,i)=>s=s.split(o).join(TEAMS[i][0]));g=JSON.parse(s);g.teams.forEach((t,i)=>{if(i<10){const n=TEAMS[i];t.name=n[0];t.base=n[1];t.c1=n[2];t.c2=n[3]}});g.real=1;return g}
function load(){try{const g=JSON.parse(localStorage.getItem(KEY));return g&&g.v===2?modern(g):null}catch(e){return null}}

/* ---- board, sponsors ---- */
const boardOpts=()=>{const e=rank().indexOf(G.me)+1,n=G.teams.length;return[['Cautious',Math.min(n,e+2),5],['Realistic',e,10],['Bold',Math.max(1,e-2),17]]};
function setBoard(i){const o=boardOpts()[i];G.board={t:o[1],pat:62,nm:o[0]};T().cash+=o[2]}
const appeal=()=>{const m=[0,1].map(i=>seat(i)?.mk||30);return(T().rep*.5+(m[0]+m[1])*.25)*(1+(G.hq.mkt-1)*.07)};
function offer1(slot){const S=SLOT.find(s=>s[0]===slot),k=appeal()/62*S[2]*rnd(.88,1.15),e=rank().indexOf(G.me)*2+2,used=[...Object.values(G.spon),...G.offers].map(o=>o.n),n=pick(SPN.filter(x=>!used.includes(x)));if(!n)return;
 const st=pick(['safe','mix','bold']);const o=st==='safe'?[6*k,2.7*k*K(),.6*k*K(),Math.min(16,e+6)]:st==='mix'?[4*k,2*k*K(),2.3*k*K(),Math.min(12,e)]:[1.5*k,1.2*k*K(),5*k*K(),Math.max(1,e-5)];
 G.offers.push({n,slot,up:+o[0].toFixed(1),b:+o[1].toFixed(1),x:+o[2].toFixed(1),t:o[3],left:Math.round(ri(7,14)/K()),exp:3})}
function signSponsor(i){const o=G.offers[i];T().cash+=o.up;G.spon[o.slot]=o;G.offers=G.offers.filter(x=>x!==o&&x.slot!==o.slot)}

/* ---- parts ---- */
const ceil=()=>73+G.hq.design*4,slots=()=>G.hq.factory>=3?2:1;
function bestOf(ty){return G.parts.filter(p=>p.ty===ty).sort((a,b)=>b.perf-a.perf)[0]}
function designGain(b,ty){const base=bestOf(ty)?.perf||60,k=(.6+skill('td')/140)*(1+(G.hq.design-1)*.07)*(ty==='fw'||ty==='rw'?1+(G.hq.tunnel-1)*.09:1)*(1-G.ny/160)*cl((ceil()+4-base)/16,.12,1.15);return+Math.min(BRIEF[b][1]*k*.88,Math.max(.3,Math.min(98,ceil()+3)-base)).toFixed(1)}
const buildTime=(b,rush)=>Math.max(1,Math.round(BRIEF[b][3]/K())-(rush?1:0));
function startDesign(ty,b,rush){const B=BRIEF[b],c=B[4]*(rush?1.6:1);if(T().cash<c||G.des.length>=slots())return false;T().cash-=c;G.des.push({ty,b,left:buildTime(b,rush),g:designGain(b,ty)});return true}
function copyPart(id){const p=part(id);if(T().cash<2||G.des.length>=slots())return false;T().cash-=2;G.des.push({ty:p.ty,copy:id,left:1,g:0,src:{...p}});return true}
const pname=p=>`${p.nm||'Standard'} ${PT[p.ty].toLowerCase()}`;
function fit(id,s){const p=part(id),old=fitted(s,p.ty),from=p.fit;if(old)old.fit=from===0||from===1?from:null;p.fit=s;
 const o=seat(1-s),a=fitted(s,p.ty),b=fitted(1-s,p.ty);if(o&&b&&a&&a.perf-b.perf>2.5){const key=`${G.year}-${G.round}-${p.ty}`;if(!G.seen[key]){G.seen[key]=1;const d=has(o,'diva')?-9:has(o,'team')?-1:-4;mood(o,d);if(d<-2)mail(`${o.name} noticed that ${seat(s)?last(seat(s)):'the other car'} got the better ${PT[p.ty].toLowerCase()}.`)}}}
function autoFit(){const l=G.lead===1?1:0;for(const k of PK){const ps=G.parts.filter(p=>p.ty===k).sort((a,b)=>(b.perf-condK(b)*3-(100-b.rel)*.06)-(a.perf-condK(a)*3-(100-a.rel)*.06));G.parts.forEach(p=>{if(p.ty===k)p.fit=null});if(ps[0])ps[0].fit=l;if(ps[1])ps[1].fit=1-l}}

/* ---- people ---- */
function mood(d,x){if(!d)return;const s=mySeat(d.id),re=s>=0&&x<0?1-(skill('re'+(s+1))-50)/160:1;d.mor=cl(d.mor+x*(has(d,'hot')?1.7:1)*re,0,100)}
const moodW=m=>m>82?'Flying':m>62?'Happy':m>42?'Settled':m>24?'Unhappy':'Furious';
const canNext=d=>G.round>=Math.round(5/K())&&d.until===G.year&&!d.next&&d.team>=0;
const ask=(d,n)=>{const mine=T().rep+(seat(0)&&teamRate(G.me)>78?5:0),want=d.team>=0&&d.team!==G.me?G.teams[d.team].rep:cl((ov(d)-68)*3.4,10,90);return Math.max(has(d,'pay')?.5:.8,val(d)*(1+cl((want-mine)/70,-.15,.9))*(1+(n.y-2)*(d.age<25?.06:-.05))*(n.lead?.9:1)*(d.team===G.me?1.12-d.mor/420:1)*(has(d,'pay')?.55:1))};
const buyout=(d,n)=>d.team>=0&&d.team!==G.me&&!n.nx?+(d.sal*.8+3).toFixed(1):0;
const relF=d=>+(d.sal*.4*cl(d.until-G.year+(1-G.round/NR()),0,1.5)).toFixed(1);
const chance=r=>r>=1.08?1:r>=1?.93:r>=.9?.55:r>=.8?.15:0;
function seatDriver(d,n,sal){const until=n.nx?G.year+n.y:(d.team===G.me?Math.max(d.until,G.year)+n.y:G.year+n.y-1);
 if(n.nx){d.next={team:G.me,sal,until};mail(`${d.name} will join you next season.`);return}
 if(d.team!==G.me){const old=d.team;let s=G.seats.indexOf(null);if(s<0){s=n.s;const o=D(G.seats[s]);T().cash-=relF(o);o.team=-1;o.sal=0}T().cash-=buyout(d,n);d.team=G.me;d.jun=false;d.mor=75;G.seats[s]=d.id;mail(`${d.name} signs for ${T().name}.`);if(old>=0)fill(old)}
 d.sal=sal;d.until=until;if(n.lead){const s=mySeat(d.id);G.lead=s;const o=seat(1-s);if(o)mood(o,has(o,'diva')?-14:-6)}}
function release(d){const s=mySeat(d.id);T().cash-=relF(d);G.seats[s]=null;d.team=-1;d.sal=0;if(G.lead===s)G.lead=null}
function fill(t){while(td(t).length<2){const f=G.drv.filter(d=>d.team<0&&!d.jun&&!d.just&&!d.next).sort((a,b)=>ov(b)+b.pot*.3-ov(a)-a.pot*.3),d=f[Math.min(f.length-1,ri(0,G.teams[t].rep>65?0:2))];d.team=t;d.sal=val(d);d.until=G.year+ri(0,2);mail(`${G.teams[t].name} sign ${d.name}.`)}}
const juniors=()=>G.drv.filter(d=>d.jun);
function hire(id){const s=G.staff.find(x=>x.id===id),j=s.role==='re'?(skill('re1')<=skill('re2')?'re1':'re2'):s.role,o=staff(j),fee=+(s.sal*.5+.5).toFixed(1);if(T().cash<fee)return false;T().cash-=fee;if(o)o.job=null;s.job=j;return j}

/* ---- decisions that land in the inbox ---- */
const EVS={
 night:['The factory can work through the night to finish something early.',['Pay for the overtime ($1.5M)',()=>{T().cash-=1.5;if(G.des[0])G.des[0].left=Math.max(1,G.des[0].left-1);G.parts.forEach(p=>p.cond=Math.min(100,p.cond+12))}],['Send them home',()=>{G.board.pat=Math.min(100,G.board.pat+2)}]],
 film:['A documentary crew wants to follow your garage for a month.',['Let them in (+$3M)',()=>{T().cash+=3;[0,1].forEach(i=>mood(seat(i),has(seat(i)||{tr:[]},'fan')?6:-6))}],['Keep the doors shut',()=>[0,1].forEach(i=>mood(seat(i),4))]],
 press:['A reporter asks if your car is simply not good enough.',['Defend the factory',()=>{T().rep=Math.min(99,T().rep+1);[0,1].forEach(i=>mood(seat(i),-3))}],['Defend the drivers',()=>{[0,1].forEach(i=>mood(seat(i),7));G.board.pat=Math.max(5,G.board.pat-3)}],['No comment',()=>{}]],
 data:['A rival offers to buy some of your old test data.',['Sell it (+$4M)',()=>{T().cash+=4;const t=pick(G.teams.filter((t,i)=>i!==G.me));t.p[pick(PK)]+=4}],['Refuse',()=>{}]],
 row:['Your drivers stopped speaking after the last race. The garage has gone quiet.',['Sit them down together',()=>[0,1].forEach(i=>mood(seat(i),has(seat(i)||{tr:[]},'diva')?-4:6))],['Back car 1',()=>{mood(seat(0),10);mood(seat(1),-10)}],['Back car 2',()=>{mood(seat(1),10);mood(seat(0),-10)}]],
 poach:['Another team is circling your technical director.',['Give them a raise ($2.5M)',()=>{T().cash-=2.5;const s=staff('td');if(s){s.sal=+(s.sal*1.25).toFixed(1);s.skill=Math.min(97,s.skill+2)}}],['Call the bluff',()=>{const s=staff('td');if(s&&rnd()<.45){s.job=null;mail(`${s.name} has walked out. You have no technical director.`)}else mail('The technical director stays after all.')}]],
 rebuild:['A supplier has a stronger set of materials for your engine.',['Pay for them ($2M)',()=>{T().cash-=2;[0,1].forEach(s=>{const p=fitted(s,'eng');if(p){p.rel=Math.min(99,p.rel+9);p.cond=100}})}],['Not now',()=>{}]]};
function answer(mid,i){const m=G.mail.find(x=>x.id===mid);const o=EVS[m.ev].slice(1)[i];m.ev=null;m.t+=` You chose: ${o[0].toLowerCase()}.`;o[1]();return m}

/* ---- politics ---- */
function openVote(){const u=RULES.filter(r=>r[0]!=='reset'||G.year%2===0||rnd()<.4),r=pick(u);G.vote={k:r[0],on:!G.rules[r[0]],lob:0};mail(`The governing body has called a vote: ${(G.vote.on?'':'undo “')+r[1].toLowerCase()+(G.vote.on?'':'”')}. Have your say in League.`)}
function countVote(mine){const v=G.vote,r=RULES.find(x=>x[0]===v.k);let y=0,n=0;G.teams.forEach((t,i)=>{if(i===G.me)return;const lean=(t.rep<62?1:-1)*r[3]*.28*(v.on?1:-1);rnd()<.5+lean+mine*v.lob*.12?y++:n++});if(mine>0)y+=1;if(mine<0)n+=1;const ok=y>n;if(ok){if(v.on)G.rules[v.k+'_n']=1;else G.rules[v.k+'_x']=1}G.vote=null;mail(`Vote result: ${r[1]}. ${y} for, ${n} against. ${ok?'It takes effect next season.':'The proposal fails.'}`);return{ok,y,n}}

/* ---- after a race: the world moves on ---- */
function afterRace(){
 const me=T();const f=.5+G.hq.factory*.12;
 // workshop: repairs, then the performance or reliability focus
 G.parts.forEach(p=>{p.cond=Math.min(100,p.cond+14+G.hq.factory*6);if(p.fit!=null){p.perf=+Math.min(p.top,p.perf+rnd(.1,.5)*K()*f*(G.focus/50)*(1-G.ny/100)).toFixed(1);p.rel=Math.min(97,p.rel+rnd(.5,1.8)*K()*f*((100-G.focus)/50))}});
 G.nyv+=K()*G.ny/100*(.5+skill('td')/90)*(1+(G.hq.design-1)*.1);
 const up=[];G.des=G.des.filter(x=>{if(--x.left>0)return true;let p;if(x.copy)p=mkPart(x.ty,x.src.perf,x.src.rel,null,x.src.risk,x.src.nm),p.top=x.src.top;else{const B=BRIEF[x.b],g=x.g*rnd(.82,1.15);p=mkPart(x.ty,bestOf(x.ty).perf+g,B[2]+rnd(-4,6),null,G.rules.strict?B[5]*2:B[5],B[0])}G.parts.push(p);up.push(p);mail(`${pname(p)} is ready: performance ${p.perf.toFixed(0)}, reliability ${p.rel.toFixed(0)}. One copy, so decide who gets it.`);return false});
 // keep the store room tidy
 for(const k of PK){const s=G.parts.filter(p=>p.ty===k&&p.fit==null).sort((a,b)=>b.perf-a.perf).slice(4);G.parts=G.parts.filter(p=>!s.includes(p))}
 if(G.build&&--G.build.left<=0){G.hq[G.build.k]++;mail(`${HQ.find(h=>h[0]===G.build.k)[1]} reaches level ${G.hq[G.build.k]}.`);G.build=null}
 G.teams.forEach((t,i)=>{if(i===G.me)return;const r=(.6+t.rep/150)*K();for(const k of PK)t.p[k]=Math.min(97,t.p[k]+rnd(.4)*r);t.rel=Math.min(95,t.rel+rnd(.5)*K());if(rnd()<.14*K()){const k=pick(PK);t.p[k]=Math.min(97,t.p[k]+rnd(2,5));mail(`${t.name} arrive with a new ${PT[k].toLowerCase()}.`)}});
 G.drv.forEach(d=>{const k=K()*(d.team===G.me||d.jun?1+(G.hq.academy-1)*.3:1)*(d.jun?1.5:d.team<0?.4:1),gap=d.pot-ov(d);if(d.age<29&&gap>0)for(const a of['pace','race','cons','wet','fb'])d[a]=Math.min(99,d[a]+rnd(.012)*gap*k);if(d.age>34)d.pace-=rnd(.12)*K();d.mor=d.team!==G.me?65:d.mor+(58-d.mor)*.13});
 // silly season: rivals sign drivers for next year
 if(G.round>=Math.round(7/K())&&rnd()<.55*K()){const o=G.drv.filter(d=>d.team>=0&&d.team!==G.me&&d.until===G.year&&!d.next);const d=o.length&&pick(o);if(d){const w=G.teams.map((t,i)=>i).filter(i=>i!==G.me&&Math.abs(G.teams[i].rep-(ov(d)-68)*3.4)<26&&G.drv.filter(x=>x.next?.team===i||(x.team===i&&x.until>G.year)).length<2);const t=w.length?pick(w):d.team;d.next={team:t,sal:val(d),until:G.year+ri(1,3)};mail(t===d.team?`${d.name} extends with ${G.teams[t].name}.`:`${d.name} will leave ${G.teams[d.team].name} for ${G.teams[t].name} next year.`)}}
 G.offers=G.offers.filter(o=>--o.exp>0);for(const s of SLOT)if(!G.spon[s[0]]&&G.offers.filter(o=>o.slot===s[0]).length<3&&rnd()<.75)offer1(s[0]);
 G.staff=G.staff.filter(s=>s.job||rnd()>.1);while(G.staff.filter(s=>!s.job).length<13)G.staff.push(mkStaff(pick(['td','re','cc']),rnd(48,94)));
 G.ref={};if(G.round===Math.round(3/K())||G.round===Math.round(9/K()))openVote();
 if(rnd()<.5*Math.sqrt(K())&&!G.mail.some(m=>m.ev)){const k=pick(Object.keys(EVS));mail(EVS[k][0],k)}
 for(const i of[0,1]){const d=seat(i);if(d&&d.mor<14&&rnd()<.4){mail(`${d.name} has had enough and quits the team.`);G.seats[i]=null;d.team=-1;d.sal=0}}
 return up}

/* ---- winter ---- */
function winter(){
 const c=cons(),p=c.indexOf(G.me),me=T();me.cash+=CPZ[p]*(G.rules.share?(p<3?.85:p>=c.length/2?1.4:1):1);
 G.hist.push({y:G.year,d:dst()[0].name,t:G.teams[c[0]].name,p:p+1});
 for(const r of RULES){if(G.rules[r[0]+'_n'])G.rules[r[0]]=1;if(G.rules[r[0]+'_x'])delete G.rules[r[0]];delete G.rules[r[0]+'_n'];delete G.rules[r[0]+'_x']}
 const pull=G.rules.reset?.7:.3;delete G.rules.reset;
 if(G.nextCal)G.cal=G.nextCal===14?CAL14:CAL24;G.nextCal=0;G.year++;G.round=0;G.res=[];G.mail=[];G.vote=null;
 c.forEach((i,n)=>{const t=G.teams[i];if(i!==G.me){t.rep=cl(t.rep+(c.length/2-n)*.8,20,96);for(const k of PK)t.p[k]=t.p[k]-(t.p[k]-67)*pull+rnd(3)*t.rep/80}t.pts=t.wins=0;t.form=0});
 // your two best of each part become next year's baseline, plus the work done on the new car
 const keep=[];for(const k of PK)G.parts.filter(q=>q.ty===k).sort((a,b)=>b.perf-a.perf).slice(0,2).forEach((q,s)=>{const v=q.perf-(q.perf-67)*pull+G.nyv;q.perf=+v.toFixed(1);q.top=+Math.min(99,v+3).toFixed(1);q.risk=0;q.cond=100;q.fit=s;q.nm='Carry-over';keep.push(q)});
 G.parts=keep;G.nyv=0;G.des=[];
 const stay=[...G.seats];
 G.drv=G.drv.filter(d=>{d.age++;d.pts=d.wins=0;d.mor=Math.round((d.mor+65)/2);if(d.age>37&&rnd()<.5&&d.team!==G.me&&!d.next){mail(`${d.name} retires.`);return false}return true});
 G.seats=[null,null];
 G.drv.forEach(d=>{if(d.next){d.team=d.next.team;d.sal=d.next.sal;d.until=d.next.until;d.next=null}else if(d.team>=0&&d.until<G.year){if(d.team===G.me){mail(`${d.name}'s contract has ended. Sign them again or find a replacement.`);d.just=1}d.team=-1;d.sal=0}if(d.jun&&d.age>23)d.jun=false});
 const mine=td(G.me).sort((a,b)=>ov(b)-ov(a));mine.slice(2).forEach(d=>{d.team=-1;d.sal=0;mail(`${d.name} leaves because both seats are taken.`)});
 mine.slice(0,2).forEach(d=>{const s=stay.indexOf(d.id);if(s>=0&&G.seats[s]==null)G.seats[s]=d.id});mine.slice(0,2).forEach(d=>{if(!G.seats.includes(d.id))G.seats[G.seats.indexOf(null)]=d.id});G.lead=null;
 G.teams.forEach((t,i)=>{if(i===G.me)return;const x=td(i).sort((a,b)=>ov(b)-ov(a)).slice(2);x.forEach(d=>{d.team=-1;d.sal=0})});
 if(!G.teams.some(t=>t.name==='Cadillac')){G.teams.push(mkTeam(TEAMS[10],10));mail('Cadillac joins the grid.')}
 while(G.drv.length<G.teams.length*2+16){const b=ri(68,75),n=pick(FN)+' '+pick(LN);if(G.drv.some(d=>d.name===n))continue;G.drv.push(dress({id:newId(),name:n,nat:pick(CN),age:ri(17,20),pace:b,race:b+ri(-3,4),cons:b+ri(-6,3),wet:b+ri(-5,8),pot:ri(80,97),team:-1,pts:0,wins:0,sal:0,until:0,jun:false},[pick(Object.keys(TRAIT))]))}
 G.ref={};G.board=null;G.seen={};G.st='';for(const s of SLOT)if(!G.spon[s[0]])offer1(s[0]);mail('A new season. Agree a target with the board and check your seats.')}
