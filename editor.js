"use strict";
(function(){
 const dlg=document.createElement('dialog')
 dlg.className='board-editor';dlg.setAttribute('aria-label','Board editor')
 dlg.innerHTML='<div class="editor-tools"><button data-action="done">Done</button><button data-action="undo">Undo</button><button data-action="redo">Redo</button><button data-action="grid">Grid</button><button data-action="full" aria-label="Fullscreen">⛶</button></div><div class="board-space"></div><div class="editor-tools lower"><select aria-label="Choose field"></select><button data-action="out" aria-label="Zoom out">−</button><button data-action="fit" title="Fit board"></button><button data-action="in" aria-label="Zoom in">+</button></div><div class="fine"><button data-action="left" aria-label="Left">←</button><button data-action="up" aria-label="Up">↑</button><button data-action="down" aria-label="Down">↓</button><button data-action="right" aria-label="Right">→</button><span>0.1% per tap</span></div>'
 document.body.append(dlg)
 const $=q=>dlg.querySelector(q),space=$('.board-space'),fields=$('select'),insp=document.getElementById('inspector'),parent=insp.parentElement
 let grp,idx,board,stage,template,initial,undo,redo,x,y,scale,base,drag,frame,tap,grid,source,dirty=false
 let enteredFull=false;const pointers=new Map()
 const snap=()=>JSON.stringify(board)
 function remember(){
   const now=snap()
   if(now===undo.at(-1))return
   undo.push(now);if(undo.length>60)undo.shift()
   redo=[];status();saveAll()
 }
 function status(){
   $('[data-action=undo]').disabled=undo.length<2
   $('[data-action=redo]').disabled=!redo.length
   $('[data-action=grid]').setAttribute('aria-pressed',grid)
 }
 function choose(id){
   if(!id){closeInspector();return}
   fields.value=id;selectField(grp,idx,id,stage)
   for(const el of insp.querySelectorAll('input[type=number]'))el.inputMode='decimal'
 }
 function draw(){
   stage=template.cloneNode(true);space.replaceChildren(stage)
   stage.querySelector('.grid-ov')?.remove()
   if(grid){const g=document.createElement('div');g.className='grid-ov';stage.append(g)}
   for(const el of stage.querySelectorAll('.lf')){
     const it=board.items[el.dataset.id]
     el.style.left=it.x+'%';el.style.top=it.y+'%'
     if(el.tagName==='IMG'){el.style.width=it.w+'px';el.draggable=false}
     else {
       el.style.fontSize=getFS(it,el.textContent)+'px'
       el.style.color=it.ink||'#1a237e'
       el.style.transform=anchorTF(it.alignment&&it.alignment!=='auto'?it.alignment:el.dataset.defaultAnchor)
     }
   }
   choose(fields.value);status();position()
 }
 function position(){
   const w=space.clientWidth,h=space.clientHeight
   base=Math.min((w-24)/stage.offsetWidth,(h-24)/stage.offsetHeight,1)
   if(base<=0)return
   const dx=Math.max(0,(stage.offsetWidth*base*scale-w)/2+24)
   const dy=Math.max(0,(stage.offsetHeight*base*scale-h)/2+24)
   x=Math.max(-dx,Math.min(dx,x));y=Math.max(-dy,Math.min(dy,y))
   stage.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) scale('+base*scale+')'
   $('[data-action=fit]').textContent=scale===1?'Fit':Math.round(scale*100)+'%'
 }
 function fit(){scale=1;x=y=0;position()}
 function zoom(next,cx=0,cy=0){
   const prev=scale;scale=Math.min(12,Math.max(1,next))
   x=cx-(cx-x)*scale/prev;y=cy-(cy-y)*scale/prev;position()
 }
 function restore(state){
   Object.assign(board,JSON.parse(state));draw();saveAll()
 }
 function open(card){
   if(dlg.open)return
   source=card;grp=card.dataset.grp;idx=Number(card.dataset.idx);board=getBoard(grp,idx)
   template=card.querySelector('.board-stage');if(!template||!board)return
   closeInspector();initial=snap();undo=[initial];redo=[];scale=1;x=y=0;grid=!!template.querySelector('.grid-ov')
   fields.replaceChildren(new Option('Select field',''))
   for(const el of template.querySelectorAll('.lf'))fields.add(new Option(prettyFieldLabel(el.dataset.id),el.dataset.id))
   dlg.append(insp);dlg.showModal();draw();fit()
 }
 fields.onchange=()=>choose(fields.value)
 new ResizeObserver(()=>{if(dlg.open&&stage)position()}).observe(space)
 dlg.addEventListener('close',()=>{
   if(enteredFull&&document.fullscreenElement)document.exitFullscreen();enteredFull=false; pointers.clear();drag=null;cancelAnimationFrame(frame);tap=null
   closeInspector();parent.append(insp);stage=null
   if(initial!==snap())flushSaveAll()
   flushAllRenders();fitGalleries()
   const card=document.querySelector('.board-card[data-grp="'+grp+'"][data-idx="'+idx+'"]')
   card?.querySelector('.edit-board')?.focus({preventScroll:true})
 })
 function move(id,a,b){
   lpSet(grp,idx,id,'x',clamp(a));lpSet(grp,idx,id,'y',clamp(b))
   syncCFE(grp,idx,id,'x',clamp(a));syncCFE(grp,idx,id,'y',clamp(b))
 }
 dlg.addEventListener('input',e=>{if(insp.contains(e.target))dirty=true})
 dlg.addEventListener('change',()=>{dirty=false;remember()})
 dlg.addEventListener('click',e=>{
   if(insp.contains(e.target)){remember();return}
   const op=e.target.dataset.action
   if(!op)return
   remember()
   if(op==='done'){dlg.close();return}
   if(op==='full'){
     if(document.fullscreenElement)document.exitFullscreen()
     else if(dlg.parentElement.requestFullscreen)dlg.parentElement.requestFullscreen().then(()=>enteredFull=true).catch(()=>{})
     return
   }
   if(op==='fit')fit()
   if(op==='in'||op==='out')zoom(scale*(op==='in'?1.35:1/1.35))
   if(op==='undo'&&undo.length>1){redo.push(undo.pop());restore(undo.at(-1))}
   if(op==='redo'&&redo.length){undo.push(redo.pop());restore(undo.at(-1))}
   if(op==='grid'){grid=!grid;draw()}
   const it=board.items[fields.value]
   if(it&&['left','right','up','down'].includes(op)){
     move(fields.value,+it.x+(op==='left'?-.1:op==='right'?.1:0),+it.y+(op==='up'?-.1:op==='down'?.1:0));remember()
   }
 })
 function geometry(){
   const [a,b]=[...pointers.values()],r=space.getBoundingClientRect()
   return {cx:(a.clientX+b.clientX-r.left-r.right)/2,cy:(a.clientY+b.clientY-r.top-r.bottom)/2,d:Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))}
 }
 space.onpointerdown=e=>{
   if(e.button||pointers.size>=2)return
   e.preventDefault();space.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)
   if(pointers.size===2){drag={...geometry(),scale,x,y,pinch:true};tap=null;return}
   const id=e.target.closest('.lf')?.dataset.id
   if(id)choose(id)
   drag={id,px:e.clientX,py:e.clientY,x,y,it:{...board.items[id]},rect:stage.getBoundingClientRect()}
 }
 function paint(){
   if(!drag||!pointers.size)return
   if(pointers.size===2){
     const g=geometry();x=drag.x+g.cx-drag.cx;y=drag.y+g.cy-drag.cy;scale=drag.scale;zoom(scale*g.d/drag.d,g.cx,g.cy);return
   }
   const e=pointers.values().next().value,dx=e.clientX-drag.px,dy=e.clientY-drag.py
   if(!drag.moved&&Math.hypot(dx,dy)<5)return
   drag.moved=true
   if(!drag.id){x=drag.x+dx;y=drag.y+dy;position();return}
   const snapTo=v=>grid?Math.round(v/GRID_STEP)*GRID_STEP:v
   move(drag.id,snapTo(+drag.it.x+dx*100/drag.rect.width),snapTo(+drag.it.y+dy*100/drag.rect.height))
 }
 space.onpointermove=e=>{
   if(!pointers.has(e.pointerId))return
   pointers.set(e.pointerId,e);cancelAnimationFrame(frame);frame=requestAnimationFrame(paint)
 }
 space.onpointercancel=space.onpointerup=e=>{
   if(!pointers.has(e.pointerId))return
   cancelAnimationFrame(frame);paint()
   if(drag&&!drag.pinch&&!drag.moved&&e.type==='pointerup'){
     if(tap&&e.timeStamp-tap.timeStamp<320&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)<30){fit();tap=null}
     else tap=e
   }
   pointers.delete(e.pointerId);drag=null;remember()
 }
 window.BoardEditor={open,active:()=>dlg.open,stageFor:(g,i)=>dlg.open&&g===grp&&i===idx?stage:null}
})();
