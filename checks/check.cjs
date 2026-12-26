// node checks/check.cjs [n]: every generated tree must be one fully reachable surface with clean traffic
const fs=require('fs');const E=new Function(fs.readFileSync(__dirname+'/../public/core.js','utf8')+';return Escher')();
const n=+process.argv[2]||60;let ok=0,ms=0,worst=0,bad=[],hits=0,jumps=0,waits=0,touch=0;
for(let s=1;s<=n;s++){const t0=performance.now();const t=E.genTree(s,5);const d=performance.now()-t0;ms+=d;worst=Math.max(worst,d);
 const w=E.worldFromGraph(5,t.nodes,t.edges),v=E.resolve(w),k=E.buildWalk(w);
 if(t.score===1&&k.compSize.length===1&&!v.unresolved)ok++;else bad.push([s,t.score,k.compSize.length,v.unresolved]);
 const r=E.rng(s),b=E.spawnBoxes(w,k,17,r);
 for(let i=0;i<300;i++){E.planTick(w,k,b,r);for(const x of b){if(x.plan.kind==='jump')jumps++;if(x.plan.kind==='wait')waits++}for(let i=0;i<b.length;i++)for(let j=i+1;j<b.length;j++){const ch=E.chart(w,b[i].s),x=ch.idx.get(b[j].s);if(x===undefined)continue;const o=[ch.ox[x],ch.oy[x],ch.oz[x]];if(Math.hypot(...o)>6)continue;const hop=b[i].plan.kind==='jump'||b[j].plan.kind==='jump';for(const t of hop?[.35,.42,.5,.6,.65]:[.1,.25,.5,.7,.95])if(!E.gap(E.boxPose(b[i],t),E.boxPose(b[j],t),o)){touch++;break}}E.finishTick(w,b);if(new Set(b.map(x=>x.node)).size!==b.length)hits++}
 if(s===1)console.log('nodes',t.nodes.length,'beams',t.edges.length,'cells',w.n,'faces',k.nodes.length)}
console.log({n,ok,avgMs:ms/n|0,worst:worst|0,bad:bad.slice(0,8),hits,jumps,waits,touch})
