<template>
 <view class="glass activity-new-words">
  <CountUp :value="value" :restart-key="goal" v-slot="{displayed,target,animated}">
   <view class="daily-word-copy">
    <Bi zh="今日新词" fr="Nouveaux mots aujourd’hui"/>
    <view class="daily-word-values" :aria-label="target+' / '+goal">
     <strong aria-hidden="true">{{ displayed }}</strong><text class="daily-word-target" aria-hidden="true">/ {{ goal }}</text>
    </view>
   </view>
   <view class="daily-word-ring" role="progressbar" aria-label="每日新词目标 / Objectif de nouveaux mots"
    :aria-valuemin="0" :aria-valuemax="goal" :aria-valuenow="Math.min(target,goal)"
    :style="{'--daily-word-progress':animated/Math.max(target,goal,1)*100+'%'}">
    <svg v-if="target>=goal&&animated>=target" class="goal-check" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
     <path d="M5 12.5 9.5 17 19 7.5" pathLength="1"/>
    </svg>
   </view>
  </CountUp>
 </view>
</template>

<script setup>
import Bi from './Bi.vue';
import CountUp from './CountUp.vue';

defineProps({value:{type:Number,required:true},goal:{type:Number,required:true}});
</script>

<style scoped>
.activity-new-words{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:106px;padding:17px 24px;margin-bottom:12px}
.daily-word-copy{display:grid;gap:6px;min-width:0}
.daily-word-values{display:flex;align-items:baseline;gap:7px;white-space:nowrap;font-variant-numeric:tabular-nums}
.daily-word-values strong{font:500 clamp(34px,6vw,48px)/1 Georgia,serif;color:var(--accent-dark,var(--accent))}
.daily-word-target{color:var(--muted);font-size:15px}
.daily-word-ring{position:relative;isolation:isolate;display:grid;place-items:center;flex:none;width:74px;height:74px;color:var(--accent-dark,var(--accent))}
.daily-word-ring::before{content:"";position:absolute;inset:0;z-index:-1;border-radius:50%;background:conic-gradient(var(--accent) var(--daily-word-progress),var(--theme-border,var(--line)) 0);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 7px),black calc(100% - 6px));mask:radial-gradient(farthest-side,transparent calc(100% - 7px),black calc(100% - 6px))}
.goal-check{display:block;width:26px;height:26px;color:inherit;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
html[data-color-theme="sage"] .goal-check{color:rgb(52 64 84)}
.goal-check path{stroke-dasharray:1;animation:goal-draw 420ms cubic-bezier(.2,.65,.35,1) both}
@keyframes goal-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@media(prefers-reduced-motion:reduce){.goal-check path{animation:none}}
@media(max-width:720px){.activity-new-words{min-height:92px;padding:13px 17px;margin-bottom:9px}.daily-word-ring{width:62px;height:62px}}
</style>
