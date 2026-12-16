import {displayForm,splitNounArticle} from './word-display.js';
import {vocabularyIdentity} from './vocabulary-identity.js';

const inspire=p=>/^inspire[1-4]$/i.test(p?.book?.id||'');
const bookOrder=p=>inspire(p)?Number(p.book.id.slice(-1)):p.book.id==='fos1'?5:6;
export const sourceOrderedLibrary=library=>[...library].sort((a,b)=>bookOrder(a)-bookOrder(b)||
 (bookOrder(a)<6?a.lesson.id.localeCompare(b.lesson.id,undefined,{numeric:true}):0));
const canonical=text=>String(text||'').normalize('NFC').replace(/[’‘]/g,"'").trim().replace(/\s+/g,' ').toLocaleLowerCase('fr');
function names(word){
 return [...new Set([word.lexiconWord,...word.forms.map(form=>{
  const text=displayForm(word,form),parts=splitNounArticle(text);
  return word.pos==='n.'&&parts.answer?parts.answer:text;
 })].filter(Boolean).map(canonical))];
}
export function lessonSourceLabel(pkg){
 if(!pkg?.book)return '';
 const title=inspire(pkg)?'INSPIRE '+pkg.book.id.slice(-1):pkg.book.title.split(' · ')[0];
 return title+(pkg.lesson?.id&&pkg.lesson.id!=='all'?' · '+pkg.lesson.id:'');
}
// Resolve display attribution only; source IDs and learning records stay intact.
export function makeWordSourceLookup(data){
 const textbook=new Map(),inspireNames=new Map();
 for(const p of sourceOrderedLibrary(data.library||[]))if(bookOrder(p)<6)for(const w of p.words){
  const identity=vocabularyIdentity(w);
  if(!identity)continue;
  const label=lessonSourceLabel(p);
  if(!textbook.has(identity))textbook.set(identity,label);
  if(inspire(p))for(const name of names(w)){
   const key=w.pos+'|'+name;
   if(!inspireNames.has(key))inspireNames.set(key,label);
  }
 }
 return (p,w,current=data)=>{
  const textbookLabel=textbook.get(vocabularyIdentity(w));
  if(textbookLabel)return textbookLabel;
  const merged=w.vocabularyMerge?.source;
  if(merged?.bookId)return (/^inspire[1-4]$/u.test(merged.bookId)?'INSPIRE '+merged.bookId.slice(-1):String(merged.title||merged.bookId).split(' · ')[0])+' · '+merged.lessonId;
  if(w.fosAuthority?.source)return w.fosAuthority.source;
  for(const name of names(w)){
   const label=inspireNames.get(w.pos+'|'+name);
   if(label)return label;
  }
  const sourceKey=w.origin?.lessonKey,original=sourceKey?data.library.find(p=>p.book.id+':'+p.lesson.id===sourceKey):p;
  const key=w.origin?.progressKey||(sourceKey?sourceKey+':'+w.origin.wordId:p.book.id+':'+p.lesson.id+':'+w.id);
  if(original?.book.id==='personal'||['imported'].includes(p.book.id))for(const [title,members,orders]of [['导入本',current.importedWords,current.importedWordOrder]]){
   const base=w.conjugation?.baseWordId,parent=base?(base.includes(':')?base:(sourceKey||original?.book.id+':'+original?.lesson.id)+':'+base):key,memberKey=members?.[key]?key:parent;
   const record=members?.[memberKey],sequence=orders?.[memberKey];if(!record||!Number.isSafeInteger(sequence)||sequence<1)continue;
   const ids=record.lessonIds?.length?record.lessonIds:[record.lessonId||'L'+String(Math.floor((sequence-1)/30)+1).padStart(2,'0')];return title+' · '+ids.join(' / ');
  }
  return original?.book.id==='personal'?'导入本':lessonSourceLabel(original||p);
 };
}
