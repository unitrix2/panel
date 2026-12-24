"use strict";
(function studio(){
 const $=(q,r=document)=>r.querySelector(q), all=(q,r=document)=>[...r.querySelectorAll(q)]
 const mq=matchMedia('(max-width:900px), (max-width:1100px) and (pointer:coarse)'), main=$('.main'), sidebar=$('.sidebar'), menu=$('.menu-trigger'), shade=document.createElement('div')
 shade.className='shade';sidebar.before(shade)
 function drawer(open){
   document.body.classList.toggle('drawer-open',open)
   menu.setAttribute('aria-expanded',open)
   $('.content').inert=open
   if(open){sidebar.scrollTop=0;$('.nav-item.on')?.focus({preventScroll:true})}
   else if(sidebar.contains(document.activeElement))menu.focus()
 }
 menu.onclick=()=>drawer(true);shade.onclick=()=>drawer(false)
 sidebar.addEventListener('click',e=>{
   if(!mq.matches)return
   if(e.target.closest('.sidebar-toggle-btn')){e.stopPropagation();drawer(false);return}
   if(e.target.closest('.nav-item,.sbw-btn,.btn-export,.brow .btn')){
     drawer(false);if(e.target.closest('.nav-item'))main.scrollTop=0
   }
 },true)
 const toggle=toggleSidebarCollapse
 toggleSidebarCollapse=()=>mq.matches?drawer(!document.body.classList.contains('drawer-open')):toggle()
 function responsive(){
   drawer(false)
   const collapsed=!mq.matches&&isSidebarCollapsed
   sidebar.classList.toggle('collapsed',collapsed)
   $('.app-shell').classList.toggle('sidebar-collapsed',collapsed)
   if(!mq.matches)all('.folded').forEach(c=>{c.classList.remove('folded');const b=$('.fold-btn',c);if(b){b.textContent='−';b.setAttribute('aria-expanded',true)}})
   fitGalleries()
 }
 mq.addEventListener('change',responsive)
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('drawer-open'))drawer(false)})
 function viewport(){
   const v=window.visualViewport
   if(v&&v.scale===1){
     document.documentElement.style.setProperty('--app-h',v.height+'px')
     const typing=innerHeight-v.height>110
     document.body.classList.toggle('typing',typing)
     if(typing&&document.activeElement.matches('input,textarea'))document.activeElement.scrollIntoView({block:'nearest'})
   }
 }
 window.visualViewport?.addEventListener('resize',viewport);viewport()
 const current=()=>$('.sp.on')
 function jump(el){
   if(!el)return
   const fold=el.closest('.folded')
   if(fold)$('.fold-btn',fold)?.click()
   el.scrollIntoView({block:'start',behavior:'smooth'})
 }
 function preview(){
   return all('.board-gallery,#pv-coach,.aw-live-box,.aw-pv,#qc-result-card',current()).find(e=>e.offsetWidth)||$('#aw-layout-card',current())
 }
 $('.dock').onclick=e=>{
   const id=current().id,op=e.target.dataset.do
   if(op==='form')main.scrollTo({top:0,behavior:'smooth'})
   if(op==='preview')jump(preview())
   if(op==='save')Projects.open()
   if(op==='export'){
     if(id==='sec-qc')jump($('#qc-est-card'))
     else Projects.exportMenu(id)
   }
   if(op==='edit'){
     if(id==='sec-dest'||id==='sec-panel'){
       const cards=all('.board-card',current()).filter(c=>c.offsetWidth)
       const card=cards.find(c=>{const r=c.getBoundingClientRect();return r.bottom>100&&r.top<innerHeight-100})||cards[0]
       if(card)BoardEditor.open(card)
     }else jump($('#coach-list,#aw-editors,#qc-form-card',current()))
   }
 }
 main.addEventListener('click',e=>{
   if(e.target.closest('.edit-board'))BoardEditor.open(e.target.closest('.board-card'))
   const btn=e.target.closest('.fold-btn')
   if(btn){
     const folded=btn.closest('.card').classList.toggle('folded')
     btn.textContent=folded?'+':'−';btn.setAttribute('aria-expanded',!folded);fitGalleries()
   }
 })
 function decorate(root){
   const each=(sel,fn)=>{if(root.matches(sel))fn(root);root.querySelectorAll(sel).forEach(fn)}
   each('input[type=number]',el=>{el.inputMode=el.step==='any'||(el.step&&Number(el.step)<1)?'decimal':'numeric'})
   each('.card>.ctitle',h=>{
     if(h.closest('.qc-top,.folded')||$('.fold-btn',h)||h.parentNode.children.length<2)return
     const btn=document.createElement('button')
     btn.className='fold-btn';btn.type='button';btn.textContent='−'
     btn.setAttribute('aria-label','Toggle '+h.textContent.trim().slice(0,45));btn.setAttribute('aria-expanded',true);h.append(btn)
   })
   each('.qc-tbl',table=>{
     const labels=all('th',table).map(th=>th.textContent)
     all('tbody tr',table).forEach(row=>[...row.cells].forEach((cell,i)=>cell.dataset.label=labels[i]))
   })
   each('.qc-items-grid',grid=>{
     const labels=all('.h',grid).map(h=>h.textContent)
     all(':scope>input,:scope>select',grid).forEach((el,i)=>{
       const label=document.createElement('label');label.dataset.label=labels[i%6];el.setAttribute("aria-label",labels[i%6]);el.replaceWith(label);label.append(el)
     })
   })
 }
 decorate(main)
 new MutationObserver(records=>{
   for(const change of records)for(const el of change.addedNodes)if(el.nodeType===1&&!el.closest('.board-stage,.stage-fit,svg'))decorate(el)
 }).observe(main,{childList:true,subtree:true})
 // Lift sheets above transformed cards without moving their event targets.
 if('showPopover' in HTMLElement.prototype){
   const update=el=>{
     if(!el.matches('.font-custom-menu,.cal-popup')||!el.isConnected)return
     if(mq.matches&&el.classList.contains('open')){
       if(!el.matches(':popover-open')){el.popover='manual';el.showPopover()}
     }else if(el.hasAttribute('popover')){
       if(el.matches(':popover-open'))el.hidePopover()
       el.removeAttribute('popover')
     }
   }
   new MutationObserver(changes=>changes.forEach(c=>update(c.target))).observe(main,{subtree:true,attributes:true,attributeFilter:['class']})
   mq.addEventListener('change',()=>all('.font-custom-menu,.cal-popup').forEach(update))
   document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeAllFontDropdowns();closeAllCalendars()}})
 }
 main.addEventListener('input',()=>saveAll())
 const batch=document.getElementById('tb-preview-body')
 function fitBatch(){
   if(!batch.clientWidth)return
   for(const el of all('.tb-pv-page>*,.tb-pv-board>:first-child,.tb-pv-stickers>*',batch)){
     el.style.zoom='1'
     if(mq.matches)el.style.zoom=Math.min(1,(el.parentElement.clientWidth-28)/Math.max(el.scrollWidth,el.offsetWidth,1))
   }
 }
 new ResizeObserver(fitBatch).observe(batch)
 new MutationObserver(fitBatch).observe(batch,{childList:true})
 const letter=$('#demand-preview-container')
 function fitLetter(){
   const page=letter.firstElementChild
   if(!page||!letter.clientWidth)return
   page.style.zoom='1'
   if(mq.matches)page.style.zoom=Math.min(1,(letter.clientWidth-20)/page.offsetWidth)
 }
 new ResizeObserver(fitLetter).observe(letter)
 new MutationObserver(fitLetter).observe(letter,{childList:true})
 window.addEventListener('load',()=>{responsive();decorate(main)})
 if('serviceWorker' in navigator&&location.protocol!=='file:'){
   navigator.serviceWorker.register('./panel-worker.js').then(reg=>{
     const notify=()=>{if(navigator.serviceWorker.controller)showToast('Update available. Save and close all panel tabs to update.')}
     if(reg.waiting)notify()
     reg.onupdatefound=()=>{const worker=reg.installing;worker.onstatechange=()=>{if(worker.state==='installed')notify()}}
   }).catch(()=>showToast('Offline cache unavailable'))
 }
 window.addEventListener('online',()=>autoLoadDemandConfig(false))
 window.addEventListener('offline',()=>showToast('Offline • Edits stay on this device'))
})();
