import {playTap} from './feedback-sounds.js';
import {keepWindowsRuntimeAlive} from './windows-runtime.js';
import {installInteractionMotion} from './interaction-motion.js';
import {installColorTheme} from './color-theme.js';
export function accessibleButtons() {
  const stopRuntimeHeartbeat = keepWindowsRuntimeAlive();
  const stopInteractionMotion = installInteractionMotion();
  const stopColorTheme = installColorTheme();
  // uni-app injects its component defaults after App.vue's CSS. Reset only the
  // low-specificity button defaults after mount; authored class styles still win.
  const style = document.createElement('style');
  style.textContent = 'uni-button{margin:0;padding:0;border:0;border-radius:0;background:none;color:inherit;font:inherit;line-height:1.4;text-align:left;letter-spacing:normal;overflow:visible}uni-button::after{content:none;display:none;border:0}';
  document.head.appendChild(style);
  let layoutHeight=window.innerHeight,layoutWidth=window.innerWidth,keyboardOpen=false,focusTimer,anchorX=window.scrollX,anchorY=window.scrollY;
  const editing=()=>document.activeElement?.matches?.('input,textarea,[contenteditable=true]');
  const keepPosition=()=>{if(keyboardOpen&&(window.scrollX!==anchorX||window.scrollY!==anchorY))window.scrollTo(anchorX,anchorY);};
  const viewport=()=>{
    const width=window.innerWidth,height=window.innerHeight,visible=window.visualViewport?.height||height;
    const compact=Math.min(height,visible)<layoutHeight-80,focused=editing();
    const keyboardViewport=focused||(keyboardOpen&&compact);
    if(Math.abs(width-layoutWidth)>80){layoutWidth=width;layoutHeight=height;}
    else if(!keyboardViewport)layoutHeight=height;
    keyboardOpen=keyboardViewport;
    document.documentElement.style.setProperty('--app-height',`${layoutHeight}px`);
    document.documentElement.classList.toggle('keyboard-stable',keyboardOpen);
    keepPosition();
  };
  const focusIn=event=>{if(!event.target?.matches?.('input,textarea,[contenteditable=true]'))return;clearTimeout(focusTimer);anchorX=window.scrollX;anchorY=window.scrollY;viewport();};
  const focusOut=()=>{clearTimeout(focusTimer);focusTimer=setTimeout(viewport,250);};
  viewport();window.addEventListener('resize',viewport);window.addEventListener('scroll',keepPosition,{passive:true});window.visualViewport?.addEventListener('resize',viewport);window.visualViewport?.addEventListener('scroll',keepPosition);document.addEventListener('focusin',focusIn);document.addEventListener('focusout',focusOut);
  const resumeFrame=()=>{
    if(document.visibilityState==='hidden')return;
    requestAnimationFrame(()=>{
      viewport();
      // Complete only interrupted page transitions; keep the current page,
      // card state, text cursor and ongoing input intact.
      for(const animation of document.getAnimations?.()||[]){
        const target=animation.effect?.target,timing=animation.effect?.getTiming();
        if(timing?.iterations!==Infinity&&/(?:page-fade|panel-switch|lesson-entrance|recognition-sheet|definition-sheet|word-switch|grammar-screen|grammar-question|grammar-content|grammar-fold|grammar-label|grammar-mark|navigation-fade)-.*active/.test(target?.className||''))try{animation.finish();}catch{}
      }
      requestAnimationFrame(viewport);
    });
  };
  document.addEventListener('visibilitychange',resumeFrame);window.addEventListener('pageshow',resumeFrame);window.addEventListener('qihang-resume',resumeFrame);
  const pulse=event=>{
    const button=event.target.closest?.('uni-button,button,[role="button"]');if(!button||(button.hasAttribute('disabled')&&button.getAttribute('disabled')!=='false')||button.getAttribute('aria-disabled')==='true'||button.closest?.('[data-manual-tap]'))return;
    playTap();
  };
  document.addEventListener('click',pulse,true);
  const inputSound=event=>{if(event.target?.matches?.('input,textarea'))playTap();};
  const enterSound=event=>{if(event.key==='Enter'&&event.target?.matches?.('input,textarea'))playTap();};
  document.addEventListener('input',inputSound,true);document.addEventListener('keydown',enterSound,true);
  const bound = new WeakSet();
  const update = (root=document) => (root.matches?.('uni-button')?[root]:root.querySelectorAll?.('uni-button')||[]).forEach(el => {
    const disabled = el.getAttribute('disabled') === 'true';
    el.setAttribute('role', 'button'); el.setAttribute('aria-disabled', String(disabled)); el.tabIndex = disabled ? -1 : 0;
    if (!bound.has(el)) { bound.add(el); el.addEventListener('keydown', e => { if (e.target === el && ['Enter',' '].includes(e.key)) { e.preventDefault(); if (el.getAttribute('disabled') !== 'true') el.click(); } }); }
  });
  update(); const observer = new MutationObserver(records=>{for(const record of records){if(record.type==='attributes')update(record.target);else for(const node of record.addedNodes)if(node.nodeType===1)update(node);}}); observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled']});
  return () => { stopRuntimeHeartbeat();stopInteractionMotion();stopColorTheme();document.removeEventListener('visibilitychange',resumeFrame);window.removeEventListener('pageshow',resumeFrame);window.removeEventListener('qihang-resume',resumeFrame);clearTimeout(focusTimer);document.documentElement.classList.remove('keyboard-stable');window.removeEventListener('scroll',keepPosition);window.visualViewport?.removeEventListener('scroll',keepPosition);document.removeEventListener('focusin',focusIn);document.removeEventListener('focusout',focusOut);observer.disconnect(); style.remove();window.removeEventListener('resize',viewport);window.visualViewport?.removeEventListener('resize',viewport);document.removeEventListener('click',pulse,true);document.removeEventListener('input',inputSound,true);document.removeEventListener('keydown',enterSound,true); };
}
