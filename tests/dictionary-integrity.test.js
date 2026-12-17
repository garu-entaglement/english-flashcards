// Run with: node tests/dictionary-integrity.test.js
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const files=fs.readdirSync(root).filter(f=>/^(essential-(words|phrases)-\d+|exam26-[a-z])\.tsv$/.test(f));
assert.ok(files.length>0,'dictionary TSV files found');
let entries=0;
for(const file of files){
 const lines=fs.readFileSync(path.join(root,file),'utf8').replace(/^\uFEFF/,'').split(/\r?\n/);
 if(lines.at(-1)==='')lines.pop();
 assert.ok(lines.length>1,file+' has entries');
 const header=lines[0].split('\t');
 assert.ok([6,7].includes(header.length),file+' header column count');
 assert.equal(header[0],'英語',file+' header');
 for(let i=1;i<lines.length;i++){
  const cols=lines[i].split('\t');
  assert.ok([6,7].includes(cols.length),file+':'+(i+1)+' has complete columns');
  assert.ok(cols.slice(0,5).every(x=>x.trim()),file+':'+(i+1)+' required fields are present');
  entries++;
 }
}
console.log('Dictionary TSV integrity: '+files.length+' files and '+entries+' entries passed.');
