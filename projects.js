"use strict";
(function(){
 const dialog=document.createElement('dialog'),status=document.querySelector('.save-state')
 dialog.className='studio-dialog';document.body.append(dialog)
 const $=s=>dialog.querySelector(s),key='panelStationNames'
 const original={...RAILWAY_STATION_DICT}
 let custom={},timer,last,ready=false,saveFailed=false
 try{custom=JSON.parse(localStorage.getItem(key)||'{}')}catch{}
 function syncNames(){
   for(const k of Object.keys(RAILWAY_STATION_DICT))delete RAILWAY_STATION_DICT[k]
   Object.assign(RAILWAY_STATION_DICT,original,custom)
 }
 syncNames()
 let database
 function db(){
   return database??=new Promise((resolve,reject)=>{
     const r=indexedDB.open('RailwayPanelProjects',1)
     r.onupgradeneeded=()=>r.result.createObjectStore('history',{keyPath:'id',autoIncrement:true})
     r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
   })
 }
 async function run(mode,fn){
   const conn=await db()
   return new Promise((resolve,reject)=>{
     const t=conn.transaction('history',mode),req=fn(t.objectStore('history'))
     t.oncomplete=()=>resolve(req?.result);t.onabort=()=>reject(t.error)
   })
 }
 const list=()=>run('readonly',s=>s.getAll())
 const remove=id=>run('readwrite',s=>s.delete(id))
 async function record(name,auto=false){
   const data=JSON.parse(JSON.stringify(getFullProjectData()))
   const hash=JSON.stringify(data,(k,v)=>k==='timestamp'?undefined:v)
   if(auto&&last===hash)return
   await run('readwrite',store=>store.add({name,data,auto,time:Date.now()}))
   if(auto){
     last=hash
     const old=(await list()).filter(row=>row.auto).slice(0,-8)
     for(const row of old)await remove(row.id)
   }
 }
 function validate(data){
   function requireValue(ok,k){if(!ok)throw Error('Invalid project field — '+k)}
   function walk(o){
     if(!o||typeof o!=='object')return
     for(const [k,v] of Object.entries(o)){
       requireValue(!['__proto__','prototype','constructor'].includes(k),k)
       if(k==='id')requireValue(/^[a-zA-Z0-9_-]+$/.test(v),k)
       if(typeof v==='string')requireValue(!/<\s*\/?[a-z!][^>]*>/i.test(v),k)
       if(['fontHi','fontEn'].includes(k))requireValue(typeof v==='string'&&!/["'<>;{}]/.test(v),k)
       if(['dLocs','biLocs','dBoards','pBoards','biBoards','biPanelBoards','cTypes','trainBatch','awStickers'].includes(k)){
         requireValue(Array.isArray(v)&&v.every(a=>a&&typeof a==='object'&&!Array.isArray(a)),k)
         if(k.endsWith('Locs'))requireValue(v.length>=2,k)
         if(k.endsWith('Boards'))requireValue(v.length===(k.startsWith('bi')?2:4)&&v.every(b=>b.items&&b.lock),k)
         if(k==='trainBatch')requireValue(v.every(t=>/^tb\d+$/.test(t.id)&&t.data?.destination&&t.data?.bilingual),k)
       }
       if(['dDim','biDim','pDim','biPDim'].includes(k))requireValue(+v?.boardW>0&&+v?.boardH>0&&+v?.borderW>=0,k)
       if(['x','y','fs','fsHi','fsEn','boardW','boardH','borderW'].includes(k))requireValue(Number.isFinite(+v),k)
       walk(v)
     }
   }
   requireValue(data&&typeof data==='object'&&!Array.isArray(data),'document')
   if(data.type==='full_railway_project'){
     requireValue(data.destination?.dDim&&data.panel?.pDim,'full project')
     if(data.destMode)requireValue(['normal','bilingual'].includes(data.destMode),'board mode')
   }
   if(data.converter?.rows)requireValue(Array.isArray(data.converter.rows)&&data.converter.rows.every(r=>r&&typeof r==='object'),'converter.rows');
   walk(data)
 }
 function restore(data){
   validate(data)
   const backup=JSON.parse(JSON.stringify(getFullProjectData()))
   try{
     const result=applyImportedData(structuredClone(data))
     if(result){flushAllRenders();mountFontCards();flushSaveAll()}
     return result
   }catch(e){applyImportedData(backup);flushAllRenders();throw e}
 }
 function shell(title,body){
   dialog.innerHTML='<button style="float:right" aria-label="Close">×</button><h3>'+title+'</h3>'+body
   $('button').onclick=()=>dialog.close()
   dialog.setAttribute('aria-label',title)
   if(!dialog.open)dialog.showModal()
   dialog.scrollTop=0
 }
 async function history(){
   const host=$('.history');if(!host)return
   try{
     const rows=(await list()).reverse()
     host.textContent=rows.length?'':'No snapshots yet.'
     for(const row of rows){
       const div=document.createElement('div');div.className='project-row'
       const btn=document.createElement('button'),del=document.createElement('button')
       btn.textContent=row.name+' · '+new Date(row.time).toLocaleString()
       btn.onclick=async()=>{
         if(!confirm('Restore this version? The current project will be saved first.'))return
         try{await record('Before restore',true);restore(row.data);dialog.close();showToast('Project restored')}
         catch(e){alert(e.message)}
       }
       del.textContent='×';del.title='Delete version'
       del.onclick=async()=>{if(confirm('Delete this saved version?')){await remove(row.id);history()}}
       div.append(btn,del);host.append(div)
     }
   }catch{host.textContent='History unavailable. Download a JSON backup.'}
 }
 function open(){
   shell('Projects & settings','<p>Saved in this browser. Keep a JSON copy for other devices.</p><input type="text" id="project-name" placeholder="Project name" maxlength="90"><div class="project-row"><button class="primary" id="snapshot">Save version</button><button id="backup">Backup JSON</button></div><p id="reminder"></p><section><label>PDF quality <select id="quality"><option value="standard">Standard</option><option value="high">High</option><option value="print">Print quality</option></select></label></section><section><button id="hindi"></button><p>Personal station dictionary</p><input type="text" id="english" placeholder="Station or code"><input type="text" id="hindi-name" placeholder="Hindi name"><button id="remember">Remember</button><div class="names"></div></section><section><b>Versions & recovery</b><p>Named versions and the last 8 automatic drafts. Tap a version to restore it.</p><div class="history"></div></section>')
   if(Date.now()-Number(localStorage.getItem('panelLastBackup'))>7*86400000)$('#reminder').textContent='Backup reminder • Download a copy of your work.'
   $('#snapshot').onclick=async()=>{
     try{flushSaveAll();await record($('#project-name').value.trim()||tbAutoName());await history();$('#reminder').textContent='Version saved.'}
     catch{$('#reminder').textContent='Could not save. Use Backup JSON.'}
   }
   $('#backup').onclick=()=>{exportFullProject();$('#reminder').textContent='Backup download requested.'}
   $('#quality').value=localStorage.getItem('panelQuality')||'print'
   $('#quality').onchange=e=>localStorage.setItem('panelQuality',e.target.value)
   const hindi=()=>$('#hindi').textContent='Auto-Hindi • '+(autoHindiEnabled?'On':'Off')
   hindi();$('#hindi').onclick=()=>{toggleAutoHindi();hindi()}
   function names(){
     $('.names').replaceChildren()
     for(const [en,hi] of Object.entries(custom)){
       const b=document.createElement('button');b.textContent=en+' → '+hi+' ×'
       b.onclick=()=>{delete custom[en];persist()};$('.names').append(b)
     }
   }
   function persist(){localStorage.setItem(key,JSON.stringify(custom));syncNames();names()}
   $('#remember').onclick=()=>{
     const en=$('#english').value.trim().toUpperCase(),hi=$('#hindi-name').value.trim()
     if(en&&hi&&!/[<>]/.test(en+hi)){custom[en]=hi;persist();$('#english').value=$('#hindi-name').value=''}
   }
   names();history()
 }
 function exportMenu(){
   shell('Export','<section></section>')
   for(const [name,fn] of [['Preview all pages',tbOpenPreview],['Export all PDF',exportPDF],['Demand letter',exportDemandLetterOnly],['Stickers PDF',exportStickersOnly],['PDF security',openPdfSecurity],['Quality & backups',open]]){
     const b=document.createElement('button');b.textContent=name;b.style.width='100%';b.onclick=()=>{dialog.close();fn()};$('section').append(b)
   }
 }
 function draft(){
   if(!ready||window.__skipSave)return
   record('Auto draft',true).catch(()=>{status.title='History unavailable. Download a backup.'})
 }
 function failed(){saveFailed=true;status.textContent='Save error';status.title='Check storage and download JSON';draft()}
 window.Projects={restore,validate,open,exportMenu,failed,pending(){saveFailed=false;status.textContent='Saving…'},saved(){
   if(saveFailed)return
   status.textContent='Saved ✓';clearTimeout(timer);timer=setTimeout(draft,2200)
 }}
 window.addEventListener('load',()=>{ready=true})
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&ready){flushSaveAll();draft()}})
})();
