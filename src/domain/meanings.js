import reviewedExamples from '../lexicon/reviewed-example-meanings.json' with {type:'json'};
import contextualMeanings from '../lexicon/contextual-primary-meanings.json' with {type:'json'};
import {definitionText,chineseDefinition} from './definition-text.js';
import definitionCorrections from '../lexicon/reviewed-definition-corrections.json' with {type:'json'};
import exampleCorrections from '../lexicon/dictionary-example-corrections.json' with {type:'json'};
import defaultSenses from '../lexicon/default-primary-meanings.json' with {type:'json'};
import {refinedSense,refinedPrimary,nuanceWordKey} from './meaning-nuances.js';
import {applyFormRelations} from './form-relations.js';
import {applyReviewedReading,applyStoredNumberReading,reviewedReading,grammaticalKind} from './word-readings.js';
import {preferredNounAudio} from './word-display.js';
const glossLabel=value=>String(value||'').trim()==='DIY'?'手工制作，家居修缮（DIY）':value;
function shortSense(value){
 const original=definitionText(glossLabel(value)),short=original.replace(/^[1-9]\.\s*/u,'').replace(/［[^］]*］|【[^】]*】|\[[^\]]*\]|〈[^〉]*〉|（[^）]*）|\([^)]*\)/g,'').split(/(?:adv|adj|n|v|loc|prép|art)\./i)[0].split(/[；;\n]/)[0].trim();
 return !/\p{Script=Han}/u.test(short)&&/\p{Script=Han}/u.test(original)?original:short;
}
function senseTerms(value,exercise=false){
 const text=String(value).trim(),terms=[],closing=[],pairs={'(':')','（':'）','[':']','［':'］','【':'】','〈':'〉'};
 let start=0;
 for(let i=0;i<text.length;i++){
  const char=text[i];
  if(pairs[char])closing.push(pairs[char]);
  else if(char===closing.at(-1))closing.pop();
  else if(!closing.length&&(/[，,、]/u.test(char)||exercise&&/[；;／/\n]/u.test(char)||/[／/]/u.test(char)&&/\p{Script=Han}/u.test(text[i-1]||'')&&/\p{Script=Han}/u.test(text[i+1]||''))){terms.push(text.slice(start,i).trim());start=i+1;}
 }
 terms.push(text.slice(start).trim());
 return terms.filter(Boolean);
}
function splitSenseChunks(value){
 const terms=senseTerms(value),chunks=[];
 if(terms.length<=3)return [String(value).trim()].filter(Boolean);
 for(let index=0;index<terms.length;index+=3){
  chunks.push(terms.slice(index,index+3).join('，'));
 }
 return chunks;
}
export function meaningPoints(word){
 return [...new Set((word?.meanings||[]).flatMap(value=>definitionText(glossLabel(value)).split(/[；;\n\r•●▪]+/u)).map(value=>definitionText(value).replace(/^(?:[-–—]\s+|\d+[.、．)]\s*|[①②③④⑤⑥⑦⑧⑨⑩]\s*)/u,'')).filter(value=>/\p{Script=Han}/u.test(value)).flatMap(splitSenseChunks).map(value=>refinedSense(word,value)))];
}
const exampleKey=text=>String(text||'').normalize('NFC').replaceAll('’',"'").replace(/\s+/g,' ').trim();
export function reviewedExampleFor(key,fr){
 return reviewedExamples[key+'\n'+exampleKey(fr)]||reviewedExamples[key];
}
function meaningOfExample(word,example){
 if(!example?.fr)return '';

 const key=word.lexiconWord||word.word||word.forms?.[0]?.text?.replace(/^(?:un|une|le|la)\s+/i,''),reviewed=reviewedExampleFor(key,example.fr);
 return reviewed&&exampleKey(reviewed.fr)===exampleKey(example.fr)?reviewed.meaning:String(example.meaning||'').trim();
}
export function exampleMeaning(word){
 return meaningOfExample(word,word?.forms?.find(f=>f.example?.fr)?.example||word?.example);
}
function senseForPrimary(word,points){
 const chosen=splitSenseChunks(shortSense(word?.primaryMeaning))[0];
 if(!/\p{Script=Han}/u.test(chosen||''))return '';
 if(!chosen)return '';
 if(chosen===exampleMeaning(word))return chosen;
 // Old versions offered individual synonyms. Resolve those choices back to
 // their complete sense, without turning commas inside a sense into options.
 return points.find(value=>value===chosen)||points.find(value=>value.split(/[，,、]/u).some(part=>part.trim()===chosen))||chosen;
}
function mainSense(word,full){
 if(word?.primaryMeaningChosen&&/(?:\p{Script=Han}|^\d+(?:[.,]\d+)?$)/u.test(word.primaryMeaning||''))return refinedSense(word,word.primaryMeaning);
 const points=full.map(shortSense).filter(Boolean),chosen=senseForPrimary(word,points);
 return refinedPrimary(word,exampleMeaning(word)||chosen||points[0]||String(word?.meanings?.[0]||'').trim());
}
export const MAX_PRIMARY_MEANINGS=3;
const defaultHeadwords=new Set(Object.keys(defaultSenses).map(key=>key.split('#')[0]));
function defaultsFor(word){
 if(!word||word.conjugation)return [];
 if(word.curriculumAuthority?.book==='fos1'&&word.curriculumAuthority.lesson==='L04'&&word.sourceText==='une unité')return [];
 const key=grammaticalKind(word.pos)+':'+nuanceWordKey(word);
 if(!defaultHeadwords.has(key))return [];
 const reading=reviewedReading(word);
 const values=defaultSenses[reading?key+'#'+reading.id:key];
 return values?[...new Set(values.map(value=>refinedSense(word,value)))]:[];
}
function rawSelectedMeanings(word){
 if(!word)return [];
 if(word.primaryMeaningChosen&&Array.isArray(word.primaryMeanings)&&word.primaryMeanings.length){
  return [...new Set(word.primaryMeanings.filter(Boolean).map(value=>refinedSense(word,value)))].filter(Boolean).slice(0,MAX_PRIMARY_MEANINGS);
 }
 const main=mainSense(word,meaningPoints(word));
 if(word.primaryMeaningChosen)return main?[main]:[];
 const defaults=defaultsFor(word);
 if(!defaults.length)return main?[main]:[];
 return defaults.includes(main)?[main,...defaults.filter(sense=>sense!==main)]:defaults;
}
export function selectedMeanings(word){
 const values=rawSelectedMeanings(word).map(value=>value.replace(/[。.．]+$/u,''));
 if(values.length<2&&!/[，,、／/]/u.test(values[0]||''))return values;
 return distinctSenseOptions(values[0],values.slice(1));
}
export const primaryMeaning=word=>selectedMeanings(word).join('；');
export function selectedExample(word){
 const forms=word.forms||[],examples=forms.filter(f=>f.example?.fr);
 const source=forms.find(f=>f.source)?.source;
 if(!examples.length)return {source};
 const keys=value=>senseTerms(shortSense(refinedSense(word,value||''))).map(senseKey);
 const selected=new Set(selectedMeanings(word).flatMap(keys));
 const matches=value=>keys(value).some(key=>selected.has(key));
 const tagged=examples.find(f=>matches(meaningOfExample(word,f.example)));
 const allowDefault=!word.primaryMeaningChosen||matches(word.primaryMeaningBeforeChoice||word.meanings?.[0]);
 const form=tagged||(allowDefault&&examples.find(f=>!meaningOfExample(word,f.example)));
 const example=form?.example;
 const fix=example?.fr&&reviewedExampleFor(nuanceWordKey(word),example.fr);
 const translated=fix?.zh&&exampleKey(fix.fr)===exampleKey(example.fr)?{...example,zh:fix.zh}:example;
 return {example:translated,source:form?.source||source};
}
export function exerciseGloss(value){
 const terms=senseTerms(value,true);
 return terms.length>2?terms.slice(0,2).join('，'):value;
}
export function choiceGloss(value){
 const short=String(value||'').split(/[；;\r\n]+/u).map(shortSense).filter(Boolean).map(exerciseGloss);
 return [...new Set(short)].slice(0,MAX_PRIMARY_MEANINGS).join('；');
}
const pairedPersonMeanings=new Map([
 ['未婚夫/未婚妻',['未婚夫','未婚妻']],['鳏夫/寡妇',['鳏夫','寡妇']],['丈夫/妻子',['丈夫','妻子']],
 ['爸爸/妈妈',['爸爸','妈妈']],['独生子/独生女',['独生子','独生女']],['继父/继母',['继父','继母']],
 ['岳父/岳母',['岳父','岳母']],['公公/婆婆',['公公','婆婆']],['祖父/祖母',['祖父','祖母']],
 ['孙子/孙女',['孙子','孙女']],['失业男子/失业妇女',['失业男子','失业妇女']],
]);
export function questionMeaning(word,form){
 return questionSense(word,form).replace(/[。.．]+$/u,'');
}
function questionSense(word,form){
 const selected=selectedMeanings(word);
 const genderForm=!!form?.gender&&word.forms?.some(other=>other.gender&&other.gender!==form.gender&&other.meaning!==form.meaning);
 const useForm=form?.meaning&&(genderForm||!word.primaryMeaningChosen&&selected.length<2);
 if(!useForm&&selected.length>1)return selected.join('；');
 const meaning=useForm?refinedPrimary(word,form.meaning):selected[0]||'';
 const pair=form?.gender&&pairedPersonMeanings.get(meaning.replace(/\s+/gu,'').replaceAll('／','/'));
 return pair&&['m','f'].includes(form.gender)?pair[form.gender==='f'?1:0]:exerciseGloss(meaning);
}
export const choiceQuestionMeaning=(word,form)=>choiceGloss(questionMeaning(word,form));
const synonymousTerm=new Map([
 ['夏季','夏天'],['秋季','秋天'],['春季','春天'],['冬季','冬天'],
 ['电脑','计算机'],['事实上','实际上'],['同僚','同事'],['太空旅行者','宇航员'],
]);
const senseKey=value=>{
 const shown=/\p{Script=Latin}/u.test(value)?chineseDefinition(value)||value:value;
 const clean=shown.normalize('NFKC').replace(/^\s*\[(?:阴|阳|阴性|阳性|名词|动词|形容词)\]\s*/u,'').replace(/[\s。．.!！?？]+$/gu,'').trim();
 return synonymousTerm.get(clean)||clean;
};
export const senseSignature=value=>[...new Set(senseTerms(value).map(senseKey).filter(Boolean))].sort().join('|');
export function distinctSenseOptions(main,points){
 const claimed=new Set(),result=[];
 for(const point of [main,...points]){
  if(!point)continue;
  const terms=senseTerms(point),novel=terms.filter(term=>{
   const key=senseKey(term);if(!key||claimed.has(key))return false;
   claimed.add(key);return true;
  });
  if(novel.length)result.push(novel.length===terms.length?point:novel.join('，'));
 }
 return result;
}
export function primaryMeaningOptions(word){
 const points=meaningPoints(word);
 const chosen=selectedMeanings(word);
 const example=refinedSense(word,exampleMeaning(word));
 const previous=word?.primaryMeaningChosen&&word.primaryMeaningBeforeChoice?[refinedSense(word,word.primaryMeaningBeforeChoice)]:[];
 return distinctSenseOptions(chosen[0]||'',[...chosen.slice(1),...defaultsFor(word),mainSense(word,points),example,...points,...previous]);
}
export function applyCurriculumGloss(w){
  const curriculumKey=w.lexiconWord||w.forms?.[0]?.text?.replace(/^(?:un|une|le|la|les|des)\s+/i,''),curriculumFix=reviewedExampleFor(curriculumKey,w.forms.find(f=>f.example?.fr)?.example.fr);
  if(curriculumFix?.applyToCurriculum&&w.forms.some(f=>exampleKey(f.example?.fr)===exampleKey(curriculumFix.fr))){
   if(JSON.stringify(w.meanings)===JSON.stringify(curriculumFix.previousMeanings))w.meanings=[...curriculumFix.meanings];
   for(const f of w.forms)if(exampleKey(f.example?.fr)===exampleKey(curriculumFix.fr)){
    f.example.meaning=curriculumFix.meaning;
    if(curriculumFix.zh){f.example.zh=curriculumFix.zh;f.example.translationOrigin='reviewed';}
   }
   if(!w.primaryMeaningChosen)w.primaryMeaning=curriculumFix.meaning;
  }
}
export function applyMeaningCorrections(data){
 for(const p of data.library)for(const w of p.words){
  applyReviewedReading(w);
  applyStoredNumberReading(w);
  applyFormRelations(w);
  applyCurriculumGloss(w);
  if(w.conjugation)continue;
  if(w.curriculumAuthority||w.headingSupplement){preferredNounAudio(w);continue;}
  const key=w.lexiconWord||w.forms?.[0]?.text?.replace(/^(?:un|une|le|la)\s+/i,'');
  if(w.lexiconWord)for(const f of w.forms){
   const fix=exampleCorrections.find(c=>c.word===key&&exampleKey(c.previousFr)===exampleKey(f.example?.fr));
   if(!fix)continue;
   f.example={fr:fix.fr,zh:fix.zh,meaning:fix.meaning,source:fix.source||'启航法语编写',authored:fix.authored??true,...(fix.url?{url:fix.url}:{}),translationOrigin:'reviewed',audioKey:'tts:'+encodeURIComponent(fix.fr)};
   if(w.provenance)Object.assign(w.provenance,{sentence:fix.url||'',sentenceSource:f.example.source,authored:f.example.authored});
  }
  const definition=definitionCorrections[key];
  const matchesDefinition=definition&&(!definition.pos||definition.pos===w.pos)&&w.lexiconWord&&[definition.previousMeanings,definition.meanings,reviewedExamples[key]?.meanings].some(meanings=>meanings&&JSON.stringify(w.meanings)===JSON.stringify(meanings));
  if(matchesDefinition){
   w.meanings=[...definition.meanings];
   if(definition.invalidMeanings?.includes(w.primaryMeaning))delete w.primaryMeaningChosen;
   if(!w.primaryMeaningChosen)w.primaryMeaning=definition.meaning;
  }
  const reviewed=reviewedExampleFor(key,w.forms.find(f=>f.example?.fr)?.example.fr);
  if(reviewed?.pos&&w.lexiconWord&&(!w.primaryMeaningChosen||reviewed.pos==='adj.')&&w.forms.some(f=>exampleKey(f.example?.fr)===exampleKey(reviewed.fr))){
   w.pos=w.sourcePos=reviewed.pos;
   for(const f of w.forms){
    f.gender=reviewed.gender;f.literal=reviewed.pos!=='n.';
    if(!f.literal&&f.audioKey?.startsWith('tts:'))f.audioKey='tts:'+encodeURIComponent((reviewed.gender==='f'?'une ':'un ')+w.lexiconWord);
   }
  }
  if(reviewed?.invalidMeanings?.includes(w.primaryMeaning)){w.primaryMeaning=reviewed.meaning;delete w.primaryMeaningChosen;}
  if(reviewed?.meanings&&JSON.stringify(w.meanings)===JSON.stringify(reviewed.previousMeanings))w.meanings=[...reviewed.meanings];
  if(reviewed)for(const f of w.forms)if(f.example?.fr&&exampleKey(f.example.fr)===exampleKey(reviewed.fr)){f.example.meaning=reviewed.meaning;if(reviewed.zh){f.example.zh=reviewed.zh;f.example.translationOrigin='reviewed';}}
  if(key==='roman'&&!(w.meaningRevision>=1)){
   w.meanings=['小说',...w.meanings.filter(m=>m!=='小说')];w.pos='n.';w.sourcePos='n.';w.meaningRevision=1;
   for(const f of w.forms){f.gender='m';if(!f.audioKey||f.audioKey.startsWith('tts:'))f.audioKey='tts:'+encodeURIComponent('un roman');}
  }
  if(key==='combien'&&!w.meanings.includes('多久'))w.meanings=['多久','多少','多么',...w.meanings];
  if(!w.primaryMeaningChosen&&!w.curriculumAddition&&(w.lexiconWord||key==='roman'||key==='combien')){
   const context=exampleMeaning(w);
   if(context||matchesDefinition||contextualMeanings[key])w.primaryMeaning=context||(matchesDefinition?definition.meaning:contextualMeanings[key]);
   else if(!/\p{Script=Han}/u.test(w.primaryMeaning||''))w.primaryMeaning=mainSense(w,meaningPoints(w));
  }
  preferredNounAudio(w);
 }
}
