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
let activeSpeech=null;
const nativeChinese=syn=>syn.getVoices().filter(v=>v.localService===true&&/^zh(?:[-_]|$)/i.test(v.lang));
function refreshVoiceChoices(){
 const syn=window.speechSynthesis, select=document.querySelector('#prefs select[name="voiceURI"]');if(!syn||!select)return;
 const value=select.value||s?.cfg.voiceURI||"";
 const voices=nativeChinese(syn);
 const empty=new Option(voices.length?"自動選擇本機中文語音":"尚未找到本機中文語音","");
 select.replaceChildren(empty,...voices.map(v=>new Option(v.name+"（"+v.lang+"）",v.voiceURI)));
 select.value=voices.some(v=>v.voiceURI===value)?value:"";
}
window.speechSynthesis?.addEventListener("voiceschanged",refreshVoiceChoices);
function speak(text,user=true){
 if(!s.cfg.voice)return;
 const syn=window.speechSynthesis, U=window.SpeechSynthesisUtterance;
 if(!syn||!U){if(user)notify("這個瀏覽器未提供原生語音，仍可讀文字。");return;}
 try{
  const voices=nativeChinese(syn), v=voices.find(x=>x.voiceURI===s.cfg.voiceURI)||voices.find(x=>/^zh[-_]TW$/i.test(x.lang))||voices[0];
  if(!v){if(user)notify("尚未找到本機中文語音。請確認 iPhone 有可試聽的中文聲音，回到此頁再試。");return;}
  if(s.cfg.volume===0){if(user)notify("App 語音音量為零，請先在設定調高。");return;}
  if(syn.speaking||syn.pending||activeSpeech){if(user)notify("上一句仍在播放，請等一下再試。");return;}
  const u=new U(text);u.voice=v;u.lang=v.lang;u.rate=s.cfg.rate;u.volume=s.cfg.volume;activeSpeech=u;
  const fail=e=>{if(activeSpeech!==u)return;clearTimeout(timer);activeSpeech=null;if(user&&!["interrupted","canceled"].includes(e))notify(e==="not-allowed"?"此裝置需要手動播放。請回「今日」再點一次播放語音。":"本機聲音沒有成功播放。請試其他本機中文聲音；仍可讀文字。");};
  const timer=setTimeout(()=>{if(activeSpeech===u&&!syn.speaking){fail("timeout");}},4500);
  u.onstart=()=>clearTimeout(timer);
  u.onend=()=>{if(activeSpeech===u){clearTimeout(timer);activeSpeech=null;}};
  u.onerror=e=>fail(e.error);
  try{syn.speak(u);}catch(e){fail("failed");}
 }catch(e){if(user)notify("無法啟動本機語音，仍可讀文字。");}
}
function ping(){if(!s.cfg.sound)return;try{const ac=new (window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),v=ac.createGain();o.type="sine";o.frequency.value=610;v.gain.setValueAtTime(.055,ac.currentTime);v.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.17);o.connect(v).connect(ac.destination);o.start();o.stop(ac.currentTime+.18);o.onended=()=>ac.close().catch(()=>{});}catch{}}
const face={"開啟":0,"任務":0,"事件":2,"完成":1,"未完":3,"升級":4,"成就":4,"就寢":3,"回歸":1};
function say(ev,auto=false){said=ev;expr=face[ev];if(auto&&["開啟","事件","升級","成就","回歸"].includes(ev))speak(phrase(),false);}
function phrase(){const rr=role(),ev=said||"開啟";const a=rr.lines[ev];let i=Math.floor(E.rand(s.salt+E.today()+ev+s.cfg.role)*a.length);return (s.cfg.call?s.cfg.call+"，":"")+a[i];}
function banner(){return '<section class="banner '+(motion==="shine"?"shine":"")+'"><img class="'+(s.cfg.anim?"blink":"")+'" src="./spirit-'+s.cfg.role+'-'+expr+'.svg" alt="'+esc(roleName())+'"><div><div class="overline">SYSTEM SPIRIT ／ '+esc(role().sub)+'</div><h2>'+esc(roleName())+'</h2><p class="small">'+esc(phrase())+'</p>'+(s.cfg.voice?btn("play","播放語音"):"")+'</div></section>';}
function pageFocus(){root.focus({preventScroll:true});window.scrollTo(0,0);}
function render(keepFocus=false){const active=document.activeElement;const key=active?.dataset?.focus;document.body.classList.toggle("no-motion",!s.cfg.anim);nav.hidden=false;nav.querySelectorAll("button").forEach(b=>{if(b.dataset.tab===tab)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});root.innerHTML=({today:todayHTML,role:roleHTML,story:storyHTML,settings:settingsHTML})[tab]();motion="";if(keepFocus&&key){const el=[...root.querySelectorAll("[data-focus]")].find(x=>x.dataset.focus===key);el?.focus({preventScroll:true});}}
function maybeBed(){if(!s.cfg.remind||document.hidden||tab!=="today")return;const d=E.today();if(E.taiTime()>=s.cfg.sleep&&lastBed!==d){lastBed=d;say("就寢");render(true);}}
function returnEvent(date,was){if(was&&E.diff(date,was)>1)return "回歸";const d=E.getDay(s,date);return d?.event?.state==="offer"?"事件":"開啟";}
async function resetUI(){timeDay=E.today();const prior=s.lastSeen;s.lastSeen=timeDay;reportDate="";selected=timeDay;month=timeDay.slice(0,7);say(returnEvent(timeDay,prior));await save().catch(()=>{});render();maybeBed();}
async function boot(){try{db=await openDB();const loaded=await read("current");s=loaded?E.validate(loaded):E.fresh();undoAvailable=!!await read("beforeImport");await resetUI();if("serviceWorker" in navigator){navigator.serviceWorker.register("./sw.js").catch(()=>notify("未能啟用離線快取；本機打卡仍可用。"));}}catch(e){root.textContent="無法讀取這個裝置的存檔。未重設資料。"+e.message;}}
function onReturn(){if(!s||document.hidden)return;if(timeDay!==E.today())resetUI().catch(e=>notify(e.message));else maybeBed();}
document.addEventListener("visibilitychange",onReturn);setInterval(onReturn,20000);
