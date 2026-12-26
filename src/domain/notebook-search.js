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
const chineseIndex=new WeakMap();
const chineseText=/^\p{Script=Han}+$/u;
const colorQuery=/^(黑|白|红|黄|蓝|绿|紫|橙|粉|灰|棕|褐|米|金|银|粉红|浅蓝|深蓝|浅绿|深绿|浅灰|深灰)色?(的?)$/u;
const basicColors=new Set(['blanc','noir','vert','rouge','bleu','jaune','gris','orange','violet','rose','brun','beige','marron']);
const feminineColors=new Map([['blanc','blanche'],['bleu','bleue'],['vert','verte'],['gris','grise'],['noir','noire']]);
// Search forms do not create new practice cards or change saved word IDs.
export function colorAdjectiveAlias(word){
 if(grammaticalKind(word.pos)!=='adj')return;
 return feminineColors.get(written(word.word||word.lexiconWord||word.forms?.[0]?.text||''));
}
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
const aliasTerms=new Set([...chineseSearchAliases.values()].flat());

// Common short prompts need a full adjective, not a substring of a different sense
// (贵/高贵, 重/严重, 累/积累). These preferences only rank search results.
const everydayAdjectives=new Map();
for(const [lemma,labels] of Object.entries({
 cher:'贵 昂贵 价钱贵 价格贵 价格高 价钱高 亲爱', 'bon marché':'便宜 廉价 价格低 不贵',
 précieux:'贵重 珍贵 宝贵',abordable:'实惠 价格实惠', 'peu profond':'浅',
 grand:'大',petit:'小 矮',haut:'高',bas:'低',large:'宽 宽阔',étroit:'窄 狭窄',
 long:'长',court:'短',épais:'厚',fin:'薄 细',lourd:'重 沉重',léger:'轻 轻巧',
 chaud:'热 暖 暖和',froid:'冷 寒冷',frais:'凉 凉爽 凉快 新鲜',sec:'干 干燥',mouillé:'湿',
 rapide:'快 快速 迅速',lent:'慢 缓慢',difficile:'难 困难',facile:'容易',simple:'简单',
 proche:'近 临近',éloigné:'远 遥远',occupé:'忙 忙碌',fatigué:'累 疲倦 疲惫 劳累',
 bon:'好',mauvais:'坏',fort:'强 强壮',faible:'弱 微弱',dur:'硬 坚硬',mou:'软',
 vrai:'真 真实 真正',faux:'假 错 错误 虚假',correct:'对 正确',plein:'满',vide:'空',
 jeune:'年轻',vieux:'老 年老',nouveau:'新',gros:'胖',mince:'瘦 苗条',
 propre:'干净 洁净',sale:'脏 肮脏',riche:'富 富有 有钱',pauvre:'穷 贫穷',
 sûr:'安全',dangereux:'危险',clair:'亮 明亮 清楚',sombre:'暗 黑暗',profond:'深',
 content:'开心 高兴 满意',heureux:'幸福 快乐',triste:'伤心 难过',beau:'美 美丽',
 joli:'漂亮',laid:'丑 难看',sucré:'甜',salé:'咸',amer:'苦',doux:'温和 柔和',
}))for(const label of labels.split(' '))everydayAdjectives.set(label,lemma);
const adjectiveRoot=t=>t.replace(/的$/u,'');

// Only expand whole Chinese search terms. A polysemous intermediate term
// must not expand the query again.
function relatedLabels(groups,term,minLength=2){
 const labels=new Set();
 if(term.length<minLength)return labels;
 for(const group of groups)if(group.includes(term))
  for(const label of group)if(label!==term&&label.length>=minLength&&chineseText.test(label))labels.add(label);
 return labels;
}

