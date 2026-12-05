const cache="life-rpg-static-v1-spark1";const voiceFiles=["xiaoyou","liyue","afei","xuanyi"].map(x=>"./voice-"+x+".wav");const assets=["./","./index.html","./engine.js?v=spark1","./roles.js","./spark.js?v=spark1","./spark-ui.js?v=spark1","./app.js?v=spark1","./screens.js?v=spark1","./actions.js?v=spark1","./style.css?v=spark1","./app.webmanifest","./icon-192.png","./icon-512.png",...voiceFiles,...Array.from({length:20},(_,i)=>"./spirit-"+Math.floor(i/5)+"-"+i%5+".svg")];self.addEventListener("install",e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(assets))));self.addEventListener("activate",e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith("life-rpg-static-")&&k!==cache)await caches.delete(k);await self.clients.claim();})()));self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;if(e.request.mode==="navigate"){e.respondWith(fetch(e.request).catch(()=>caches.open(cache).then(c=>c.match("./index.html"))));return;}const voiceFile=voiceFiles.find(x=>u.pathname===new URL(x,self.registration.scope).pathname);if(voiceFile){
 e.respondWith((async()=>{
  const stored=await (await caches.open(cache)).match(voiceFile);
  if(!stored)return fetch(e.request);
  const range=e.request.headers.get("Range");
  if(!range)return stored;
  const bytes=await stored.arrayBuffer(),size=bytes.byteLength;
  const m=/^bytes=(\d*)-(\d*)$/.exec(range);
  const bad=()=>new Response(null,{status:416,headers:{"Content-Range":"bytes */"+size}});
  if(!m||(!m[1]&&!m[2]))return bad();
  const start=m[1]?Number(m[1]):Math.max(size-Number(m[2]),0);
  const end=m[1]&&m[2]?Math.min(Number(m[2]),size-1):size-1;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>end||start>=size)return bad();
  return new Response(bytes.slice(start,end+1),{status:206,headers:{
   "Content-Type":"audio/wav","Accept-Ranges":"bytes","Content-Length":String(end-start+1),
   "Content-Range":"bytes "+start+"-"+end+"/"+size}});
 })());return;
}if(!assets.some(x=>new URL(x,self.registration.scope).pathname===u.pathname))return;e.respondWith(caches.open(cache).then(async c=>await c.match(e.request)||fetch(e.request)));});
