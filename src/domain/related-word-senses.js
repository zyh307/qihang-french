import {confusablePeers} from './choice-confusables.js';
import nuances from '../lexicon/meaning-nuances.json' with {type:'json'};
import {nuancesFor,nuanceWordKey} from './meaning-nuances.js';
import {splitChoiceSenses,semanticLabel} from './choice-semantic-core.js';
import {reviewedSemanticGroups} from './choice-semantic-groups.js';
import {readingSpellings,grammaticalKind,reviewedReading,distinctReadings,independentNounSenses} from './word-readings.js';
import {vocabularyIdentity,preferVocabularyEntry} from './vocabulary-identity.js';
import {dictionaryEntry} from './quick-import.js';
import {primaryMeaning,primaryMeaningOptions,senseSignature} from './meanings.js';
import {isVocabularyPhrase,vocabularyPhraseTokens,isBasicPhraseWord} from './word-display.js';
import {searchLemmas,participleLemmas,isIndexedLemma,inflectionReferences} from '../conjugation/search.js';
import {definitionText} from './definition-text.js';
import pluralForms from '../lexicon/notebook-plurals.json' with {type:'json'};
import wordFamilies from '../lexicon/word-families.json' with {type:'json'};
import variants from '../lexicon/spelling-variants.json' with {type:'json'};
import phraseMeanings from '../lexicon/phrase-meanings.json' with {type:'json'};