function chineseGlosses(word){
 const glosses=new Set([word.primaryMeaning,...(word.primaryMeanings||[]),...(word.meanings||[]),...(word.forms||[]).map(form=>form.meaning)].filter(Boolean));
 const termsOf=gloss=>gloss.replace(/\b(?:n(?:\.[mf])?|adj|adv|v(?:\.[it])?|prép|pron|loc|art)\.(?=\s|\p{Script=Han})\s*/giu,'')
  .replace(/（[^）]*）|\([^)]*\)|\[[^\]]*\]|［[^］]*］|【[^】]*】|〈[^〉]*〉/gu,'').split(/[，,、；;\n/／]+/u);
 const terms=[...glosses].flatMap(termsOf).map(t=>chineseText.test(t)?t:normalize(t)).filter(Boolean);
 const primary=termsOf(word.primaryMeaning||word.meanings?.[0]||'').map(t=>chineseText.test(t)?t:normalize(t)).filter(Boolean);
 const kind=grammaticalKind(word.pos),spellings=readingSpellings(word);
 const aliases=spellings.flatMap(name=>chineseSearchAliases.get(kind+':'+name)||[]);
 const basicColor=basicColors.has(written(word.word||word.lexiconWord||word.forms?.[0]?.text||''));
 const adjective=kind==='adj'?{lemma:spellings[0],primary:primary.map(adjectiveRoot),terms:terms.map(adjectiveRoot)}:null;
 return {primary,terms,aliases,adjective,basicColor,raw:[...glosses].join(' '),source:word.primaryMeaning};
}

function containsCharacter(word,pattern){
 return pattern.test(word.primaryMeaning||'')||word.meanings?.some(t=>pattern.test(t))||
  word.primaryMeanings?.some(t=>pattern.test(t))||word.forms?.some(f=>pattern.test(f.meaning||''));
}

