// Run with: node tests/data-protection.test.js
const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
function extractFunction(source,name){
 const start=source.indexOf(`function ${name}(`);assert.notEqual(start,-1,`${name} exists`);
 const open=source.indexOf('{',start);let depth=0,quote='',escape=false;
 for(let i=open;i<source.length;i++){
  const c=source[i];
  if(quote){if(escape)escape=false;else if(c==='\\')escape=true;else if(c===quote)quote='';continue}
  if(c==='"'||c==="'"||c==='`'){quote=c;continue}
  if(c==='{')depth++;else if(c==='}'&&!--depth)return source.slice(start,i+1);
 }
 throw Error(`unterminated ${name}`)
}
const recordSource=extractFunction(html,'record'),storeDataSource=extractFunction(html,'storeData'),readDataSource=extractFunction(html,'readData');
const persistenceSource=extractFunction(html,'requestStoragePersistence');
function fixture(failAt){
 const store=new Map(),calls={writes:0};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem(k,v){calls.writes++;if(calls.writes===failAt)throw Error('quota');store.set(k,String(v))},removeItem:k=>store.delete(k)};
 const initial={cards:{old:{marker:'before'}},daily:{'2026-12-17':2},lexVersion:28},db=JSON.parse(JSON.stringify(initial)),prefix='app:',key='words.tsv',markKey=key,historyKey=key+':history';
 store.set(prefix+'study',JSON.stringify(initial));store.set(markKey,JSON.stringify({old:'known'}));store.set(historyKey,JSON.stringify({days:{'2026-12-17':4},retries:{old:1}}));
 const before=[prefix+'study',markKey,historyKey].map(k=>store.get(k));
 const ctx={
  localStorage,db,nnLocked:false,progressWriteLocked:false,prefix,studyRevisionRaw:store.get(prefix+'study'),
  memory(_b,id){return db.cards[id]??(db.cards[id]={})},schedule(_b,id,value){db.cards[id]??={};db.cards[id].scheduled=value},keyFor:(_b,id)=>id,
  bookKey:()=>markKey,readProgress:()=>JSON.parse(store.get(markKey)||'{}'),readHistory:()=>JSON.parse(store.get(historyKey)||'{"days":{},"retries":{}}'),
  dayKey:()=> '2026-12-17',todayKey:()=> '2026-12-17',sessionProgress:new Map(),sessionHistory:new Map(),
  $:id=>({set textContent(v){this.text=v},set hidden(v){this.isHidden=v}}),
  senses:()=>[],findCard:()=>({}),updateNavProgress(){},
 };
 vm.runInNewContext(recordSource,ctx);
 return {ctx,store,before,markKey,historyKey,prefix,calls,db:ctx.db};
}

function testAuxiliaryStorageFailures(){
 const volatile=new Map(),ctx={nnLocked:false,progressWriteLocked:false,prefix:'app:',studyRevisionRaw:null,localStorage:{getItem:()=>null,setItem(){throw Error('quota')}},sessionStorage:{setItem:(k,v)=>volatile.set(k,v),removeItem:k=>volatile.delete(k)},$:(id)=>({set hidden(v){},set textContent(v){this.value=v}})};
 vm.runInNewContext(storeDataSource,ctx);
 assert.equal(ctx.storeData('round',{draft:'unsaved'}),true,'round is preserved in tab storage');
 assert.equal(JSON.parse(volatile.get('app:round:session-recovery')).draft,'unsaved');
 const readCtx={prefix:'app:',localStorage:{getItem:()=>JSON.stringify({draft:'stale'})},sessionStorage:{getItem:k=>volatile.get(k)}};vm.runInNewContext(readDataSource,readCtx);assert.equal(readCtx.readData('round').draft,'unsaved','session draft takes precedence over stale local copy');
 assert.equal(ctx.nnLocked,false,'round failure does not lock study records');
 volatile.clear();assert.equal(ctx.storeData('directionMode','recall'),false);assert.equal(ctx.nnLocked,false,'auxiliary setting failure does not lock study records');
 const unsaved={cards:{alias:{text:'draft'}}};assert.equal(ctx.storeData('study',unsaved),false);assert.equal(ctx.nnLocked,true,'study failure locks writes');assert.equal(ctx.progressWriteLocked,true);assert.deepEqual(JSON.parse(volatile.get('app:study:session-recovery')),unsaved,'study changes including aliases are preserved in session storage');const studyReadCtx={prefix:'app:',sessionStudyRecovery:false,validStudyShape:()=>true,localStorage:{getItem:()=>JSON.stringify({cards:{old:true}})},sessionStorage:{getItem:k=>volatile.get(k)||null}};vm.runInNewContext(readDataSource,studyReadCtx);assert.equal(JSON.stringify(studyReadCtx.readData('study')),JSON.stringify(unsaved),'session study recovery outranks stale persisted study');assert.equal(studyReadCtx.sessionStudyRecovery,true);
}

