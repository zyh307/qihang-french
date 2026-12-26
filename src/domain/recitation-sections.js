import {uniqueVocabularyWords} from './vocabulary-identity.js';

// The same word may inherit an ID from another lesson or book.
// Use the printed order within this lesson, never the shared progress ID.
// An imported word outside the printed ranges stays at the end of its status group.
const headings={
 L01:[
  [1,8,'航空航天词汇','Le domaine aéronautique'],
  [9,16,'技术参数','Les éléments techniques'],
  [17,23,'运算动词','Les actions'],
  [24,42,'数学运算','Les opérations mathématiques'],
  [43,47,'常用表达','Les expressions utiles']
 ],
 L02:[
  [1,16,'人工智能','L’intelligence artificielle'],
  [17,23,'数字类型','Les types de nombres'],
  [24,33,'集合与符号','Les ensembles et symboles'],
  [34,39,'逻辑关系','Les relations logiques'],
  [40,45,'常用表达','Les expressions utiles']
 ],
 L03:[
  [1,16,'航空航天词汇','Le domaine aéronautique'],
  [17,20,'技术参数','Les éléments techniques'],
  [21,37,'数学术语','Les termes mathématiques']
 ],
 L04:[
  [1,6,'科学领域常用动词','Les verbes scientifiques'],
  [7,11,'科学领域常用名词','Les noms scientifiques'],
  [12,15,'常用表达','Les expressions utiles'],
  [16,24,'科学领域','Les domaines scientifiques']
 ],
 L05:[
  [1,17,'直线与角','Les droites et les angles'],
  [18,23,'航空领域词汇','Domaine aéronautique'],
  [24,27,'几何测量工具','Les outils de géométrie'],
  [28,33,'数学符号与读法','Les notations']
 ],
 L06:[
  [1,14,'基本形状','Les formes géométriques'],
  [15,19,'圆的部分','Les éléments du cercle'],
  [20,27,'飞机部位','Les parties de l’avion'],
  [28,36,'图形组成部分','Les éléments d’une figure'],
  [37,41,'几何特性表达','Les propriétés et descriptions'],
  [42,50,'常用表达','Les expressions utiles']
 ]
};

export function recitationSections(pkg,words){
 const ranges=pkg.book.id==='fos1'&&headings[pkg.lesson.id];
 if(!ranges)return [{id:'all',words}];
 if(words.every(w=>w.conjugationUnit))return [{id:'tenses',words}];
 const sections=ranges.map(([id,,zh,fr])=>({id,zh,fr,words:[]}));
 const extras={id:'extra',zh:'补充词汇',fr:'Compléments',words:[]};
 for(const word of words){
  const order=Number(word.audioNumber||word.order);
  const index=word.lessonAddition||word.conjugationUnit?-1:ranges.findIndex(([first,last])=>order>=first&&order<=last);
  (sections[index]||extras).words.push(word);
 }
 return [...sections,extras].filter(section=>section.words.length);
}

// Do not deduplicate across textbook topics. « Puissance » occurs in two
// different disciplines in L03 but retains its original progress key.
export function recitationWords(pkg,words){
 if(pkg.book.id!=='fos1')return uniqueVocabularyWords(pkg,words);
 return recitationSections(pkg,words).flatMap(section=>uniqueVocabularyWords(pkg,section.words));
}