function chineseSearch(needle){
 const root=adjectiveRoot(needle);
 const short=root.replace(/^(?:很|太|非常|比较)/u,'').replace(/了$/u,'');
 const preferred=everydayAdjectives.get(root)||everydayAdjectives.get(short);
 const base=preferred?short:root;
 const term=semanticLabel(preferred?base:needle),color=needle.match(colorQuery);
 const familiar=relatedLabels(familiarChineseNames,term,1);
 const reviewed=relatedLabels(reviewedSearchGroups,term,preferred?1:2);
 // A secondary sense such as 清白 does not make it a synonym for 白色.
 const derived=color?new Set():relatedLabels(derivedSemantics.groups,term);
 const hasPeers=familiar.size||reviewed.size||derived.size;
 const adjective=color?.[2]==='的';
 const colorName=color&&color[1]+'色';
 // Without synonyms or aliases a match must contain its first character.
 // Skip parsing unrelated entries while the user is typing.
 const initials=new Set([needle[0],base[0],...[...reviewed,...derived].map(t=>t[0])].filter(Boolean));
 const narrow=!familiar.size&&!aliasTerms.has(needle)&&(!hasPeers||preferred);
 const possible=narrow?new RegExp('['+[...initials].join('')+']','u'):null;
 return word=>{
  let gloss=chineseIndex.get(word);
  if(!gloss||gloss.source!==word.primaryMeaning){
   if(possible&&!containsCharacter(word,possible)){
    if(!preferred||grammaticalKind(word.pos)!=='adj'||readingSpellings(word)[0]!==preferred)return Infinity;
   }
   gloss=chineseGlosses(word);
   chineseIndex.set(word,gloss);
  }
  const {primary,terms,aliases}=gloss,head=primary[0];
  if(color&&gloss.basicColor){
   if(head===colorName)return adjective?1:0;
   if(head===colorName+'的')return adjective?0:1;
  }
  const adj=gloss.adjective;
  if(preferred&&adj?.lemma===preferred)return 0;
  // A bare noun (头发) must outrank its relational adjective (头发的).
  if(adj&&needle.endsWith('的')&&base){
   if(adj.primary.includes(base))return 1;
   if(adj.terms.includes(base))return 2;
  }
  if(head===needle)return 2;
  if(primary.includes(needle))return 3;
  if(aliases.includes(needle))return 4;
  if(terms.includes(needle))return 5;
  if(preferred&&base.length===1){
   if(adj&&adj.terms.some(t=>reviewed.has(t)))return 6;
   if(needle.endsWith('的'))return Infinity;
  }
  if(familiar.size){
   const labels=gloss.labels??=[...terms.map(semanticLabel),...aliases];
   if(labels.some(label=>familiar.has(label)&&(label.length>1||primary.includes(label))))return 6;
   return labels.some(label=>label.startsWith(term))?7:Infinity;
  }
  if(adj&&base&&adj.terms.includes(base))return 6;
  if(head?.startsWith(needle))return 7;
  if(primary.some(t=>t.includes(needle)))return 8;
  if(hasPeers)gloss.labels??=[...terms.map(semanticLabel),...aliases];
  if(reviewed.size&&gloss.labels.some(t=>reviewed.has(t)))return 9;
  if(terms.some(t=>t.startsWith(needle)))return 10;
  if(terms.some(t=>t.includes(needle)))return 11;
  if(derived.size&&gloss.labels.some(t=>derived.has(t)))return 12;
  return gloss.raw.includes(needle)?13:Infinity;
 };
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
export function distance(a,b,limit=2){if(Math.abs(a.length-b.length)>limit)return limit+1;let older,prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const curr=[i];for(let j=1;j<=b.length;j++){curr[j]=Math.min(curr[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]!==b[j-1]));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])curr[j]=Math.min(curr[j],older[j-2]+1);}if(Math.min(...curr)>limit)return limit+1;older=prev;prev=curr;}return prev[b.length];}
export function notebookSearch(query,expanded=false){
 const needle=normalize(query);
 if(!needle)return null;
 if(chineseText.test(needle))return chineseSearch(needle);
 const spelling=written(query),folded=conjugationSearchKey(query),lemmas=searchLemmas(query);
 const queryArticle=splitNounArticle(folded);
 const bareNoun=nounArticle.test(queryArticle.prefix)?queryArticle.answer:'';
 const typo=bareNoun||folded,allowTypo=/^[a-z]{3,}$/u.test(typo);
 const plural= ['les','des'].includes(queryArticle.prefix)?queryArticle.answer:folded;
 const score=word=>{
  let names=nameIndex.get(word);
  if(!names){
   const spellings=readingSpellings(word);
   const feminine=colorAdjectiveAlias(word);
   if(feminine&&!spellings.includes(feminine))spellings.push(feminine);
   const kind=grammaticalKind(word.pos),noun=kind==='n';
   if(noun)for(const name of [...spellings]){
    const {prefix,answer}=splitNounArticle(name);
    if(nounArticle.test(written(prefix))&&answer)spellings.push(answer);
   }
   names={noun,kind,written:spellings.map(written),folded:spellings.map(conjugationSearchKey),plural:pluralSpellings(word,kind,spellings),contains:normalize([...spellings,...(word.meanings||[])].join(' '))};
   nameIndex.set(word,names);
  }
  if(names.written.includes(spelling))return spelling==='faux'&&names.noun?1:0;
  if(names.folded.includes(folded)||bareNoun&&names.noun&&names.folded.includes(bareNoun))return 1;
  if(names.plural.includes(plural)||matchesSearchLemma(word,lemmas,query))return 2;
  if(names.folded.some(name=>name.startsWith(folded)))return 3;
  if(allowTypo&&names.folded.some(name=>oneLetterApart(typo,name)))return 4;
  if(names.contains.includes(needle))return 5;
  if(expanded&&allowTypo&&typo.length>=4&&names.folded.some(name=>distance(typo,name)<=2))return 6;
  return Infinity;
 };
 score.canExpand=!expanded&&allowTypo&&typo.length>=4;
 return score;
}
