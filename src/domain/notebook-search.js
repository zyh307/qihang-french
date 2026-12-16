import {searchLemmas,matchesSearchLemma} from '../conjugation/search.js';
import {conjugationSearchKey} from '../conjugation/search-key.js';
import {normalize} from './learning.js';
import {readingSpellings,grammaticalKind} from './word-readings.js';
import {splitNounArticle} from './word-display.js';
import {semanticLabel} from './choice-semantic-core.js';
import {reviewedSemanticGroups} from './choice-semantic-groups.js';
import pluralForms from '../lexicon/notebook-plurals.json' with {type:'json'};
import derivedSemantics from '../lexicon/choice-semantic-index.json' with {type:'json'};

const written=text=>String(text).normalize('NFC').replace(/[’‘]/gu,"'").trim().replace(/\s+/gu,' ').toLocaleLowerCase('fr');
const nounArticle=/^(?:un|une|des|du|le|la|les|de la|de l'|l')$/u;
const nameIndex=new WeakMap();
const chineseText=/^\p{Script=Han}+$/u;
const familiarChineseNames=[
 ['耳','耳朵'],['眼','眼睛'],['鼻','鼻子'],['口','嘴','嘴巴'],['牙','牙齿'],
 ['舌','舌头'],['颈','脖子'],['膝','膝盖'],['手臂','胳膊'],['面孔','脸','脸部'],
];
const chineseSearchGroups=[
 ['沟通','交流','交际','交流意见','交换意见'],
 ['沟通','交流','交谈','谈话','对话','会话','聊天'],
 ['沟通','联络','联系'],
].map(group=>group.map(semanticLabel));
const reviewedSearchGroups=[...chineseSearchGroups,...reviewedSemanticGroups.map(group=>group.map(semanticLabel))];
const chineseSearchAliases=new Map([
 ...['indiquer','montrer','signifier','témoigner','révéler','prouver','attester','démontrer','représenter','exprimer','désigner'].map(name=>['v:'+name,['表明','表示']]),
 ['n:pluriel',['语法复数','复数形式']],
 ['n:nombre complexe',['数学复数','复数']],
 ['n:midi',['中午','中午十二点']],
 ['n:minuit',['午夜零点']],
 ['loc:midi et quart',['中午','中午十二点一刻']],
 ['loc:midi et demi',['中午','中午十二点半']],
 ['v:communiquer',['沟通','交流','沟通交流']],
 ['n:communication',['沟通','交流','沟通交流']],
 ['n:parapluie',['雨伞','遮雨伞']],
 ['n:parasol',['阳伞','太阳伞','遮阳伞']],
 ['n:réfrigérateur',['电冰箱']],
 ['n:frigo',['电冰箱']],
 ['n:téléphone portable',['移动电话']],
 ['n:poubelle',['垃圾箱']],
 ['n:oreille',['耳朵']],
]);

// Only expand whole Chinese search terms. A polysemous intermediate term
// must not expand the query again.
function relatedLabels(groups,term,minLength=2){
 const labels=new Set();
 if(term.length<minLength)return labels;
 for(const group of groups)if(group.includes(term))
  for(const label of group)if(label!==term&&label.length>=minLength&&chineseText.test(label))labels.add(label);
 return labels;
}

function chineseGlosses(word,kind,names){
 const glosses=new Set([word.primaryMeaning,...(word.meanings||[]),...(word.forms||[]).map(form=>form.meaning)].filter(Boolean));
 const termsOf=gloss=>gloss.replace(/\b(?:n(?:\.[mf])?|adj|adv|v(?:\.[it])?|prép|pron|loc|art)\.(?=\s|\p{Script=Han})\s*/giu,'')
  .replace(/（[^）]*）|\([^)]*\)|\[[^\]]*\]|［[^］]*］|【[^】]*】|〈[^〉]*〉/gu,'').split(/[，,、；;\n/／]+/u);
 const terms=[...glosses].flatMap(termsOf);
 const aliases=names.flatMap(name=>chineseSearchAliases.get(kind+':'+name)||[]);
 return {primary:termsOf(word.primaryMeaning||word.meanings?.[0]||'').map(normalize),exact:terms.map(normalize),labels:[...terms.map(semanticLabel),...aliases],aliases};
}

