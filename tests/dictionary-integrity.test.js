// Run with: node tests/dictionary-integrity.test.js
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const files=fs.readdirSync(root).filter(f=>/^(essential-(words|phrases)-\d+|exam26-[a-z])\.tsv$/.test(f));
assert.ok(files.length>0,'dictionary TSV files found');
let entries=0;
const entriesByFile=new Map();
for(const file of files){
 const lines=fs.readFileSync(path.join(root,file),'utf8').replace(/^\uFEFF/,'').split(/\r?\n/);
 if(lines.at(-1)==='')lines.pop();
 assert.ok(lines.length>1,file+' has entries');
 const words=new Set();
 const header=lines[0].split('\t');
 assert.ok([6,7].includes(header.length),file+' header column count');
 assert.equal(header[0],'英語',file+' header');
 for(let i=1;i<lines.length;i++){
  const cols=lines[i].split('\t');
  assert.ok([6,7].includes(cols.length),file+':'+(i+1)+' has complete columns');
  assert.ok(cols.slice(0,5).every(x=>x.trim()),file+':'+(i+1)+' required fields are present');
  words.add(cols[0].toLocaleLowerCase('en'));
  entries++;
 }
 entriesByFile.set(file,words);
}
console.log('Dictionary TSV integrity: '+files.length+' files and '+entries+' entries passed.');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),match=html.match(/const meaningGroups=(\{[\s\S]*?\});/);
assert.ok(match,'reviewed sense groups exist');
const groups=JSON.parse(match[1]);
for(const [key,g] of Object.entries(groups)){
 const [file,word]=key.split('|');
 assert.ok(entriesByFile.get(file)?.has(word.toLocaleLowerCase('en')),key+' links to a dictionary entry');
 assert.ok(Array.isArray(g.values)&&g.values.length>0,key+' has senses');
 assert.equal(g.values.length,g.examples.length,key+' sense/example counts match');
 assert.equal(g.values.length,g.tiers.length,key+' sense/tier counts match');
 assert.equal(g.values.length,g.ranges.length,key+' sense/range counts match');
 for(let i=0;i<g.values.length;i++){
  assert.ok(g.values[i].trim()&&g.examples[i].trim(),key+' sense '+i+' is populated');
  assert.ok(g.ranges[i].length,key+' sense '+i+' has answer spans');
  for(const [start,end] of g.ranges[i])assert.ok(Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&end>start&&end<=g.examples[i].length,key+' sense '+i+' span is in bounds');
 }
}
const yieldTo=groups['essential-phrases-10.tsv|yield to'];
assert.deepEqual(yieldTo.values,['圧力に屈する・譲歩する','通行を譲る']);
assert.deepEqual(yieldTo.examples.map(e=>e.slice(...yieldTo.ranges[yieldTo.examples.indexOf(e)][0])),['yield to','yield to']);
console.log('English sense index integrity: '+Object.keys(groups).length+' reviewed sense groups passed.');
