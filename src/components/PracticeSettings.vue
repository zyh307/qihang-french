<template>
 <button ref="trigger" class="icon-button practice-settings-trigger" hover-class="none" :aria-expanded="opened" aria-label="答题设置" @click="open">
  <Icon name="settings" />
 </button>
 <Teleport to="body">
  <Transition name="practice-settings">
   <view v-if="opened" class="practice-settings-layer">
    <view class="practice-settings-dismiss" data-practice-settings-back aria-hidden="true" @click="close"/>
    <view ref="panel" class="practice-settings-panel" :style="position" role="dialog" aria-modal="true" aria-label="答题设置" tabindex="-1" @keydown.esc.stop.prevent="close" @keydown.tab="cycleFocus">
     <button v-for="row in rows" :key="row.key" class="practice-settings-row" hover-class="none" role="switch" :aria-checked="row.on" :data-setting="row.key" :disabled="busy" @click="$emit('setting',row.key,row.value)">
      <text>{{ row.zh }}</text><SpringToggle :on="row.on"/>
     </button>
    </view>
   </view>
  </Transition>
 </Teleport>
</template>

<script setup>
import {computed,nextTick,onMounted,onUnmounted,ref,watch} from 'vue';
import Icon from './Icon.vue';
import SpringToggle from './SpringToggle.vue';
import {isMobileAnswerDevice} from '../platform/answer-keyboard.js';

const props=defineProps({settings:{type:Object,required:true},kind:String,questionKey:String,article:Boolean,busy:Boolean});
defineEmits(['setting']);
const mobile=isMobileAnswerDevice();
const opened=ref(false),trigger=ref(null),panel=ref(null),position=ref({});
const rows=computed(()=>{
 const settings=props.settings,items=[];
 const bool=(key,zh,on)=>({key,zh,on,value:!on});
 items.push(bool('masterSound','总声音',settings.masterSound!==false));
 const fill=props.kind==='spell'||props.kind==='fill';
 if(fill)items.push(bool('fuzzy','模糊识别',!!settings.fuzzy));
 if(fill&&mobile)items.push(bool('builtInKeyboard','内置法语键盘',settings.builtInKeyboard!==false));
 if(props.kind==='spell'&&props.article){
  const typed=settings.articleMode==='typed';
  items.push({key:'articleMode',zh:'手输冠词',on:typed,value:typed?'choice':'typed'});
 }
 if(props.kind==='recognize')items.push(bool('showChoiceFrench','答对后显示选项法语',settings.showChoiceFrench!==false));
 if(items.length<4)items.push(bool('sounds','按键与提示音',settings.sounds!==false));
 return items;
});
const element=value=>value?.$el||value;
function place(){
 const button=element(trigger.value);
 if(!button)return;
 const rect=button.getBoundingClientRect(),viewport=window.visualViewport,width=Math.min(260,window.innerWidth-24);
 const top=rect.bottom+8,left=Math.max(12,Math.min(rect.right-width,window.innerWidth-width-12));
 position.value={top:top+'px',left:left+'px',width:width+'px',maxHeight:Math.max(60,(viewport?.height||window.innerHeight)-top-12)+'px'};
}
async function open(){
 if(opened.value){close();return;}
 document.activeElement?.blur?.();
 place();
 opened.value=true;
 await nextTick();
 element(panel.value)?.focus?.({preventScroll:true});
}
function close(){
 if(!opened.value)return;
 opened.value=false;
 nextTick(()=>element(trigger.value)?.focus?.({preventScroll:true}));
}
function cycleFocus(event){
 const container=element(panel.value),rows=[...container.querySelectorAll('.practice-settings-row:not([disabled])')];
 const current=rows.indexOf(document.activeElement);
 const next=event.shiftKey?(current<0?rows.length-1:current-1):current+1;
 event.preventDefault();
 (rows[(next+rows.length)%rows.length]||container).focus();
}
watch(()=>props.questionKey,()=>{opened.value=false;});
const reposition=()=>{if(opened.value)place();};
onMounted(()=>{window.addEventListener('resize',reposition);window.visualViewport?.addEventListener('resize',reposition);});
onUnmounted(()=>{window.removeEventListener('resize',reposition);window.visualViewport?.removeEventListener('resize',reposition);});
</script>

<style scoped>
.practice-settings-layer{position:fixed;inset:0;z-index:215}
.practice-settings-dismiss{position:absolute;inset:0}
.practice-settings-panel{position:absolute;box-sizing:border-box;overflow-y:auto;overscroll-behavior:contain;padding:5px 10px;border:1px solid var(--line);border-radius:17px;background:var(--ui-06543dea30c1,#fff);color:var(--ink);box-shadow:0 12px 34px var(--ui-04d99b148c11,#293f7420);outline:none}
.practice-settings-row{width:100%;min-height:46px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px;text-align:left;white-space:normal;color:inherit}
.practice-settings-row+.practice-settings-row{border-top:1px solid var(--line);border-radius:0}
.practice-settings-row:focus-visible{outline:2px solid var(--accent);outline-offset:-2px;border-radius:6px}
.practice-settings-enter-active,.practice-settings-leave-active{transition:opacity .14s ease}
.practice-settings-enter-active .practice-settings-panel,.practice-settings-leave-active .practice-settings-panel{transition:transform .14s ease}
.practice-settings-leave-active{pointer-events:none}
.practice-settings-enter-from,.practice-settings-leave-to{opacity:0}
.practice-settings-enter-from .practice-settings-panel,.practice-settings-leave-to .practice-settings-panel{transform:translateY(-4px)}
@media(prefers-reduced-motion:reduce){.practice-settings-enter-active,.practice-settings-leave-active,.practice-settings-enter-active .practice-settings-panel,.practice-settings-leave-active .practice-settings-panel{transition:none}}
</style>
