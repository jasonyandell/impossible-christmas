// node checks/surprises.cjs outdir: tap every big present for real, play the word game, ride the train home (Chrome and WebKit)
const pw=require(process.env.PW||'playwright'),out=process.argv[2];let bad=0;const ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)bad++};
async function go(name,b){const c=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:4642/',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__card&&__card.V);
await p.evaluate(()=>{window.__hold=1;document.getAnimations().forEach(a=>{try{a.finish()}catch{}});__card.run(9)});
// the spots, as in surprises.js
const at=i=>p.evaluate(i=>{const {u,tx,base}=__card.V,g=[[-12.2,-1.5,3.1,.95],[12.6,-1.7,3,1.2],[-8.2,.9,2.7,.75],[8.4,1,3,.8],[-15.4,.7,2.1,.95]][i];return [tx+g[0]*u,base+g[1]*u-g[2]*u*(.5+g[3]/2)]},i);
const kinds=['inside','train','word','over','bigger'];
for(const i of [0,1,3,4]){const n0=await p.evaluate(()=>__card.T.boxes.length);await p.touchscreen.tap(...await at(i));const busy=await p.evaluate(()=>__card.Fun.busy);ok(busy===kinds[i],`${name} tap ${i} opens ${busy}`);
let t=0;while(await p.evaluate(()=>__card.Fun.busy)&&t<40){await p.evaluate(()=>__card.run(1,1/40));t++}
const r=await p.evaluate(()=>({busy:__card.Fun.busy,away:__card.T.boxes.filter(b=>b.away).length,n:__card.T.boxes.length,cam:!!__card.cam.who}));ok(!r.busy&&!r.away&&r.n===n0&&!r.cam,`${name} ${kinds[i]} over in ${t}s ${JSON.stringify(r)}`);await p.evaluate(()=>__card.run(4));}
await p.touchscreen.tap(...await at(2));await p.waitForTimeout(900);ok(await p.isVisible('#word'),name+' word opens');await p.screenshot({path:`${out}/word-${name}-a.png`});
for(const k of 'ZQXJK')await p.tap(`#keys [data-k="${k}"]`);await p.tap('#go');await p.waitForTimeout(2300);
ok((await p.textContent('#tiles')).replace(/\s/g,'')==='MERRY',name+' ZQXJK was MERRY');await p.screenshot({path:`${out}/word-${name}-b.png`});
await p.tap('#copy');await p.waitForTimeout(200);ok(/Copied|1\/6/.test(await p.textContent('#copy')+await p.textContent('#note')),name+' copy');
await p.tap('#more');await p.keyboard.type('abcde');await p.keyboard.press('Backspace');await p.keyboard.type('f');await p.keyboard.press('Enter');await p.waitForTimeout(2300);ok((await p.textContent('#tiles')).replace(/\s/g,'')==='SANTA',name+' second word by keyboard');
await p.tap('#shut');ok(!await p.isVisible('#word'),name+' closes');ok(/All five/.test(await p.textContent('#line')),name+' '+await p.textContent('#line'));
await p.evaluate(()=>__card.run(5));await p.tap('#again');await p.evaluate(()=>__card.run(9));await p.touchscreen.tap(...await at(4));ok(await p.evaluate(()=>__card.Fun.busy)==='bigger',name+' new tree still opens');
ok(!errs.length,name+' errors '+errs);await b.close()}
(async()=>{await Promise.all([pw.chromium.launch({channel:'chrome'}).then(b=>go('chrome',b)),require(process.env.WK||'playwright').webkit.launch().then(b=>go('webkit',b))]);process.exit(bad?1:0)})()
