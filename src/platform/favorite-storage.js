import {openRecordDatabase,idbDone,idbResult} from './browser-database.js';

// Keep the existing primary and backup format readable by older releases.
export async function writeFavorites(keys,active,epoch){
  const db=await openRecordDatabase();
  const tx=db.transaction('state','readwrite'),store=tx.objectStore('state'),done=idbDone(tx);
  try{
    if((await idbResult(store.get('recordsEpoch'))||0)!==epoch)
      throw Error('记录已恢复，请重新打开 / Rouvrez cette page.');
    const state=await idbResult(store.get('primary'));
    if(!state)throw Error('记录未保存，请重试 / Enregistrement impossible.');
    store.put(state,'backup');
    state.favorites||={};
    for(const key of keys){if(active)state.favorites[key]=true;else delete state.favorites[key];}
    store.put(state,'primary');
    await done;
  }catch(error){
    try{tx.abort();}catch{}
    await done.catch(()=>{});
    throw error;
  }
}
