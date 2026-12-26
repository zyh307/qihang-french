import highConfusionGroups from '../lexicon/spelling-hint-groups.json' with {type:'json'};
const fold=value=>String(value).normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('fr').replaceAll('œ','oe').replaceAll('æ','ae');
const phrase=value=>fold(value).replaceAll('’',"'").replace(/[\s‐‑-]+/gu,' ').trim();
// Only compare complete prompts. Shared fragments of longer phrases do not
// imply that two answers are interchangeable.
export const promptKey=(pos,label,plural=false)=>String(pos||'').split(/[.\s]/u)[0]+(plural?':pl':'')+'|'+String(label).normalize('NFKC')
 .split(/[,、;／/]/u).map(t=>t.trim().replace(/的$/u,'')).filter(Boolean).sort().join('、');
export function confusableSpellings(answer,pos,label,plural=false){
 const peers=highConfusionGroups[promptKey(pos,label,plural)]||[];
 return peers.filter(value=>phrase(value)!==phrase(answer));
}
const functionWords=new Set(['a','au','aux','de','du','des','d','en','un','une','le','la','les','l','et','ou','se','s']);
const words=text=>[...String(text).matchAll(/[\p{L}\p{M}]+/gu)].map(match=>({text:match[0],key:fold(match[0]),offset:match.index})).filter(word=>!functionWords.has(word.key));

export function distinctiveSpellingHint(answer,alternatives){
 const others=alternatives.map(phrase).filter(s=>s&&s!==phrase(answer));
 if(!others.length)return '';
 const peers=others.map(words);
 for(const word of words(answer)){
  // A shared verb or other complete token cannot identify this expression.
  if(peers.some(tokens=>tokens.some(other=>other.key===word.key)))continue;
  const letters=Array.from(word.text);
  const first=letters[0];
  if(letters.length>1&&peers.every(tokens=>tokens.every(other=>!other.key.startsWith(fold(first)))))return (word.offset?'… ':'')+first;
 }
 const text=answer.trim(),key=phrase(text);
 if(!/\p{L}.*\p{L}/u.test(text))return '';
 if(others.every(p=>p.at(-1)!==key.at(-1))&&/\p{L}$/u.test(text))return '…'+text.at(-1);
 for(const letter of text.slice(1,-1))if(/\p{L}/u.test(letter)&&others.every(p=>!p.includes(fold(letter))))return '…'+letter+'…';
 return '';
}
