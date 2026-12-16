import fs from 'node:fs';
import {conjugationSearchKey,searchVariants} from '../src/conjugation/search-key.js';

const read=name=>JSON.parse(fs.readFileSync(new URL('../src/conjugation/'+name+'.json',import.meta.url),'utf8'));
const fullCatalog=read('catalog');
const dictionary=JSON.parse(fs.readFileSync(new URL('../src/static/lexicon/french.json',import.meta.url))).entries;
const re=read('re-catalog'),original=read('source-catalog');
const reviewed=JSON.parse(fs.readFileSync(new URL('../src/lexicon/reviewed-supplement.json',import.meta.url)));
const selected=Object.fromEntries(dictionary.filter(row=>row.pos.startsWith('v.')&&(row.word.endsWith('re')||reviewed[row.word]?.pos==='v.')&&!re[row.word]&&!original[row.word]&&fullCatalog[row.word]).map(row=>[row.word,fullCatalog[row.word]]));
if(!selected.attendre&&!re.attendre&&!original.attendre)throw new Error('Missing conjugation table for attendre');
fs.writeFileSync(new URL('../src/conjugation/selected-catalog.json',import.meta.url),JSON.stringify(selected,null,2)+'\n');
const catalog={...fullCatalog,...re,...read('ir-catalog'),...original};
const rows=[];
for(const [lemma,tenses] of Object.entries(catalog)){
 const keys=new Set();
 for(const persons of Object.values(tenses))for(const [person,raw] of Object.entries(persons)){
  for(const form of searchVariants(person,raw)){
   const key=conjugationSearchKey(form);
   keys.add(key);
  }
 }
 rows.push([lemma,"|"+[...keys].join("|")+"|"]);
}
fs.writeFileSync(new URL('../src/conjugation/search-forms.json',import.meta.url),JSON.stringify(rows));
