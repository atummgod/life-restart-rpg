(function (g) {
"use strict";
const E = typeof module === "object" ? require("./engine.js") : g.Core;
const LINES = {work:"交付",move:"運動",read:"閱讀",ipas:"iPAS"};
const WORK = {draft:"留下草稿",checklist:"留下檢核表",delivered:"已有可交付小件"};
const CHECK = {solved:"新題已做對",retry:"新題仍需練習"};
const FEEL = {easy:"體感輕鬆",steady:"體感適中",hard:"體感吃力"};
const ROUTES = {
  output:{
    title:"交付代表作",
    scenes:["桌上只有一張散頁。圈出一件別人拿到就能用的小件。","把散頁摺成一張可用的樣張。收工前問自己，接手的人找得到入口嗎？","手邊一團線也無妨。寫下樣張的第一行，就能留住線頭。","把留下的樣張放在桌沿。下一章可找一個安全的情境，試著讓人接手。"],
    trial:"試做一頁空白模板、草稿或檢核表，留一個非敏感的產物類型。"
  },
  logistics:{
    title:"AI＋物流應用",
    scenes:["攤開一張空白流程圖。挑一段可用虛構資料演練的交接。","把同一筆虛構資料走一次流程，標出哪一步要由人確認。","桌上的測試只做一筆也行。先留下一句人工檢核條件。","把測試案例和人工檢核點放在一起。下一章可換一筆虛構輸入再驗一次。"],
    trial:"用一筆虛構資料試走交接，寫一條人工檢核條件，僅留產物類型。"
  },
  life:{
    title:"自在生活",
    scenes:["窗邊還亮著。先挑一個能留給自己走一小段的時點。","到了午休或睡前，試著把那一小段空白留住。","雨下大了。門邊動兩分鐘，或把傘收起來休息。","把最容易留下的空檔圈起來。下一章可試另一個時點，看哪個更合適。"],
    trial:"試一次午休散步或睡前閱讀，可留活動內容或體感自評。"
  }
};
const PHASES = ["起・點燈","承・試走","轉・留火","合・收束"];
const own = (obj,key) => typeof key === "string" && Object.hasOwn(obj,key);
const stamp = (d,end=E.today()) => E.validDate(d) && d <= end;
const recent = (d,end=E.today()) => stamp(d,end) && E.diff(end,d) < 7;
const dayType = (s,d) => s.spark?.days[d]?.type ?? s.days[d]?.type ??
  ([0,6].includes(new Date(d+"T00:00:00Z").getUTCDay()) ? 1 : 0);
const knowledge = d => Math.abs(E.diff(d,"2026-01-01") % 2) === 0 ? "read" : "ipas";
const cards = (s,d) => dayType(s,d) === 0 ? ["work","move",knowledge(d)] : ["move",knowledge(d)];

function start(s,d=E.today()){
  if (!s.spark) {
    s.spark = {v:1,start:d,route:"output",days:{}};
    if (s.days[d]?.settled) s.spark.openingSettled = true;
  }
  return s.spark;
}
function frozen(s,d){
  return Boolean(s.days[d]?.settled && s.spark &&
    (d < s.spark.start || (d === s.spark.start && s.spark.openingSettled)));
}
function day(s,d,end){
  if (!recent(d,end)) throw Error("星火可回報今天及前六天。");
  const type = dayType(s,d);
  const state = start(s,end);
  return state.days[d] ??= {type,actions:{}};
}
function setType(s,d,type,end=E.today()){
  if (!Number.isInteger(type) || type < 0 || type > 3) throw Error("日型態無效。");
  const row=day(s,d,end);
  if(type!==0 && row.actions.work)throw Error("已回報工作，不替你改寫紀錄。若日型填錯，請先修正這筆回報。");
  if(type===3 && Object.values(row.actions).some(x=>x.mode==="full"))
    throw Error("今天已有基本版回報，可選現在休息；不會改寫既有紀錄。");
  row.type=type;
}
function setRest(s,d,rest,end=E.today()){
  const row = day(s,d,end);
  if (rest) row.rest = true;
  else delete row.rest;
}
function setRoute(s,key,end=E.today()){
  if (!own(ROUTES,key)) throw Error("主線無效。");
  start(s,end).route = key;
}
function complete(s,d,line,mode,end=E.today()){
  if (!recent(d,end)) throw Error("星火可回報今天及前六天。");
  if (s.spark?.days[d]?.actions[line] && own(LINES,line)) return false;
  if (!["full","min"].includes(mode) || !cards(s,d).includes(line) ||
      (dayType(s,d) === 3 && mode !== "min") || s.spark?.days[d]?.rest)
    throw Error("這個版本目前無法回報。");
  day(s,d,end).actions[line] = {mode};
  return true;
}
function validAction(line,x){
  if (!x || !["full","min"].includes(x.mode)) return false;
  const keys = ["mode"];
  if (line === "work") {
    keys.push("artifact");
    if (Object.hasOwn(x,"artifact") && (!own(WORK,x.artifact) ||
        (x.artifact === "delivered" && x.mode !== "full"))) return false;
  } else {
    keys.push("note");
    if (Object.hasOwn(x,"note") && (typeof x.note !== "string" ||
        !x.note.trim() || x.note.length > 100)) return false;
  }
  if (line === "ipas" && x.mode === "full") {
    keys.push("check");
    if (Object.hasOwn(x,"check") && !own(CHECK,x.check)) return false;
  }
  if (line === "move") {
    keys.push("feel","minutes");
    if (Object.hasOwn(x,"minutes") && !/^(?:[1-9][0-9]?|[1-2][0-9]{2}|300)$/.test(x.minutes)) return false;
    if (Object.hasOwn(x,"feel") && !own(FEEL,x.feel)) return false;
  }
  return plain(x,keys);
}
function evidence(s,d,line,fields,end=E.today()){
  const current = s.spark?.days[d]?.actions[line];
  if (!recent(d,end) || !own(LINES,line) || !current) throw Error("請先回報這項行動。");
  const editable=["artifact","note","check","feel","minutes"];
  if(!plain(fields,[...editable,...editable.map(k=>"clear_"+k)]))throw Error("回報欄位無效。");
  const entry = {...current};
  for (const [k,v] of Object.entries(fields)) {
    if (["artifact","note","check","feel","minutes"].includes(k) && typeof v === "string" && v.trim())
      entry[k] = v.trim();
  }
  for(const k of editable)if(fields["clear_"+k]==="yes")delete entry[k];
  if (!validAction(line,entry)) throw Error("無法保存這筆證據，請確認欄位與完成版本。");
  s.spark.days[d].actions[line] = entry;
}
function undo(s,d,line,end=E.today()){
  if (!recent(d,end) || !own(LINES,line)) throw Error("這筆行動已超出可修正範圍。");
  const row = s.spark?.days[d];
  if (row) delete row.actions[line];
}
function week(s,end=E.today()){
  return Array.from({length:7},(_,i)=>{
    const date = E.add(end,-i);
    const day = s.spark?.days[date];
    return {date,rest:day?.rest === true,actions:Object.entries(day?.actions ?? {})};
  });
}
const FABLE = Object.freeze({
  work:["昨日你登記了一份可交付小件。桌上多了一張空白交接卡。","明天桌上會多一張交接卡，試著把這一步交給沒看過的人。"],
  retry:["昨天的新題還要練。桌上擺著空白卡，讓你換一個條件再想一次。","明天是同一考點、不同條件的一幕。答案不會替你填好。"],
  solved:["昨日你回報做對一道新題。桌上那張題卡換了情境，請試著自己說理由。","明天會換一個情境，不會重播原來那題。"],
  rest:["昨天你選擇先歇下。燈還在窗邊，沒有要你補昨天。","明天不催你補課。燈會等你從自己選的一小步開始。"],
  read:["昨日的書頁被折了個角。桌上多了一張空白書籤。","明天多一張書籤，留給不看書也說得出來的一句話。"],
  move:["昨日你回報了一次活動。窗邊多了一張路線卡。","明天多一張路線卡，找一個好接續的時段或地點。"],
  spark:["昨日那一步還留著。今天不用重做，選一件接得下去的事。","你今天留下了一步。明天從這裡接，不是從零開始。"],
  empty:["桌上有一盞還沒點亮的燈。它不問你昨天有沒有來。","明天接續你實際留下的一件事。沒回報也能重新開始。"]
});
function storyClue(row){
  if(row?.actions?.work?.artifact==="delivered")return "work";
  if(row?.actions?.ipas?.check==="retry")return "retry";
  if(row?.actions?.ipas?.check==="solved")return "solved";
  if(row?.rest)return "rest";
  if(row?.actions?.read)return "read";
  if(row?.actions?.move)return "move";
  if(row&&Object.keys(row.actions).length)return "spark";
  return "empty";
}
function memory(s,d=E.today()){
  const rows=s.spark?.days;
  return {link:FABLE[storyClue(rows?.[E.add(d,-1)])][0],teaser:FABLE[storyClue(rows?.[d])][1]};
}
function chapter(s,d=E.today()){
  const elapsed = Math.max(0,E.diff(d,s.spark?.start ?? d));
  const phase = elapsed === 0 ? 0 : elapsed <= 2 ? 1 : elapsed <= 4 ? 2 : 3;
  return {phase:PHASES[phase],index:phase,day:Math.min(elapsed+1,7),
    closed:elapsed >= 7,route:ROUTES[s.spark?.route ?? "output"]};
}
function plain(x,keys){
  return x !== null && typeof x === "object" && !Array.isArray(x) &&
    (Object.getPrototypeOf(x) === Object.prototype || Object.getPrototypeOf(x) === null) &&
    Object.keys(x).every(k=>keys.includes(k));
}
function validate(x){
  const fail = () => {throw Error("星火存檔格式不符。");};
  if (!plain(x,["v","start","route","days","openingSettled"]) || x.v !== 1 || !E.validDate(x.start) ||
      (Object.hasOwn(x,"openingSettled") && x.openingSettled !== true) ||
      !own(ROUTES,x.route) || !plain(x.days,Object.keys(x.days ?? {}))) fail();
  for (const [d,row] of Object.entries(x.days)) {
    if (!E.validDate(d) || !plain(row,["type","rest","actions"]) ||
        !Number.isInteger(row.type) || row.type < 0 || row.type > 3 ||
        (Object.hasOwn(row,"rest") && row.rest !== true) ||
        !plain(row.actions,Object.keys(LINES))) fail();
    for (const [line,rec] of Object.entries(row.actions)) {
      if ((["read","ipas"].includes(line) && line !== knowledge(d)) || !validAction(line,rec)) fail();
    }
  }
}
const api = {LINES,WORK,CHECK,FEEL,ROUTES,dayType,recent,cards,start,frozen,setType,setRest,setRoute,
  complete,evidence,undo,week,chapter,memory,validate};
if (typeof module === "object") module.exports = api;
else g.Spark = api;
})(globalThis);
