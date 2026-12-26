// Compile once per vocabulary build so answering needs only a lookup.
import fs from 'node:fs/promises';
import {applyMeaningCorrections,questionMeaning} from '../src/domain/meanings.js';
import {hasMeaningNuance} from '../src/domain/meaning-nuances.js';
import {reviewedSemanticGroups} from '../src/domain/choice-semantic-groups.js';
import {dictionaryNotebookEntrySteps} from '../src/domain/quick-import.js';
import {mergeVocabularyDictionary,mergeVocabularyContent} from '../src/domain/vocabulary-merge.js';
import {applyDictionaryReadings} from '../src/domain/word-readings.js';
import {applyFosDictionary} from '../src/domain/fos-content.js';
import {spellingParts,isPlural} from '../src/domain/word-display.js';
import {promptKey,distinctiveSpellingHint} from '../src/domain/spelling-hint.js';

const root=new URL('../src/',import.meta.url);
const read=async name=>JSON.parse(await fs.readFile(new URL(name,root),'utf8'));
const {library}=await read('lexicon/vocabulary-content.json');
applyMeaningCorrections({library});
mergeVocabularyContent({library});
const {entries}=await read('static/lexicon/french.json');
const rows=mergeVocabularyDictionary(applyDictionaryReadings(applyFosDictionary(entries)),library);
const steps=dictionaryNotebookEntrySteps(rows,{library,progress:{},favorites:{}},{query:''});
let result;do{result=steps.next();}while(!result.done);
const groups=new Map();
for(const {w} of result.value){
 if(w.conjugation||w.studyDisabled)continue;
 for(const form of w.forms){
  if(form.tested===false||form.questionHint)continue;
  const label=questionMeaning(w,form);
  if(!label||hasMeaningNuance(w,label))continue;
  const key=promptKey(w.pos,label,isPlural(w,form));
  const answer=spellingParts(w,form).answer;
  if(!answer)continue;
  if(!groups.has(key))groups.set(key,new Map());
  groups.get(key).set(answer,w.id);
 }
}
// Link reviewed synonyms directly. Do not propagate through a polysemous term.
const aliases=new Map();
for(const cluster of reviewedSemanticGroups){
 const terms=cluster.map(term=>promptKey('',term).slice(1));
 for(const term of terms){
  if(!aliases.has(term))aliases.set(term,new Set());
  for(const peer of terms)aliases.get(term).add(peer);
 }
}
const index={},unresolved=[];
for(const [key,own] of groups){
 const [pos,term]=key.split('|'),peers=new Map(own);
 for(const other of aliases.get(term)||[])for(const [name,id] of groups.get(pos+'|'+other)||[])peers.set(name,id);
 if(new Set(peers.values()).size<2)continue;
 index[key]=[...peers.keys()].sort();
 for(const [name,id] of own){
  const others=[...peers].filter(([,v])=>v!==id).map(([text])=>text);
  const canonical=s=>s.toLowerCase().replace(/[\s‐‑-]+/gu,' ');
  if(others.some(p=>canonical(p)!==canonical(name))&&!distinctiveSpellingHint(name,others))unresolved.push([key,name,others]);
 }
}
await fs.writeFile(new URL('lexicon/spelling-hint-groups.json',root),JSON.stringify(index)+'\n');
console.log('Spelling prompts',JSON.stringify({words:result.value.length,groups:Object.keys(index).length,unresolved:unresolved.length}));
if(process.argv.includes('--show-ambiguous'))for(const row of unresolved)console.log(row.join(' '));
