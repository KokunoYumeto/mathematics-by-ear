const prefix="mathematics-by-ear-core-",key=prefix+"b052b9f57e0e18ac",assets=["index.html","icon-192.png","icon-512.png","app.webmanifest","phone.html"];
const root=new URL("./",self.location.href);
const urls=assets.map(name=>new URL(name,root).href);
const player=new URL("player.html",root).href;
self.addEventListener("install",e=>e.waitUntil((async()=>{
 const cache=await caches.open(key);
 await cache.addAll(urls.map(url=>new Request(url,{cache:"reload"})));
 await self.skipWaiting();
})()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
 for(const old of await caches.keys())if(old.startsWith(prefix)&&old!==key)await caches.delete(old);
 await self.clients.claim();
})()));
self.addEventListener("fetch",e=>{
 if(e.request.method!=="GET")return;
 const u=new URL(e.request.url);u.search="";u.hash="";
 const target=u.href===root.href?urls[0]:u.href;
 if(target===player){
   e.respondWith((async()=>{
     const saved=await caches.open("mathematics-by-ear-recordings");
     return await saved.match(player)||fetch(e.request);
   })());
   return;
 }
 if(urls.includes(target))e.respondWith((async()=>{
   const cache=await caches.open(key);
   return await cache.match(target)||fetch(e.request);
 })());
});
