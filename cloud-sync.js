/* AFRO ROOSTER STUDIO 5.0 — private local/cloud sync
   Uses the existing Supabase project and private studio-media bucket.
   No schema, payment, or public-storage changes. */
(function(){
  "use strict";
  const URL="https://rkqejbbsfyxgfxoqgiey.supabase.co";
  const KEY="sb_publishable_c8L-Ib_Z1f69AzlFY9IIYg_sI95RmaG";
  const BUCKET="studio-media";
  const ITEMS=[
    {key:"ars50_storyboard_v1",path:"storyboard.json"},
    {key:"ars50_character_library_v1",path:"characters.json"}
  ];
  let client=window.supabaseClient||null;
  const timers=new Map(),running=new Map(),dirty=new Set();
  function getClient(){
    if(client)return client;
    if(!window.supabase||!window.supabase.createClient)throw new Error("Supabase client library is unavailable.");
    client=window.supabase.createClient(URL,KEY);
    window.supabaseClient=client;
    return client;
  }
  function setStatus(message){
    const el=document.getElementById("cloudSyncStatus");
    if(el)el.textContent=message;
  }
  function markDirty(key){
    try{localStorage.setItem(key+"__cloud_updated_at",String(Date.now()))}catch(e){}
    dirty.add(key);
    if(timers.has(key))clearTimeout(timers.get(key));
    timers.set(key,setTimeout(()=>{timers.delete(key);void syncKey(key).catch(()=>{})},1400));
    setStatus("Changes saved on this device · cloud sync queued…");
  }
  async function syncKey(key){
    if(running.has(key))return running.get(key);
    const task=(async()=>{
      dirty.delete(key);
      const item=ITEMS.find(x=>x.key===key);
      if(!item)return;
      const c=getClient();
      const {data:sessionData,error:sessionError}=await c.auth.getSession();
      if(sessionError)throw sessionError;
      const user=sessionData.session?.user;
      if(!user){setStatus("Local saving active · sign in to sync across devices.");return}
      const path=user.id+"/_studio_sync/"+item.path;
      const localText=localStorage.getItem(key);
      const localTime=Number(localStorage.getItem(key+"__cloud_updated_at")||0);
      const {data:remoteBlob,error:downloadError}=await c.storage.from(BUCKET).download(path);
      let remote=null;
      if(!downloadError){
        try{remote=JSON.parse(await remoteBlob.text())}catch(e){throw new Error("Cloud copy is unreadable; local data was left unchanged.")}
      }else if(String(downloadError.statusCode||downloadError.status||"")!=="404"&&!/not found|object not found/i.test(downloadError.message||"")){
        throw downloadError;
      }
      const remoteTime=Number(remote?.updatedAt||0);
      // Older local libraries may predate this helper and have no sync timestamp.
      // Never silently replace meaningful local work in that situation: back it up
      // inside the user's private folder first. If backup fails, abort before restore.
      if(remote&&localText!==null&&localTime===0){
        let meaningful=false;
        try{
          const parsed=JSON.parse(localText);
          meaningful=key==="ars50_character_library_v1"
            ?Array.isArray(parsed)&&parsed.length>0
            :!!(parsed&&(parsed.scenes?.length||String(parsed.project||"").trim()||String(parsed.idea||"").trim()));
        }catch(e){throw new Error("Local library is unreadable; cloud restore was stopped to protect it.");}
        if(meaningful){
          const backupPath=user.id+"/_studio_sync/conflicts/"+item.path.replace(".json","")+"."+Date.now()+".local-backup.json";
          const backupBody=new Blob([JSON.stringify({version:1,backedUpAt:new Date().toISOString(),data:JSON.parse(localText)})],{type:"application/json"});
          const {error:backupError}=await c.storage.from(BUCKET).upload(backupPath,backupBody,{upsert:false,contentType:"application/json"});
          if(backupError)throw new Error("A cloud copy exists and this older local library has no sync timestamp. Its private backup could not be created, so nothing was overwritten.");
          setStatus("Older local work backed up privately before cloud restore.");
        }
      }
      const uploadLocal=async()=>{
        const envelope={version:1,updatedAt:Math.max(Date.now(),localTime+1),data:JSON.parse(localText)};
        const body=new Blob([JSON.stringify(envelope)],{type:"application/json"});
        const {error}=await c.storage.from(BUCKET).upload(path,body,{upsert:true,contentType:"application/json"});
        if(error)throw error;
        localStorage.setItem(key+"__cloud_updated_at",String(envelope.updatedAt));
        window.__ars50ApplyingCloud=true;
        window.dispatchEvent(new CustomEvent("ars50-cloud-sync-updated",{detail:{key}}));
        window.__ars50ApplyingCloud=false;
      };
      if(localText!==null&&(!remote||localTime>remoteTime)){
        await uploadLocal();
      }else if(remote&&remote.data!==undefined){
        localStorage.setItem(key,JSON.stringify(remote.data));
        localStorage.setItem(key+"__cloud_updated_at",String(remoteTime));
        window.__ars50ApplyingCloud=true;
        window.dispatchEvent(new CustomEvent("ars50-cloud-sync-updated",{detail:{key}}));
        window.__ars50ApplyingCloud=false;
      }else if(localText!==null){
        await uploadLocal();
      }
    })().catch(err=>{console.error("AFRO ROOSTER cloud sync:",err);setStatus("Cloud sync paused: "+(err.message||"Please try again."));throw err}).finally(()=>{running.delete(key);if(dirty.has(key)){if(timers.has(key))clearTimeout(timers.get(key));timers.set(key,setTimeout(()=>{timers.delete(key);void syncKey(key).catch(()=>{})},250))}});
    running.set(key,task);
    return task;
  }
  async function syncAll(){
    try{
      const c=getClient();
      const {data,error}=await c.auth.getSession();
      if(error)throw error;
      if(!data.session?.user){setStatus("Local saving active · sign in to sync across devices.");return}
      setStatus("Checking your private cloud library…");
      await Promise.all(ITEMS.map(x=>syncKey(x.key)));
      setStatus("Private cloud sync checked · your local copy is retained.");
    }catch(err){console.error("AFRO ROOSTER cloud sync:",err);setStatus("Cloud sync unavailable: "+(err.message||"Please try again."))}
  }
  window.ARS50CloudSync={markDirty,syncAll,syncKey};
  try{
    const c=getClient();
    c.auth.onAuthStateChange((_event,session)=>{if(session?.user)setTimeout(syncAll,0);else setStatus("Local saving active · sign in to sync across devices.")});
    c.auth.getSession().then(({data,error})=>{if(error)throw error;if(data.session?.user)syncAll();else setStatus("Local saving active · sign in to sync across devices.")}).catch(err=>setStatus("Cloud sync unavailable: "+err.message));
  }catch(err){setStatus("Local saving active · cloud sync is not connected on this page.")}
})();