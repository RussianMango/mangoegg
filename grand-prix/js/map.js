/* The live circuit map: exact outline, kerbs, run-off, stands, water, landmarks, night races and a follow camera */
const NP=800,GEO={};
function geo(id){if(GEO[id])return GEO[id];const P=TRK[id][8].split(' ').map(p=>p.split(',').map(Number)),n=P.length,d=[0];for(let i=0;i<n;i++)d.push(d[i]+Math.hypot(P[(i+1)%n][0]-P[i][0],P[(i+1)%n][1]-P[i][1]));
 const L=d[n],S=[];let j=0;for(let i=0;i<NP;i++){const s=i/NP*L;while(d[j+1]<s)j++;const f=(s-d[j])/(d[j+1]-d[j]||1),a=P[j],b=P[(j+1)%n];S.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f])}
 return GEO[id]={S,L,near:(x,y)=>{let m=1e9;for(let i=0;i<NP;i+=3)m=Math.min(m,Math.hypot(S[i][0]-x,S[i][1]-y));return m}}}
const at=(S,i)=>S[((Math.round(i)%NP)+NP)%NP];
// a point beside the track: side 1 is the driver's left, -1 the right
function off(S,i,o){const a=at(S,i-3),b=at(S,i+3),p=at(S,i),l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[p[0]+(b[1]-a[1])/l*o,p[1]-(b[0]-a[0])/l*o]}
const f1=p=>p[0].toFixed(1)+' '+p[1].toFixed(1);
const strip=(S,a,b,o,st=2)=>{let s='M';for(let i=a;i<=b;i+=st)s+=(i>a?'L':'')+f1(off(S,i,o));return s};
const PAL={park:['#86b56e','#5f9a55','#a7cf8b'],forest:['#6d9f64','#3f7048','#87b877'],desert:['#dfc08a','#c8a468','#ead3a5'],city:['#c4c6ca','#9b9fa7','#b3cf9f']},NIGHT={park:['#2f4a3a','#25402f','#3b5a45'],forest:['#26402f','#1d3426','#34523c'],desert:['#4b4135','#3a3128','#5b4e3d'],city:['#32353f','#22252d','#3a4a44']};
const trackPath=t=>'M'+t[8].replace(/,/g,' ').split(' ').reduce((s,v,i)=>s+(i%2?' ':i?'L':'')+v,'')+'z';
const palOf=x=>(x.night?NIGHT:PAL)[x.env];
function ground(id){const t=TRK[id],x=t[9],{S,near}=geo(id),c=palOf(x),out=x.cw?1:-1;let s=`<rect x="-200" y="-200" width="800" height="700" fill="${c[0]}"/>`;
 // soft patches of ground
 for(let n=0;n<14;n++){const a=hash(n,id+7)*400,b=hash(n,id+17)*255;s+=`<ellipse cx="${a.toFixed(0)}" cy="${b.toFixed(0)}" rx="${(22+hash(n,id+27)*34).toFixed(0)}" ry="${(12+hash(n,id+37)*16).toFixed(0)}" fill="${c[2]}" opacity=".35"/>`}
 const seaP=(x.sea||'').split('|').filter(Boolean).map(p=>p.split(' ').map(q=>q.split(',').map(Number))),inSea=(X,Y)=>seaP.some(P=>{let r=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>Y)!==(P[j][1]>Y)&&X<(P[j][0]-P[i][0])*(Y-P[i][1])/(P[j][1]-P[i][1])+P[i][0])r=!r;return r});
 const wet=x.night?'#1d3a5a':'#5aa7cf',shore=x.night?'#6a604c':'#e6d9b2',far=P=>P.map(q=>[q[0]<=0?-200:q[0]>=400?600:q[0],q[1]<=0?-200:q[1]>=255?455:q[1]]);
 seaP.forEach(P=>{const p='M'+far(P).map(f1).join('L')+'z';s+=`<path d="${p}" fill="${wet}" stroke="${shore}" stroke-width="2.5" stroke-linejoin="round"/>`});
 for(let n=0;n<26&&seaP.length;n++){const a=hash(n,id+3)*400,b=hash(n,id+13)*255;if(inSea(a,b)&&inSea(a+9,b)&&near(a,b)>13)s+=n%4?`<path d="M${a.toFixed(0)} ${b.toFixed(0)}q2-1.6 4 0t4 0" fill="none" stroke="#fff" stroke-width=".7" opacity=".5"/>`:`<path d="M${a.toFixed(0)} ${b.toFixed(0)}h7l-1.6 2.2h-4z" fill="#fff"/><path d="M${(a+3).toFixed(0)} ${(b-.4).toFixed(1)}v-4l3 4z" fill="#f4e9d0"/>`}
 // run-off outside the sharper corners
 x.cor.forEach(([i,g])=>{if(Math.abs(g)<50||x.st)return;const o=g>0?-1:1,w=Math.min(26,10+Math.abs(g)/9),q=[];for(let k=-w;k<=w;k+=3)q.push(off(S,i+k+4,o*(3+5*Math.cos(k/w*1.57))));for(let k=w;k>=-w;k-=3)q.push(off(S,i+k+4,0));s+=`<path d="M${q.map(f1).join('L')}z" fill="${x.env==='desert'||x.night?(x.night?'#5d6472':'#8f949e'):'#e0cd9c'}"/>`});
 // trees, blocks or scrub
 for(let n=0;n<230;n++){const a=hash(n,id+50)*440-20,b=hash(n,id+90)*290-17,r=1.8+hash(n,id+130)*2.6,m=near(a,b);if(m<r+7.5||inSea(a,b)||inSea(a+r,b+r))continue;if(x.mark&&Math.hypot(a-x.mark[1],b-x.mark[2])<21)continue;
  if(x.env==='city'&&n%4){const w=r*2.3,h=r*1.9;s+=`<path d="M${(a-w/2+1).toFixed(1)} ${(b-h/2+1.4).toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h-${w.toFixed(1)}z" fill="#0003"/><path d="M${(a-w/2).toFixed(1)} ${(b-h/2).toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h-${w.toFixed(1)}z" fill="${n%3?c[1]:x.night?'#474b58':'#e8e6e1'}"/>`;if(x.night&&n%3)s+=`<path d="M${(a-w/4).toFixed(1)} ${b.toFixed(1)}h1.2m1 0h1.2" stroke="#ffd98a" stroke-width=".9"/>`}
  else if(x.env==='desert'&&n%3)s+=`<ellipse cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" rx="${(r*1.9).toFixed(1)}" ry="${(r*.7).toFixed(1)}" fill="${c[1]}"/>`;
  else s+=`<circle cx="${(a+.9).toFixed(1)}" cy="${(b+1.2).toFixed(1)}" r="${r.toFixed(1)}" fill="#0002"/><circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="${r.toFixed(1)}" fill="${x.env==='city'||x.env==='desert'?(x.night?'#2f5741':'#6d9d63'):c[1]}"/>`}
 // grandstands: the main straight, then the biggest stops
 const stand=(i,o,n=7)=>{let g='';for(let k=-n;k<n;k+=3.5){const p=off(S,i+k,o*8.6),a=at(S,i+k-3),b=at(S,i+k+3),r=Math.atan2(b[1]-a[1],b[0]-a[0])*57.3;if(near(p[0],p[1])<6.6||inSea(p[0],p[1]))continue;g+=`<g transform="translate(${f1(p)}) rotate(${r.toFixed(0)})"><path d="M-2.4-2.2h4.6v4.4h-4.6z" fill="#e9eaed"/><path d="M-2.4-1.3h4.6M-2.4.1h4.6M-2.4 1.5h4.6" stroke="${['#c8303c','#2f59b8','#d79a1f'][Math.abs(Math.round(k))%3]}" stroke-width=".8" stroke-dasharray=".9 .5"/></g>`}return g};
 s+=stand(-16,out,16)+stand(14,out,12);[...x.cor].sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).slice(0,5).forEach(([i,g])=>s+=stand(i+12,g>0?-1:1,6));
 // landmarks
 if(x.mark){const[k,X,Y]=x.mark;s+=`<g transform="translate(${X} ${Y})">`+(k==='stadium'?`<ellipse rx="19" ry="14" fill="#eef0f3"/><ellipse rx="15" ry="10.5" fill="#8b93a3"/><ellipse rx="10" ry="6" fill="#4f9a55"/>`:k==='sphere'?`<circle r="11" fill="#7b3fe0"/><path d="M-11 0a11 11 0 0 1 22 0z" fill="#ff6fae"/><circle cx="-3" cy="-4" r="4" fill="#ffd36a"/><circle r="11" fill="none" stroke="#fff" stroke-width=".8"/>`:k==='wheel'?`<path d="M-7 13L0 0l7 13" fill="none" stroke="#fff" stroke-width="1.6"/><circle r="11" fill="none" stroke="#d8343f" stroke-width="1.8"/><path d="M-11 0h22M0-11v22M-8-8l16 16M8-8L-8 8" stroke="#fff" stroke-width=".9"/>`:`<path d="M-3 9L-1-13h2L3 9z" fill="#d8343f"/><circle cy="-14" r="3.6" fill="#f3f4f6"/>`)+'</g>'}
 return s}
