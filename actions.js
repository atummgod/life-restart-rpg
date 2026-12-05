"use strict";
function go(k){reportDate="";sparkOnlyDate=false;tab=k;render();pageFocus();}
function taskState(id,val){if(Spark.frozen(s,currentDay()))return;const r=E.getDay(s,currentDay()),t=r?.tasks.find(x=>x.id===id);if(!t||!Object.hasOwn(E.STATUS,val))return;const level=E.totals(s).level;t.state=val;if(val==="done"){say("完成");motion="pop";ping();}else if(val==="miss"||val==="part")say("未完");if(E.totals(s).level>level){say("升級",true);motion="shine";}save();render(true);}
function download(name,type,value){const a=document.createElement("a");const u=URL.createObjectURL(new Blob([value],{type}));a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);}
const cell=v=>{let t=String(v??"");if(/^\s*[=+\-@]/.test(t)||/^[\t\r\n]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"';};
function csv(){const rows=[["日期","類別","任務","回報","紀錄來源"]];for(const [d,r] of Object.entries(s.days).sort())for(const t of r.tasks)rows.push([d,t.cat,t.label,E.STATUS[t.state],r.settled?"已結算":"未結算"]);for(const r of s.legacy?.rows||[]){if(!r.tasks.length)rows.push([r.date,"","","未確認","歷史移轉"]);for(const t of r.tasks)rows.push([r.date,"",t.label,E.STATUS[t.state],"歷史移轉"]);}return "\uFEFF"+rows.map(r=>r.map(cell).join(",")).join("\r\n");}
function photo(file){return new Promise((ok,no)=>{if(!file.type.startsWith("image/")||file.size>25*1024*1024)return no(Error("請選擇 25 MB 以下的照片。"));const u=URL.createObjectURL(file);const im=new Image();im.onerror=()=>{URL.revokeObjectURL(u);no(Error("這個裝置無法解碼照片。請改用 JPEG 或 PNG。"));};im.onload=()=>{try{const scale=Math.min(1,1280/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement("canvas");c.width=Math.round(im.naturalWidth*scale);c.height=Math.round(im.naturalHeight*scale);const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);const raw=c.toDataURL("image/jpeg",.79);if(raw.length>3000000||!raw.startsWith("data:image/jpeg"))throw Error("照片轉檔失敗。");ok(raw);}catch(e){no(e);}finally{URL.revokeObjectURL(u);}};im.src=u;});}
async function swapState(target){
  if(swapping)return;
  E.validate(target);
  const previous=E.copy(s);
  swapping=true;
  queued++;
  try{
    await queue.catch(()=>{});
    await write([["beforeImport",previous],["current",target]]);
    s=target;
    undoAvailable=true;
    importPending=null;
    await resetUI();
    go("settings");
  }finally{queued--;swapping=false;}
}
async function doImport(){
  const p=importPending;
  if(!p)return;
  if(p.kind==="backup"){
    await swapState(E.copy(p.data));
    notify("備份已還原。可從設定回復還原前狀態。");
  }else{
    await swapState(E.mergeHistory(s,p.data));
    notify("已移轉歷史基準，既有 EXP 不重複計分。");
  }
}
async function saveSpark(focus=true,message=""){
  render(focus);
  await save();
  if(message)notify(message);
}
nav.addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(b&&s){go(b.dataset.tab);if(tab==="today"&&!said){say("任務");render();}}});
root.addEventListener("change",async e=>{
  if(!s||swapping)return;
  const t=e.target;
  try{
    if(t.id==="sparkType"){Spark.setType(s,currentDay(),Number(t.value));await saveSpark();}
    else if(t.id==="sparkRoute"){Spark.setRoute(s,t.value);await saveSpark();}
    else if(t.dataset.report)taskState(t.dataset.report,t.value);
    else if(t.id==="daytype"){
      const r=E.getDay(s,currentDay());
      if(!r||Spark.frozen(s,currentDay())||!E.retype(s,r,Number(t.value)))throw Error("已回報或已接受支線，保留原任務。");
      say("任務");save();render();
    }else if(t.id==="importFile"){
      importPending=null;
      const f=t.files?.[0];
      if(f){
        if(f.size>90*1024*1024)throw Error("備份超過 90 MB。");
        const raw=await f.text();
        if(!t.isConnected||swapping||t.files?.[0]!==f)return;
        importPending=E.parseImport(raw);
      }
      $("#importPreview").innerHTML=previewHTML();
    }
  }catch(e){
    if(t.id==="importFile"&&t.isConnected)$("#importPreview").innerHTML="";
    notify(e.message||"無法處理所選資料。");
  }
});
root.addEventListener("submit",async e=>{e.preventDefault();if(!s||swapping)return;const f=e.target,args=new FormData(f);try{
if(f.dataset.sparkEvidence){Spark.evidence(s,currentDay(),f.dataset.sparkEvidence,Object.fromEntries(args));await saveSpark(true,"證據已存於此瀏覽器。");}
else if(f.id==="prefs"){s.cfg.chance=Number(args.get("chance"));s.cfg.threshold=Number(args.get("threshold"));s.cfg.reward=String(args.get("reward")).trim();s.cfg.sleep=String(args.get("sleep"));s.cfg.rate=Number(args.get("rate"));s.cfg.volume=Number(args.get("volume"));for(const k of ["remind","anim","sound","voice"])s.cfg[k]=$("#"+k).checked;if(!s.cfg.voice)stopSpeech();await save();render();maybeBed();notify("設定已儲存。");}
else if(f.id==="custom"){if(s.cfg.custom.length>=24)throw Error("最多 24 筆自訂任務。");const label=String(args.get("label")).trim();if(!label)throw Error("請輸入任務名稱。");s.cfg.custom.push({id:E.id(),label,cat:String(args.get("category")),attr:+args.get("attr"),types:[+args.get("type")]});await save();render();notify("已加入之後產生的任務清單。");}
else if(f.id==="journal"){const d=selected;if(!d||d>E.today())return;const file=$("#journalPhoto").files?.[0];const p=file?await photo(file):args.has("remove")?null:s.journal[d]?.photo||null;s.journal[d]=Object.assign({photo:p},Object.fromEntries(["feeling","habit","fitness","work","keep"].map(k=>[k,String(args.get(k)||"")])));await save();render();notify("階段紀錄已存在本機。");}}catch(e){notify(e.message||"儲存失敗");}});
root.addEventListener("click",async e=>{const b=e.target.closest("[data-action]");if(!s||!b||swapping)return;const a=b.dataset.action,v=b.dataset.value,d=currentDay(),r=tab==="today"&&!sparkOnlyDate&&E.usable(s,d)?E.getDay(s,d):null;
try{
if(Spark.frozen(s,d)&&["task","ev","swap","boss"].includes(a))return;
switch(a){
case "sparkDone":{
 const [line,mode]=v.split(":");
 if(Spark.complete(s,d,line,mode))await saveSpark("sparkDone-"+line,"已記一筆星火進展。");
 break;
}
case "sparkRest":Spark.setRest(s,d,!s.spark?.days[d]?.rest);await saveSpark();break;
case "sparkUndo":{
 const rec=s.spark?.days[d]?.actions[v];
 if(rec&&Object.keys(rec).length>1&&!confirm("取消此筆回報並移除隨附的證據與自評？"))break;
 Spark.undo(s,d,v);await saveSpark("sparkDone-"+v+":"+(Spark.dayType(s,d)===3?"min":"full"));
 break;
}
case "sparkDate":if(Spark.recent(v)){reportDate=v===E.today()?"":v;sparkOnlyDate=!!reportDate;tab="today";render();pageFocus();}break;
case "task":{const q=r?.tasks.find(t=>t.id===v);if(q)taskState(v,q.state==="done"?"none":"done");break;}
case "now":go("today");break;
case "ev":if(r?.event&&((r.event.state==="offer"&&["accepted","skip"].includes(v))||(r.event.state==="accepted"&&["done","skip"].includes(v)))){r.event.state=v;say(v==="done"?"完成":v==="accepted"?"事件":"任務");save();render();}break;
case "swap":if(r&&E.substitute(r)){say("事件");save();render();}else notify("今天沒有其他合適選項；可直接略過。");break;
case "boss":if(r&&r.day%7===0){r.boss=!r.boss;if(r.boss)say("完成");save();render();}break;
case "settle":{if(!r)break;const first=!r.settled,st=E.stats(r);if(first&&st.unreported===r.tasks.length&&!r.boss&&r.event?.state!=="done")throw Error("先回報至少一項；尚未回報不算未完成。");const prev=E.totals(s).level;r.settled=true;if(first&&E.totals(s).level>prev){say("升級",true);motion="shine";ping();}else if(first&&E.MARKS[r.day]){say("成就",true);motion="shine";}else if(first&&st.done<st.total)say("未完");if(first)await save();render();notify("本日 +"+E.points(r).exp+" EXP｜完成 "+st.done+"/"+st.total+"｜尚未回報 "+st.unreported+"。修正時只重算這一天，不追加。");break;}
case "role":stopSpeech();s.cfg.role=Number(v);previewFace=0;save();render();break;
case "previewMood":if(/^[0-4]$/.test(v)){previewOpened=true;previewFace=Number(v);render(true);}break;
case "alias":s.cfg.names[s.cfg.role]=$("#roleAlias").value.trim();s.cfg.call=$("#playerCall").value.trim();await save();render();notify("稱呼已儲存。");break;
case "milestone":selected=v;month=v.slice(0,7);go("story");$("#legacyStory").open=true;$("#legacyStory").scrollIntoView();break;
case "date":selected=v;render();break;
case "month":{const g=new Date(Date.parse(month+"-01"));g.setUTCMonth(g.getUTCMonth()+Number(v));month=g.toISOString().slice(0,7);render();break;}
case "editdate":if(E.usable(s,v)&&E.presentCycle(s,v)){reportDate=v===E.today()?"":v;sparkOnlyDate=false;tab="today";render();pageFocus();}break;
case "extend":{const c=s.cycles.at(-1),len=Number($("#len").value);if(!E.LIMITS.includes(len))break;const max=Math.max(0,...Object.values(s.days).filter(r=>r.cycle===c.id&&r.settled).map(r=>r.day));if(len<max)throw Error("不可縮到既有已結算日之前；請延長或開啟下一輪。");c.length=len;await save();render();notify("週期長度已儲存，歷史保留。");break;}
case "pause":{const date=E.today(),p=E.cycleAt(s,date);if(!E.setPause(s,date,!p.paused))throw Error("找不到可調整的週期。");if(!p.paused){const day=s.days[date];if(day&&!day.settled&&!day.tasks.some(t=>t.state!=="none")&&day.event?.state!=="accepted"&&day.event?.state!=="done")delete s.days[date];}await save();render();notify(p.paused?"已恢復修練。":"已暫停後續任務，不扣分。");break;}
case "start":{const date=$("#start").value,c=s.cycles[0];if(s.legacy||s.cycles.length!==1||Object.values(s.days).some(x=>x.settled||x.tasks.some(t=>t.state!=="none")||["accepted","done","skip"].includes(x.event?.state)))throw Error("已有使用紀錄；請用開啟下一輪，不改寫歷史。");if(!E.validDate(date))throw Error("請選有效日期。");s.days={};c.start=date;c.length=Number($("#len").value);c.pauses=[];await save();render();notify("初始週期已調整。");break;}
case "newcycle":{const date=$("#start").value,len=Number($("#len").value);if(s.legacy&&date<=s.legacy.through)throw Error("不可覆蓋歷史日期。");const x=s.days[date];if(x&&(x.settled||x.tasks.some(t=>t.state!=="none")||["accepted","done","skip"].includes(x.event?.state)))throw Error("這天已開始回報；請改用尚未回報的日期。");if(Object.keys(s.days).some(k=>k>date&&s.days[k].settled))throw Error("新週期不能插入已完成的歷史之前。");if(!E.newCycle(s,date,len))throw Error("請選本輪開始後且不晚於今天的日期。");if(x)delete s.days[date];await save();render();notify("下一輪已開啟，舊紀錄未清除。");break;}
case "removetask":s.cfg.custom=s.cfg.custom.filter(t=>t.id!==v);save();render();break;
case "json":download("人生重啟_完整備份_"+E.today()+".json","application/json",E.exportBackup(s));break;
case "csv":download("人生重啟_任務_"+E.today()+".csv","text/csv;charset=utf-8",csv());break;
case "cancelimport":importPending=null;render();break;
case "import":b.disabled=true;try{await doImport();}finally{b.disabled=false;}break;
case "undo":{const bak=await read("beforeImport");if(!bak)throw Error("沒有可還原的存檔。");if(confirm("切回上次匯入前的存檔？目前版本將保留為上一份。")){await swapState(bak);notify("已切回上次匯入前資料。");}break;}
}
}catch(e){notify(e.message||"操作未完成");}
});
boot();