const rowIndexes=new WeakMap(),libraryIndexes=new WeakMap();
function add(index,names,entry){for(const name of names){if(!index.has(name))index.set(name,[]);index.get(name).push(entry);}}
function wordIndexes(rows,library){
 let dictionary=rowIndexes.get(rows);
 if(!dictionary){dictionary=new Map();for(const row of rows)if(!inflectionReferences(row).length)add(dictionary,readingSpellings(row),row);rowIndexes.set(rows,dictionary);}
 let courses=libraryIndexes.get(library);
 if(!courses){courses=new Map();for(const p of library)for(const w of p.words)if(!w.conjugation&&!inflectionReferences(w).length)add(courses,readingSpellings(w),{p,w});libraryIndexes.set(library,courses);}
 return {dictionary,courses};
}
const dictionaryPackage={dictionary:true,book:{id:'dictionary',title:'词库 · Dictionnaire'},lesson:{id:'all',title:'词库',order:1,version:1}};
const dictionaryResult=row=>({p:dictionaryPackage,w:dictionaryEntry(row),dictionaryRow:row});
const formReference=/^(?:[（(][^()（）]*[）)]\s*)?([\p{Script=Latin}][\p{Script=Latin}\p{M}'’-]*)(?:\s*[（(][^()（）]*[）)])?\s*的\s*(变位|过去分词|现在分词|复数|阴性|阳性)(?:单数|复数)?(?:形态|形式|形)?[。．.]*(?:[：:].+)?$/u;
const fullNames=new Map(Object.entries({
 rh:'ressources humaines',rer:'réseau express régional',smic:'salaire minimum interprofessionnel de croissance',
 pgcd:'plus grand commun diviseur',ppcm:'plus petit commun multiple',cqfd:"ce qu'il fallait démontrer",
 gps:'système de positionnement par satellites',tv:'télévision',fac:'faculté',no:'numéro',
 svp:"s'il vous plaît",bcp:'beaucoup',mdr:'mort de rire',dsl:'désolé',qqn:"quelqu'un",qqch:'quelque chose',bjr:'bonjour',
}));
export function baseWordEntry(rows,library,word){
 if(!word||word.conjugation||isVocabularyPhrase(word))return null;
 const head=w=>written(w.lexiconWord||w.word||w.forms?.[0]?.text||'').replace(/^(?:(?:un|une|le|la|les|des) |l')/u,'');
 const current=head(word),kind=grammaticalKind(word.sourcePos||word.pos);
 if(!current)return null;
 const targets=new Map();
 const full=fullNames.get(current);
 if(full){
  const {courses,dictionary}=wordIndexes(rows,library);
  const course=courses.get(full)?.find(entry=>!entry.w.studyDisabled);
  const row=dictionary.get(full)?.[0];
  if(course||row)return {...(course||dictionaryResult(row)),lemma:full,abbreviation:true};
 }
 if(word.baseLemma)targets.set(written(word.baseLemma),word.basePos||kind);
 else{
  if(kind==='v'&&isIndexedLemma(current))return null;
  for(const lemma of inflectionReferences(word))targets.set(lemma,'v');
  for(const gloss of independentNounSenses(word)?.meanings||word.meanings||[]){
   const match=definitionText(gloss).match(formReference);
   if(!match)continue;
   if(kind!=='v'&&['变位','过去分词','现在分词'].includes(match[2]))continue;
   targets.set(written(match[1]),kind);
  }
 }
 targets.delete(current);
 const explicit=targets.size>0;
 if(!explicit){
  if(kind==='v')for(const lemma of searchLemmas(current))targets.set(lemma,'v');
  for(const {lemma,kind:pos} of singularsFor(current)){
   if(pos===kind&&pluralForms[pos+':'+lemma]?.includes(current))targets.set(lemma,kind);
  }
 }
 targets.delete(current);
 if(targets.size!==1)return null;
 const [lemma,pos]=targets.entries().next().value;
 const {courses,dictionary}=wordIndexes(rows,library);
 const eligible=w=>{
  const other=grammaticalKind(w.sourcePos||w.pos);
  return head(w)===lemma&&!w.studyDisabled&&!w.baseLemma&&(other===pos||explicit&&['art','pron','dét'].includes(pos)&&['art','pron','dét'].includes(other));
 };
 let best=null;
 for(const entry of courses.get(lemma)||[])if(eligible(entry.w)&&preferVocabularyEntry(entry,best))best=entry;
 const row=!best&&dictionary.get(lemma)?.find(eligible);
 return best||row?{...(best||dictionaryResult(row)),lemma}:null;
}
export function relatedWordSenses(rows,library,word){
 if(!word||word.conjugation)return [];
 const {dictionary,courses}=wordIndexes(rows,library);
 const found=new Map(),kind=grammaticalKind(word.pos),reading=reviewedReading(word);
 const consider=entry=>{
  if(!entry.w.pos)return;
  if(grammaticalKind(entry.w.pos)===kind&&!distinctReadings(reading,reviewedReading(entry.w)))return;
  const identity=vocabularyIdentity(entry.w);if(identity&&preferVocabularyEntry(entry,found.get(identity)))found.set(identity,entry);
 };
 for(const name of readingSpellings(word)){
  for(const entry of courses.get(name)||[])consider(entry);
  for(const row of dictionary.get(name)||[])consider(dictionaryResult(row));
 }
 const visible=new Map();
 for(const entry of found.values()){
  const senses=primaryMeaningOptions(entry.w).map(senseSignature).filter(Boolean).sort().join(';');
  const label=grammaticalKind(entry.w.pos)+'|'+senses;
  if(preferVocabularyEntry(entry,visible.get(label)))visible.set(label,entry);
 }
 return [...visible.values()];
}

// The conjugation search index only covers the exercise tenses.
const extraVerbForms=new Map([
 ['étant','être'],['ayant','avoir'],['auront','avoir'],['diras','dire'],['direz','dire'],
 ['donnant','donner'],['est','être'],['sont','être'],['a','avoir'],
]);
function adjectiveBases(token){
 const singular=token.replace(/s$/u,'');
 if(!singular.endsWith('e'))return [];
 return [singular.slice(0,-1),...[
  ['ère','er'],['ive','if'],['euse','eux'],['elle','el'],['enne','en'],['onne','on'],['sse','s'],
  ['trice','teur'],['blanche','blanc'],['publique','public'],['longue','long'],['fraîche','frais'],
 ].filter(([end])=>singular.endsWith(end)).map(([end,base])=>singular.slice(0,-end.length)+base)];
}
const written=value=>value.normalize('NFC').toLocaleLowerCase('fr').replace(/[’‘]/gu,"'").replace(/[‐‑]/gu,'-');
const familyIndex=new Map();
// A spelling may have unrelated readings, e.g. chat (animal) and chat (online).
const familyKey=(name,kind,reading)=>reading?'id:'+reading:kind+'|'+name;
for(const family of [...variants,...wordFamilies])for(const [name,kind,,reading] of family)add(familyIndex,[familyKey(name,kind,reading)],family);
const familyKinds=new Set(['n','adj','v','adv']);
const familyGlosses=w=>splitChoiceSenses([w.primaryMeaning,...(w.meanings||[])])
 .map(term=>term.replace(/[的地]$/u,'')).filter(term=>/^\p{Script=Han}{2,10}$/u.test(term));

export function relatedWordFamily(rows,library,word){
 if(!word||word.conjugation||word.studyDisabled)return [];
 const kind=grammaticalKind(word.sourcePos||word.pos),spellings=readingSpellings(word);
 const reading=reviewedReading(word)?.id;
 const families=new Set(spellings.flatMap(name=>familyIndex.get(familyKey(name,kind))||[]));
 if(reading)for(const family of familyIndex.get('id:'+reading)||[])families.add(family);
 if(!families.size&&!familyKinds.has(kind))return [];
 const {dictionary,courses}=wordIndexes(rows,library),found=new Map(),identity=vocabularyIdentity(word);
 for(const family of families)for(const [name,pos,gloss,target] of family){
  if(pos===kind&&spellings.includes(name))continue;
  const matches=w=>!w.studyDisabled&&grammaticalKind(w.sourcePos||w.pos)===pos&&(!target||reviewedReading(w)?.id===target);
  const best=(courses.get(name)||[]).reduce((pick,entry)=>matches(entry.w)&&preferVocabularyEntry(entry,pick)?entry:pick,null);
  const row=!best&&dictionary.get(name)?.find(matches);
  const entry=best||(row&&dictionaryResult(row));
  if(!entry)continue;
  const key=vocabularyIdentity(entry.w);
  if(key&&key!==identity&&!found.has(key))found.set(key,{...entry,gloss});
 }
 // Same spelling alone is insufficient: e.g. a noun and an unrelated adjective.
 if(familyKinds.has(kind)){
  let meanings;
  const consider=(candidate,course)=>{
   const pos=grammaticalKind(candidate.sourcePos||candidate.pos);
   if(pos===kind||!familyKinds.has(pos)||candidate.studyDisabled)return;
   meanings??=new Set(familyGlosses(word));
   if(!familyGlosses(candidate).some(term=>meanings.has(term)))return;
   const entry=course||dictionaryResult(candidate),key=vocabularyIdentity(entry.w);
   if(key&&key!==identity&&!found.has(key))found.set(key,entry);
  };
  for(const name of spellings){
   for(const entry of courses.get(name)||[])consider(entry.w,entry);
   for(const row of dictionary.get(name)||[])consider(row);
  }
 }
 return [...found.values()];
}

let phraseSingulars;
function singularsFor(token){
 if(!/[sx]$/u.test(token))return [];
 if(!phraseSingulars){
  phraseSingulars=new Map();
  for(const [key,forms] of Object.entries(pluralForms)){
   const separator=key.indexOf(':'),kind=key.slice(0,separator);
   const lemma=key.slice(separator+1);
   for(const form of forms)if(form!==lemma)add(phraseSingulars,[written(form)],{lemma,kind});
  }
 }
 return [...(phraseSingulars.get(token)||[]),...['n','adj','pron'].map(kind=>({lemma:token.slice(0,-1),kind}))];
}

// A phrase may use an inflected adjective that also exists as a separate noun.
// Keep the contextual reading on the preview, never on the saved study card.
function phraseReading(tokens){
 const phrase=tokens.join(' ');
 if(Object.hasOwn(phraseMeanings,phrase))return phraseMeanings[phrase];
 const singular=tokens.map(t=>t.replace(/s$/u,'')).join(' ');
 return Object.hasOwn(phraseMeanings,singular)?phraseMeanings[singular]:null;
}
export function relatedPhraseWords(rows,library,word){
 if(!isVocabularyPhrase(word))return [];
 const {dictionary,courses}=wordIndexes(rows,library);
 const own=vocabularyIdentity(word),seen=new Map(),result=[];
 const domain=reviewedReading(word)?.domain;
 function find(name,kind,readingId){
  const plain=entry=>!entry.studyDisabled&&!entry.conjugation&&
   (!kind||grammaticalKind(entry.pos)===kind)&&grammaticalKind(entry.pos)!=='art';
  const dictionaryRows=dictionary.get(name)||[];
  const exactEntry=entry=>plain(entry)&&written(entry.word)===name;
  if(readingId){
   const row=dictionaryRows.find(r=>r.id===readingId&&exactEntry(r));
   return row?dictionaryResult(row):null;
  }
  const specialized=domain&&dictionaryRows.find(entry=>exactEntry(entry)&&reviewedReading(entry)?.domain===domain);
  if(specialized)return dictionaryResult(specialized);
  let best;
  for(const entry of courses.get(name)||[]){
   if(plain(entry.w)&&!isVocabularyPhrase(entry.w)&&vocabularyIdentity(entry.w)!==own&&preferVocabularyEntry(entry,best))best=entry;
  }
  if(best)return best;
  const row=dictionaryRows.find(exactEntry)||dictionaryRows.find(r=>plain(r)&&reviewedReading(r)?.forms.some(f=>f.text===name));
  return row?dictionaryResult(row):null;
 }
 for(const form of word.forms){
  const tokens=vocabularyPhraseTokens(word,form),readings=phraseReading(tokens);
  for(const raw of tokens){
   const token=raw.replace(/^(?:l|d|j|m|t|s|c|n|qu)'/u,'');
   if(readings?.[token]===false)continue;
   const rule=readings?.[token]||readings?.[token.replace(/s$/u,'')]||
    (/^angles?$/u.test(token)&&tokens.length>1?['angle','n','角']:null)||
    (/^nombres?$/u.test(token)&&tokens.length===2?['nombre','n','数']:null);
   if(!Array.isArray(rule)&&isBasicPhraseWord(token))continue;
   const verb=token.replace(/-(?:t-)?(?:je|tu|il|elle|on|nous|vous|ils|elles|ce)$/u,'');
   const knownVerb=extraVerbForms.get(verb);
   const entry=Array.isArray(rule)?find(rule[0],rule[1],rule[3]):
    (knownVerb&&find(knownVerb,'v'))||find(token)
    ||singularsFor(token).map(({lemma,kind})=>find(lemma,kind)).find(Boolean)
    ||adjectiveBases(token).map(base=>find(base,'adj')).find(Boolean)
    ||[...participleLemmas(verb),...searchLemmas(verb)].map(lemma=>find(lemma,'v')).find(Boolean);
   if(!entry)continue;
   const key=vocabularyIdentity(entry.w);
   if(!key||key===own)continue;
   const lemma=grammaticalKind(entry.w.pos)==='v'&&readingSpellings(entry.w)[0];
   const headword=lemma&&lemma!==token?token+' → '+lemma:token;
   const gloss=Array.isArray(rule)?rule[2]:matchedPhraseGloss(entry.w,word);
   const previous=seen.get(key);
   if(previous){
    if(!previous.headword.split(' / ').includes(headword))previous.headword+=' / '+headword;
    continue;
   }
   const item={...entry,headword};
   if(rule?.[4])item.contextPos=rule[4];
   if(gloss)Object.assign(item,{gloss,phraseContext:{gloss,example:form.example}});
   seen.set(key,item);
   result.push(item);
  }
 }
 return result;
}

// Only select an unambiguous secondary sense already present in the translation.
function matchedPhraseGloss(component,phrase){
 // An idiom's entire translation is not evidence for one of its words.
 const translations=primaryMeaning(phrase).split(/[；，、。！？]/u).map(s=>s.trim());
 const matches=(component.meanings||[]).flatMap(value=>value.split(/[；，、]/u)).filter(sense=>
  /^\p{Script=Han}{2,8}$/u.test(sense)&&translations.some(t=>t!==sense&&t.includes(sense)));
 return matches.length===1&&!primaryMeaning(component).includes(matches[0])?matches[0]:'';
}

const synonymGroups=[
 ['n','salle de bain','salle de bains',"salle d'eau"],['n','douche','bain'],['n','meuble','mobilier'],
 ['adj','heureux','content','ravi'],
 ['adj','beau','joli'],
 ['adj','triste','malheureux'],
 ['adj','petit','minuscule'],
 ['v','commencer','débuter'],
 ['v','finir','terminer','achever'],
 ['v','choisir','sélectionner'],
 ['v','aider','assister'],
 ['n','commerce','magasin','boutique'],
 ['n','maison','habitation','logement'],
 ['n','menu','carte'],['n','jour','journée'],['n','an','année'],['n','soir','soirée'],
 ['n','fleuve','rivière'],['n','emploi','métier','profession'],['n','souvenir','mémoire'],
 ['v','connaître','savoir'],['v','écouter','entendre'],['v','regarder','voir'],
];
const confusableGroups=[
 ['n','glace','glaçon','sorbet'],['n','pot','boîte','bocal'],
 ['v','apporter','emporter','amener','emmener'],
 ['n','bibliothèque','librairie'],['n','verre','gobelet','tasse'],
];
function relationIndex(groups){
 const index=new Map();
 for(const [kind,...names] of groups)for(const name of names){
  const key=kind+'|'+name, peers=index.get(key)||new Set();
  for(const other of names)if(other!==name)peers.add(other);
  index.set(key,peers);
 }
 return index;
}
const synonymIndex=relationIndex(synonymGroups),confusableIndex=relationIndex(confusableGroups);
// Identical Chinese glosses can hide differences that matter in French.
const chinesePeers=new Map();
for(const [name,senses] of Object.entries(nuances))for(const {match,gloss} of senses){
 for(const term of match){
  if(!chinesePeers.has(term))chinesePeers.set(term,new Map());
  chinesePeers.get(term).set(name,gloss);
 }
}
const iceSense=word=>!['lex-glace-miroir','lex-glace-froideur'].includes(reviewedReading(word)?.id);
const glossIndexes=new WeakMap();
const similarGlosses=new Map();
for(const group of reviewedSemanticGroups){
 const terms=group.map(semanticLabel);
 for(const term of terms){
  if(!similarGlosses.has(term))similarGlosses.set(term,new Set());
  for(const other of terms)similarGlosses.get(term).add(other);
 }
}
function glossIndex(source,isLibrary){
 if(glossIndexes.has(source))return glossIndexes.get(source);
 const index=new Map();
 function insert(w,p){
  if(w.conjugation||w.studyDisabled||inflectionReferences(w).length)return;
  const kind=grammaticalKind(w.sourcePos||w.pos);
  const terms=splitChoiceSenses([w.primaryMeaning,...(w.meanings||[])]);
  const entry=p?{p,w}:{row:w};
  for(const term of new Set(terms)){
   if(!/^\p{Script=Han}{1,12}$/u.test(term))continue;
   const key=kind+'|'+term;
   if(!index.has(key))index.set(key,[]);
   index.get(key).push(entry);
  }
 }
 if(isLibrary){for(const p of source)for(const w of p.words)insert(w,p);}
 else{for(const row of source)insert(row);}
 glossIndexes.set(source,index);
 return index;
}
const ambiguousTerms=new Set(['复数','天']);
function similarTerms(word){
 // Homographs such as 天 (day / sky) need an explicit relationship.
 const terms=new Set(splitChoiceSenses(primaryMeaning(word)).filter(term=>!ambiguousTerms.has(term)));
 for(const term of [...terms])for(const other of similarGlosses.get(term)||[])terms.add(other);
 return terms;
}
function chineseComparisons(rows,library,word,spellings,terms){
 const kind=grammaticalKind(word.sourcePos||word.pos);
 const found=new Map(),seen=new Set();
 for(const index of [glossIndex(library,true),glossIndex(rows,false)]){
  for(const term of terms)for(const item of index.get(kind+'|'+term)||[]){
   if(seen.has(item))continue;
   seen.add(item);
   const candidate=item.w||item.row;
   if(readingSpellings(candidate).some(name=>spellings.includes(name)))continue;
   const entry=item.w?item:dictionaryResult(item.row);
   const identity=vocabularyIdentity(entry.w);
   if(!splitChoiceSenses(primaryMeaning(entry.w)).some(value=>terms.has(value)))continue;
   if(identity&&preferVocabularyEntry(entry,found.get(identity)))found.set(identity,entry);
  }
 }
 return found;
}
function relatedForm(a,b){
 if(!a||!b)return false;
 if(a===b||fullNames.get(a)===b||fullNames.get(b)===a)return true;
 const [short,long]=a.length<b.length?[a,b]:[b,a];
 if(short.length<3)return false;
 return [short+'s',short+'e',short+'es',short+short.at(-1)+'e',short.replace(/eur$/u,'euse'),short.replace(/teur$/u,'trice'),short.replace(/if$/u,'ive'),short.replace(/er$/u,'ère')].includes(long);
}
function uniqueHeadwords(entries,excluded){
 const result=[];
 for(const entry of entries){
  const name=nuanceWordKey(entry.w);
  if(!name||[...excluded].some(base=>relatedForm(name,base)))continue;
  excluded.add(name);
  result.push(entry);
 }
 return result;
}
export function relatedSynonyms(rows,library,word,kindOfLink){
 if(!word||word.conjugation)return [];
 const kind=grammaticalKind(word.pos),spellings=readingSpellings(word);
 const synonyms=kindOfLink==='synonyms',terms=similarTerms(word);
 const comparable=chineseComparisons(rows,library,word,spellings,terms);
 const excluded=new Set([nuanceWordKey(word),...spellings]);

 if(!iceSense(word))return synonyms?uniqueHeadwords(comparable.values(),excluded):[];
 const peers=index=>new Set(spellings.flatMap(name=>[...(index.get(kind+'|'+name)||[])])
  .filter(name=>!spellings.includes(name)).map(name=>kind+'|'+name));
 const semantic=peers(synonymIndex);
 const notes=new Map();
 for(const source of spellings){
  for(const sense of nuancesFor(word,source))for(const term of sense.match){
   if(ambiguousTerms.has(term))continue;
   for(const [peer,gloss] of chinesePeers.get(term)||[]){
    if(!spellings.includes(peer)){notes.set(peer,gloss);semantic.add(kind+'|'+peer);}
   }
  }
 }
 if(spellings.includes('carte')&&notes.has('menu'))notes.set('menu',nuances.menu.find(row=>row.match.includes('套餐')).gloss);
 const related=synonyms?semantic:peers(confusableIndex);
 if(!synonyms){
  for(const {w} of comparable.values())excluded.add(nuanceWordKey(w));
  comparable.clear();
  notes.clear();
  for(const peer of confusablePeers(word))related.add(peer);
  for(const peer of semantic)related.delete(peer);
 }
 if(!related.size)return uniqueHeadwords(comparable.values(),excluded);
 const {dictionary,courses}=wordIndexes(rows,library);
 const explicit=[...related].flatMap(key=>{
  const [partOfSpeech,name]=key.split('|');
  const matches=(courses.get(name)||[]).filter(entry=>!entry.w.studyDisabled&&iceSense(entry.w)&&grammaticalKind(entry.w.pos)===partOfSpeech);
  const best=matches.reduce((pick,entry)=>preferVocabularyEntry(entry,pick)?entry:pick,null);
  if(best)return [{...best,gloss:notes.get(name)}];
  const row=dictionary.get(name)?.find(row=>iceSense(row)&&grammaticalKind(row.pos)===partOfSpeech);
  return row?[{...dictionaryResult(row),gloss:notes.get(name)}]:[];
 });
 for(const entry of explicit){
  if(!synonyms&&(readingSpellings(entry.w).some(name=>semantic.has(grammaticalKind(entry.w.pos)+'|'+name))||
    splitChoiceSenses(primaryMeaning(entry.w)).some(term=>terms.has(term))))continue;
  const key=vocabularyIdentity(entry.w);
  if(!entry.gloss){
   const current=primaryMeaning(entry.w);
   const sense=nuancesFor(entry.w).find(row=>row.match.some(term=>current.includes(term))||current.includes(row.gloss));
   if(sense)entry.gloss=sense.gloss;
  }
  if(!comparable.has(key)||entry.gloss)comparable.set(key,entry);
 }
 return uniqueHeadwords(comparable.values(),excluded);
}
