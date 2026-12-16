<template>
 <view class="learning-adjust-page" role="dialog" aria-modal="true" aria-label="学习调整 / Réglages d’apprentissage">
  <view class="learning-adjust-inner">
   <view class="picker-heading"><button ref="back" hover-class="none" class="icon-button back-control" @click="$emit('close')" aria-label="返回 / Retour"><Icon name="back"/></button><view class="page-heading"><h1>学习调整<span>Réglages d’apprentissage</span></h1></view></view>
   <view class="glass learning-adjust-card">
    <GroupSizeSlider :value="learnSize" zh="每组新学" fr="Nouveaux mots par série" :disabled="busy" @change="$emit('change','learnGroupSize',$event)"/>
    <GroupSizeSlider :value="reviewSize" zh="每组复习" fr="Mots à réviser par série" :disabled="busy" @change="$emit('change','reviewGroupSize',$event)"/>
    <GroupSizeSlider :value="dailyGoal" :min="5" :max="100" :step="5" zh="每日新词目标" fr="Objectif de nouveaux mots" :disabled="busy" @change="$emit('change','dailyGoal',$event)"/>
   </view>
  </view>
 </view>
</template>
<script setup>
import {ref,nextTick,onMounted} from 'vue';import Icon from './Icon.vue';import GroupSizeSlider from './GroupSizeSlider.vue';
defineProps({learnSize:Number,reviewSize:Number,dailyGoal:Number,busy:Boolean});defineEmits(['close','change']);const back=ref(null);
onMounted(()=>nextTick(()=>{const el=back.value?.$el||back.value;el?.focus?.();}));
</script>
<style scoped>.learning-adjust-page{position:fixed;inset:0;z-index:110;overflow-y:auto;overscroll-behavior:contain;background:var(--theme-paper,#f3f5fb);padding:max(24px,env(safe-area-inset-top)) 26px max(34px,env(safe-area-inset-bottom))}.learning-adjust-inner{width:100%;max-width:760px;margin:0 auto}.learning-adjust-inner>.picker-heading{margin-bottom:22px}.learning-adjust-inner .page-heading{margin:0}.learning-adjust-card{padding:24px 28px 18px;overflow:visible}.learning-adjust-card>uni-view+uni-view{border-top:1px solid var(--line)}@media(max-width:720px){.learning-adjust-page{padding:18px 15px max(26px,env(safe-area-inset-bottom))}.learning-adjust-inner>.picker-heading{margin-bottom:16px}.learning-adjust-card{padding:20px 17px 13px;border-radius:20px}}@media(prefers-reduced-motion:reduce){.learning-adjust-open{transition:none}}</style>
