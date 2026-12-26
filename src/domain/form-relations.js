import {applyReviewedForms,reviewedReading} from './word-readings.js';

const spelling=value=>String(value||'').normalize('NFC').trim().toLocaleLowerCase('fr');
const registers={sympa:{zh:'口语',fr:'Familier'},sympathique:{zh:'标准表达',fr:'Courant'}};
export function registerForm(word,form){
 if(!word||word.conjugation||!/^adj[.\s]?/i.test(word.pos||''))return null;
 const names=new Set((word.forms||[]).map(f=>spelling(f.text)));
 return names.has('sympa')&&names.has('sympathique')?registers[spelling(form?.text)]||null:null;
}
export const relationGender=(word,form)=>registerForm(word,form)?null:form.gender;
const beauForms=[{"text": "beau", "gender": "m", "tested": true, "ipa": "/bo/", "audioKey": "d06c5d2fbf7583d1c14b375e9a34db99e1a9f14f2b923df87340f565698728d2", "questionHint": "辅音前 / Devant une consonne"}, {"text": "belle", "gender": "f", "tested": true, "ipa": "/bɛl/", "audioKey": "1eeb08249efb90bb58d0a1a3165b85775b9aebb15f125f03bd816a56619097a5"}, {"text": "bel", "gender": "m", "tested": true, "ipa": "/bɛl/", "audioKey": "ea6f3820172dc95bca6f54e576d6cc13417608db69d814c64747d35555264a2d", "questionHint": "元音或哑音 h 前 / Devant une voyelle ou un h muet"}];
export function applyFormRelations(word){
 if(!word||word.conjugation)return false;
 const id=word.origin?.wordId||word.id;
 if(word.lexiconId?.startsWith('lex-expanded-')){
  for(const form of word.forms)if(form.audioKey?.startsWith('tts:')){
   form.audioKey=null;form.noAudio=true;
  }
 }
 if(word.pos==='adj.'&&word.forms.some(form=>form.audioKey)&&['w000132','w000537','lexa6ac558e3cc659a5e6cb','lexa0e500e9974a153b823b'].includes(word.lexiconId||id)){
  for(const model of beauForms){
   const form=word.forms.find(f=>f.text===model.text);
   if(form){form.gender=model.gender;form.tested=true;form.ipa=model.ipa;if(model.questionHint)form.questionHint=model.questionHint;}
   else {
    let n=1;while(word.forms.some(f=>f.id===word.id+'-v'+n))n++;
    word.forms.push({...model,id:word.id+'-v'+n,audio:null,literal:true,studySupplement:true});
   }
  }
 }
 if(id==='w309007'&&word.pos==='adj.'){
  const fr='Les personnes assurées ont un numéro de contrat.';
  word.meanings=['投保的','有保障的'];
  if(!word.primaryMeaningChosen||word.primaryMeaning==='被保险人'){
   word.primaryMeaning=word.meanings[0];
   delete word.primaryMeaningChosen;
   delete word.primaryMeanings;
  }
  for(const form of word.forms)if(form.example?.fr?.includes('bonne réponse')){
   form.example={fr,zh:'投保人有一个保单号。',meaning:word.meanings[0],authored:true,audioKey:'tts:'+encodeURIComponent(fr)};
  }
 }
 if(id==='w429008'||id==='w305028'){
  const female=word.forms?.find(f=>f.gender==='f'&&/^une (indépendant|réfugié)$/u.test(f.text));
  if(female){
   female.text+='e';
   female.audio=null;female.audioKey='tts:'+encodeURIComponent(female.text);female.audioOrigin='synthesized';
  }
 }
 if(id==='w429008'||id==='w302037'){
  const [meaning,zh]=id==='w429008'?['自由职业者','这是一位自由职业者。']:
   ['追求完美的','他做事追求完美。'];
  word.meanings=[meaning];
  if(!word.primaryMeaningChosen)word.primaryMeaning=meaning;
  for(const f of word.forms||[])if(f.example){
   f.example.meaning=meaning;
   if(zh)f.example.zh=zh;
  }
 }
 const names=(word.forms||[]).map(form=>spelling(form.text));
 // Clock times stand alone. Keep the textbook form ID and recording.
 if(word.pos==='n.'&&names.length===1&&/^(?:un )?(?:midi|minuit)$/u.test(names[0])){
  const time=names[0].replace(/^un /u,'');
  Object.assign(word.forms[0],{text:time,literal:true,ipa:time==='midi'?'/mi.di/':'/mi.nɥi/'});
 }
 if(word.pos==='loc.'&&names[0]==='midi et demie'){
  const f=word.forms[0];
  f.text='midi et demi';
  if(f.example?.fr)f.example.fr=f.example.fr.replace(/midi et demie/iu,'midi et demi');
 }
 if(word.pos==='n.'&&names[0]==='le jour'&&word.meanings?.includes('日')){
  if(!word.meanings.includes('白天'))word.meanings.push('白天');
  for(const f of word.forms)if(f.example?.fr==='Quel jour sommes-nous ?'&&f.example.authored){
   const fr='Il reste trois jours avant le départ.';
   f.example={fr,zh:'离出发还有三天。',meaning:'日',authored:true,audioKey:'tts:'+encodeURIComponent(fr)};
  }
 }
 if(word.pos==='loc.'&&names[0]==='un jour'&&word.meanings?.includes('有一天')){
  for(const f of word.forms)if(f.example?.fr==='Dans quelques jours, vous ressentirez de la fatigue.'){
   const fr='Un jour, je visiterai Paris.';
   f.example={fr,zh:'有一天，我会去巴黎看看。',meaning:'有一天',authored:true,audioKey:'tts:'+encodeURIComponent(fr)};
  }
 }
 const lexiconWord=spelling(word.lexiconWord);
 const withoutArticle=text=>text.replace(/^(?:un|une) /u,'');
 const head=names[0]&&withoutArticle(names[0]);
 if(word.pos==='adj.'&&names.includes('égal à')&&names.includes('égale à')){
  for(const form of word.forms){
   const text=spelling(form.text);
   if(text==='égal à')form.gender='m';
   if(text==='égale à')form.gender='f';
  }
 }
 if(word.pos==='n.'&&names.some(name=>/^(?:(?:un|le|des|les) )?multiples?$/u.test(name))){
  const isAdjectiveMeaning=value=>typeof value==='string'&&value.trim()==='多样的';
  if(word.meanings?.some(isAdjectiveMeaning))word.meanings=word.meanings.filter(value=>!isAdjectiveMeaning(value));
  if(isAdjectiveMeaning(word.primaryMeaning)){
   word.primaryMeaning=word.meanings?.[0]||'倍数';
   delete word.primaryMeaningChosen;
  }
  if(isAdjectiveMeaning(word.primaryMeaningBeforeChoice))delete word.primaryMeaningBeforeChoice;
 }

 if(head&&(!lexiconWord||lexiconWord===head)&&names.every(name=>withoutArticle(name)===head)){
  const pos={pour:'prép.',comment:'adv.'}[head];
  if(typeof pos==='string'){
   if(word.pos!==pos)delete word.vocabularyMerge;
   word.pos=word.sourcePos=pos;
   for(const form of word.forms){
    if(!/-(m|f)$/u.test(form.id||''))form.gender=null;
    if(spelling(form.text)!==head){form.text=head;form.audio=null;form.audioKey='tts:'+encodeURIComponent(head);form.audioOrigin='synthesized';}
    form.literal=true;
   }
  }
 }
 if(word.pos==='n.')for(const form of word.forms||[]){
  if(!/^(?:(?:un|le|les|des) )?repas$/u.test(spelling(form.text)))continue;
  form.text='un repas';form.gender='m';word.sourcePos='n.m.';
  if(form.ipa==='/le ʁəpa/')form.ipa='/œ̃ ʁə.pa/';
  form.audioKey='tts:un%20repas';form.audio=null;form.audioOrigin='synthesized';
 }
 const reading=reviewedReading(word);
 if(word.id&&reading?.matchSpelling)applyReviewedForms(word,reading);
 let changed=false;
 for(const form of word?.forms||[]){const register=registerForm(word,form);if(!register)continue;form.gender=null;form.registerLabel=register.zh+' · '+register.fr;form.questionHint=form.registerLabel;changed=true;}
 if(changed&&/两种形式分别考|Deux formes à pratiquer/i.test(word.patternNote||''))delete word.patternNote;
 return changed;
}
