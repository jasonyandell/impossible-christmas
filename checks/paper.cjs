// the paper must be continuous: each parcel corner ends a roll exactly where it starts the next
const fs=require('fs');const E=new Function(fs.readFileSync(__dirname+'/../public/core.js','utf8')+';return Escher')();
const src=fs.readFileSync(__dirname+'/../public/card.js','utf8');const turn=new Function('E','const CORNER=E.CORNERS;'+src.slice(src.indexOf('  function turn(b)'),src.indexOf('  const roll ='))+';return turn')(E);
const t=E.genTree(3,5),w=E.worldFromGraph(5,t.nodes,t.edges),k=E.buildWalk(w),r=E.rng(1),b=E.spawnBoxes(w,k,17,r);b.forEach(x=>x.skin=[0,1,2,3,4,5,6,7]);
const at=x=>{const p=E.boxPose(x,x._t);return x.skin.map(c=>{const v=p.verts[c];return[w.a[p.s]+v[0]-v[2],w.b[p.s]+v[1]-v[2]]})};let worst=0,n=0;E.planTick(w,k,b,r);
for(let i=0;i<500;i++){b.forEach(x=>x._t=1);const A=b.map(at);b.forEach(turn);E.finishTick(w,b);E.planTick(w,k,b,r);b.forEach(x=>x._t=0);const B=b.map(at);A.forEach((q,m)=>q.forEach((v,c)=>{n++;worst=Math.max(worst,Math.hypot(v[0]-B[m][c][0],v[1]-B[m][c][1]))}))}
console.log({corners:n,worstJump:+worst.toFixed(6)})
