import {writeFavorites} from './favorite-storage.js';

self.onmessage=async({data:{keys,active,epoch}})=>{
  try{await writeFavorites(keys,active,epoch);self.postMessage({ok:true});}
  catch(error){self.postMessage({ok:false,message:error.message,name:error.name});}
};
