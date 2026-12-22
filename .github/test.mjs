const wait=ms=>new Promise(r=>setTimeout(r,ms));let t;
for(let i=0;i<40&&!t;i++){await wait(1000);try{t=(await(await fetch('http://127.0.0.1:9333/json')).json()).find(x=>x.url.includes('47616'))}catch(e){if(i==39)console.log("ERR",e.message,e.cause?.code)}}
if(!t){console.log('FAIL no game window');process.exit(1)}
console.log('window opened',t.url,t.title);
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let n=0;const w={};
ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id)w[d.id](d.result);else if(d.method=='Runtime.exceptionThrown')console.log('ERR',d.params.exceptionDetails.exception?.description)};
const send=(method,params={})=>new Promise(r=>{w[++n]=r;ws.send(JSON.stringify({id:n,method,params}))});
const ev=async e=>(await send('Runtime.evaluate',{expression:e,returnByValue:true})).result?.value;
await send('Runtime.enable');let ok=false;
for(let i=0;i<120&&!ok;i++){ok=await ev("!!document.getElementById('start')&&!document.getElementById('start').disabled&&!document.getElementById('intro')");await wait(1000)}
console.log('loaded:',ok,'| size',await ev('innerWidth+"x"+innerHeight'),'| err:',await ev("document.getElementById('err').textContent"));
await ev("document.getElementById('start').click()");await wait(12000);
const play=await ev("document.getElementById('overlay').classList.contains('hidden')||getComputedStyle(document.getElementById('overlay')).display=='none'");
console.log('playing:',play,'| hud:',await ev("document.getElementById('where').textContent"),'| saves:',await ev('localStorage.length'));
process.exit(ok&&play?0:1);
