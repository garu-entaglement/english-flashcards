// Tests actual import event handler and round persistence with injected storage faults.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const part=(a,b)=>{const i=html.indexOf(a),j=html.indexOf(b,i);assert.ok(i>=0&&j>i,a);return html.slice(i,j)};
const source=part('function protectCorruptRecord(', '\nlet compactHome')+
 part('function readCustomBooks()', '\nasync function initBooks()')+
 part('$("import").onchange=', '\n$("getHtml").onclick=')+
 part('function readData(k)', '\nlet nnLocked=')+
 part('function saveRoundRecovery(v)', '\nlet db={cards:');
const roundKey='app:round',studyKey='app:study',customKey='custom',journalKey='app:review-journal';
const original={ 'old.tsv':{file:'old.tsv',name:'old',raw:'row'} },oldRaw=JSON.stringify(original),oldRound=JSON.stringify({draft:'old'}),oldStudy='{"cards":{},"daily":{}}';
function fixture({fail=0,sessionFail=false}={}){
 const store=new Map([[customKey,oldRaw],[roundKey,oldRound],[studyKey,oldStudy]]),session=new Map(),nodes=new Map();
 let writes=0,mounts=0;
 const $=id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id)};
 const ctx={mayWrite:()=>true,prefix:'app:',customKey,customRevisionRaw:oldRaw,roundRevisionRaw:oldRound,studyRevisionRaw:oldStudy,roundSessionOnly:false,sessionStudyRecovery:false,extras:structuredClone(original),books:[{file:'old.tsv'}],nnLocked:false,progressWriteLocked:false,corruptSavedRaw:new Map(),
  localStorage:{getItem:k=>store.get(k)??null,setItem(k,v){if(++writes===fail)throw Error('quota');store.set(k,String(v))},removeItem:k=>store.delete(k)},
  sessionStorage:{getItem:k=>session.get(k)??null,setItem(k,v){if(sessionFail)throw Error('quota');session.set(k,String(v))},removeItem:k=>session.delete(k)},$,readCards:raw=>raw?[1]:[],readLibrary:()=>[],recordObject:v=>!!v&&typeof v==='object'&&!Array.isArray(v),validStudyShape:()=>true,
  mountBooks(){mounts++},updateNavProgress(){},showHome(){}};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 const importFile=(name='new.tsv',read=async()=>'new row')=>$('import').onchange({target:{files:[{name,text:read}],value:'selected'}});
 return {ctx,store,session,$,importFile,get writes(){return writes},get mounts(){return mounts}};
}
(async()=>{
 const f=fixture();await f.importFile();assert.deepEqual(Object.keys(JSON.parse(f.store.get(customKey))).sort(),['new.tsv','old.tsv']);assert.equal(f.mounts,1);assert.equal(f.store.has(journalKey),false);
 const second=fixture();await second.importFile();await second.importFile('again.tsv');assert.ok(JSON.parse(second.store.get(customKey))['again.tsv']);
 for(const fail of [1,2]){const f=fixture({fail});await f.importFile();assert.equal(f.store.get(customKey),oldRaw);assert.equal(f.mounts,0);assert.equal(f.store.has(journalKey),false);assert.match(f.$('importMsg').textContent,/追加できません/)}
 const stale=fixture();await stale.importFile('new.tsv',async()=>{stale.store.set(customKey,JSON.stringify({...original,'remote.tsv':{file:'remote.tsv',raw:'remote'}}));return 'new row'});assert.ok(JSON.parse(stale.store.get(customKey))['remote.tsv']);assert.equal(stale.writes,0);assert.equal(stale.mounts,0);
 const sameTab=fixture();await sameTab.importFile('slow.tsv',async()=>{await sameTab.importFile('fast.tsv');return 'slow row'});assert.ok(JSON.parse(sameTab.store.get(customKey))['fast.tsv']);assert.equal(JSON.parse(sameTab.store.get(customKey))['slow.tsv'],undefined);assert.equal(sameTab.mounts,1);
 const deny=fixture();deny.ctx.mayWrite=()=>false;await deny.importFile();assert.equal(deny.writes,0);assert.equal(deny.ctx.storeData('study',{draft:'denied'}),false);assert.equal(deny.ctx.storeData('round',{draft:'denied'}),true);assert.equal(deny.writes,0);assert.equal(deny.ctx.commitProtectedBatch(new Map([[customKey,'new']]),'restore').ok,false);
 const locked=fixture();locked.ctx.nnLocked=true;await locked.importFile();assert.equal(locked.writes,0);
 const corrupt=fixture();corrupt.store.set(customKey,'{broken');corrupt.ctx.readCustomBooks();assert.equal(corrupt.ctx.nnLocked,true);assert.equal(corrupt.ctx.corruptSavedRaw.get(customKey),'{broken');await corrupt.importFile();assert.equal(corrupt.writes,0);
 const goodRound=fixture();assert.equal(goodRound.ctx.storeData('round',{draft:'one'}),true);assert.equal(goodRound.ctx.storeData('round',{draft:'two'}),true);assert.equal(JSON.parse(goodRound.store.get(roundKey)).draft,'two');
 for(const key of [roundKey,studyKey]){const f=fixture();f.store.set(key,'{"other":"newer"}');assert.equal(f.ctx.storeData('round',{draft:'local'}),true);assert.equal(f.writes,0);assert.equal(f.store.get(key),'{"other":"newer"}');assert.equal(JSON.parse(f.session.get(roundKey+':session-recovery')).draft,'local');assert.equal(f.ctx.roundSessionOnly,true);
  // Reload uses the recovered draft without silently overwriting the shared round.
  const fresh=fixture();fresh.store.set(roundKey,f.store.get(roundKey));fresh.session.set(roundKey+':session-recovery',f.session.get(roundKey+':session-recovery'));fresh.ctx.roundRevisionRaw=fresh.store.get(roundKey);assert.equal(fresh.ctx.readData('round').draft,'local');assert.equal(fresh.ctx.storeData('round',{draft:'after reload'}),true);assert.equal(fresh.writes,0);assert.equal(JSON.parse(fresh.session.get(roundKey+':session-recovery')).draft,'after reload');}
 const quota=fixture({fail:1});assert.equal(quota.ctx.storeData('round',{draft:'quota'}),true);assert.equal(quota.store.get(roundKey),oldRound);assert.equal(quota.ctx.storeData('round',null),true);assert.equal(quota.session.get(roundKey+':session-recovery'),'null');assert.equal(quota.writes,1);
 const lockRound=fixture();lockRound.ctx.nnLocked=true;assert.equal(lockRound.ctx.storeData('round',{draft:'locked'}),true);assert.equal(lockRound.writes,0);
 const badRound=fixture();badRound.store.set(roundKey,'{broken');assert.equal(badRound.ctx.readData('round'),null);assert.equal(badRound.ctx.corruptSavedRaw.get(roundKey),'{broken');assert.equal(badRound.ctx.storeData('round',{draft:'preserved'}),true);assert.equal(badRound.writes,0);
 const both=fixture({fail:1,sessionFail:true});assert.equal(both.ctx.storeData('round',{draft:'failed'}),false);assert.equal(both.store.get(roundKey),oldRound);assert.match(both.$('message').textContent,/保存できません/);
 console.log('Import and round protection: success, stale tabs, overlapping imports, locked state, malformed data, quota, recovery reload, completion and double failure passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
