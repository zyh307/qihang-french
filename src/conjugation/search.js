import index from './search-forms.json' with {type:'json'};

import {conjugations} from './catalog.js';
import {conjugationSearchKey,searchVariants} from './search-key.js';
import {definitionText} from '../domain/definition-text.js';

const formGloss=/^([\p{Script=Latin}][\p{Script=Latin}\p{M}'’-]*)\s*的\s*(?:(?:动词|的)?变位|过去分词|现在分词|(?:(?:第[一二三123]人称|单数|复数|直陈式|虚拟式|命令式|条件式|现在时|过去时|将来时|未完成过去时)){2,})(?:形式|形态)?[。．.]*$/iu;
// A homograph with its own meaning remains a vocabulary entry.
export function inflectionReferences(word){
 if(!/^v(?:[.\s]|$)|^verb/iu.test(word?.sourcePos||word?.pos||''))return [];
 const senses=(word.meanings||[]).flatMap(text=>definitionText(text).split(/[；;\n]/u)).map(text=>text.trim()).filter(Boolean);
 const labels=senses.map(text=>text.match(formGloss)?.[1]?.normalize('NFC').toLocaleLowerCase('fr'));
 return labels.length&&labels.every(Boolean)?[...new Set(labels)]:[];
}

let indexedLemmas;
export function isIndexedLemma(query){
 indexedLemmas||=new Set(index.map(([lemma])=>lemma));
 return indexedLemmas.has(query);
}

export function searchLemmas(query){
 const key=conjugationSearchKey(query);
 if(!/^[a-z][a-z '-]*$/u.test(key))return new Set();
 if(/^(?:j'|tu |il |elle |on |ils |elles )?essaye(?:s|nt)?$/u.test(key))return new Set(['essayer']);
 const token='|'+key+'|';
 return new Set(index.filter(([,forms])=>forms.includes(token)).map(([lemma])=>lemma));
}

// Derive agreed participles from attested compound tenses, never from a
// stripped ending alone (e.g. exprimées → exprimé, écrite → écrit).
let participles;
export function participleLemmas(form){
 if(!/[es]$/iu.test(form))return [];
 if(!participles){
  participles=new Map();
  for(const [lemma,forms] of index){
   const base=forms.match(/\|(?:ai|suis) ([a-z]+)\|/u)?.[1];
   if(!base)continue;
   for(const suffix of ['e','s','es']){
    if(suffix==='s'&&base.endsWith('s'))continue;
    const key=base+suffix;
    if(!participles.has(key))participles.set(key,new Set());
    participles.get(key).add(lemma);
   }
  }
 }
 return participles.get(conjugationSearchKey(form))||[];
}

export function matchesSearchLemma(word,lemmas,query){
 if(!lemmas.size)return false;
 if(word.conjugation){
  const {lemma,tense}=word.conjugation;
  if(!lemmas.has(lemma))return false;
  if(!query||!tense)return true;
  const key=conjugationSearchKey(query);
  return Object.entries(conjugations(lemma,tense)).some(([person,raw])=>
   searchVariants(person,raw).some(form=>conjugationSearchKey(form)===key));
 }
 if(!/^v(?:[.\s]|$)|^verb/iu.test(word.pos||word.sourcePos||''))return false;
 return [word.word,word.lexiconWord,...(word.forms||[]).map(form=>form.text)].some(name=>name&&lemmas.has(name.toLocaleLowerCase('fr')));
}
