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
const SPEECH_START_MS=4500, SPEECH_FINISH_MS=30000;
const SPEECH_TEST_LINE="你好，這是台灣華語的語音測試。";
let activeSpeech=null, voiceDiscoveryTimer;
const voiceSelections=new WeakMap(), recoveryArmed=new WeakSet();
const voiceLang=voice=>String(voice.lang??"").trim().replace(/_/g,"-");
function nativeChinese(syn){
 try{return syn.getVoices().filter(v=>v.localService===true&&/^(?:zh|cmn)(?:-|$)/i.test(voiceLang(v)));}
 catch{return [];}
}
function refreshVoiceChoices(){
 const syn=window.speechSynthesis;
 if(!syn)return false;
 const voices=nativeChinese(syn);
 const select=document.querySelector('#prefs select[name="voiceURI"]');
 if(select){
  const previous=voiceSelections.get(select);
  const value=previous&&select.value===previous.shown?previous.wanted:select.value||(!previous?s?.cfg.voiceURI:"")||"";
  const choices=[["",voices.length?"自動選擇本機中文語音":"尚未找到本機中文語音"],
   ...voices.map(v=>[v.voiceURI,v.name+"（"+v.lang+"）"])];
  const signature=JSON.stringify(choices);
  if(signature!==previous?.signature)select.replaceChildren(...choices.map(([uri,label])=>new Option(label,uri)));
  const shown=voices.some(v=>v.voiceURI===value)?value:"";
  select.value=shown;
  voiceSelections.set(select,{signature,shown,wanted:value});
 }
 return voices.length>0;
}
function discoverVoiceChoices(){
 if(!window.speechSynthesis||refreshVoiceChoices()||voiceDiscoveryTimer!==undefined)return;
 const delays=[250,750,1500];
 const retry=()=>{
  const delay=delays.shift();
  if(delay===undefined)return;
  voiceDiscoveryTimer=setTimeout(()=>{
   voiceDiscoveryTimer=undefined;
   if(!refreshVoiceChoices())retry();
  },delay);
 };
 retry();
}
window.speechSynthesis?.addEventListener?.("voiceschanged",refreshVoiceChoices);
discoverVoiceChoices();

