// Cache only the editor shell. Authentication, APIs, exports and project files
// are never served from this cache. Do not take over unrelated pages.
const prefix='rail-panel:'+self.registration.scope+':'
const cacheName=prefix+'v1'
const asset=file=>new URL(file,self.registration.scope).href
const files=['index.html','studio.css','editor.js','projects.js','studio.js',
  'panel.webmanifest','rail-192.png','rail-512.png','logo.jpg'].map(asset)
self.addEventListener('install',event=>event.waitUntil(
  caches.open(cacheName).then(cache=>cache.addAll(files.map(url=>new Request(url,{cache:'reload'}))))
))
self.addEventListener('activate',event=>event.waitUntil(
  caches.keys().then(names=>Promise.all(names.filter(k=>k.startsWith(prefix)&&k!==cacheName).map(k=>caches.delete(k))))
))
self.addEventListener('fetch',event=>{
  const request=event.request
  if(request.method!=='GET')return
  const url=new URL(request.url)
  const shell=request.url===asset('')?asset('index.html'):request.url
  if(files.includes(shell)){
    event.respondWith(caches.open(cacheName).then(async cache=>(await cache.match(shell))||fetch(request)))
    return
  }
  const library=['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'].includes(request.url)
  const font=url.origin==='https://fonts.gstatic.com'&&request.destination==='font'
  if(!library&&!font)return
  event.respondWith(caches.open(cacheName).then(async cache=>{
    const cached=await cache.match(request)
    if(cached)return cached
    const result=await fetch(request)
    if(result.ok||result.type==='opaque')await cache.put(request,result.clone()).catch(()=>{})
    return result
  }))
})
