const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
function part(a,b){const x=html.indexOf(a),y=html.indexOf(b,x);assert.ok(x>=0&&y>x);return html.slice(x,y)}
const source=part('function protectCorruptRecord(', '\nlet compactHome')+'\n'+part('async function restoreStudy(e)', '\nfunction setup()')+'\n'+part('async function start() {','\nasync function bootEnglish()');
const j='app:review-journal',study='app:study',sourceFile='essential-phrases-01.tsv',destFile='essential-words-06.tsv';
const priorSense='〜でない限り／〜しなければ',word=sourceFile+'|unless',target=destFile+'|unless';
const previous={cards:{[word]:{recognition:{[priorSense]:{ok:false}},note:'preserve note'}},daily:{},target:10,rate:.9,lexVersion:27};
const restored={cards:{[target]:{note:'restored note'}},daily:{},target:10,rate:.9,lexVersion:28};
const raw=JSON.stringify(previous),backup={format:'English-Notebook/2',study:restored,extras:{},saved:{'sample.tsv':{marks:{new:'known'},history:{days:{},retries:{}}}},settings:{mode:'choice',theme:'dark'}};
function fixture({fail=0,persistent=false,pending=null,removeFail=false,stale=false}={}){
 const storage=new Map([[study,raw],[sourceFile,JSON.stringify({unless:'again'})],['sample.tsv','{"old":"known"}'],['theme','light']]);
 if(pending!==null)storage.set(j,pending);
 const initial=new Map(storage),msg={textContent:'',hidden:true},keys=[],alerts=[],snapshots=[];
 let writes=0,removed=false,reloads=0,setups=0;
 const ls={getItem:k=>storage.get(k)??null,setItem(k,v){writes++;keys.push(k);if(fail&&(persistent?writes>=fail:writes===fail))throw Error('quota');storage.set(k,v);
 if(k!==j)snapshots.push(storage.get(j));},removeItem(k){if(k===j&&removeFail&&!removed){removed=true;throw Error('remove failed')}storage.delete(k)}};
 const ctx={mayWrite:()=>true,localStorage:ls,prefix:'app:',studyRevisionRaw:stale?'stale':raw,db:structuredClone(previous),nnLocked:false,progressWriteLocked:false,corruptSavedRaw:new Map(),sessionProgress:new Map(),sessionHistory:new Map(),
  books:[],resume:null,defaults:[],packaged:{},extras:{},formats:{choice:true},customKey:'custom',customRevisionRaw:null,roundRevisionRaw:null,themeKey:'theme',NN:{timingData:x=>x},PG:{clean:x=>x},
  validStudyShape:()=>true,validSessionData:()=>false,recordObject:x=>!!x&&typeof x==='object'&&!Array.isArray(x),recordDay:()=>true,recordCount:Number.isInteger,readCards:()=>[1],bookKey:b=>b.file,readProgress:b=>JSON.parse(ls.getItem(b.file)||'{}'),readHistory:()=>({}),meaningGroups:{},
  $:()=>msg,confirm:()=>true,alert:x=>alerts.push(x),structuredClone,initBooks:async()=>{},setup(){setups++},updateNavProgress(){},window:{history:{state:null}},applyRoute(){},rememberNavigation(){},history:{replaceState(){}},location:{reload(){reloads++}},sessionStorage:{removeItem(){}},storeData(){throw Error('unexpected direct write')}};
 vm.createContext(ctx);vm.runInContext(source+'\nthis.start=start;this.restoreStudy=restoreStudy;',ctx);
 return {ctx,storage,initial,keys,alerts,snapshots,get reloads(){return reloads},get setups(){return setups}};
}
const restore=async f=>f.ctx.restoreStudy({target:{files:[{text:async()=>JSON.stringify(backup)}],value:'file'}});
function unchanged(f){assert.deepEqual([...f.storage].sort(),[...f.initial].sort())}
(async()=>{
 // Actual migration start path transfers a failed recognition and writes marks, then study version.
 const good=fixture();await good.ctx.start();assert.equal(good.setups,1);assert.equal(JSON.parse(good.storage.get(study)).lexVersion,28);assert.equal(JSON.parse(good.storage.get(destFile)).unless,'again');assert.equal(good.storage.has(j),false);assert.equal(good.keys[0],j);assert.ok(good.snapshots.every(Boolean));
 assert.equal(JSON.parse(good.storage.get(study)).cards[target].note,'preserve note');
 for(let fail=1;fail<=good.keys.length;fail++){const f=fixture({fail});await f.ctx.start();unchanged(f);assert.equal(f.ctx.db.lexVersion,27);assert.equal(f.ctx.nnLocked,true);assert.equal(f.setups,1)}
 const migBad=fixture({fail:3,persistent:true}); // first destination was absent, so rollback uses remove; use an existing value to force rollback write
 migBad.storage.set(destFile,'{"other":"known"}');await migBad.ctx.start();assert.equal(migBad.ctx.nnLocked,true);assert.equal(JSON.parse(migBad.storage.get(j)).kind,'migration');assert.equal(migBad.ctx.checkReviewJournal(),false);
 const migClean=fixture({removeFail:true});await migClean.ctx.start();unchanged(migClean);assert.equal(migClean.ctx.db.lexVersion,27);
 const migStale=fixture({stale:true});await migStale.ctx.start();unchanged(migStale);assert.equal(migStale.keys.length,0);
 // Actual restore path exercises study, custom, round, mode, marks, history, theme.
 const oldJournal=JSON.stringify({version:1,before:[[study,raw]]});
 const rg=fixture({pending:oldJournal});await restore(rg);assert.equal(rg.reloads,1);assert.equal(rg.storage.has(j),false);assert.equal(JSON.parse(rg.storage.get(study)).cards[target].note,'restored note');assert.equal(rg.storage.get('theme'),'dark');assert.ok(rg.snapshots.every(v=>JSON.parse(v).previous===oldJournal));
 for(const pending of [null,oldJournal])for(let fail=1;fail<=rg.keys.length;fail++){const f=fixture({fail,pending});await restore(f);unchanged(f);assert.equal(f.reloads,0);assert.ok(f.alerts.length)}
 const rc=fixture({removeFail:true,pending:oldJournal});await restore(rc);unchanged(rc);assert.equal(rc.reloads,0);
 const rb=fixture({fail:3,persistent:true,pending:oldJournal});await restore(rb);assert.equal(rb.ctx.nnLocked,true);assert.equal(JSON.parse(rb.storage.get(j)).previous,oldJournal);assert.equal(rb.ctx.checkReviewJournal(),false);assert.equal(rb.reloads,0);
 const denied=fixture();denied.ctx.mayWrite=()=>false;await restore(denied);unchanged(denied);assert.equal(denied.keys.length,0);assert.equal(denied.reloads,0);
 const rs=fixture({stale:true});await restore(rs);unchanged(rs);assert.equal(rs.keys.length,0);
 for(const k of ['custom','app:round']){const f=fixture();f.storage.set(k,'{"newer":true}');await restore(f);assert.equal(f.storage.get(k),'{"newer":true}');assert.equal(f.keys.length,0);assert.equal(f.reloads,0)}
 console.log('Migration and restore: success, all '+good.keys.length+' migration writes and '+rg.keys.length+' restore writes (with and without prior journal), cleanup failures, persistent rollback failures, stale revision rejection passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
