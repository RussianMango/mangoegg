/* Drawing: the car, the trackside scene, helmets, circuit outlines */
function car(c1,c2,n=7){return`<g>
<ellipse cx="320" cy="174" rx="300" ry="8" fill="#0005"/>
<path d="M28 44h72v12H28zM36 60h58v8H36z" fill="${c1}"/><path d="M24 38h14l10 78H34z" fill="${c2}"/><path d="M70 66l8 50h14L84 66z" fill="#2b2d33"/>
<path d="M92 160l20-20h390l32 14v8H92z" fill="#1d1e22"/>
<path d="M58 118C120 100 190 60 262 48l26-2 14 34h84c62 4 130 26 206 62l10 8-10 6-92-4H150c-40 0-70-12-92-34z" fill="${c1}"/>
<path d="M58 118c22 22 52 34 92 34h350l92 4 10-6c-60-12-150-22-232-22H200c-60 0-110-4-142-10z" fill="#0003"/>
<path d="M232 128c8-22 28-30 60-30h96c-14 18-24 30-60 30z" fill="#15161a"/><path d="M150 152c30-14 60-20 90-22h110c-24 14-46 22-80 22z" fill="${c2}"/>
<path d="M262 48l26-2 6 14-28 4z" fill="#15161a"/><path d="M80 114C140 96 200 66 258 56l4 8C206 76 150 104 110 120z" fill="${c2}"/>
<path d="M318 82c0-22 12-32 28-32s26 12 26 32z" fill="${c2}"/><path d="M346 60h25l2 12h-25z" fill="#111"/>
<path d="M300 58c30-16 70-14 104 24" fill="none" stroke="#2b2d33" stroke-width="7" stroke-linecap="round"/>
<text x="424" y="116" font-family="Saira Condensed,Arial Narrow,sans-serif" font-weight="800" font-size="34" fill="${on(c1)}" transform="rotate(6 424 116)">${n}</text>
<path d="M548 160h84v8h-84zM560 150h66v7h-66z" fill="${c2}"/><path d="M618 134h14v36h-14z" fill="${c1}"/>
${[128,508].map(x=>`<circle cx="${x}" cy="132" r="42" fill="#17181b"/><circle cx="${x}" cy="132" r="33" fill="none" stroke="#f2b705" stroke-width="3"/><circle cx="${x}" cy="132" r="23" fill="#3a3d45"/><path d="M${x-23} 132a23 23 0 0 1 46 0z" fill="#565a64"/><circle cx="${x}" cy="132" r="6" fill="${c2}"/>`).join('')}</g>`}
function scene(t,h=300){const l=lum(t.c2)>.35,k=l?'#000':'#fff';return`<svg class="scene" style="background:${t.c2}" viewBox="0 0 800 ${h}" role="img" aria-label="Racing car in ${esc(t.name)} colours">
<circle cx="640" cy="${h-190}" r="82" fill="${k}" opacity=".08"/>
<path d="M0 ${h-120}C120 ${h-190} 200 ${h-150} 300 ${h-175}S520 ${h-215} 800 ${h-140}V${h}H0z" fill="${k}" opacity=".1"/>
<g fill="${k}" opacity=".2"><path d="M20 ${h-150}l230-26v10L40 ${h-140}zM30 ${h-138}h8v60h-8zM236 ${h-164}h8v90h-8zM40 ${h-84}l200-50v60H40z"/><path d="M700 ${h-190}h10v110h-10zM680 ${h-206}h50v30h-50z"/></g>
<g fill="${t.c1}" opacity=".75">${Array.from({length:44},(_,i)=>{const x=50+i%15*13,r=i/15|0;return`<circle cx="${x}" cy="${h-88-x*.2+r*14+8}" r="3.4"/>`}).join('')}</g>
<path d="M0 ${h-74}h800v74H0z" fill="#3a3c43"/>${Array.from({length:21},(_,i)=>`<path d="M${i*40-10} ${h-74}h20l-6 11h-20z" fill="#fff"/><path d="M${i*40+10} ${h-74}h20l-6 11h-20z" fill="#d42a35"/>`).join('')}<path d="M0 ${h-14}h800" stroke="#fff" stroke-width="3" opacity=".6"/>
<g transform="translate(90 ${h-212}) scale(1)">${car(t.c1,t.c2)}</g></svg>`}
function helm(d){const h=(d.id*67)%360,g=(h+150)%360;return`<svg viewBox="0 0 52 46" aria-hidden="true"><path d="M5 40C2 16 14 4 28 4s21 12 21 24l-3 12z" fill="hsl(${h} 65% 48%)"/><path d="${['M12 11C20 4 34 2 42 12L8 24z','M22 4h10L22 40H12z','M6 22c12-6 14-14 12-16h10c2 8-6 20-22 24z'][d.id%3]}" fill="hsl(${g} 75% 62%)"/><path d="M25 18h23l1 11H27c-4-2-4-8-2-11z" fill="#17181b"/><path d="M29 20h14l-3 3H28z" fill="#8fb4d6"/></svg>`}
function pathOf(s){const p=s.split(' ').map(q=>q.split(',').map(Number)),n=p.length,q=i=>p[(i+n)%n];let o=`M${p[0]}`;for(let i=0;i<n;i++){const a=q(i-1),b=q(i),c=q(i+1),d=q(i+2),k=5.2;o+=`C${b[0]+(c[0]-a[0])/k},${b[1]+(c[1]-a[1])/k} ${c[0]-(d[0]-b[0])/k},${c[1]-(d[1]-b[1])/k} ${c}`}return o+'z'}
