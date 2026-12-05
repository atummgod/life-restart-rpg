"use strict";
const E=Core, $=s=>document.querySelector(s), root=$("#main"), nav=$("#nav"), nt=$("#notice");
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])), opt=(v,l,s)=>'<option value="'+esc(v)+'"'+(String(v)===String(s)?" selected":"")+'>'+esc(l)+'</option>';
const btn=(act,label,value="",cls="")=>'<button type="button" data-action="'+esc(act)+'" data-value="'+esc(value)+'" class="'+esc(cls)+'">'+esc(label)+'</button>';
let db,s,tab="today",selected=null,reportDate="",month="",said=null,expr=0,noticeTimer,importPending=null,lastBed="",undoAvailable=false,queue=Promise.resolve(),queued=0,persistError=false,timeDay="",motion="";
const tag=x=>'<span class="tag">'+esc(x)+'</span>';
function notify(msg){nt.textContent=msg;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>nt.textContent="",3400);}
function openDB(){return new Promise((ok,no)=>{const q=indexedDB.open("life-rpg-local-v1",1);q.onupgradeneeded=()=>{if(!q.result.objectStoreNames.contains("data"))q.result.createObjectStore("data");};q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);q.onblocked=()=>no(Error("請先關閉其他開啟的分頁後重試。"));});}
function read(k){return new Promise((ok,no)=>{const q=db.transaction("data","readonly").objectStore("data").get(k);q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});}
function write(rows){return new Promise((ok,no)=>{const t=db.transaction("data","readwrite");for(const [k,v] of rows)t.objectStore("data").put(v,k);t.oncomplete=ok;t.onerror=()=>no(t.error);t.onabort=()=>no(t.error||Error("存檔中止"));});}
function save(){const snapshot=E.copy(s);queued++;const job=queue.catch(()=>{}).then(()=>write([["current",snapshot]]));queue=job;job.then(()=>{queued--;persistError=false;},()=>{queued--;persistError=true;notify("未能存檔，請先匯出 JSON；不要關閉頁面。");});return job;}
window.addEventListener("beforeunload",e=>{if(queued||persistError){e.preventDefault();e.returnValue="";}});
const currentDay=()=>reportDate||E.today(), role=()=>SPIRITS[s.cfg.role], roleName=(i=s.cfg.role)=>s.cfg.names[i]||SPIRITS[i].name;
const VOICE_FILES=["xiaoyou","liyue","afei","xuanyi"];
function stopSpeech(){for(const el of root.querySelectorAll("audio[data-role-clip]"))el.pause();}
function clipPlayer(showLine=true){
 if(!s.cfg.voice)return '<p class="small">可在「設定」開啟角色語音試播。</p>';
 const audioSrc="./voice-"+VOICE_FILES[s.cfg.role]+".wav";
 const caption=spiritPreviewLines[s.cfg.role][0];
 return '<div class="recorded-voice">'+(showLine?'<p class="small">預錄試播：'+esc(caption)+'</p>':'')+
  '<audio data-role-clip controls preload="none" src="'+audioSrc+'" aria-label="'+esc(roleName())+'的預錄語音"></audio>'+
  '<p class="small" data-clip-status role="status" hidden></p></div>';
}
root.addEventListener("loadedmetadata",event=>{
 const el=event.target;
 if(!el.matches?.("audio[data-role-clip]"))return;
 el.playbackRate=s.cfg.rate;
 el.volume=s.cfg.volume;
},true);
root.addEventListener("error",event=>{
 if(!event.target.matches?.("audio[data-role-clip]"))return;
 const info=event.target.parentElement.querySelector("[data-clip-status]");
 info.textContent="音檔無法載入，可先閱讀台詞。若目前離線，請連線後重新開啟。";
 info.hidden=false;
},true);
document.addEventListener("visibilitychange",()=>{if(document.hidden)stopSpeech();});
function ping(){if(!s.cfg.sound)return;try{const ac=new (window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),v=ac.createGain();o.type="sine";o.frequency.value=610;v.gain.setValueAtTime(.055,ac.currentTime);v.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.17);o.connect(v).connect(ac.destination);o.start();o.stop(ac.currentTime+.18);o.onended=()=>ac.close().catch(()=>{});}catch{}}
const face={"開啟":0,"任務":0,"事件":2,"完成":1,"未完":3,"升級":4,"成就":4,"就寢":3,"回歸":1};
function say(ev){said=ev;expr=face[ev];}
function phrase(){const rr=role(),ev=said||"開啟";const a=rr.lines[ev];let i=Math.floor(E.rand(s.salt+E.today()+ev+s.cfg.role)*a.length);return (s.cfg.call?s.cfg.call+"，":"")+a[i];}
function banner(){return '<section class="banner '+(motion==="shine"?"shine":"")+'"><img class="'+(s.cfg.anim?"blink":"")+'" src="./spirit-'+s.cfg.role+'-'+expr+'.svg" alt="'+esc(roleName())+'"><div><div class="overline">SYSTEM SPIRIT ／ '+esc(role().sub)+'</div><h2>'+esc(roleName())+'</h2><p class="small">'+esc(phrase())+'</p>'+clipPlayer()+'</div></section>';}
function pageFocus(){root.focus({preventScroll:true});window.scrollTo(0,0);}
function render(keepFocus=false){const active=document.activeElement;const key=active?.dataset?.focus;document.body.classList.toggle("no-motion",!s.cfg.anim);stopSpeech();nav.hidden=false;nav.querySelectorAll("button").forEach(b=>{if(b.dataset.tab===tab)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});root.innerHTML=({today:todayHTML,role:roleHTML,story:storyHTML,settings:settingsHTML})[tab]();motion="";if(keepFocus&&key){const el=[...root.querySelectorAll("[data-focus]")].find(x=>x.dataset.focus===key);el?.focus({preventScroll:true});}}
function maybeBed(){if(!s.cfg.remind||document.hidden||tab!=="today")return;const d=E.today();if(E.taiTime()>=s.cfg.sleep&&lastBed!==d){lastBed=d;say("就寢");render(true);}}
function returnEvent(date,was){if(was&&E.diff(date,was)>1)return "回歸";const d=E.getDay(s,date);return d?.event?.state==="offer"?"事件":"開啟";}
async function resetUI(){timeDay=E.today();const prior=s.lastSeen;s.lastSeen=timeDay;reportDate="";selected=timeDay;month=timeDay.slice(0,7);say(returnEvent(timeDay,prior));await save().catch(()=>{});render();maybeBed();}
async function boot(){try{db=await openDB();const loaded=await read("current");s=loaded?E.validate(loaded):E.fresh();undoAvailable=!!await read("beforeImport");await resetUI();if("serviceWorker" in navigator){navigator.serviceWorker.register("./sw.js").catch(()=>notify("未能啟用離線快取；本機打卡仍可用。"));}}catch(e){root.textContent="無法讀取這個裝置的存檔。未重設資料。"+e.message;}}
function onReturn(){if(!s||document.hidden)return;if(timeDay!==E.today())resetUI().catch(e=>notify(e.message));else maybeBed();}
document.addEventListener("visibilitychange",onReturn);setInterval(onReturn,20000);
