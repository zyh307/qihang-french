import readings from '../lexicon/word-readings.json' with {type:'json'};
import numberReadings from '../lexicon/reviewed-number-readings.json' with {type:'json'};

const exact=value=>String(value||'').normalize('NFC').replaceAll('’',"'").replace(/^(?:un|une|le|la|les|des)\s+|^l'/iu,'').trim().toLocaleLowerCase('fr');
export const grammaticalKind=value=>String(value||'').trim().toLocaleLowerCase('fr').split(/[.\s]/u)[0];
export const grammaticalLabel=value=>({n:'名词',adj:'形容词',v:'动词',adv:'副词',prép:'介词',pron:'代词',art:'冠词',conj:'连词',interj:'感叹词',loc:'短语',num:'数词'}[grammaticalKind(value)]||'')+' · '+String(value||'');
const byId=new Map(readings.flatMap(row=>[row.id,...(row.legacyIds||[]),...(row.courseIds||[])].map(id=>[id,row])));
const byCourseId=new Map(readings.flatMap(row=>(row.courseIds||[]).map(id=>[id,row])));
const byLegacyChoice=new Map(readings.flatMap(row=>(row.legacyChoices||[]).map(choice=>[choice.id+'|'+choice.meaning,row])));
// Older dictionary rows sometimes used the POS of a homograph. Align only
// confirmed equivalents with their lesson, retaining all original IDs.
const correctedKinds=new Map(Object.entries({
 lex3031e08ef58669ddcd0f:'n.',lexc381f899b7cb3c15960a:'n.',lex5facb2976446d4a179a3:'n.',
 lex78337043234c46af8d3a:'loc.',lexca675581ead45b0092d7:'v.',
 lex44778d82365e4af681c4:'num.',lex2cb4b1431b84ec15d35e:'interj.',lexba10d93b0145b9655434:'interj.',
 w203002:'adv.',w426032:'n.'
}));
function correctedKind(word){
 return correctedKinds.get(word.origin?.wordId||word.id)||correctedKinds.get(word.lexiconId);
}
export function reviewedReading(word){
 if(!word||word.conjugation)return null;
 const savedChoice=word.primaryMeaningChosen&&byLegacyChoice.get(word.lexiconId+'|'+word.primaryMeaning);
 if(savedChoice)return savedChoice;
 const direct=byCourseId.get(word.existing?.word||word.id)||
  byId.get(word.lexicalReading||word.lexiconId||word.id);
 // Installed lessons can have different IDs. A shared spelling must not
 // replace the textbook's part of speech with a dictionary homograph.
 if(direct&&word.curriculumAddition&&direct.id===word.lexiconId&&
    grammaticalKind(word.pos)!==grammaticalKind(direct.pos))return null;
 if(direct)return direct;
 const name=exact(word.lexiconWord||word.word||word.forms?.[0]?.text),kind=grammaticalKind(word.pos);
 if(name==='glace'&&kind==='n'&&
   [word.primaryMeaning,...(word.meanings||[])].some(value=>/^(冰|冰激凌|冰淇淋|冰糕)$/u.test(value)))return byId.get('lex-glace-dessert');
 // Unreviewed homographs are never merged by a guessed suffix or lemma.
 return readings.find(row=>!row.splitSense&&(word.lexiconWord||row.matchSpelling)&&(row.word===name||row.aliases?.includes(name))&&grammaticalKind(row.pos)===kind)||null;
}
export const distinctReadings=(left,right)=>left?.id!==right?.id&&!!(left?.splitSense||right?.splitSense||left&&right);
export function applyReviewedForms(word,row){
 if(!word.forms?.length)return;
 const ids=new Set(word.forms.map(form=>form.id));
 for(const descriptor of row.forms){
  const spoken=row.pos==='n.'?(descriptor.gender==='f'?'une ':'un ')+descriptor.text:descriptor.text;
  const audioKey=descriptor.audioKey||'tts:'+encodeURIComponent(spoken);
  const existing=word.forms.find(form=>exact(form.text)===descriptor.text&&(row.pos!=='n.'||row.forms.length===1||!form.gender||form.gender===descriptor.gender));
  if(existing){
   const bareRecording=existing.literal&&existing.audioKey==='tts:'+encodeURIComponent(descriptor.text);
   if(row.pos==='n.'&&((existing.gender&&existing.gender!==descriptor.gender)||bareRecording))
    Object.assign(existing,{text:descriptor.text,audio:null,audioKey,audioOrigin:'synthesized'});
   existing.gender=descriptor.gender;existing.tested=descriptor.tested;existing.literal=row.pos!=='n.';
   if(descriptor.ipa)existing.ipa=descriptor.ipa;
   if(descriptor.questionHint)existing.questionHint=descriptor.questionHint;
   continue;
  }
  let next=1;while(ids.has(word.id+'-v'+next))next++;
  const id=word.id+'-v'+next;ids.add(id);
  const extra={...descriptor,literal:row.pos!=='n.',audio:null,audioKey};
  const incorrect=word.forms.find(form=>row.pos==='n.'&&form.gender===descriptor.gender&&row.forms.some(other=>other.gender!==descriptor.gender&&other.text===exact(form.text)));
  if(incorrect)Object.assign(incorrect,extra,{audioOrigin:'synthesized'});
  else word.forms.push({id,...extra,studySupplement:true});
 }
 word.forms.sort((left,right)=>row.forms.findIndex(form=>form.text===exact(left.text))-row.forms.findIndex(form=>form.text===exact(right.text)));
}
export function applyReviewedReading(word){
 if(word.headingSupplement&&word.sourceText==='le droit'&&word.lexiconId==='lexa6993f8f3f26eb9a2f2d'){
  // Repair a previously saved adjective on the Inspire 3 law heading.
  delete word.lexicalReading;
  delete word.lexiconId;
  if(word.pos==='adj.'){
   word.pos=word.sourcePos='n.';
   word.meanings=['法律'];
   if(!word.primaryMeaningChosen)word.primaryMeaning='法律';
   word.forms=word.forms.filter(f=>f.id!==word.id+'-f'||f.text!=='droite');
   const base=word.forms.find(f=>f.text==='le droit');
   if(base)base.literal=false;
   delete word.vocabularyMerge;
  }
 }
 const pos=correctedKind(word);
 if(pos&&!word.conjugation)word.pos=word.sourcePos=pos;
 const row=reviewedReading(word);if(!row)return;
 word.lexicalReading=row.id;word.pos=row.pos;word.sourcePos=row.pos;
 word.meanings=[...row.meanings];
 if(row.splitSense){
  const displaced=row.displacedMeanings||[];
  if(displaced.includes(word.primaryMeaning))delete word.primaryMeaningChosen;
  if(displaced.includes(word.primaryMeaningBeforeChoice))delete word.primaryMeaningBeforeChoice;
 }
 if(row.invalidMeanings?.length){
  const invalid=value=>row.invalidMeanings.includes(value);
  if(invalid(word.primaryMeaningBeforeChoice))delete word.primaryMeaningBeforeChoice;
  if(word.primaryMeanings?.some(invalid))word.primaryMeanings=word.primaryMeanings.filter(value=>!invalid(value));
  if(invalid(word.primaryMeaning)){
   if(word.primaryMeanings?.length)word.primaryMeaning=word.primaryMeanings[0];
   else delete word.primaryMeaningChosen;
  }
 }
 if(!word.primaryMeaningChosen)word.primaryMeaning=row.primaryMeaning;
 if(row.courseIds?.includes(word.id)&&word.forms?.[0]?.example?.zh){
  const example=word.forms[0].example;
  if(row.word==='menu')example.meaning=example.zh.includes('套餐')?row.meanings[0]:row.meanings[1];
 }
 if(row.courseIds?.includes(word.id))return;
 if(row.keepSourceExample&&word.forms?.some(form=>form.example?.fr))return;
 if(row.matchSpelling){
  applyReviewedForms(word,row);
  if(row.pos==='n.'&&word.lexiconWord&&!word.curriculumAuthority&&word.forms?.[0]&&row.example){
   const first=word.forms[0],same=first.example?.fr===row.example.fr;
   first.example={...(same?first.example:{audioKey:'tts:'+encodeURIComponent(row.example.fr)}),...row.example};
  }
  return;
 }
 if(!word.forms)return;
 for(const form of word.forms){
  const descriptor=row.forms.find(f=>f.text===exact(form.text));if(!descriptor)continue;
  form.gender=descriptor.gender;form.literal=row.pos!=='n.';
  if(descriptor.ipa)form.ipa=descriptor.ipa;
  form.example={...(form.example?.fr===row.example.fr?form.example:{audioKey:'tts:'+encodeURIComponent(row.example.fr)}),...row.example};
  delete form.meaning;
 }
 for(const descriptor of row.forms){
  if(word.forms.some(form=>exact(form.text)===descriptor.text))continue;
  const spoken=(row.pos==='n.'?(descriptor.gender==='f'?'une ':'un '):'')+descriptor.text;
  const id=word.id+'-'+descriptor.gender;
  word.forms.push({id,...descriptor,ipa:descriptor.ipa||word.forms[0]?.ipa||'',literal:row.pos!=='n.',audio:null,audioKey:'tts:'+encodeURIComponent(spoken),example:{...row.example,audioKey:'tts:'+encodeURIComponent(row.example.fr)}});
 }
}
export function applyDictionaryReadings(entries){
 const ids=new Set(entries.map(row=>row.id));
 const result=entries.map(original=>{
  const pos=correctedKind(original);
  const entry=numberReadingRow(pos?{...original,pos,gender:pos==='n.'?'m':null}:original);
  const row=byId.get(entry.id);if(!row)return entry;
  return {...entry,pos:row.pos,gender:row.legacyIds?.includes(entry.id)?entry.gender:row.gender,meanings:[...row.meanings],primaryMeaning:row.primaryMeaning,example:row.keepSourceExample&&entry.example?.fr?entry.example:{...(entry.example?.fr===row.example.fr?entry.example:{}),...row.example},aliases:[...new Set([...(entry.aliases||[]),...(row.aliases||[])])],lexicalReading:row.id};
 });
 for(const row of readings)if(!ids.has(row.id)){
  const {forms,courseIds,splitSense,displacedMeanings,legacyChoices,...entry}=row;
  result.push({...entry,lexicalReading:row.id,ipa:forms[0]?.ipa||'',frequency:row.frequency||4.38,source:entry.source||'Wiktionary',sourceUrl:entry.sourceUrl||'https://zh.wiktionary.org/wiki/'+encodeURIComponent(row.word)});
 }
 return result;
}
export function numberReadingRow(row){
 const fix=numberReadings[row?.id];
 if(!fix)return row;
 const pos=fix.pos||row.pos,plural=!!fix.lemma,meaning=fix.gloss[0];
 return {...row,pos,gender:fix.gender||row.gender,meanings:fix.gloss,primaryMeaning:meaning,
  ...(plural?{plural,baseLemma:fix.lemma,basePos:fix.basePos}:{}),
  ...(plural&&pos==='n.'?{audioKey:'tts:'+encodeURIComponent('des '+row.word)}:{}),
  ...(row.example?{example:{...row.example,meaning}}:{})};
}
const outdatedNumberGloss=value=>/(?:的[^。；]{0,12}复数|复数\s*[：:])/u.test(value||'');
export function applyStoredNumberReading(word){
 const fix=numberReadings[word.lexiconId||word.id];
 if(!fix||word.curriculumAuthority||word.headingSupplement)return;
 const former=word.primaryMeaning;
 word.meanings=[...fix.gloss];
 if(!word.primaryMeaningChosen||outdatedNumberGloss(former))word.primaryMeaning=fix.gloss[0];
 if(word.primaryMeaningChosen&&Array.isArray(word.primaryMeanings)&&word.primaryMeanings.some(outdatedNumberGloss))
  word.primaryMeanings=[...new Set(word.primaryMeanings.map(value=>outdatedNumberGloss(value)?fix.gloss[0]:value))];
 if(outdatedNumberGloss(word.primaryMeaningBeforeChoice))word.primaryMeaningBeforeChoice=fix.gloss[0];
 if(fix.pos)word.pos=fix.pos;
 if(!fix.lemma)return;
 word.plural=true;
 word.baseLemma=fix.lemma;
 word.basePos=fix.basePos;
 word.sourcePos=word.pos+' pl.';
 for(const form of word.forms||[]){
  form.plural=true;
  if(fix.gender)form.gender=fix.gender;
  if(outdatedNumberGloss(form.meaning))form.meaning=fix.gloss[0];
  if(outdatedNumberGloss(form.example?.meaning))form.example.meaning=fix.gloss[0];
  if(word.pos!=='n.'||/^(?:des|les)\s/iu.test(form.text))continue;
  form.text='des '+exact(form.text);
  form.audioKey='tts:'+encodeURIComponent(form.text);
  form.audio=null;
 }
}
export function readingSpellings(word){
 const row=reviewedReading(word);
 return [...new Set([word.word,word.lexiconWord,...(word.forms||[]).map(form=>form.text),...(word.aliases||[]),...(row?.forms||[]).map(form=>form.text)].filter(Boolean).map(exact))];
}
