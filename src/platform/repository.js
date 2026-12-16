import {writeFavorites} from './favorite-storage.js';
// Platform boundary: IndexedDB works in the browser preview and an Android WebView.
// Native filesystem bridges can replace this adapter without changing learning rules.
import {openRecordDatabase,recordEpoch,idbDone,idbResult} from './browser-database.js';
function saveError(cause){
  if(cause?.name==='QuotaExceededError')return new Error('存储空间不足，记录尚未保存 / Espace insuffisant.');
  return new Error('记录未保存，请重试 / Enregistrement impossible. Réessayez.',{cause});
}
export function createRepository() {
  let epoch;
  let progressWorker;
  async function writeProgress(state){
    if(progressWorker===undefined){
      try{progressWorker=new Worker(new URL('./progress-worker.js',import.meta.url),{type:'module'});}
      catch{progressWorker=null;}
    }
    if(!progressWorker)return false;
    const {library,conjugationDecks,...progress}=state;
    // The caller serializes commits and keeps controls locked through the transaction.
    const result=await new Promise(resolve=>{
      progressWorker.onmessage=event=>resolve(event.data);
      progressWorker.onerror=progressWorker.onmessageerror=()=>resolve(null);
      progressWorker.postMessage({progress,epoch});
    });
    if(!result||['SecurityError','InvalidStateError','NotSupportedError'].includes(result.name)){
      progressWorker.terminate();
      progressWorker=null;
      return false;
    }
    if(!result.ok)throw result.name==='QuotaExceededError'?saveError(result):Error(result.message);
    return true;
  }
  const open = openRecordDatabase;
  async function read(store, key) { const db = await open(); return new Promise((resolve, reject) => { const q = db.transaction(store).objectStore(store).get(key); q.onsuccess = () => resolve(q.result); q.onerror = () => reject(q.error); }); }
  return {
    async load() { const db=await open(),tx=db.transaction('state'),done=idbDone(tx),store=tx.objectStore('state');const [primary,backup,revision]=await Promise.all([idbResult(store.get('primary')),idbResult(store.get('backup')),idbResult(store.get('recordsEpoch'))]);await done;epoch=revision||0;if (!primary) return null; if (primary.schema === 1 && Array.isArray(primary.library) && primary.progress && primary.settings && primary.sessions) return primary;if (backup?.schema === 1 && Array.isArray(backup.library)) return backup; throw new Error('学习记录异常，请先保留数据 / Données illisibles, conservez-les.'); },
    async saveProgress(state){
      epoch??=await recordEpoch();
      if(!await writeProgress(state))await this.save(state,[],{isolated:true});
    },
    async save(state, assets = [], {isolated=false} = {}) {
      // Callers pass an isolated plain snapshot; IndexedDB performs the structured clone.
      const db = await open();epoch??=await recordEpoch();const copy = isolated?state:JSON.parse(JSON.stringify(state));
      return new Promise((resolve, reject) => {
        const tx = db.transaction(['state', 'audio'], 'readwrite'), store = tx.objectStore('state');
        let stale=false,failure;
        const revision=store.get('recordsEpoch');revision.onsuccess=()=>{if((revision.result||0)!==epoch){stale=true;tx.abort();return;}const q=store.get('primary');q.onsuccess=()=>{try{if(q.result)store.put(q.result,'backup');store.put(copy,'primary');for(const asset of assets)tx.objectStore('audio').put(asset.bytes,asset.id);}catch(error){failure=error;tx.abort();}};};
        tx.oncomplete=resolve;tx.onerror=event=>{failure||=event.target?.error;};
        tx.onabort=()=>reject(stale?new Error('记录已恢复，请重新打开此页面 / Rouvrez cette page.'):saveError(failure||tx.error));
      });
    },
    async savePreferences(settings){const db=await open();epoch??=await recordEpoch();return new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite'),store=tx.objectStore('state');let stale=false;const rev=store.get('recordsEpoch');rev.onsuccess=()=>{if((rev.result||0)!==epoch){stale=true;tx.abort();return;}const q=store.get('primary');q.onsuccess=()=>{const state=q.result;if(!state){tx.abort();return;}store.put(state,'backup');state.settings={...settings};if(settings.reviewErrorRetry===false)for(const r of Object.values(state.progress||{}))for(const f of Object.values(r.forms||{}))delete f.retryDue;for(const session of Object.values(state.sessions||{}))if(session.mode==='errors')session.removeErrors=settings.errorAutoRemove!==false;store.put(state,'primary');};};tx.oncomplete=resolve;tx.onerror=()=>reject(Error('偏好未保存 / Préférences non enregistrées.'));tx.onabort=()=>reject(Error(stale?'记录已恢复，请重新打开 / Rouvrez cette page.':'偏好未保存 / Préférences non enregistrées.'));});},
    async setFavorites(keys,active) {
      epoch??=await recordEpoch();
      let worker;
      try{worker=new Worker(new URL('./favorite-worker.js',import.meta.url),{type:'module'});}catch{}
      if(!worker)return writeFavorites(keys,active,epoch);
      try{
        const result=await new Promise(resolve=>{
          worker.onmessage=event=>resolve(event.data);
          worker.onerror=()=>resolve(null);
          worker.onmessageerror=()=>resolve(null);
          worker.postMessage({keys:[...keys],active,epoch});
        });
        // Some embedded browsers allow workers but cannot open IndexedDB there.
        if(!result||['SecurityError','InvalidStateError','NotSupportedError'].includes(result.name))
          return writeFavorites(keys,active,epoch);
        if(!result.ok)throw result.name==='QuotaExceededError'?saveError(result):Error(result.message);
      }finally{worker.terminate();}
    },
    async cacheAudio(asset){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction('audio','readwrite');tx.objectStore('audio').put(asset.bytes,asset.id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});},
    audio: key => read('audio', key),
    async allAudio() { const db = await open(); return new Promise((resolve, reject) => { const tx = db.transaction('audio'), store = tx.objectStore('audio'), values = []; store.openCursor().onsuccess = e => { const cur = e.target.result; if (cur) { values.push({ id: cur.key, bytes: cur.value }); cur.continue(); } }; tx.oncomplete = () => resolve(values); tx.onerror = () => reject(tx.error); }); },
  };
}
