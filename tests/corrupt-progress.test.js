// Run with: node tests/corrupt-progress.test.js
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
function part(start,end){const a=html.indexOf(start),b=html.indexOf(end,a);assert.ok(a>=0&&b>a,start);return html.slice(a,b)}
const helper=part('function protectCorruptRecord(', '\nlet compactHome');
const readers=part('function readProgress(book)', '\nfunction dayKey(');
const exporter=part('function exportStudy()', '\nasync function restoreStudy(');
for(const brokenKey of ['book','book:history']){
 const data=new Map([['book','{"word":"known"}'],['book:history','{"days":{},"retries":{}}']]);data.set(brokenKey,'{broken');
 let writes=0,blobText='',clicked=false,alertText='';const msg={hidden:true,textContent:''};
 const ctx={mayWrite:()=>true,nnLocked:false,progressWriteLocked:false,checkReviewJournal:()=>true,corruptSavedRaw:new Map(),sessionProgress:new Map(),sessionHistory:new Map(),bookKey:()=> 'book',localStorage:{getItem:k=>data.get(k)??null,setItem(){writes++}},$:()=>msg,books:[{file:'words.tsv'}],db:{cards:{saved:true}},extras:{},resume:null,format:'choice',themeKey:'theme',prefix:'app:',todayKey:()=> '2026-12-17',element:()=>({click(){clicked=true}}),Blob:class{constructor(parts){blobText=parts.join('')}},URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},setTimeout:()=>{},alert:s=>{alertText=s}};
 const record=part('function record(activeBook,','\nfunction advanceAfterMark()');
 vm.createContext(ctx);vm.runInContext(helper+'\n'+readers+'\n'+exporter+'\n'+record+'\nthis.readProgress=readProgress;this.readHistory=readHistory;this.exportStudy=exportStudy;this.record=record;',ctx);
 assert.equal(ctx.record(ctx.books[0],'new','known'),false,'corruption blocks grading before writing');
 assert.equal(ctx.nnLocked,true);assert.equal(ctx.progressWriteLocked,true);assert.equal(ctx.corruptSavedRaw.get(brokenKey),'{broken');assert.equal(writes,0);
 ctx.exportStudy();const output=JSON.parse(blobText);
 assert.equal(output.format,'English-Notebook/raw-recovery/1');assert.equal(output.corruptRaw[brokenKey],'{broken');assert.equal(output.study.cards.saved,true);assert.equal(clicked,true);assert.match(alertText,/通常の復元には使えない/);assert.equal(writes,0);
}
console.log('Corrupt progress/history are locked and exported as raw recovery data.');

// Simulate a fresh page with a persistent review journal. Exercise the real gate and export.
{
 const before=[['app:study','{"cards":{},"daily":{}}'],['book','{"word":"known"}'],['book:history',null]];
 const journal=JSON.stringify({version:1,before}),store=new Map([['app:review-journal',journal]]);
 let writes=0,blobText='',clicked=false;const msg={};
 const ctx={mayWrite:()=>true,prefix:'app:',extras:{},resume:null,customKey:'custom',nnLocked:false,progressWriteLocked:false,corruptSavedRaw:new Map(),sessionProgress:new Map(),sessionHistory:new Map(),books:[{file:'words.tsv'}],db:{cards:{},daily:{}},bookKey:()=> 'book',localStorage:{getItem:k=>store.get(k)??null,setItem(){writes++},removeItem(){writes++}},$:()=>msg,todayKey:()=> '2026-12-17',element:()=>({click(){clicked=true}}),Blob:class{constructor(parts){blobText=parts.join('')}},URL:{createObjectURL:()=> 'blob:test',revokeObjectURL(){}},setTimeout(){},alert(){}};
 vm.createContext(ctx);vm.runInContext(helper+'\n'+readers+'\n'+exporter+'\nthis.exportStudy=exportStudy;',ctx);
 assert.equal(ctx.checkReviewJournal(),false);
 assert.equal(ctx.nnLocked,true);assert.equal(ctx.progressWriteLocked,true);
 ctx.exportStudy();assert.equal(clicked,true);assert.equal(JSON.parse(blobText).corruptRaw['app:review-journal'],journal);assert.equal(writes,0);
}
console.log('Persistent journal is detected and its exact original data is exported without writes.');