for(const failAt of [1,2,3]){
 const f=fixture(failAt),progress={old:'known'},history={days:{'2026-12-17':4},retries:{old:1}};
 const result=f.ctx.record({file:'words.tsv'},'new','again',progress,history);assert.equal(result,false,'failed save is reported to the caller');
 assert.deepEqual([f.store.get(f.prefix+'study'),f.store.get(f.markKey),f.store.get(f.historyKey)],f.before,`storage values roll back when write ${failAt} fails`);
 assert.equal(JSON.stringify(f.ctx.db),JSON.stringify({cards:{old:{marker:'before'}},daily:{'2026-12-17':2},lexVersion:28}),`memory rolls back when write ${failAt} fails`);
 assert.equal(f.ctx.progressWriteLocked,false,'successful rollback stays writable');
 assert.deepEqual(JSON.parse(JSON.stringify(progress)),{old:'known'},'caller progress rolls back');
 assert.deepEqual(JSON.parse(JSON.stringify(history)),{days:{'2026-12-17':4},retries:{old:1}},'caller history rolls back');
}
const blocked=fixture(0);blocked.ctx.progressWriteLocked=true;assert.equal(blocked.ctx.record({file:'words.tsv'},'new','known',{}, {days:{},retries:{}}),false);assert.equal(blocked.calls.writes,0,'progress lock blocks record entry');
testAuxiliaryStorageFailures();
const conflict=fixture(0);conflict.store.set(conflict.prefix+'study','{"cards":{"newer":true},"daily":{}}');assert.equal(conflict.ctx.record({file:'words.tsv'},'new','known',{draft:'known'}, {days:{'2026-12-17':2},retries:{draft:1}}),false,'stale tab cannot overwrite newer study data');assert.equal(conflict.ctx.nnLocked,true);assert.equal(conflict.calls.writes,0,'conflict is rejected before write');assert.deepEqual(JSON.parse(JSON.stringify(conflict.ctx.sessionProgress.get('words.tsv'))),{draft:'known'});assert.deepEqual(JSON.parse(JSON.stringify(conflict.ctx.sessionHistory.get('words.tsv'))),{days:{'2026-12-17':2},retries:{draft:1}});
const aliasRecovery=new Map(),aliasCtx={nnLocked:false,progressWriteLocked:false,prefix:'app:',studyRevisionRaw:'old',localStorage:{getItem:()=>'new',setItem(){throw Error('must not overwrite')}},sessionStorage:{setItem:(k,v)=>aliasRecovery.set(k,v),removeItem:k=>aliasRecovery.delete(k)},$:(id)=>({set hidden(v){},set textContent(v){}})};vm.runInNewContext(storeDataSource,aliasCtx);const aliasDraft={cards:{'words.tsv|make up':{aliases:[{text:'構成する',value:'compose'}]}}};assert.equal(aliasCtx.storeData('study',aliasDraft),false);assert.equal(aliasCtx.nnLocked,true);assert.deepEqual(JSON.parse(aliasRecovery.get('app:study:session-recovery')),aliasDraft,'alternative-answer edits are preserved on a stale-tab conflict');const laterAliasDraft={cards:{'words.tsv|make up':{aliases:[{text:'構成する',value:'compose'},{text:'作り上げる',value:'create'}]}}};assert.equal(aliasCtx.storeData('study',laterAliasDraft),false);assert.deepEqual(JSON.parse(aliasRecovery.get('app:study:session-recovery')),laterAliasDraft,'later edits remain recoverable after the lock is active');
async function testPersistentStorageRequest(){
 const state={textContent:''},ctx={navigator:{storage:{persist:async()=>true}},$:()=>state};
 vm.runInNewContext(persistenceSource,ctx);await ctx.requestStoragePersistence();assert.match(state.textContent,/許可されました/);
 const denied={textContent:''},ctxDenied={navigator:{storage:{persist:async()=>false}},$:()=>denied};vm.runInNewContext(persistenceSource,ctxDenied);await ctxDenied.requestStoragePersistence();assert.match(denied.textContent,/許可しません/);
 const unsupported={textContent:''},ctxUnsupported={navigator:{storage:{}},$:()=>unsupported};vm.runInNewContext(persistenceSource,ctxUnsupported);await ctxUnsupported.requestStoragePersistence();assert.match(unsupported.textContent,/対応していません/);
}
testPersistentStorageRequest().then(()=>console.log('English persistent storage request: granted, denied, and unsupported states passed.')).catch(e=>{console.error(e);process.exitCode=1});
console.log('English save protection: rollback, lock gate, and auxiliary failure recovery passed.');
