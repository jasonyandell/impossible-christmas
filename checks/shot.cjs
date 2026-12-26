// node checks/shot.cjs out.png WxH dpr seconds [query] [follow index] [follow seconds]
const pw=require(process.env.PW||'playwright');
const [,,o,size,dpr,secs,q='',f,fs]=process.argv,[w,h]=size.split('x').map(Number);
(async()=>{const b=await pw.chromium.launch({channel:'chrome'}).catch(()=>pw.chromium.launch());
const p=await b.newPage({viewport:{width:w,height:h},deviceScaleFactor:+dpr});p.on('pageerror',e=>console.log('ERR',e.message,e.stack.split('\n')[1]));p.on('console',m=>m.type()==='error'&&console.log('LOG',m.text()));
await p.goto('http://localhost:4642/'+q,{timeout:8000,waitUntil:"domcontentloaded"});await p.waitForFunction(()=>window.__card&&__card.V);await p.waitForTimeout(300);
await p.evaluate(([s,f,fs])=>{window.__hold=1;for(const a of document.getAnimations())a.finish();__card.run(s);if(f!==undefined){__card.follow(__card.T.boxes[f]);__card.run(+fs)}},[+secs,f,fs]);
await p.waitForTimeout(f!==undefined?900:150);await p.screenshot({path:o});await b.close()})()
