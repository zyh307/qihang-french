import {spellingParts} from './word-display.js';
import {catalog} from '../conjugation/catalog.js';
import pluralForms from '../lexicon/notebook-plurals.json' with {type:'json'};
const irregular={
  avoir:['ai','as','a','avons','avez','ont','avais','avait','avions','aviez','avaient','eu'],
  être:['suis','es','est','sommes','êtes','sont','étais','était','étions','étiez','étaient','été'],
  mettre:['mets','met','mettons','mettez','mettent','mis','mise'],
  appartenir:['appartiens','appartient','appartenons','appartenez','appartiennent','appartenu'],
  aller:['vais','vas','va','allons','allez','vont','allé','allée'],
  faire:['fais','fait','faisons','faites','font','faits','faite','faites'],
  boire:['bois','boit','buvons','buvez','boivent','bu'],
  prendre:['prends','prend','prenons','prenez','prennent','pris','prise'],
  lire:['lis','lit','lisons','lisez','lisent','lu','lue'],
  écrire:['écris','écrit','écrivons','écrivez','écrivent','écrits'],
  dormir:['dors','dort','dormons','dormez','dorment','dormi'],
  sortir:['sors','sort','sortons','sortez','sortent','sorti','sortie'],
  courir:['cours','court','courons','courez','courent','couru'],
  lever:['lève','lèves','levons','levez','lèvent','levé'],
};
function verbForms(verb){
  const forms=[verb,...(irregular[verb]||[])],stem=verb.slice(0,-2);
  if(verb.endsWith('er'))forms.push(...['e','es','ons','ez','ent','é','ée','és','ées'].map(end=>stem+end));
  if(verb.endsWith('ger'))forms.push(stem+'eons');
  if(verb.endsWith('cer'))forms.push(stem.slice(0,-1)+'çons');
  for(const tense of Object.values(catalog[verb]||{}))for(const form of Object.values(tense)){
    if(form&&form!=='—')forms.push(form);
  }
  if(verb.endsWith('ir'))forms.push(...['is','it','issons','issez','issent','i','ie'].map(end=>stem+end));
  if(verb.endsWith('re'))forms.push(...['s','','ons','ez','ent','u','ue'].map(end=>stem+end));
  const future={aller:'ir',faire:'fer',être:'ser',avoir:'aur',venir:'viendr',tenir:'tiendr',pouvoir:'pourr',vouloir:'voudr',devoir:'devr',savoir:'saur',voir:'verr',courir:'courr',envoyer:'enverr'}[verb]||(verb.endsWith('re')?verb.slice(0,-1):verb);
  forms.push(...['ai','as','a','ons','ez','ont','ais','ait','ions','iez','aient'].map(end=>future+end));
  return forms;
}
function phrases(word){
  const result=new Set();
  for(const form of word.forms){
    const hints=Array.isArray(form.example?.highlight)?form.example.highlight:[form.example?.highlight];
    for(const hint of hints)if(typeof hint==='string'&&hint.length<=190)result.add(hint);
    result.add(spellingParts(word,form).text.trim().replace(/[.!?…,:;\s]+$/u,''));
    const text=spellingParts(word,form).answer.trim().replace(/[.!?…,:;\s]+$/u,'');if(!text)continue;
    result.add(text);result.add(text+'s');result.add(text+'x');
    const kind=String(word.pos||'').split('.')[0],pluralKey=text.toLowerCase().replaceAll('œ','oe').replaceAll('æ','ae');
    for(const plural of pluralForms[kind+':'+pluralKey]||[])result.add(plural);
    if(word.pos==='adj.'||word.pos==='n.'){
      const feminine={blanc:'blanche',long:'longue',beau:'belle',nouveau:'nouvelle',vieux:'vieille',doux:'douce',faux:'fausse',fou:'folle',mou:'molle',roux:'rousse',sec:'sèche',grec:'grecque',complet:'complète',discret:'discrète',concret:'concrète',secret:'secrète',inquiet:'inquiète'}[text]
        ||(/el$/.test(text)?text+'le':/eil$/.test(text)?text+'le':/en$/.test(text)?text+'ne':/on$/.test(text)?text+'ne':/et$/.test(text)?text+'te':/eux$/.test(text)?text.slice(0,-3)+'euse':/f$/.test(text)?text.slice(0,-1)+'ve':/er$/.test(text)?text.slice(0,-2)+'ère':/e$/.test(text)?text:text+'e');
      result.add(feminine);result.add(feminine+'s');if(/teur$/.test(text)){for(const ending of ['trice','teuse']){const variant=text.slice(0,-4)+ending;result.add(variant);result.add(variant+'s');}}
    }
    const pieces=text.split(' '),first=pieces[0];
    if(pieces.length>1){result.add(first+'s '+pieces.slice(1).join(' '));result.add(first+'x '+pieces.slice(1).join(' '));}
    const reflexive=/^(?:se\s+|s['’])(.+)$/i.exec(text),body=reflexive?reflexive[1]:text;
    const [verb,...tail]=body.split(' ');
    if(word.pos==='v.'||reflexive||Object.hasOwn(catalog,verb)||irregular[verb]||['faire','prendre','rentrer','planter','boire'].includes(verb)){
      for(const variant of verbForms(verb)){
        const phrase=[variant,...tail].join(' ');result.add(phrase);
        if(tail.join(' ')==='chez soi')for(const who of ['moi','toi','lui','elle','nous','vous','eux','elles'])result.add(variant+' chez '+who);
        if(reflexive)for(const pronoun of ['me ','te ','se ','nous ','vous ',"m'","t'","s'"])result.add(pronoun+phrase);
      }
    }
    if(/eau$/.test(text))result.add(text.slice(0,-3)+'eaux');
    if(/al$/.test(text))result.add(text.slice(0,-2)+'aux');
  }
  return [...result].filter(Boolean).sort((a,b)=>b.length-a.length);
}
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/['’‘]/g,"['’‘]").replace(/[-‐‑]/g,'[-‐‑]').replace(/\s+/g,'\\s+');
const wordPattern=/\p{L}[\p{L}\p{M}\p{N}]*['’‘]?/gu;
const tokenValue=value=>value.normalize('NFC').toLowerCase().replace(/[’‘]/gu,"'");
const wordTokens=text=>[...text.matchAll(wordPattern)].map(match=>({
  value:tokenValue(match[0]),start:match.index,end:match.index+match[0].length,
}));
const placeholders=/…|\.{3}|\b(?:[XYZ]|qqch|qch|qqn)\b|(?<!\p{L})(?:quelque chose|quelqu['’]un)(?!\p{L})/gu;
const fixedJoins=new Set(["a","à","au","aux","de","du","des","d'","en","le","la","les","l'","un","une","par","pour","avec","sur","sous","et","ou","que","qu'"]);
const contracted=new Map([['de',["d'",'du','des']],['à',['au','aux']],['ne',["n'"]],['que',["qu'"]]]);
const tokenMatches=(expected,actual)=>expected===actual||contracted.get(expected)?.includes(actual);

function splitPhraseRanges(source,candidates,intact){
  const tokens=wordTokens(source);
  const ranges=[];
  const seen=new Set();
  for(const candidate of candidates){
    const fixed=candidate.replace(placeholders,' ');
    const explicit=fixed!==candidate;
    const words=wordTokens(fixed).map(token=>token.value);
    if(!words.length||words.length===1&&!explicit)continue;
    const key=words.join(' ')+'|'+explicit;
    if(seen.has(key))continue;
    seen.add(key);
    const clauseBoundary=explicit?/[.!?;:—–]/u:/[,.!?;:—–]/u;
    const maxGap=explicit?10:6;
    // Try nearby matches in order. A failed tail can retry a repeated
    // connector, such as the second « en » in a separated « prendre en photo ».
    function follow(previous,wordIndex,budget){
      if(wordIndex===words.length)return [];
      const gapLimit=explicit||!fixedJoins.has(words[wordIndex-1])?budget:0;
      for(let at=previous+1;at<tokens.length&&at<=previous+1+gapLimit;at++){
        if(clauseBoundary.test(source.slice(tokens[previous].end,tokens[at].start)))break;
        if(!tokenMatches(words[wordIndex],tokens[at].value))continue;
        const tail=follow(at,wordIndex+1,budget-(at-previous-1));
        if(tail)return [at,...tail];
      }
      return null;
    }
    for(let at=0;at<tokens.length;at++){
      if(!tokenMatches(words[0],tokens[at].value))continue;
      const tail=follow(at,1,maxGap);
      if(!tail)continue;
      let last=at,start=tokens[at].start;
      const end=tokens[tail.at(-1)??at].end;
      if(intact.some(([from,to])=>start<to&&end>from))continue;
      for(const index of tail){
        if(index!==last+1||!/^[-‐‑'’‘\s]*$/u.test(source.slice(tokens[last].end,tokens[index].start))){
          ranges.push([start,tokens[last].end]);
          start=tokens[index].start;
        }
        last=index;
      }
      ranges.push([start,tokens[last].end]);
    }
  }
  return ranges;
}

export function highlightExample(text,word){
  const source=String(text||'').normalize('NFC');if(!word||!source)return [{text:source,hit:false}];
  const candidates=phrases(word);if(!candidates.length)return [{text:source,hit:false}];
  const alternatives=candidates.map(s=>escape(s)+(/['’]$/.test(s)?'(?=\\p{L})':'(?=$|[^\\p{L}\\p{N}])'));
  const pattern=new RegExp(`(^|[^\\p{L}\\p{N}])(${alternatives.join('|')})`,'giu');
  const matches=[];
  for(const match of source.matchAll(pattern)){
    const start=match.index+match[1].length;
    matches.push([start,start+match[2].length]);
  }
  const phraseSize=Math.min(...word.forms.map(form=>wordTokens(spellingParts(word,form).answer).length).filter(size=>size>1));
  if(Number.isFinite(phraseSize)){
    const intact=matches.filter(([start,end])=>wordTokens(source.slice(start,end)).length>=phraseSize);
    matches.push(...splitPhraseRanges(source,candidates,intact));
  }
  const merged=[];
  for(const [start,end] of matches.sort((a,b)=>a[0]-b[0])){
    const previous=merged.at(-1);
    if(previous&&start<=previous[1])previous[1]=Math.max(previous[1],end);
    else merged.push([start,end]);
  }
  const parts=[];let cursor=0;
  for(const [start,end] of merged){
    if(start>cursor)parts.push({text:source.slice(cursor,start),hit:false});
    parts.push({text:source.slice(start,end),hit:true});cursor=end;
  }
  if(cursor<source.length)parts.push({text:source.slice(cursor),hit:false});
  return parts.length?parts:[{text:source,hit:false}];
}
