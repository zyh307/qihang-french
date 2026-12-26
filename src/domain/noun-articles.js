const rules={terre:{meaning:/地球/u,article:'la',word:'Terre'},soleil:{meaning:/太阳/u,article:'le',word:'Soleil'},lune:{meaning:/月亮|月球/u,article:'la',word:'Lune'},univers:{meaning:/宇宙/u,article:"l'",word:'univers'},ciel:{meaning:/天|天空/u,article:'le',word:'ciel'},monde:{meaning:/世界/u,article:'le',word:'monde'}};
const definiteNouns=new Map([
 ['blanc',[/白色/,'le']],['jaune',[/黄色/,'le']],['noir',[/黑色/,'le']],['beau',[/^美$/,'le']],
 ['brûlé',[/焦味/,'le']],['cramé',[/焦味/,'le']],['concret',[/实际情况/,'le']],['conscient',[/意识/,'le']],
 ['français',[/法语/,'le']],['chinois',[/汉语|中文/,'le']],['anglais',[/英语/,"l'"]],['allemand',[/德语/,"l'"]],
 ['gauche',[/左/,'la']],['rouge',[/红色/,'le']],['savoir',[/知识|学识/,'le']],['devenir',[/未来/,'le']],
 ['connu',[/已知/,'le']],['bas',[/底部/,'le']],['chaud',[/热/,'le']]
]);
export function nounPresentation(word,form){
 if(word?.pos!=='n.'||form?.literal)return null;
 const text=String(form?.text||word.word||word.lexiconWord||'').normalize('NFC').replaceAll('’',"'").trim();
 if(/^(?:(?:un|le|les|des) )?repas$/iu.test(text))return {article:'un',word:'repas',replaceArticle:true};
  if(/^(?:(?:le|un) )?pluriel$/u.test(text))return {article:'le',word:'pluriel'};
  const food=text.match(/^(?:(?:la|une) )?(nourriture|chère|bouffe)$/iu);
  if(food)return {article:'la',word:food[1]};
 const bare=text.replace(/^(?:un|une|le|la)\s+|^l'/iu,'').toLocaleLowerCase('fr'),rule=rules[bare];
 const sense=word.primaryMeaning||form?.meaning||word.meanings?.[0]||'';
 const definite=definiteNouns.get(bare);
 if(definite?.[0].test(sense))return {article:definite[1],word:bare};
 return rule?.meaning.test(sense)?rule:null;
}
