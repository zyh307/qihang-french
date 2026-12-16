<template>
  <view class="search-box notebook-search word-search-field" @click="focus">
    <Icon name="search" aria-hidden="true"/>
    <input ref="field" :value="modelValue" :placeholder="placeholder" :aria-label="label" :adjust-position="false"
      @input="$emit('update:modelValue',$event.detail.value)"/>
    <button v-if="modelValue" class="search-clear" hover-class="none"
      aria-label="清空搜索 / Effacer la recherche" @pointerdown.prevent @mousedown.prevent @click.stop="clear">
      <Icon name="close"/>
    </button>
  </view>
</template>

<script setup>
import {ref} from 'vue';
import Icon from './Icon.vue';

defineProps({modelValue:String,placeholder:String,label:String});
const emit=defineEmits(['update:modelValue']);
const field=ref(null);

function focus(){
  const host=field.value?.$el||field.value;
  const input=host?.tagName==='INPUT'?host:host?.querySelector?.('input');
  if(input&&document.activeElement!==input)input.focus({preventScroll:true});
}
function clear(){
  emit('update:modelValue','');
  focus();
}
defineExpose({focus});
</script>

<style scoped>
.word-search-field.search-box{position:relative;box-sizing:border-box;padding-inline-end:44px;cursor:text}
.word-search-field>.icon{flex:none;pointer-events:none}
.word-search-field>uni-input,.word-search-field>input{flex:1;min-width:0}
.search-clear{position:absolute;inset-inline-end:5px;top:50%;transform:translateY(-50%);display:grid;place-items:center;
  width:36px;height:36px;min-height:36px;margin:0;padding:0;border:0;border-radius:50%;background:transparent;color:var(--muted);cursor:pointer}
.search-clear>.icon{width:14px;height:14px}
.search-clear:focus-visible{outline:2px solid currentColor;outline-offset:-4px}
</style>