function tarmac(id){const t=TRK[id],x=t[9],{S}=geo(id),p=trackPath(t),inn=x.cw?-1:1;let s='';
 if(x.night)s+=`<path d="${p}" fill="none" stroke="#fff3cf" stroke-width="17" opacity=".13" stroke-linejoin="round"/>`;
 s+=`<path d="${strip(S,-34,34,inn*6.4)}" fill="none" stroke="#7c8089" stroke-width="2.6"/><path d="${strip(S,-20,18,inn*9.6)}" fill="none" stroke="${x.night?'#d5d9e2':'#f2f3f5'}" stroke-width="3.4"/>`;
 s+=`<path d="${p}" fill="none" stroke="#f5f5f5" stroke-width="7.6" stroke-linejoin="round"/>`;
 let k='';x.cor.forEach(([i,g])=>{const w=Math.min(20,7+Math.abs(g)/9),o=g>0?1:-1;k+=strip(S,i-w,i+w,o*3.6)+strip(S,i+w*.7,i+w*1.8,-o*3.6)});
 s+=`<path d="${k}" fill="none" stroke="#fff" stroke-width="1.7"/><path d="${k}" fill="none" stroke="#d2313c" stroke-width="1.7" stroke-dasharray="1.8 1.8"/>`;
 s+=`<path d="${p}" fill="none" stroke="${x.night?'#5a5e69':'#4a4d55'}" stroke-width="6.4" stroke-linejoin="round"/><path id="wl" d="${p}" fill="none" stroke="#86b8dc" stroke-width="5" stroke-linejoin="round" opacity="0"/>`;
 for(let g=0;g<12;g++){const q=off(S,-3-g*1.5,g%2?1.5:-1.5);s+=`<circle cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r=".45" fill="#fff" opacity=".8"/>`}
 const a=off(S,0,3.2),b=off(S,0,-3.2);return s+`<path d="M${f1(a)}L${f1(b)}" stroke="#fff" stroke-width="2.2"/><path d="M${f1(a)}L${f1(b)}" stroke="#111" stroke-width="2.2" stroke-dasharray="1.07 1.07"/>`}
