<template>
  <view class="definition-screen">
    <view class="definition-title"><Icon name="book" /><Bi zh="释义" fr="Fiche du mot" small /><view v-if="showTools||allowRemove" class="definition-tools"><button v-if="allowRemove" hover-class="none" class="text-button" :disabled="busy" @click="$emit('remove')"><Icon name="trash"/><Bi zh="移除" fr="Retirer" small/></button><button v-if="showTools" hover-class="none" class="text-button" :disabled="busy||celebrating||practiceDisabled" @click="$emit('practice')"><Icon name="repeat" /><Bi zh="专练" fr="Pratiquer" small /></button><button v-if="showTools" hover-class="none" class="text-button" :disabled="busy||celebrating" @click="$emit('move')"><Icon name="notebook" /><Bi zh="词本" fr="Carnet" small /></button></view></view>
    <view class="definition-scroll">
      <WordCard :word="word" :phrase-context="phraseContext" :display-meaning="phraseContext?.gloss" :hide-senses="!!phraseContext" :allow-meaning-choice="!word.conjugation&&!phraseContext" :busy="busy" @primary-meaning="$emit('primary-meaning',$event)" :hide-favorite="!!word.conjugation" :favorite="favorite" :playing="playing" definition :show-source="!phraseContext&&!hideSource&&(!!word.curriculumAuthority||!!word.vocabularyMerge||/^(?:inspire[1-4]|fos1)$/.test(word.origin?.bookId||pkg.book.id))" :source-label="sourceLabel||lessonSourceLabel(pkg)" @favorite="$emit('favorite',word)" @audio="$emit('audio',$event)" />
      <button v-if="canConjugate" class="button secondary conjugation-open" hover-class="none" @click="conjugationOpen=true"><Icon name="grammar"/><Bi zh="查看变位" fr="Voir la conjugaison" small/><Icon name="arrow"/></button>
      <button v-if="importDestination" class="button secondary definition-import" hover-class="none" :disabled="busy||celebrating||imported" @click="$emit('add-word')"><Icon :name="imported?'check':'plus'"/><Bi :zh="imported?'已加入':importConfigurable?'选择变位':importDestination.lessonId?'加入 '+importDestination.lessonId:'加入导入本'" :fr="imported?'Ajouté':importConfigurable?'Choisir des conjugaisons':importDestination.lessonId?'Ajouter à '+importDestination.lessonId:'Ajouter au carnet'" small/></button>
      <view class="related-links">
      <button v-if="baseEntry" class="text-button other-senses-open" hover-class="none" :disabled="busy" @click="openBase"><Bi :zh="baseEntry.abbreviation?'全称':'原形'" :fr="baseEntry.abbreviation?'Forme longue':'Lemme'" small/><text lang="fr">{{ baseEntry.lemma }}</text><Icon name="chevron-right"/></button>
      <OtherWordSenses ref="otherSenses" :pkg="pkg" :word="word" :busy="busy" :hide-source="hideSource" :in-preview="showTools"/>
      <OtherWordSenses ref="family" kind="family" :pkg="pkg" :word="word" :busy="busy" :hide-source="hideSource" :in-preview="showTools"/>
      <OtherWordSenses ref="synonyms" kind="synonyms" :pkg="pkg" :word="word" :busy="busy" :hide-source="hideSource" :in-preview="showTools"/>
      <OtherWordSenses ref="wordLinks" :kind="isPhrase?'phrase-words':'confusables'" :pkg="pkg" :word="word" :busy="busy" :hide-source="hideSource" :in-preview="showTools"/>
      </view>
      <slot />
    </view>
    <Transition name="page-fade"><ConjugationDetails v-if="conjugationOpen" :word="word" :pkg="pkg" from-original :show-continue="showContinue" :continue-disabled="busy||celebrating||continueDisabled" @continue="continueDefinition" @close="conjugationOpen=false" @audio="$emit('audio',$event)"/></Transition>
    <view v-if="showContinue||allowKnown" class="exercise-footer definition-actions">
      <KnownAction v-if="allowKnown" :disabled="busy||celebrating" :known="known" @confirm="know"/>

      <button v-if="showContinue" hover-class="none" class="button primary" :class="{'practice-pending-action':continueLoading}" :aria-busy="continueLoading" :disabled="busy||celebrating||continueDisabled" @click="continueDefinition"><Bi zh="继续" fr="Continuer" small /><Icon name="arrow" /></button>
    </view>
  </view>