function updateSpeechControls(){
 const play=root.querySelector('[data-voice-control="play"]');
 const stop=root.querySelector('[data-voice-control="stop"]');
 if(play)play.textContent=activeSpeech?"停止後重試":"播放語音";
 if(stop)stop.hidden=!activeSpeech;
}
function showSpeechFallback(){
 const fallback=root.querySelector("[data-voice-fallback]");
 if(fallback)fallback.hidden=false;
}
function cancelSpeech(syn){
 try{syn.cancel();}catch{}
}
function finishSpeech(attempt,cancel=false){
 if(!attempt||activeSpeech!==attempt)return false;
 activeSpeech=null;
 clearTimeout(attempt.timer);
 if(cancel){recoveryArmed.add(attempt.syn);cancelSpeech(attempt.syn);}
 updateSpeechControls();
 return true;
}
function stopSpeech(){
 return finishSpeech(activeSpeech,true);
}
function speak(text,user=true){
 if(!s.cfg.voice||(!user&&activeSpeech))return;
 const syn=window.speechSynthesis, U=window.SpeechSynthesisUtterance;
 const report=message=>{if(user){showSpeechFallback();notify(message);}};
 if(s.cfg.volume===0){if(user)notify("App 語音音量為零，請先在設定調高。");return;}
 if(!syn||!U){report("這個瀏覽器未提供原生語音。");return;}
 const voices=nativeChinese(syn);
 const voice=voices.find(v=>v.voiceURI===s.cfg.voiceURI)
  ||voices.find(v=>/^(?:zh(?:-cmn)?|cmn)(?:-[a-z]{4})?-TW(?:-|$)/i.test(voiceLang(v)))
  ||voices.find(v=>/^(?:zh(?:-cmn)?|cmn)-Hant(?:-|$)/i.test(voiceLang(v)))
  ||voices[0];
 if(!voice){
  discoverVoiceChoices();
  report("尚未找到本機中文語音。若聲音清單稍後載入，請再點一次播放。");
  return;
 }
 let attempt;
 try{
  const utterance=new U(text);
  utterance.voice=voice;
  utterance.lang=voiceLang(voice);
  utterance.rate=s.cfg.rate;
  utterance.volume=s.cfg.volume;
  // Clear stale native queue flags without letting them block a manual attempt.
  if(activeSpeech){
   if(user&&stopSpeech())notify("已停止上一句。請再點一次播放。");
   return;
  }
  if((syn.speaking||syn.pending)&&!recoveryArmed.has(syn)){
   recoveryArmed.add(syn);cancelSpeech(syn);
   if(user)notify("已重設本機語音。請再點一次播放。");
   return;
  }
  recoveryArmed.delete(syn);
  attempt={syn,utterance,started:false,timer:undefined};
  activeSpeech=attempt;
  attempt.timer=setTimeout(()=>{
   if(!attempt.started&&finishSpeech(attempt,true))report("本機語音未開始播放，請再點一次播放。");
  },SPEECH_START_MS);
  utterance.onstart=()=>{
   if(activeSpeech!==attempt||attempt.started)return;
   attempt.started=true;
   clearTimeout(attempt.timer);
   attempt.timer=setTimeout(()=>{
    if(finishSpeech(attempt,true))report("本機語音未回報播放結束，已停止本次播放。");
   },SPEECH_FINISH_MS);
  };
  utterance.onend=()=>finishSpeech(attempt);
  utterance.onerror=event=>{
   if(!finishSpeech(attempt)||["interrupted","canceled"].includes(event.error))return;
   report(event.error==="not-allowed"?"此裝置需要手動播放，請再點一次播放。":"本機語音播放失敗。");
  };
  updateSpeechControls();
  syn.speak(utterance);
 }catch{
  if(!attempt||finishSpeech(attempt,true))report("無法啟動本機語音，請再點一次播放。");
 }
}
function speechControls(){
 if(!s.cfg.voice)return "";
 return '<button type="button" data-voice-control="play">'+(activeSpeech?"停止後重試":"播放語音")+'</button>'
  +'<button type="button" data-voice-control="stop"'+(activeSpeech?"":" hidden")+'>停止語音</button>'
  +'<button type="button" data-voice-control="test">試播本機台灣華語</button>'
  +'<div data-voice-fallback hidden><p class="small">可繼續閱讀畫面上的文字。若 iPhone 可試聽系統聲音、但瀏覽器未列出本機中文語音，可選取下方測試句，使用 iOS 的「朗讀所選範圍」。文字不會送去雲端語音。</p>'
  +'<p lang="zh-TW">'+SPEECH_TEST_LINE+'</p></div>';
}
root.addEventListener("click",event=>{
 const action=event.target.closest?.("[data-voice-control]")?.dataset.voiceControl;
 if(action==="play")speak(phrase());
 if(action==="stop"&&stopSpeech()){
  root.querySelector('[data-voice-control="play"]')?.focus();
  notify("已停止語音。");
 }
 if(action==="test"&&s.cfg.voice){
  showSpeechFallback();
  speak(SPEECH_TEST_LINE);
 }
});
function ping(){if(!s.cfg.sound)return;try{const ac=new (window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),v=ac.createGain();o.type="sine";o.frequency.value=610;v.gain.setValueAtTime(.055,ac.currentTime);v.gain.exponentialRampToValueAtTime(.001,ac.currentTime+.17);o.connect(v).connect(ac.destination);o.start();o.stop(ac.currentTime+.18);o.onended=()=>ac.close().catch(()=>{});}catch{}}
const face={"開啟":0,"任務":0,"事件":2,"完成":1,"未完":3,"升級":4,"成就":4,"就寢":3,"回歸":1};
function say(ev,auto=false){said=ev;expr=face[ev];if(auto&&["開啟","事件","升級","成就","回歸"].includes(ev))speak(phrase(),false);}
function phrase(){const rr=role(),ev=said||"開啟";const a=rr.lines[ev];let i=Math.floor(E.rand(s.salt+E.today()+ev+s.cfg.role)*a.length);return (s.cfg.call?s.cfg.call+"，":"")+a[i];}
function banner(){return '<section class="banner '+(motion==="shine"?"shine":"")+'"><img class="'+(s.cfg.anim?"blink":"")+'" src="./spirit-'+s.cfg.role+'-'+expr+'.svg" alt="'+esc(roleName())+'"><div><div class="overline">SYSTEM SPIRIT ／ '+esc(role().sub)+'</div><h2>'+esc(roleName())+'</h2><p class="small">'+esc(phrase())+'</p>'+speechControls()+'</div></section>';}
function pageFocus(){root.focus({preventScroll:true});window.scrollTo(0,0);}
function render(keepFocus=false){const active=document.activeElement;const key=active?.dataset?.focus;document.body.classList.toggle("no-motion",!s.cfg.anim);if(!s.cfg.voice||s.cfg.volume===0)stopSpeech();nav.hidden=false;nav.querySelectorAll("button").forEach(b=>{if(b.dataset.tab===tab)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");});root.innerHTML=({today:todayHTML,role:roleHTML,story:storyHTML,settings:settingsHTML})[tab]();if(tab==="settings")discoverVoiceChoices();motion="";if(keepFocus&&key){const el=[...root.querySelectorAll("[data-focus]")].find(x=>x.dataset.focus===key);el?.focus({preventScroll:true});}}
function maybeBed(){if(!s.cfg.remind||document.hidden||tab!=="today")return;const d=E.today();if(E.taiTime()>=s.cfg.sleep&&lastBed!==d){lastBed=d;say("就寢");render(true);}}
function returnEvent(date,was){if(was&&E.diff(date,was)>1)return "回歸";const d=E.getDay(s,date);return d?.event?.state==="offer"?"事件":"開啟";}
async function resetUI(){timeDay=E.today();const prior=s.lastSeen;s.lastSeen=timeDay;reportDate="";selected=timeDay;month=timeDay.slice(0,7);say(returnEvent(timeDay,prior));await save().catch(()=>{});render();maybeBed();}
async function boot(){try{db=await openDB();const loaded=await read("current");s=loaded?E.validate(loaded):E.fresh();undoAvailable=!!await read("beforeImport");await resetUI();if("serviceWorker" in navigator){navigator.serviceWorker.register("./sw.js").catch(()=>notify("未能啟用離線快取；本機打卡仍可用。"));}}catch(e){root.textContent="無法讀取這個裝置的存檔。未重設資料。"+e.message;}}
function onReturn(){if(!s||document.hidden)return;if(timeDay!==E.today())resetUI().catch(e=>notify(e.message));else maybeBed();}
document.addEventListener("visibilitychange",onReturn);setInterval(onReturn,20000);
