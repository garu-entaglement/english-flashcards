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
const wordingChecks=[
 ['essential-phrases-10.tsv','in favor of','大半の委員がその提案に賛成票を投じた。'],
 ['essential-words-06.tsv','hence','標本数が少ないため、結果の解釈には慎重さが必要だ。'],
 ['essential-words-06.tsv','meanwhile','スープを煮ている間に、サラダを用意しよう。'],
 ['essential-words-06.tsv','indeed','課題は難しそうだった。実際、終えた生徒は少なかった。'],
 ['essential-words-06.tsv','albeit','その事業は成功だったが、ささやかな成功にすぎなかった。']
];
for(const [file,word,translation] of wordingChecks){
 const row=fs.readFileSync(path.join(root,file),'utf8').split(/\r?\n/).find(line=>line.startsWith(word+'\t'));
 assert.equal(row?.split('\t')[4],translation,file+' '+word+' example translation is reviewed');
}
const fieldChecks=[
 ['exam26-k.tsv','commitment',4,'仕事上の責務があり、彼女は私たちに合流できなかった。'],
 ['exam26-k.tsv','construe',1,'文を文法構造に沿って解釈する'],
 ['exam26-k.tsv','construe',4,'学生は文の文法要素を特定しながら、その文を解釈しなければならない。'],
 ['exam26-k.tsv','glimpse',1,'ちらりと見えること・一瞬の眺め'],
 ['exam26-t.tsv','revelation',1,'新事実の判明'],
 ['exam26-t.tsv','understatement',1,'実際より控えめに述べること'],
 ['exam26-t.tsv','sympathy',4,'彼が大切な人を亡くした後、私たちはお悔やみのカードを送った。'],
 ['exam26-t.tsv','stack',1,'積み重ね・積み上がったもの'],
 ['exam26-t.tsv','stack',4,'机にはノートが積み重なっていた。'],
 ['exam26-t.tsv','foam',1,'泡'],
 ['exam26-w.tsv','burden',4,'無償の教科書は家庭の経済的負担を軽くする。'],
 ['essential-phrases-09.tsv','impose on',1,'（人に）負担をかける／（好意に）甘える'],
 ['essential-words-05.tsv','regard',1,'配慮・尊重'],
 ['essential-phrases-01.tsv','not all',4,'祭りのあとも、営業を続けた店ばかりではなかった。'],
 ['essential-phrases-02.tsv','cast doubt on',4,'その研究結果は理論の妥当性に疑問を投げかけた。'],
 ['essential-phrases-02.tsv','by doing',4,'その施設は長い行列への対策として予約システムを変更した。'],
 ['essential-phrases-08.tsv','draw attention to',4,'新しい標識は危険への注意を促している。'],
 ['essential-words-01.tsv','refute',4,'その実験は当初の仮説を反証した。']
];
for(const [file,word,column,expected] of fieldChecks){
 const row=fs.readFileSync(path.join(root,file),'utf8').split(/\r?\n/).find(line=>line.startsWith(word+'\t'));
 assert.equal(row?.split('\t')[column],expected,file+' '+word+' reviewed field '+column);
}
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),match=html.match(/const meaningGroups=(\{[\s\S]*?\});/);
assert.ok(match,'reviewed sense groups exist');
const groups=JSON.parse(match[1]);
assert.equal(groups['essential-words-05.tsv|regard'].source,'配慮・尊重');
assert.equal(groups['essential-words-05.tsv|regard'].values[0],'配慮・尊重');
assert.equal(groups['essential-phrases-09.tsv|impose on'].source,'（人に）負担をかける／（好意に）甘える');
let senseExamples=0,answerSpans=0;
for(const [key,g] of Object.entries(groups)){
 const [file,word]=key.split('|');
 assert.ok(entriesByFile.get(file)?.has(word.toLocaleLowerCase('en')),key+' links to a dictionary entry');
 assert.ok(Array.isArray(g.values)&&g.values.length>0,key+' has senses');
 assert.equal(g.values.length,g.examples.length,key+' sense/example counts match');
 assert.equal(g.values.length,g.tiers.length,key+' sense/tier counts match');
 assert.equal(g.values.length,g.ranges.length,key+' sense/range counts match');
 for(let i=0;i<g.values.length;i++){
  senseExamples++;
  assert.ok(g.values[i].trim()&&g.examples[i].trim(),key+' sense '+i+' is populated');
  assert.ok(g.ranges[i].length,key+' sense '+i+' has answer spans');
  answerSpans+=g.ranges[i].length;
  for(const [start,end] of g.ranges[i])assert.ok(Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&end>start&&end<=g.examples[i].length,key+' sense '+i+' span is in bounds');
 }
}
const yieldTo=groups['essential-phrases-10.tsv|yield to'];
assert.deepEqual(yieldTo.values,['圧力に屈する・譲歩する','通行を譲る']);
assert.deepEqual(yieldTo.examples.map(e=>e.slice(...yieldTo.ranges[yieldTo.examples.indexOf(e)][0])),['yield to','yield to']);
console.log('English sense index integrity: '+Object.keys(groups).length+' linked groups, '+senseExamples+' sense-example pairs, and '+answerSpans+' in-bounds answer spans passed.');
