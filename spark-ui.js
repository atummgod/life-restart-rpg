"use strict";
const sparkTasks = {
  work:{
    cue:"收工前",
    full:"交付一個可用小件",
    detail:"挑一件今天能交出的草稿、樣張或檢核表，放到約定的交付位置。",
    min:"寫下小件名稱和下一步。"
  },
  move:{
    cue:"午餐後",
    full:"走路或輕柔活動 10 分鐘",
    detail:"選舒服的速度，室內也可以。",
    min:"走動或做舒服的伸展兩分鐘。"
  },
  read:{
    cue:"睡前",
    full:"讀手邊的書 10 分鐘",
    detail:"用自己的話留住一個想法，寫下來可選。",
    min:"讀兩分鐘，停在想接著看的地方。"
  },
  ipas:{
    cue:"睡前",
    full:"用現有 iPAS 課表練一道新題",
    detail:"依課表選一個已學考點。回看錯題、說出錯因，再用同考點的新題自查。",
    min:"回看一道課表內的錯題，指出一個錯因。"
  }
};
const sparkVoices = [
  ["我把這頁折了個角。","今天就留一點星火，睏了可以先睡。","你回來啦，折角還在。"],
  ["路線展開。先看桌上哪一步能落地。","縮成兩分鐘，或收隊休息。我把圖收好。","重新就位。新一頁從眼前這一步開始。"],
  ["嗶，我找到路標了。罐頭晚點再找。","剩兩格電很好用：選兩分鐘，或直接充電。","嗶，重新連線。昨天的催帳程式沒裝。"],
  ["燈放在這裡，走近些就看得見。","火留一點就夠。要歇，便把燈放下。","燈還在原處。待你坐定，再走。"]
];
function sparkButton(action,label,value="",cls=""){
  return '<button type="button" class="'+cls+'" data-focus="'+esc(action+"-"+value)+
    '" data-action="'+action+'" data-value="'+esc(value)+'">'+esc(label)+'</button>';
}
function sparkSelect(name,label,choices,value){
  return '<label>'+label+'<select name="'+name+'">'+opt("","先留空",value)+
    Object.entries(choices).map(([k,v])=>opt(k,v,value)).join("")+'</select></label>';
}
function sparkEvidence(line,rec){
  const fields = [];
  if (line === "work") {
    const choices = rec.mode === "full" ? Spark.WORK : {draft:Spark.WORK.draft,checklist:Spark.WORK.checklist};
    fields.push(sparkSelect("artifact","產物類型（非敏感摘要）",choices,rec.artifact));
  } else {
    fields.push('<label>實際留下的內容（可空白）<input name="note" maxlength="100" value="'+esc(rec.note)+'"></label>');
  }
  if (line === "move"){
    fields.push(sparkSelect("feel","體感自評",Spark.FEEL,rec.feel));
    fields.push('<label>實際活動分鐘（選填）<input name="minutes" type="number" min="1" max="300" inputmode="numeric" value="'+esc(rec.minutes)+'"></label>');
  }
  if (line === "ipas" && rec.mode === "full")
    fields.push(sparkSelect("check","新題結果（自評）",Spark.CHECK,rec.check));
  const names={artifact:"產物類型",note:"留言",check:"新題自評",feel:"體感",minutes:"活動分鐘"};
  const clear=Object.keys(names).filter(k=>Object.hasOwn(rec,k)).map(k=>
    '<label class="spark-clear"><input type="checkbox" name="clear_'+k+'" value="yes"> 清除'+names[k]+'</label>').join("");
  if(clear)fields.push('<fieldset class="spark-clear-fields"><legend>只在要移除選填內容時勾選</legend>'+clear+'</fieldset>');
  const summary = Object.keys(rec).length > 1 ? "編輯成果證據／修正" : "留下證據／修正（選填）";
  return '<details data-keep-open="evidence-'+line+'"><summary>'+summary+'</summary>'+
    '<form class="stack" data-spark-evidence="'+line+'">'+fields.join("")+
    '<div class="row"><button type="submit" data-focus="save-'+line+'">儲存證據</button>'+
    sparkButton("sparkUndo","取消此筆回報",line)+'</div></form></details>';
}
function sparkTask(line,rec,recovery){
  const x = sparkTasks[line], title = rec?.mode === "min" || (recovery && !rec) ? x.min : x.full;
  let content;
  if (rec) {
    content = '<p class="mint small" tabindex="-1" data-focus="sparkDone-'+line+'">已回報'+
      (rec.mode === "min" ? "最低版" : "基本版")+'　・　1 筆進展</p>'+sparkEvidence(line,rec);
  } else {
    const main = recovery ? sparkButton("sparkDone","完成兩分鐘",line+":min","primary") :
      sparkButton("sparkDone","完成基本版",line+":full","primary");
    content = (recovery ? "" : '<p class="small">'+esc(x.detail)+'</p>')+'<div class="spark-actions">'+main+
      (recovery ? "" : sparkButton("sparkDone","完成兩分鐘",line+":min"))+'</div>'+
      (recovery ? "" : '<p class="small spark-min">'+esc(x.min)+'</p>');
  }
  return '<article class="spark-task"><p class="spark-cue">'+x.cue+' · '+Spark.LINES[line]+'</p><h3>'+
    esc(title)+'</h3>'+content+'</article>';
}
function sparkToday(d){
  if (!Spark.recent(d)) return "";
  const now = d === E.today(), row = s.spark?.days[d], type = Spark.dayType(s,d);
  const scene = Spark.chapter(s,d), echo=Spark.memory(s,d), low = type === 3, rest = row?.rest === true;
  const lines = sparkVoices[s.cfg.role], returned = said === "回歸";
  const dialogue = lines[rest||low ? 1 : returned ? 2 : 0];
  const portrait = rest||low ? 3 : returned ? 1 : 0;
  const passage = (returned && (low||rest) ? lines[2]+" " : "")+scene.route.scenes[scene.index];
  const tasks = Spark.cards(s,d);
  const completed = Object.keys(row?.actions ?? {}).length;
  const text = rest ? "現在先休息，已回報的行動仍保留。" : "基本版和兩分鐘各計一筆，同一線一天最多一筆。";
  return '<section class="spark-scene card" aria-labelledby="spark-heading"><div class="spark-scene-head">'+
    '<img src="./spirit-'+s.cfg.role+'-'+portrait+'.svg" alt="">'+
    '<div><p class="spark-cue">星火主線 · '+(scene.closed ? "首章回望" : "首章第 "+scene.day+" 天")+
    '</p><h2 id="spark-heading">'+(now ? "今日星火" : "補登星火")+'</h2><p class="small">'+
    esc(roleName())+'　「'+esc(dialogue)+'」</p></div></div>'+
    '<p class="spark-passage">'+esc(passage)+'</p>'+(now?'<p class="small spark-memory">'+esc(echo.link)+'</p>':'')+
    '<details data-keep-open="spark-route"><summary>'+esc(scene.route.title)+' · '+scene.phase+'</summary>'+
    '<label>試走主線<select id="sparkRoute" data-focus="sparkRoute">'+
    Object.entries(Spark.ROUTES).map(([k,v])=>opt(k,v.title,s.spark?.route??"output")).join("")+'</select></label>'+
    '<p class="small space">'+esc(scene.route.trial)+'</p><p class="small">章末可以回看選填的成果證據。'+
    '接著試一次更合適的交付方式或生活時點，隨時可走。</p></details></section>'+
    '<section class="spark-plan" aria-label="星火行動"><div class="spark-plan-head"><label for="sparkType">'+
    '日型態<select id="sparkType" data-focus="sparkType">'+E.TYPES.map((x,i)=>opt(i,x,type)).join("")+'</select></label>'+
    sparkButton("sparkRest",rest ? "恢復行動" : "今天先休息","","spark-rest")+'</div>'+
    (!now ? '<p class="small">'+esc(d)+'　'+sparkButton("now","返回今天")+'</p>' : "")+
    '<p class="small spark-status">'+esc(text)+(completed ? " 已留 "+completed+" 筆。" : "")+'</p>'+
    tasks.filter(line=>!rest || row?.actions[line]).map(line=>sparkTask(line,row?.actions[line],low)).join("")+
    (row?.actions.work && !tasks.includes("work") ?
      '<details data-keep-open="spark-work"><summary>查看這天先前的工作回報</summary>'+
      sparkTask("work",row.actions.work,false)+'</details>' : "")+
    (now?'<p class="small spark-teaser"><strong>下一幕</strong>　'+esc(echo.teaser)+'</p>':'')+'</section>';
}
function sparkResult(line,entry){
  const evidence = [Spark.WORK[entry.artifact],entry.note,entry.minutes?entry.minutes+" 分鐘（自記）":""].filter(Boolean).map(esc).join("・");
  const self = [Spark.CHECK[entry.check],Spark.FEEL[entry.feel]].filter(Boolean).map(esc).join("・");
  return '<li><strong>'+Spark.LINES[line]+'</strong>　'+(entry.mode === "min" ? "最低版" : "基本版")+
    (evidence ? '<span>成果證據（自述）｜'+evidence+'</span>' : "")+
    (self ? '<span>自評｜'+self+'</span>' : "")+'</li>';
}
function sparkHistory(){
  const rows = Spark.week(s);
  const entries = rows.flatMap(x=>x.actions);
  const minutes=entries.filter(([line,v])=>line==="move"&&v.minutes).map(([,v])=>Number(v.minutes)).reduce((a,b)=>a+b,0);
  return '<section class="card spark-history"><h2>七天星火</h2><div class="spark-counts">'+
    Object.entries(Spark.LINES).map(([k,v])=>'<div>'+v+'<b>'+entries.filter(([line])=>line===k).length+
    '</b></div>').join("")+'</div><p class="small space">筆數按本人回報的行動計。成果證據與體感、新題自評各自列示，'+
    '可用於回顧。健康改善、技能程度與考試通過須另有證明。</p>'+(minutes>0?'<p class="small">已自記活動 '+minutes+' 分鐘，未填不估算。</p>':'')+
    rows.map(({date,rest,actions})=>'<details data-keep-open="spark-day-'+date+'"><summary>'+
      date.slice(5)+'　'+(actions.length ? actions.map(([line])=>Spark.LINES[line]).join('・') : rest ? "休息" : "無行動回報")+
      (rest&&actions.length ? " · 已留休息" : "")+'</summary>'+
      (actions.length ? '<ul>'+actions.map(([line,rec])=>sparkResult(line,rec)).join("")+'</ul>' : "")+
      sparkButton("sparkDate",actions.length ? "查看／修正這天" : "回報這天",date)+'</details>').join("")+'</section>';
}