</template>
<script setup>
import {ref,computed,inject} from 'vue';
import KnownAction from './KnownAction.vue';
import OtherWordSenses from './OtherWordSenses.vue';
import ConjugationDetails from './ConjugationDetails.vue';
import {isConjugationVerb} from '../conjugation/catalog.js';
import {lessonSourceLabel} from '../domain/word-source.js';
import {isVocabularyPhrase} from '../domain/word-display.js';
import Bi from './Bi.vue';import Icon from './Icon.vue';import WordCard from './WordCard.vue';
const props=defineProps({pkg:Object,word:Object,phraseContext:Object,sourceLabel:String,hideSource:Boolean,favorite:Boolean,playing:String,busy:Boolean,known:Boolean,allowKnown:{type:Boolean,default:true},showContinue:{type:Boolean,default:true},showTools:Boolean,allowRemove:Boolean,importDestination:Object,imported:Boolean,importConfigurable:Boolean,practiceDisabled:Boolean,continueDisabled:Boolean,continueLoading:Boolean});
const emit=defineEmits(['favorite','audio','known','continue','practice','move','remove','add-word','primary-meaning']);
function continueDefinition(){if(!props.busy&&!celebrating.value&&!props.continueDisabled)emit('continue');}
const conjugationOpen=ref(false),canConjugate=computed(()=>isConjugationVerb(props.word)||!!props.word?.conjugation);
const otherSenses=ref(null),family=ref(null),synonyms=ref(null),wordLinks=ref(null);
const lookup=inject('relatedWordSenses',()=>null),openRelated=inject('openRelatedWordSense');
const baseEntry=computed(()=>lookup(props.word,'base'));
function openBase(){if(baseEntry.value)openRelated(baseEntry.value,{inPreview:props.showTools,hideSource:props.hideSource});}
const isPhrase=computed(()=>isVocabularyPhrase(props.word));
const celebrating=ref(false);
function know(complete){
  if(props.busy||props.known||celebrating.value){complete?.(false);return;}
  celebrating.value=true;
  emit('known',props.word,(saved,onFinished)=>{
    if(!saved){celebrating.value=false;complete?.(false);return;}
    if(!complete){celebrating.value=false;onFinished?.();return;}
    complete(true,()=>{celebrating.value=false;onFinished?.();});
  },props.pkg);
}
defineExpose({celebrating,closeConjugation(){if(otherSenses.value?.close()||family.value?.close()||synonyms.value?.close()||wordLinks.value?.close())return true;if(conjugationOpen.value){conjugationOpen.value=false;return true;}return false;}});
</script>

<style scoped>
.definition-import{align-self:flex-start;min-height:44px;margin-top:8px}
.related-links{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.related-links:has(.other-senses-open){margin-block:12px 4px}
.related-links :deep(.other-senses-open){
 display:flex;align-items:center;align-self:stretch;justify-content:space-between;gap:5px;
 width:100%;min-width:0;min-height:54px;margin:0;padding:9px 12px;box-sizing:border-box;
 background:var(--glass);border-radius:15px;text-align:left;white-space:normal;color:var(--ink)
}
.related-links :deep(.other-senses-open:only-child){grid-column:1/-1}
.related-links :deep(.other-senses-open .bi){min-width:0;align-items:flex-start;text-align:left}
.related-links :deep(.other-senses-open .bi-zh){font-size:14px;font-weight:600}
.related-links :deep(.other-senses-open .bi-fr){font-size:11px;line-height:1.25;overflow-wrap:anywhere;color:var(--muted)}
.related-links :deep(.other-senses-open .icon){width:14px;height:14px;flex:none;color:var(--accent)}
.related-links :deep(.other-senses-open:active){background:rgba(var(--theme-rgb,100,116,177),.14)}
.related-links .other-senses-open>text{min-width:0;overflow-wrap:anywhere}
@media(max-width:350px){.related-links{grid-template-columns:1fr}}
</style>
