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
function fixture(failAt){
 const store=new Map(),calls={writes:0};
 const localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem(k,v){calls.writes++;if(calls.writes===failAt)throw Error('quota');store.set(k,String(v))},removeItem:k=>store.delete(k)};
 const initial={cards:{old:{marker:'before'}},daily:{'2026-12-17':2},lexVersion:28},db=JSON.parse(JSON.stringify(initial)),prefix='app:',key='words.tsv',markKey=key,historyKey=key+':history';
 store.set(prefix+'study',JSON.stringify(initial));store.set(markKey,JSON.stringify({old:'known'}));store.set(historyKey,JSON.stringify({days:{'2026-12-17':4},retries:{old:1}}));
 const before=[prefix+'study',markKey,historyKey].map(k=>store.get(k));
 const ctx={mayWrite:()=>true,
  localStorage,db,nnLocked:false,progressWriteLocked:false,prefix,studyRevisionRaw:store.get(prefix+'study'),
  memory(_b,id){return ctx.db.cards[id]??(ctx.db.cards[id]={})},schedule(_b,id,value){ctx.db.cards[id]??={};ctx.db.cards[id].scheduled=value},keyFor:(_b,id)=>id,
  bookKey:()=>markKey,readProgress:()=>JSON.parse(store.get(markKey)||'{}'),readHistory:()=>JSON.parse(store.get(historyKey)||'{"days":{},"retries":{}}'),
  dayKey:()=> '2026-12-17',todayKey:()=> '2026-12-17',sessionProgress:new Map(),sessionHistory:new Map(),
  $:id=>({set textContent(v){this.text=v},set hidden(v){this.isHidden=v}}),
  senses:()=>[],findCard:()=>({}),updateNavProgress(){},
 };
 vm.runInNewContext('function protectCorruptRecord(){nnLocked=true;progressWriteLocked=true}'+extractFunction(html,'checkReviewJournal')+extractFunction(html,'commitProtectedBatch')+recordSource,ctx);
 return {ctx,store,before,markKey,historyKey,prefix,calls,db:ctx.db};
}
for(const failAt of [1,2,3,4]){
 const f=fixture(failAt),progress={old:'known'},history={days:{'2026-12-17':4},retries:{old:1}};
 const result=f.ctx.record({file:'words.tsv'},'new','again',progress,history);assert.equal(result,false,'failed save is reported to the caller');
 assert.deepEqual([f.store.get(f.prefix+'study'),f.store.get(f.markKey),f.store.get(f.historyKey)],f.before,`storage values roll back when write ${failAt} fails`);
 assert.equal(JSON.stringify(f.ctx.db),JSON.stringify({cards:{old:{marker:'before'}},daily:{'2026-12-17':2},lexVersion:28}),`memory rolls back when write ${failAt} fails`);
 assert.equal(f.ctx.progressWriteLocked,false,'successful rollback stays writable');assert.equal(f.store.has('app:review-journal'),false,'successful rollback clears journal');
 assert.deepEqual(JSON.parse(JSON.stringify(progress)),{old:'known'},'caller progress rolls back');
 assert.deepEqual(JSON.parse(JSON.stringify(history)),{days:{'2026-12-17':4},retries:{old:1}},'caller history rolls back');
}
const success=fixture(0);assert.equal(success.ctx.record({file:'words.tsv'},'new','known',{old:'known'},{days:{'2026-12-17':4},retries:{old:1}}),true);assert.equal(success.store.has('app:review-journal'),false,'successful save clears journal');assert.equal(JSON.parse(success.store.get(success.markKey)).new,'known');
const blocked=fixture(0);blocked.ctx.progressWriteLocked=true;assert.equal(blocked.ctx.record({file:'words.tsv'},'new','known',{}, {days:{},retries:{}}),false);assert.equal(blocked.calls.writes,0,'progress lock blocks record entry');
// 途中の書き込みと巻き戻しの両方が失敗した場合、その後の採点を停止する。
const failedRollback=fixture(0);let attempts=0;
failedRollback.ctx.localStorage.setItem=(k,v)=>{attempts++;if(attempts>=3)throw Error('persistent quota failure');failedRollback.store.set(k,String(v))};
assert.equal(failedRollback.ctx.record({file:'words.tsv'},'new','known',{old:'known'},{days:{},retries:{}}),false);
assert.equal(failedRollback.ctx.progressWriteLocked,true,'rollback failure locks progress writes');
assert.equal(failedRollback.ctx.nnLocked,true,'rollback failure locks study writes');
assert.ok(failedRollback.store.has('app:review-journal'),'journal persists after failed rollback');
const pending=JSON.parse(failedRollback.store.get('app:review-journal'));assert.equal(pending.before[0][1],failedRollback.before[0]);
failedRollback.ctx.nnLocked=false;failedRollback.ctx.progressWriteLocked=false;assert.equal(failedRollback.ctx.checkReviewJournal(),false,'fresh lock detects surviving journal');
const writesAfterFailure=attempts;
assert.equal(failedRollback.ctx.record({file:'words.tsv'},'another','known',{}, {days:{},retries:{}}),false);
assert.equal(attempts,writesAfterFailure,'subsequent grading does not write after a failed rollback');
function testAuxiliaryStorageFailures(){
 const volatile=new Map(),ctx={mayWrite:()=>true,nnLocked:false,progressWriteLocked:false,prefix:'app:',studyRevisionRaw:null,roundRevisionRaw:null,roundSessionOnly:false,localStorage:{getItem:()=>null,setItem(){throw Error('quota')}},sessionStorage:{setItem:(k,v)=>volatile.set(k,v),removeItem:k=>volatile.delete(k)},$:(id)=>({set hidden(v){},set textContent(v){this.value=v}})};
 ctx.checkReviewJournal=()=>true;vm.runInNewContext(extractFunction(html,'saveRoundRecovery')+storeDataSource,ctx);
 assert.equal(ctx.storeData('round',{draft:'unsaved'}),true,'round is preserved in tab storage');
 assert.equal(JSON.parse(volatile.get('app:round:session-recovery')).draft,'unsaved');
 const readCtx={prefix:'app:',roundSessionOnly:false,localStorage:{getItem:()=>JSON.stringify({draft:'stale'})},sessionStorage:{getItem:k=>volatile.get(k)}};vm.runInNewContext(readDataSource,readCtx);assert.equal(readCtx.readData('round').draft,'unsaved','session draft takes precedence over stale local copy');
 assert.equal(ctx.nnLocked,false,'round failure does not lock study records');
 volatile.clear();assert.equal(ctx.storeData('directionMode','recall'),false);assert.equal(ctx.nnLocked,false,'auxiliary setting failure does not lock study records');
 const unsaved={cards:{alias:{text:'draft'}}};assert.equal(ctx.storeData('study',unsaved),false);assert.equal(ctx.nnLocked,true,'study failure locks writes');assert.equal(ctx.progressWriteLocked,true);assert.deepEqual(JSON.parse(volatile.get('app:study:session-recovery')),unsaved,'study changes including aliases are preserved in session storage');
 const studyCtx={prefix:'app:',sessionStudyRecovery:false,validStudyShape:()=>true,localStorage:{getItem:()=>JSON.stringify({cards:{old:true}})},sessionStorage:{getItem:k=>volatile.get(k)||null}};vm.runInNewContext(readDataSource,studyCtx);assert.equal(JSON.stringify(studyCtx.readData('study')),JSON.stringify(unsaved),'session study recovery outranks stale persisted study');assert.equal(studyCtx.sessionStudyRecovery,true);
}
testAuxiliaryStorageFailures();
const conflict=fixture(0);conflict.store.set(conflict.prefix+'study','{"cards":{"other":{"newer":true}},"daily":{}}');assert.equal(conflict.ctx.record({file:'words.tsv'},'new','known',{draft:'known'}, {days:{'2026-12-17':2},retries:{draft:1}}),false,'stale tab is prevented from overwriting a newer study snapshot');assert.equal(conflict.ctx.nnLocked,true);assert.equal(conflict.calls.writes,0,'conflict is rejected before writes');assert.deepEqual(JSON.parse(JSON.stringify(conflict.ctx.sessionProgress.get('words.tsv'))),{draft:'known'});assert.deepEqual(JSON.parse(JSON.stringify(conflict.ctx.sessionHistory.get('words.tsv'))),{days:{'2026-12-17':2},retries:{draft:1}});
const aliasRecovery=new Map(),aliasCtx={mayWrite:()=>true,nnLocked:false,progressWriteLocked:false,prefix:'app:',studyRevisionRaw:'old',localStorage:{getItem:()=>'new',setItem(){throw Error('must not overwrite')}},sessionStorage:{setItem:(k,v)=>aliasRecovery.set(k,v),removeItem:k=>aliasRecovery.delete(k)},$:(id)=>({set hidden(v){},set textContent(v){}})};aliasCtx.checkReviewJournal=()=>true;vm.runInNewContext(storeDataSource,aliasCtx);const aliasDraft={cards:{'words.tsv|make up':{aliases:[{text:'構成する',value:'compose'}]}}};assert.equal(aliasCtx.storeData('study',aliasDraft),false);assert.equal(aliasCtx.nnLocked,true);assert.deepEqual(JSON.parse(aliasRecovery.get('app:study:session-recovery')),aliasDraft,'alternative-answer edits are preserved on a stale-tab conflict');const laterAliasDraft={cards:{'words.tsv|make up':{aliases:[{text:'構成する',value:'compose'},{text:'作り上げる',value:'create'}]}}};assert.equal(aliasCtx.storeData('study',laterAliasDraft),false);assert.deepEqual(JSON.parse(aliasRecovery.get('app:study:session-recovery')),laterAliasDraft,'later edits remain recoverable after the lock is active');
// Exercise the actual quiz entry point, not just the lower-level record helper.
function quizFixture(failAt,mode='recall'){
 const f=fixture(failAt),ctx=f.ctx,q={file:'words.tsv',id:'new',mode};
 const stats={draw:0,save:0,round:0,nav:0,study:0};
 Object.assign(ctx,{quiz:{stamp:123,i:0,round:[q]},books:[{file:'words.tsv'}],
  findCard:()=>({meaning:'meaning'}),senses:()=>[{value:'meaning'}],
  adjusted:()=>null,nnFull:()=>true,speedBand:()=>1,
  saveSenses(_q,m,ok){m.results={meaning:{stage:ok?1:0,due:'2026-12-18'}}},
  saveProgress(){stats.save++},saveRound(){stats.round++},drawQuiz(){stats.draw++},
  storeData(){stats.study++},updateNavProgress(){stats.nav++}
 });
 vm.runInNewContext(extractFunction(html,'submitGrade'),ctx);
 return {...f,q,stats};
}
for(const mode of ['recall','written','choice']){
 for(const failAt of [1,2,3,4]){
  const f=quizFixture(failAt,mode),beforeDb=JSON.stringify(f.ctx.db),beforeQ=JSON.stringify(f.q);
  assert.equal(f.ctx.submitGrade(f.q,'yes'),false,mode+' reports failed commit');
  assert.deepEqual([f.store.get(f.prefix+'study'),f.store.get(f.markKey),f.store.get(f.historyKey)],f.before);
  assert.equal(JSON.stringify(f.ctx.db),beforeDb,'pre-grade memory restored');
  assert.equal(JSON.stringify(f.q),beforeQ,'question remains ungraded');
  assert.equal(f.ctx.quiz.i,0,'no question advancement');
  assert.equal(f.stats.draw,0);assert.equal(f.stats.save,0);assert.equal(f.stats.nav,0);assert.equal(f.stats.study,0);
  assert.equal(f.ctx.submitGrade(f.q,'yes'),true,'retry succeeds');
  assert.equal(f.ctx.quiz.i,mode==='choice'?0:1);
  assert.equal(f.ctx.db.cards.new[mode==='written'?'autoJa':mode].total,1,'retry counted once');
  assert.equal(JSON.parse(f.store.get(f.historyKey)).days['2026-12-17'],5,'history counted once');
  assert.equal(f.ctx.submitGrade(f.q,'yes'),false,'duplicate submission rejected');
 }
}
const quizLocked=quizFixture(0);let quizWrites=0;
quizLocked.ctx.localStorage.setItem=(k,v)=>{if(++quizWrites>=3)throw Error('persistent failure');quizLocked.store.set(k,String(v))};
assert.equal(quizLocked.ctx.submitGrade(quizLocked.q,'yes'),false);
assert.equal(quizLocked.ctx.quiz.i,0);assert.equal(quizLocked.q.status,undefined);
assert.equal(quizLocked.ctx.nnLocked,true);assert.equal(quizLocked.ctx.progressWriteLocked,true);
assert.ok(quizLocked.store.has('app:review-journal'));
const stoppedWrites=quizWrites;
assert.equal(quizLocked.ctx.submitGrade(quizLocked.q,'yes'),false);
assert.equal(quizWrites,stoppedWrites);
console.log('English save protection: rollback, lock gate, and auxiliary failure recovery passed.');
