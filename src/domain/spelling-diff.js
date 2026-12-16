// Treat the keyboard apostrophe and its typographic forms as the same character.
export const normalizeApostrophes=value=>String(value??'').normalize('NFC').replace(/[‘’ʼ＇]/gu,"'");

const base=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase('fr').replace(/œ/g,'oe').replace(/æ/g,'ae');
const punctuation=s=>!/[\p{L}\p{N}]/u.test(s);
function characterDiff(left,right){
  // Keep an expanded ligature together so accepted oe/œ is one highlighted
  // spelling difference instead of a missing letter plus a wrong letter.
  const tokens=text=>/[œæ]/i.test(left+right)?(text.match(/oe|ae|[\s\S]/giu)||[]):[...text];
  const a=tokens(left),b=tokens(right);
  if(a.length>300||b.length>300)return[{kind:'replace',actual:a.join(''),expected:b.join('')}];
  const d=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
  for(let i=0;i<=a.length;i++)d[i][0]=i;
  for(let j=0;j<=b.length;j++)d[0][j]=j;
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]));
  let i=a.length,j=b.length;const changes=[];
  while(i||j){
    if(i&&j&&d[i][j]===d[i-1][j-1]+Number(a[i-1]!==b[j-1])){
      const actual=a[--i],expected=b[--j];
      const kind=actual===expected?'same':actual.toLocaleLowerCase('fr')===expected.toLocaleLowerCase('fr')?'case':base(actual)===base(expected)?(/[œæ]/i.test(actual+expected)?'ligature':'accent'):punctuation(actual)&&punctuation(expected)?'format':'replace';
      changes.push({kind,actual,expected});
    }else if(j&&d[i][j]===d[i][j-1]+1){const expected=b[--j];changes.push({kind:punctuation(expected)?'format':'missing',actual:'',expected});}
    else{const actual=a[--i];changes.push({kind:punctuation(actual)?'format':'extra',actual,expected:''});}
  }
  return changes.reverse();
}

const wordKey=text=>base(text).replace(/[^\p{L}\p{N}]/gu,'');
const words=text=>[...text.matchAll(/\S+/gu)].map(match=>({
  text:match[0],start:match.index,end:match.index+match[0].length,key:wordKey(match[0]),
})).filter(word=>word.key);

function matchingWords(actual,expected){
  const a=words(actual),b=words(expected),pairs=[];
  if(Math.max(a.length,b.length)<2||!a.length||!b.length)return pairs;
  // Keep matching words together before aligning letters in the gaps.
  const count=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1));
  for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--){
    count[i][j]=a[i].key===b[j].key?1+count[i+1][j+1]:Math.max(count[i+1][j],count[i][j+1]);
  }
  let i=0,j=0;
  while(i<a.length&&j<b.length){
    if(a[i].key===b[j].key)pairs.push([a[i++],b[j++]]);
    else if(count[i+1][j]>count[i][j+1])i++;
    else j++;
  }
  return pairs;
}

function wordGapDiff(actual,expected){
  if(!actual.trim()&&expected.startsWith(actual)&&wordKey(expected)){
    return [
      {kind:'same',actual,expected:actual},
      {kind:'missing',actual:'',expected:expected.slice(actual.length)},
    ];
  }
  if(!expected.trim()&&actual.startsWith(expected)&&wordKey(actual)){
    return [
      {kind:'same',actual:expected,expected},
      {kind:'extra',actual:actual.slice(expected.length),expected:''},
    ];
  }
  return characterDiff(actual,expected);
}

// Keep the whole determiner together on both lines, even when its letters overlap.
function prefixLength(text, prefix){
  if(!prefix)return 0;
  const letters=wordKey(prefix);
  let matched='';
  for(let i=0;i<text.length;i++){
    matched+=wordKey(text[i]);
    if(!letters.startsWith(matched))return 0;
    if(matched===letters){
      return i+1+Number(text[i+1]==="'");
    }
  }
  return 0;
}
export function spellingDiff(input,expected,articleMismatch){
  const left=normalizeApostrophes(input),right=normalizeApostrophes(expected);
  if(articleMismatch){
    const a=prefixLength(left,articleMismatch.actual),b=prefixLength(right,articleMismatch.expected);
    if(b)return [{kind:'article',actual:left.slice(0,a),expected:right.slice(0,b)},...spellingDiff(left.slice(a),right.slice(b))];
  }
  // A difference entirely in formatting, accents or ligatures stays a
  // character comparison, including when a space splits a correctly typed word.
  const anchors=left.length<=300&&right.length<=300&&wordKey(left)!==wordKey(right)
    ?matchingWords(left,right):[];
  let changes;
  if(anchors.length){
    changes=[];
    let atLeft=0,atRight=0;
    for(const [a,b] of anchors){
      changes.push(...wordGapDiff(left.slice(atLeft,a.start),right.slice(atRight,b.start)),...characterDiff(a.text,b.text));
      atLeft=a.end;atRight=b.end;
    }
    changes.push(...wordGapDiff(left.slice(atLeft),right.slice(atRight)));
  }else changes=characterDiff(left,right);
  return changes.reduce((groups,change)=>{
    if(!change.actual&&!change.expected)return groups;
    const last=groups.at(-1);
    if(last?.kind===change.kind){last.actual+=change.actual;last.expected+=change.expected;}
    else groups.push({...change});
    return groups;
  },[]);
}
