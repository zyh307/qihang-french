<template>
 <button v-if="alternatives.length" ref="trigger" class="text-button other-senses-open" :data-related-kind="kind" hover-class="none" :disabled="busy" @click="open"><Bi :zh="title.zh" :fr="title.fr" small/><Icon name="chevron-right"/></button>
 <Teleport to="body"><Transition name="page-fade"><view v-if="opened" class="word-preview other-senses-page" :data-related-kind="kind" role="dialog" aria-modal="true" :aria-label="title.zh+' / '+title.fr"><view class="word-preview-content">
  <view class="practice-top"><button ref="back" data-word-senses-close class="icon-button back-control" hover-class="none" @click="close" aria-label="返回 / Retour"><Icon name="back"/></button><Bi :zh="title.zh" :fr="title.fr" small/></view>
  <view class="other-senses-scroll">
   <view class="other-senses-links"><view v-for="entry in alternatives" :key="entry.key" class="related-entry">
    <button :data-sense-key="entry.key" class="text-button other-senses-choice" hover-class="none" @click="select(entry)">
     <view class="other-senses-label">
      <view class="related-head"><text lang="fr">{{ entry.headword }}</text><text class="related-pos">{{ entry.posLabel }}</text></view>
      <text class="related-meaning">{{ entry.meaning }}</text>
     </view>
     <Icon name="chevron-right"/>
    </button>
    <button v-if="kind==='confusables'||kind==='synonyms'" class="icon-button favorite" :class="{marked:isFavorite(entry)}" hover-class="none" :disabled="busy" :aria-pressed="isFavorite(entry)" :aria-label="isFavorite(entry)?'取消收藏 / Retirer des favoris':'收藏 / Ajouter aux favoris'" @click.stop="toggleFavorite(entry)"><SuccessIcon name="heart" :active="isFavorite(entry)" :item-key="entry.key"/></button>
   </view></view>
  </view>
 </view></view></Transition></Teleport>
</template>
<script setup>
import {computed,inject,nextTick,ref,watch} from 'vue';
import {primaryMeaning} from '../domain/meanings.js';
import {senseDifference} from '../domain/meaning-nuances.js';
import {cardPartOfSpeech,displayForm} from '../domain/word-display.js';
import {wordKey} from '../domain/learning.js';
import {grammaticalLabel} from '../domain/word-readings.js';
import SuccessIcon from './SuccessIcon.vue';
import Bi from './Bi.vue';import Icon from './Icon.vue';
const props=defineProps({pkg:Object,word:Object,busy:Boolean,hideSource:Boolean,inPreview:Boolean,kind:{type:String,default:'senses'}});
const lookup=inject('relatedWordSenses',()=>[]),openSense=inject('openRelatedWordSense');
const {isFavorite,toggleFavorite}=inject('relatedFavorites');
const returnList=inject('relatedListToRestore');
const titles={
 senses:{zh:'其他释义',fr:'Autres sens'},
 family:{zh:'关联词',fr:'Même famille'},
 synonyms:{zh:'近义词',fr:'Synonymes'},
 confusables:{zh:'易混词',fr:'À distinguer'},
 'phrase-words':{zh:'所含词',fr:'Mots de l’expression'},
};
const title=computed(()=>titles[props.kind]);
const opened=ref(false),trigger=ref(null),back=ref(null);
const sourceKey=computed(()=>wordKey(props.pkg,props.word));
const alternatives=computed(()=>lookup(props.word,props.kind).map(entry=>{
 const gloss=entry.gloss||primaryMeaning(entry.w);
 return {...entry,key:wordKey(entry.p,entry.w),meaning:['synonyms','confusables'].includes(props.kind)?senseDifference(entry.w,gloss)||gloss:gloss,
  headword:entry.headword||entry.w.forms.map(form=>displayForm(entry.w,form)).join(' / '),posLabel:entry.contextPos||(props.kind==='family'?grammaticalLabel(cardPartOfSpeech(entry.w)):cardPartOfSpeech(entry.w))};
}));
function focus(refValue){(refValue?.$el||refValue)?.focus?.();}
function open(){opened.value=true;nextTick(()=>focus(back.value));}
function select(entry){
 if(!openSense||props.busy)return;
 opened.value=false;
 openSense(entry,{inPreview:props.inPreview,hideSource:props.hideSource,list:{key:sourceKey.value,kind:props.kind}});
}
function close(){
 if(!opened.value)return false;
 opened.value=false;nextTick(()=>focus(trigger.value));
 return true;
}
watch(sourceKey,()=>{opened.value=false;});
watch([returnList,sourceKey],([request,key])=>{
 if(request?.key===key&&request.kind===props.kind){returnList.value=null;open();}
},{immediate:true,flush:'post'});
defineExpose({close});
</script>
<style scoped>
.other-senses-open{display:flex;align-items:center;align-self:flex-start;gap:8px;margin:8px 0;padding:8px 2px;color:var(--ui-ac74441efc95,#7387a6)}
.other-senses-open>.icon,.other-senses-choice>.icon{width:14px;height:14px;flex:none}
.other-senses-page{z-index:140}.other-senses-page.page-fade-leave-active{pointer-events:none}.other-senses-scroll{min-height:0;flex:1;overflow-y:auto;padding-bottom:20px}
.other-senses-page .practice-top{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;align-items:center}
.other-senses-page .practice-top>.bi{text-align:center;align-items:center}
.other-senses-links{margin-top:4px;background:var(--glass);border-radius:18px;overflow:hidden}
.related-entry{display:flex;align-items:center;position:relative}
.related-entry+.related-entry::before{content:"";position:absolute;inset:0 0 auto 16px;height:1px;background:var(--line);pointer-events:none}
.related-entry>.favorite{flex:none;margin-right:6px;min-height:44px;min-width:44px}
.related-entry>.other-senses-choice{
 flex:1;min-width:0;justify-content:space-between;gap:12px;min-height:68px;margin:0;
 padding:12px 16px;border:0;border-radius:0;white-space:normal;text-align:left;color:var(--ink)
}
.related-entry>.other-senses-choice:active{background:rgba(var(--theme-rgb,100,116,177),.11)}
.other-senses-choice>.icon{color:var(--muted)}
.other-senses-label{display:flex;flex:1;flex-direction:column;gap:4px;min-width:0;overflow-wrap:anywhere;line-height:1.35}
.related-head{display:flex;align-items:baseline;flex-wrap:wrap;gap:3px 10px}
.related-head>[lang="fr"]{font-size:17px;font-weight:600}
.related-pos{font-size:12px;font-weight:400;color:var(--accent)}
.related-meaning{color:var(--muted);font-size:14px;font-weight:400}
</style>
