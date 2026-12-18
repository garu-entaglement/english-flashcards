const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const pool=Array.from({length:30},(_,id)=>({file:'book',id}));
for(const format of ['choice','written','recall']){
 let result;
 const ctx={format,candidates:()=>pool,keyFor:(q,id)=>q.file+'|'+id,planned:(list,n,p,a)=>{assert.ok(p&&a);return list.slice(0,n)},bestSense:()=>1,memory:()=>({}),startTest:(set,type)=>{assert.equal(type,'daily');result=set},round:pool.slice(0,10),row:{append:b=>b()},action:(label,fn)=>fn};
 vm.runInNewContext(html.slice(html.indexOf('function startPriority('),html.indexOf('function refreshHome('))+
 html.split('\n').find(x=>x.includes('次の10問へ')),ctx);
 assert.deepEqual(Array.from(result,x=>x.id),pool.slice(10,20).map(x=>x.id));
 assert.ok(result.every(q=>q.focus===(format==='recall'?undefined:1)));
}