function pluralSpellings(word,kind,spellings){
 if(word.plural||!['n','adj'].includes(kind))return [];
 return [...new Set(spellings.flatMap(name=>{
  const form=written(name).replaceAll('œ','oe').replaceAll('æ','ae');
  const attested=pluralForms[kind+':'+form];
  if(attested)return attested.map(conjugationSearchKey);
  if(/^\p{L}+$/u.test(form)&&!/(?:[sxz]|al|ail|au|eu|ou)$/u.test(form))return [conjugationSearchKey(form+'s')];
  return [];
 }))];
}
// Compare folded French spellings in linear time, including adjacent transposition.
export function oneLetterApart(a,b){
 if(Math.abs(a.length-b.length)>1)return false;
 if(a.length>b.length)return oneLetterApart(b,a);
 let i=0;
 while(i<a.length&&a[i]===b[i])i++;
 if(a.length!==b.length)return a.slice(i)===b.slice(i+1);
 if(i===a.length)return false;
 return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2));
}
export function notebookSearch(query){
 const needle=normalize(query);
 if(!needle)return null;
 const chinese=chineseText.test(needle),term=chinese?semanticLabel(query):'';
 const familiar=chinese?relatedLabels(familiarChineseNames,term,1):null;
 const reviewed=chinese?relatedLabels(reviewedSearchGroups,term):null;
 const derived=chinese?relatedLabels(derivedSemantics.groups,term):null;
 const spelling=written(query),folded=conjugationSearchKey(query),lemmas=searchLemmas(query);
 const queryArticle=splitNounArticle(folded);
 const bareNoun=nounArticle.test(queryArticle.prefix)?queryArticle.answer:'';
 const typo=bareNoun||folded,allowTypo=/^[a-z]{3,}$/u.test(typo);
 const plural= ['les','des'].includes(queryArticle.prefix)?queryArticle.answer:folded;
 return word=>{
  let names=nameIndex.get(word);
  if(!names){
   const spellings=readingSpellings(word);
   const kind=grammaticalKind(word.pos),noun=kind==='n';
   if(noun)for(const name of [...spellings]){
    const {prefix,answer}=splitNounArticle(name);
    if(nounArticle.test(written(prefix))&&answer)spellings.push(answer);
   }
   names={noun,kind,written:spellings.map(written),folded:spellings.map(conjugationSearchKey),plural:pluralSpellings(word,kind,spellings),contains:normalize([...spellings,...(word.meanings||[])].join(' '))};
   nameIndex.set(word,names);
  }
  if(names.written.includes(spelling))return 0;
  if(names.folded.includes(folded)||bareNoun&&names.noun&&names.folded.includes(bareNoun))return 1;
  if(names.plural.includes(plural)||matchesSearchLemma(word,lemmas,query))return 2;
  if(names.folded.some(name=>name.startsWith(folded)))return 3;
  if(!chinese){
   if(allowTypo&&names.folded.some(name=>oneLetterApart(typo,name)))return 4;
   return names.contains.includes(needle)?5:Infinity;
  }
  const gloss=names.chinese??=chineseGlosses(word,names.kind,names.written);
  if(gloss.primary.includes(needle))return 3;
  if(gloss.aliases.includes(needle))return 4;
  if(gloss.exact.includes(needle))return 5;
  if(gloss.labels.some(label=>familiar.has(label)&&(label.length>1||gloss.primary.includes(label))))return 6;
  if(familiar.size)return gloss.labels.some(label=>label.startsWith(term))?7:Infinity;
  if(names.contains.includes(needle))return 7;
  if(gloss.labels.some(label=>reviewed.has(label)))return 8;
  if(gloss.labels.some(label=>derived.has(label)))return 9;
  return Infinity;
 };
}
