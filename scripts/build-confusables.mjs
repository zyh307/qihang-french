import fs from 'node:fs';
import {unzipSync,strFromU8} from 'fflate';
import {grammaticalKind} from '../src/domain/word-readings.js';
import {spellingParts} from '../src/domain/word-display.js';
import {choiceMeaningKeys,meaningsOverlap} from '../src/domain/choice-meanings.js';
import {sameWordFamily,spellingSimilarity} from '../src/domain/choice-similarity.js';
import {distractorExclusion} from '../src/domain/choice-eligibility.js';

const root=new URL('../',import.meta.url);
const read=path=>fs.readFileSync(new URL(path,root));
const words=new Map();
function collect(w,course=false){
  if(w.conjugation||w.studyDisabled)return;
  const meaning=choiceMeaningKeys([w.primaryMeaning,...w.meanings]);
  for(const form of w.forms){
    const name=spellingParts(w,form).answer.normalize('NFC').replaceAll('’',"'").trim().toLowerCase();
    const kind=grammaticalKind(w.pos),key=kind+'|'+name;
    const text=name.normalize('NFD').replace(/\p{M}/gu,'').replace(/œ/g,'oe').replace(/^(se |s')/u,'').replace(/[^a-z]/g,'');
    if(!text)continue;
    let word=words.get(key);
    if(!word){
      word={name,kind,key,text,meaning:new Set(),forms:new Set(),common:false,course:false};
      words.set(key,word);
    }
    for(const f of w.forms)word.forms.add(spellingParts(w,f).answer);
    for(const value of meaning)word.meaning.add(value);
    word.course||=course;
    word.common||=(course||(w.frequency??4)>=3.8)&&!distractorExclusion(w);
  }
}
for(const row of JSON.parse(read('src/static/lexicon/french.json')).entries){
  collect({...row,forms:[{text:row.word,gender:row.gender}]});
}
for(const book of ['inspire1','inspire2','inspire3','inspire4','fos1']){
  const file=unzipSync(read('src/static/content/'+book+'.zip'),{filter:f=>f.name==='manifest.json'});
  for(const lesson of JSON.parse(strFromU8(file['manifest.json'])).library)for(const word of lesson.words)collect(word,true);
}
// Weight rare letter sequences more heavily than ordinary French endings.
const index=new Map();
// A common ending alone, as in facilement / machinalement, is a weak clue.
const ending=/(?:iquement|ativement|ivement|eusement|ement|isation|ation|ition|atrice|trice|ateur|euse|isme|ique|iste|eur|er|ir)$/u;
for(const word of words.values()){
  word.stem=word.text.replace(ending,'');
  const s='^'+word.text+'$';
  word.grams=new Set();
  for(const n of [2,3])for(let i=0;i<=s.length-n;i++)word.grams.add(s.slice(i,i+n));
  if(word.common)for(const gram of word.grams){
    if(!index.has(gram))index.set(gram,[]);
    index.get(gram).push(word);
  }
}
const graph={},coverage={all:0,course:0,single:0},total={all:0,course:0,single:0};
for(const source of words.values()){
  total.all++;
  if(source.course)total.course++;
  if(!source.name.includes(' '))total.single++;
  const hits=new Map();
  for(const gram of source.grams){
    const bucket=index.get(gram)||[],weight=1/Math.sqrt(1+bucket.length);
    for(const other of bucket){
      if(Math.abs(other.text.length-source.text.length)>Math.max(2,source.text.length*.4))continue;
      hits.set(other,(hits.get(other)||0)+weight);
    }
  }
  const ranked=[];
  for(const [other] of [...hits].sort((a,b)=>b[1]-a[1]).slice(0,60)){
    if(source===other||source.text===other.text||other.text.length<2)continue;
    const similarity=spellingSimilarity(source.text,other.text);
    const shorter=Math.min(source.text.length,other.text.length);
    if(shorter<=2&&source.kind!==other.kind)continue;
    if(similarity<(shorter<=3?.5:.56))continue;
    if(source.stem.length>=3&&other.stem.length>=3&&source.stem!==source.text&&other.stem!==other.text){
      const core=spellingSimilarity(source.stem,other.stem);
      if(core<.35||source.stem===other.stem)continue;
    }
    if(shorter>=5&&(source.text.startsWith(other.text)||other.text.startsWith(source.text)))continue;
    if([...source.forms].some(a=>[...other.forms].some(b=>sameWordFamily(a,b))))continue;
    if(meaningsOverlap(source.meaning,other.meaning))continue;
    ranked.push({key:other.key,score:similarity+(other.kind===source.kind?.06:0)+(other.course?.025:0)});
  }
  ranked.sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key,'fr'));
  if(ranked.length){
    graph[source.key]=ranked.slice(0,4).map(r=>r.key);
    coverage.all++;
    if(source.course)coverage.course++;
    if(!source.name.includes(' '))coverage.single++;
  }
}
fs.writeFileSync(new URL('src/lexicon/generated-confusables.json',root),JSON.stringify(graph)+'\n');
console.log({coverage,total});
