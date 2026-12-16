import {grammaticalKind} from './word-readings.js';
import {spellingParts} from './word-display.js';
import generated from '../lexicon/generated-confusables.json' with {type:'json'};

// Similar spellings or related concepts that are useful to distinguish.
// Part of speech keeps a separate reading from inheriting these links.
const groups=[
  ['n|caractère','n|caractéristique','n|comportement'],
  ['n|habitude','n|comportement'],
  ['n|sentiment','n|sensation'],
  ['n|qualité','n|défaut'],
  ['n|expérience','n|compétence'],
  ['n|but','n|résultat'],
  ['n|poisson','n|poison'],
  ['n|dessert','n|désert'],
  ['n|coussin','n|cousin'],
  ['n|cuisine','n|cousine'],
  ['n|cuisinière','n|cuillère'],
  ['n|poire','n|poivre'],
  ['n|poêle','n|poème'],
  ['n|cerise','n|chemise'],
  ['n|bouche','n|douche'],
  ['n|salon','n|savon'],
  ['n|banc','adj|blanc'],
  ['n|ballon','n|balcon'],
  ['n|monde','n|mode'],
  ['n|métro','n|mètre'],
  ['n|pluie','n|plume'],
  ['n|montre','n|monstre'],
  ['n|porte','n|poste'],
  ['n|lettre','v|mettre'],
  ['n|plante','n|planète'],
  ['n|verre','adj|vert'],
  ['v|préparer','v|préférer'],
  ['v|lire','v|rire'],
  ['n|bouillon','n|brouillon'],
  ['n|pain','n|bain','n|pin'],
  ['n|vent','n|dent','n|vin'],
  ['n|boisson','n|buisson'],
  ['n|poule','n|boule','n|foule'],
  ['n|mouton','n|bouton'],
  ['n|moule','n|mule'],
  ['n|pêche','n|poche','n|pièce'],
  ['n|plage','n|page','n|plaque'],
  ['n|frite','n|fuite'],
  ['n|corde','n|code','n|corne'],
  ['n|cage','n|case'],
  ['n|pont','n|point','n|port'],
  ['n|pelle','n|perle'],
  ['n|magasin','n|magazine'],
  ['n|plaine','n|peine','adj|pleine'],
  ['n|tente','n|tante'],
  ['n|pouce','n|puce'],
  ['n|amande','n|amende'],
  ['n|tache','n|tâche'],
  ['n|chaîne','n|chêne'],
  ['n|cœur','n|chœur'],
  ['n|voix','n|voie'],
  ['adj|prêt','adv|près'],
  ['adj|cher','n|chair'],
  ['v|casser','v|chasser','v|classer'],
  ['v|laver','v|lever'],
  ['v|porter','v|poster'],
  ['v|compter','v|conter'],
  ['v|pêcher','v|pécher'],
  ['v|coudre','v|courir'],
  ['v|louer','v|jouer'],
  ['v|vendre','v|rendre','v|fendre'],
  ['v|boire','v|voir'],
  ['v|peindre','v|plaindre'],
  ['v|gérer','v|garer'],
  ['v|se doucher','v|se coucher'],
  ['v|se lever','v|se laver'],
  ["v|s'habiller","v|s'habituer"],
  ['v|passer','v|penser','v|panser'],
  ['v|penser','v|peser'],
  ['v|appeler','v|épeler'],
  ['v|plier','v|prier'],
  ['v|prendre','v|pondre'],
  ['v|montrer','v|monter'],
  ['v|goûter','v|coûter'],
  ['v|fermer','v|former','v|fumer'],
  ['v|ranger','v|ronger'],
  ['v|gagner','v|gêner'],
  ['v|inventer','v|inviter','v|éviter'],
  ['v|ouvrir','v|offrir'],
  ['v|prêter','v|prêcher'],
  ['v|trier','v|tirer'],
  ['n|date','n|dette'],
  ['n|fibre','n|fièvre'],
  ['n|ferme','n|femme'],
  ['n|métier','n|moitié'],
  ['n|fruit','n|bruit','n|nuit'],
  ['n|fille','n|file','n|ville'],
  ['n|bille','n|ville'],
  ['n|voile','n|voie'],
  ['n|compte','n|conte','n|comte'],
  ['n|rame','n|rime'],
  ['n|lien','n|lion'],
  ['n|doigt','n|droit'],
  ['n|collègue','n|collège'],
  ['adj|propre','adj|proche'],
  ['adj|lourd','adj|sourd'],
  ['adj|gentil','adj|génial'],
  ['n|pgcd','n|ppcm'],
  ['n|numérateur','n|dénominateur'],
  ['n|dividende','n|quotient'],
  ['n|diviseur','n|quotient'],
  ['n|soustraction','n|multiplication','n|division'],
];

const links=new Map();
for(const group of groups)for(const key of group){
  if(!links.has(key))links.set(key,new Set());
  for(const peer of group)if(peer!==key)links.get(key).add(peer);
}
export function confusableKeys(word){
  const kind=grammaticalKind(word.pos||word.sourcePos);
  return [...new Set((word.forms||[]).map(form=>kind+'|'+spellingParts(word,form).answer.normalize('NFC').replaceAll('’',"'").trim().toLowerCase()))];
}
export function curatedConfusablePeers(word){
  return new Set(confusableKeys(word).flatMap(key=>[...(links.get(key)||[])]));
}
export function confusablePeers(word,curated=curatedConfusablePeers(word)){
  return new Set([...curated,...confusableKeys(word).flatMap(key=>generated[key]||[])]);
}

const courseIndexes=new WeakMap();
export function courseConfusableWords(library,peers){
  if(!peers.size)return [];
  let index=courseIndexes.get(library);
  if(!index){
    index=new Map();
    for(const lesson of library)for(const word of lesson.words){
      if(word.conjugation||word.studyDisabled)continue;
      for(const key of confusableKeys(word)){
        if(!index.has(key))index.set(key,[]);
        index.get(key).push(word);
      }
    }
    courseIndexes.set(library,index);
  }
  return [...peers].flatMap(key=>index.get(key)||[]);
}
