(function(g){
"use strict";
const LIMITS=[30,60,180], MARKS={7:"習慣覺醒",14:"自我掌控",21:"從容之境",30:"第一階段重生",60:"進階成長",90:"長期修練・壹",120:"長期修練・貳",150:"長期修練・參",180:"人生進化"};
const ATTR=["力量","體能","知識","專業","魅力","精神","自律"], TYPES=["上班日","休假日","請假日","恢復日"], STATUS={none:"尚未回報",done:"完成",part:"部分完成",miss:"未完成",skip:"合理免除"};
const pool=[
["focus","職場","完成今天最重要的一項工作",3],["check","職場","確認交付品質或記下一項可重複方法",3],["learn","知識","學習一項 AI 或專業技能 15 分鐘",2],["read","知識","閱讀 20 分鐘",2],["walk","體能","戶外散步 20 分鐘",1],["strength","體能","伏地挺身 10 下 × 2 組",0],["squat","體能","深蹲 15 下 × 2 組",0],["stretch","體能","輕柔伸展 10 分鐘",1],["style","魅力","整理儀容，穿一套舒服俐落的衣服",4],["calm","精神","走一段自己的節奏，不反覆揣測旁人",5],["life","生活","聯絡家人或做一件放鬆的小事",5],["explore","生活","留一點時間探索新的地方或事物",5],["close","自律","到設定時間就收工，準備休息",6],["spend","自律","把非必要購物先留到明天再決定",6],["rest","生活","保留一段不安排工作的休息時間",5]];
const defs=[[0,1,3,4,5,8,9,12],[2,3,4,6,8,9,11,12],[3,7,8,9,10,12,14],[3,7,8,9,10,12,14]];
const events=[["walk","體能突破","散步多 10 分鐘，原任務標準不變",[0,1]],["read","知識覺醒","額外閱讀 10 分鐘，原任務標準不變",[0,1,2]],["check","職場洞察","寫下一項可以改善的流程",[0]],["style","風格設計師","用現有衣物試一套搭配",[0,1,2]],["explore","世界探索","選一條安全且沒走過的路",[1]],["life","生活彩蛋","留意一件常被忽略的小事",[0,1,2,3]],["rest","恢復祝福","安排 10 分鐘安靜休息，不加運動量",[2,3]]];
const bosses=["參加一次小型體驗活動","完成一項可展示的小作品","探索一個沒去過的地方","安排一次有品質的家人相處"];
const id=()=>globalThis.crypto?.randomUUID?.()||Math.random().toString(36).slice(2)+Date.now();
const copy=x=>JSON.parse(JSON.stringify(x)), DAY=86400000;
const validDate=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const today=(d=new Date())=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Taipei",year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
const taiTime=(d=new Date())=>new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Taipei",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(d);
const diff=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/DAY), add=(d,n)=>new Date(Date.parse(d)+n*DAY).toISOString().slice(0,10);
const rand=s=>{let h=2166136261;for(const c of s){h=Math.imul(h^c.charCodeAt(0),16777619);}h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;return (h>>>0)/4294967296;};
function fresh(date=today()){return {schema:1,salt:id(),cfg:{role:0,names:{},call:"",chance:30,threshold:200,voice:false,anim:true,sound:false,rate:1,volume:.7,voiceURI:"",sleep:"23:00",remind:false,custom:[],reward:""},cycles:[{id:id(),start:date,length:30,pauses:[]}],days:{},journal:{},legacy:null,lastSeen:""};}
function presentCycle(s,d){return [...s.cycles].reverse().find(x=>d>=x.start&&(!x.end||d<x.end))||null;}
function cycleAt(s,d){const c=presentCycle(s,d);if(!c)return {c:null,n:0,paused:false};let elapsed=diff(d,c.start)+1;let paused=false;for(const p of c.pauses){if(p.from>d)continue;const end=p.to&&p.to<=d?p.to:add(d,1);elapsed-=Math.max(0,diff(end,p.from));if(!p.to||d<p.to)paused=true;}return {c,n:elapsed,paused};}
function dayType(d){const w=new Date(d+"T00:00:00Z").getUTCDay();return w===0||w===6?1:0;}
function buildTasks(s,type){const a=defs[type].map(i=>pool[i]);for(const t of s.cfg.custom){if(t.types.includes(type))a.push([t.id,t.cat,t.label,t.attr]);}
return a.slice(0,24).map(([key,cat,label,attr])=>({id:key,cat,label,attr,state:"none"}));}
function eligible(rec){return events.filter(x=>x[3].includes(rec.type)&&rec.tasks.some(t=>t.id===x[0]));}
function getDay(s,d){if(s.days[d])return s.days[d];const {c,n,paused}=cycleAt(s,d);if(!c||n>c.length||paused)return null;const type=dayType(d),rec={type,tasks:buildTasks(s,type),settled:false,event:null,boss:false,day:n,cycle:c.id};const bag=eligible(rec);if(bag.length&&rand(s.salt+d+"chance")<s.cfg.chance/100)rec.event={key:bag[Math.floor(rand(s.salt+d+"item")*bag.length)][0],state:"offer",original:true};return s.days[d]=rec;}
function retype(s,r,type){if(r.settled||r.tasks.some(x=>x.state!=="none")||r.event?.state==="accepted"||r.event?.state==="done")return false;r.type=type;r.tasks=buildTasks(s,type);if(r.event&&!eligible(r).some(e=>e[0]===r.event.key))r.event={...r.event,state:"ineligible"};return true;}
function substitute(r){if(!r.event||!["offer","accepted"].includes(r.event.state))return false;const alt=eligible(r).find(x=>x[0]!==r.event.key);if(!alt)return false;r.event={key:alt[0],state:"offer",original:false};return true;}
const eventInfo=k=>events.find(e=>e[0]===k);
function points(r){if(!r?.settled)return {exp:0,attr:Array(7).fill(0)};const attr=Array(7).fill(0);let exp=0;for(const x of r.tasks){if(x.state==="done"){exp+=25;attr[x.attr]+=2;}else if(x.state==="part"){exp+=10;attr[x.attr]+=1;}}if(r.event?.state==="done"){exp+=15;const k=pool.find(x=>x[0]===r.event.key)?.[3];if(k!==undefined)attr[k]+=1;}if(r.boss){exp+=25;attr[5]+=2;}return {exp,attr};}
function totals(s){let exp=s.legacy?.base.exp||0,extra=0;const attr=Array(7).fill(0);let days=0;for(const [date,r] of Object.entries(s.days)){if(s.legacy?.through&&date<=s.legacy.through)continue;const p=points(r);exp+=p.exp;if(r.settled)days++;p.attr.forEach((v,i)=>{attr[i]+=v;extra+=v;});}const level=s.legacy? s.legacy.base.level+Math.floor((exp-s.legacy.base.exp)/s.cfg.threshold):1+Math.floor(exp/s.cfg.threshold);return {exp,level,days,attr,extra,legacy:s.legacy?.base.attr||0,progress:(exp-(s.legacy?.base.exp||0))%s.cfg.threshold};}
function usable(s,d){return validDate(d)&&d<=today()&&(!s.legacy?.through||d>s.legacy.through);}
function setPause(s,d,paused){const c=presentCycle(s,d);if(!c)return false;const p=c.pauses.at(-1);if(paused&&!p?.to&&p)return false;if(!paused&&p&&!p.to){p.to=d;return true;}if(paused){c.pauses.push({from:d,to:null});return true;}return false;}
function newCycle(s,d,len){const c=s.cycles.at(-1);if(!validDate(d)||!LIMITS.includes(len)||d<c.start||d>today())return false;c.end=d;s.cycles.push({id:id(),start:d,length:len,pauses:[]});return true;}
function stats(r){if(!r)return {done:0,part:0,total:0,unreported:0};const sum=k=>r.tasks.filter(t=>t.state===k).length;return {done:sum("done"),part:sum("part"),total:r.tasks.length-sum("skip"),unreported:sum("none")};}
function validate(b) {
 const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
 const only=(x,keys)=>obj(x)&&Object.keys(x).every(k=>keys.includes(k));
 const str=(x,max=300)=>typeof x==="string"&&x.length<=max;
 const int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
 const key=x=>typeof x==="string"&&/^[\w-]{1,100}$/.test(x)&&!["__proto__","prototype","constructor"].includes(x);
 const isStatus=x=>Object.hasOwn(STATUS,x);
 if(!only(b,["schema","salt","cfg","cycles","days","journal","legacy","lastSeen","spark"])||b.schema!==1||!key(b.salt)||!obj(b.cfg)||!obj(b.days)||!obj(b.journal)||!Array.isArray(b.cycles)||!b.cycles.length||b.cycles.length>1000)throw Error("不是相容的 V1 備份。");
 if(Object.hasOwn(b,"spark")){
   const spark=typeof module==="object"?require("./spark.js"):g.Spark;
   spark.validate(b.spark);
 }
 const c=b.cfg;
 if(!int(c.role,0,3)||!int(c.chance,0,100)||!int(c.threshold,50,1000)||!obj(c.names)||!Object.entries(c.names).every(([k,v])=>/^[0-3]$/.test(k)&&str(v,28))||!str(c.call,24)||!str(c.reward,100)||!["voice","anim","sound","remind"].every(k=>typeof c[k]==="boolean")||!str(c.voiceURI,350)||!Number.isFinite(c.rate)||c.rate<.5||c.rate>1.5||!Number.isFinite(c.volume)||c.volume<0||c.volume>1||!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.sleep)||!Array.isArray(c.custom)||c.custom.length>24||!c.custom.every(t=>obj(t)&&key(t.id)&&str(t.cat,8)&&str(t.label,70)&&int(t.attr,0,6)&&Array.isArray(t.types)&&t.types.length&&t.types.every(v=>int(v,0,3))))throw Error("設定格式不符。");
 const ids=new Set();for(const x of b.cycles){if(!obj(x)||!key(x.id)||ids.has(x.id)||!validDate(x.start)||(x.end!=null&&(!validDate(x.end)||x.end<x.start))||!LIMITS.includes(x.length)||!Array.isArray(x.pauses)||x.pauses.length>500||!x.pauses.every(p=>obj(p)&&validDate(p.from)&&p.from>=x.start&&(p.to===null||(validDate(p.to)&&p.to>=p.from))))throw Error("週期資料有誤。");ids.add(x.id);}
 for(const [k,r] of Object.entries(b.days)){if(!validDate(k)||!obj(r)||!ids.has(r.cycle)||!int(r.type,0,3)||!int(r.day,1,180)||typeof r.settled!=="boolean"||typeof r.boss!=="boolean"||!Array.isArray(r.tasks)||r.tasks.length>24||new Set(r.tasks.map(t=>t?.id)).size!==r.tasks.length||!r.tasks.every(t=>obj(t)&&key(t.id)&&str(t.cat,8)&&str(t.label,70)&&int(t.attr,0,6)&&isStatus(t.state))||(r.event!==null&&(!obj(r.event)||!eventInfo(r.event.key)||!["offer","accepted","done","skip","ineligible"].includes(r.event.state)||typeof r.event.original!=="boolean")))throw Error("日期或任務格式不符："+k);}
 for(const [k,x] of Object.entries(b.journal)){if(!validDate(k)||!obj(x)||!["feeling","habit","fitness","work","keep"].every(q=>str(x[q],1500))||(x.photo!==null&&!(typeof x.photo==="string"&&x.photo.length<=3000000&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(x.photo))))throw Error("階段紀錄格式不符："+k);}
 if(b.lastSeen!==""&&!validDate(b.lastSeen))throw Error("最近使用日期格式有誤。");
 const l=b.legacy;if(l!==null){if(!obj(l)||!key(l.id)||!validDate(l.start)||!validDate(l.through)||l.through<l.start||!obj(l.base)||!["level","exp","attr","push","squat"].every(k=>int(l.base[k],0,1e7))||l.base.level<1||!str(l.base.title,40)||!Array.isArray(l.rows)||l.rows.length>180||new Set(l.rows.map(r=>r?.date)).size!==l.rows.length||!l.rows.every(r=>obj(r)&&validDate(r.date)&&r.date>=l.start&&r.date<=l.through&&int(r.day,1,180)&&(r.done===null||int(r.done,0,24))&&(r.total===null||int(r.total,0,24))&&(r.exp===null||int(r.exp,0,1000))&&(r.done===null||r.done<=r.total)&&Array.isArray(r.tasks)&&r.tasks.length<=24&&r.tasks.every(t=>obj(t)&&str(t.label,70)&&isStatus(t.state))))throw Error("歷史基準格式不符。");}return b;
}
function parseImport(text){
 const p=JSON.parse(text);
 if(p?.format==="life-rpg-history-v1"){
   if(!p.history)throw Error("歷史檔缺少歷史基準。");
   const t=fresh(p.history.start);
   t.legacy=p.history;
   validate(t);
   return {kind:"legacy",data:t.legacy};
 }
 if(p?.format!=="life-rpg-backup-v1")throw Error("不認得此檔案。請選擇人生重啟系統匯出的 JSON。");
 return {kind:"backup",data:validate(p.data)};
}
function exportBackup(s,date=today()){
 return JSON.stringify({format:"life-rpg-backup-v1",exported:date,data:validate(s)},null,2);
}
function mergeHistory(s,history,date=today()){
 if(s.legacy)throw Error("歷史基準已存在，未重複匯入。");
 if(history.through>=date)throw Error("歷史截止日不能是今天或未來。");
 if(Object.keys(s.days).some(d=>d<=history.through))throw Error("歷史日期已有當地回報；未覆蓋，請先保留原始備份。");
 const next=copy(s);
 next.legacy=copy(history);
 const first=next.cycles[0];
 if(next.cycles.length===1&&!Object.keys(next.days).length&&first.start>history.start)first.start=history.start;
 return validate(next);
}
const api={LIMITS,MARKS,ATTR,TYPES,STATUS,pool,events,bosses,id,copy,validDate,today,taiTime,diff,add,rand,fresh,presentCycle,cycleAt,buildTasks,getDay,retype,substitute,eventInfo,points,totals,usable,setPause,newCycle,stats,validate,parseImport,exportBackup,mergeHistory};if(typeof module==="object")module.exports=api;else g.Core=api;
})(globalThis);
