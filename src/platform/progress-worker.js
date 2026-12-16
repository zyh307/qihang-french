import {openRecordDatabase,idbDone,idbResult} from './browser-database.js';

// Reuse the stored textbook and decks so only learning data crosses the UI thread.
// Both snapshots remain complete and readable by previous releases.
async function persist(progress,epoch){
  const db=await openRecordDatabase();
  const tx=db.transaction('state','readwrite'),store=tx.objectStore('state');
  const done=idbDone(tx);
  try{
    const [revision,previous]=await Promise.all([
      idbResult(store.get('recordsEpoch')),idbResult(store.get('primary'))
    ]);
    if((revision||0)!==epoch)throw Error('记录已恢复，请重新打开此页面 / Rouvrez cette page.');
    if(!previous?.library)throw Error('记录未保存，请重试 / Enregistrement impossible.');
    store.put(previous,'backup');
    progress.library=previous.library;
    if(previous.conjugationDecks!==undefined)progress.conjugationDecks=previous.conjugationDecks;
    store.put(progress,'primary');
    await done;
  }catch(error){
    try{tx.abort();}catch{}
    await done.catch(()=>{});
    throw error;
  }
}

self.onmessage=async({data:{progress,epoch}})=>{
  try{
    await persist(progress,epoch);
    self.postMessage({ok:true});
  }catch(error){
    self.postMessage({ok:false,name:error.name,message:error.message});
  }
};