// pick the clearest spot for the compass, then for each corner name
const NPOS={};function npos(id){if(NPOS[id])return NPOS[id];const{near}=geo(id);return NPOS[id]=[[16,16],[384,239],[384,16],[16,239]].map(p=>[...p,Math.min(30,near(...p))]).sort((a,b)=>b[2]-a[2])[0]}
function labels(id){const x=TRK[id][9],{S,near}=geo(id),n0=npos(id),done=[[n0[0]-11,n0[1]+10,22,20]];return x.lab.map(([n,i])=>{const w=n.length*6.3,d=at(S,i);let best=null;for(let a=0;a<12;a++)for(const m of[9,14,20,27]){const dx=Math.cos(a*Math.PI/6),dy=Math.sin(a*Math.PI/6),X=d[0]+dx*(m+w*.5*Math.abs(dx)),Y=d[1]+dy*(m+2),x0=X-w/2,y=Y+4;let c=m*.35;if(x0<4||x0+w>396||y<12||y>250)c+=500;for(let k=0;k<=6;k++)if(near(x0+w*k/6,Y)<9)c+=8;for(const r of done)if(x0<r[0]+r[2]+3&&x0+w+3>r[0]&&y-10<r[1]+2&&y+2>r[1]-r[3])c+=200;x.lab.forEach(([,j])=>{if(j!==i&&Math.hypot(at(S,j)[0]-X,at(S,j)[1]-Y)<Math.hypot(d[0]-X,d[1]-Y))c+=14});if(!best||c<best.c)best={c,x0,y}}
  done.push([best.x0,best.y,w,11]);return`<g><circle cx="${d[0].toFixed(1)}" cy="${d[1].toFixed(1)}" r="1.6" fill="#ffd84a"/><text x="${(best.x0+w/2).toFixed(1)}" y="${best.y.toFixed(1)}" text-anchor="middle">${esc(n)}</text></g>`}).join('')}
const north=id=>{const p=npos(id);return`<g transform="translate(${p[0]} ${p[1]}) rotate(${-TRK[id][9].rot})"><circle r="10" fill="#fff" opacity=".85"/><path d="M0-8l4 10-4-2.4L-4 2z" fill="#c8303c"/><text y="8.4" text-anchor="middle" style="font:700 6.5px Saira,sans-serif;fill:#111;stroke:none">N</text></g>`};
const bigMap=(id,lab=1)=>`<svg viewBox="0 0 400 255" class="cmap" role="img" aria-label="Map of ${esc(TRK[id][1])}">${ground(id)}${tarmac(id)}${lab?`<g class="lbl">${labels(id)}</g>`:''}${north(id)}</svg>`;
// lap fraction in time to a point on the track, so cars bunch in slow corners and stretch on straights
function posAt(id,p){const b=TRK[id][9].tab,x=p*80,i=Math.min(79,Math.floor(x));return(b[i]+(b[i+1]-b[i])*(x-i))/1000*NP}
