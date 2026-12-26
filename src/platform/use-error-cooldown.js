import {ref,onUnmounted} from 'vue';

// Only a newly accepted answer holds Continue. Writes run during the hold.
export function useErrorCooldown(correctMs=220){
 const blocked=ref(false);let generation=0,timer;
 const clear=()=>{clearTimeout(timer);generation++;blocked.value=false;};
 const start=()=>{clear();const current=generation;blocked.value=true;queueMicrotask(()=>{if(current===generation)blocked.value=false;});};
 const holdCorrect=()=>{clear();blocked.value=true;timer=setTimeout(clear,correctMs);};
 const ready=()=>!blocked.value;
 onUnmounted(clear);
 return {blocked,start,holdCorrect,clear,ready};
}

// An already rejected option mounted during resume is not a new mistake.
export const vAnswerError={
 updated(el,{value,oldValue}){
  if(!value||oldValue||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
  el.animate?.([0,-4,4,-2,2,0].map(x=>({transform:'translateX('+x+'px)'})),{duration:240,easing:'ease-in-out'});
 }
};
