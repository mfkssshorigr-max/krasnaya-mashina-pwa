"use strict";
const data = JSON.parse(document.getElementById("snapshot").textContent);
const byId = id => document.getElementById(id);
let active = 0;
let newestFirst = false;
const choices = ["team","year","competition","source"];
const caption = {matches:"Матчи",sides:"Участия",wins:"Победы",draws:"Ничьи",losses:"Поражения",gf:"Забито",ga:"Пропущено",win_rate:"% побед"};
const tone = {wins:"#012b88", draws:"#a0aec0", losses:"#eb3333"};
const add = (node, tag, content, cls) => {
  const e = document.createElement(tag); if (content !== undefined && content !== null) e.textContent = content;
  if (cls) e.className = cls; node.append(e); return e;
};
const text = (value, key) => value == null || value === "" ? "—" : key === "win_rate" ? (value*100).toLocaleString("ru-RU",{maximumFractionDigits:1})+" %" : value;
const ordered = values => [...new Set(values)].filter(v=>v!==null&&v!=="").sort((a,b)=>String(a).localeCompare(String(b),"ru"));
const tabs = data.tabs;
tabs.forEach((title,i)=>{
  const b=add(byId("nav"),"button",title); b.type="button"; b.id="tab-"+i;
  b.setAttribute("role","tab"); b.setAttribute("aria-controls","view");
  b.addEventListener("click",()=>{active=i;render();});
  b.addEventListener("keydown",ev=>{
    const increments={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1};
    if (!(ev.key in increments) && !["Home","End"].includes(ev.key)) return;
    ev.preventDefault(); active=ev.key==="Home"?0:ev.key==="End"?tabs.length-1:(i+increments[ev.key]+tabs.length)%tabs.length;
    render(); byId("tab-"+active).focus();
  });
});
const all = [["","Все"]];
const calendarRows = [...data.matches,...data.scheduled];
for (const [i, opt] of [["КМЮ","КМА"],ordered([...calendarRows.map(m=>m.year),...Object.values(data.team_years).flat()]),ordered(calendarRows.map(m=>m.competition)),ordered(calendarRows.map(m=>m.source))].entries()) {
  for (const [value,name] of all.concat(opt.map(v=>[v,v]))) {
    const o=add(byId(choices[i]),"option",name); o.value=value;
  }
}
choices.forEach(id=>byId(id).addEventListener("change",render));
byId("query").addEventListener("input",render);
for (const id of ["date-from","date-to"]) byId(id).addEventListener("change",render);
byId("reset").addEventListener("click",()=>{[...choices,"query","date-from","date-to"].forEach(id=>byId(id).value="");newestFirst=false;render();});
byId("theme").addEventListener("click",()=>{
  const dark=document.documentElement.dataset.theme!=="dark";document.documentElement.dataset.theme=dark?"dark":"light";
  byId("theme").textContent=dark?"Светлая тема":"Тёмная тема";byId("theme").setAttribute("aria-pressed",String(dark));
});
const localized = value => typeof value === "string" ? value.replace(/\b(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}):\d{2}(?:\.\d+)?\+03:00)?/g,
  (_,year,month,day,time)=>day+"."+month+"."+year+(time?" "+time:"")) : value;
byId("period").textContent=localized(data.start+" — "+data.end)+" · Сезон";
byId("stamp").textContent="Снимок "+data.snapshot_id+" · "+localized(data.as_of)+" МСК";

function aggregate(matches, school=""){
  const out={matches:0,sides:0,wins:0,draws:0,losses:0,gf:0,ga:0,win_rate:null};
  for(const m of matches){
    if(!m.confirmed) continue;
    const sides=m.sides.filter(([,code])=>!school||school===code);
    if(sides.length) out.matches++;
    for(const [i] of sides){
      const gf=m.score[i],ga=m.score[1-i];
      out.sides++;out.gf+=gf;out.ga+=ga;out[gf>ga?"wins":gf===ga?"draws":"losses"]++;
    }
  }
  if(out.sides)out.win_rate=out.wins/out.sides;
  return out;
}
function cards(host,m){
  const bar=add(host,"div",undefined,"cards");
  for(const [key,name] of Object.entries(caption)){
    const c=add(bar,"div",undefined,"card"); add(c,"span",name);const metric=add(c,"strong",text(m[key],key));metric.dataset.metric=key;metric.dataset.value=m[key]??"";
  }
}
function panel(host,title){const el=add(host,"section",undefined,"panel");if(title)add(el,"h3",title);return el;}
function httpsLink(value){try{return new URL(value).protocol==="https:";}catch{return false;}}
function grid(host,headers,rows,empty="По этой выборке нет строк"){
  if(!rows.length){add(host,"p",empty,"note");return;}
  const t=add(add(host,"div",undefined,"scroll"),"table");
  const hr=add(add(t,"thead"),"tr");headers.forEach(h=>{add(hr,"th",h).scope="col";});
  const body=add(t,"tbody");
  for(const row of rows){
    const tr=add(body,"tr");row.forEach((v,i)=>{
      const td=add(tr,"td");
      if(v instanceof HTMLElement){td.append(v);}
      else if(typeof v==="string"&&httpsLink(v)){const a=add(td,"a","Открыть");a.href=v;a.rel="noopener noreferrer";a.target="_blank";}
      else if(Object.hasOwn(data.colors,v)&&headers[i].match(/Турнир|Соревнование/)){const badge=add(td,"span",v,"cup");badge.style.backgroundColor=data.colors[v];}
      else {td.textContent=v==null&&penaltyHeaders.includes(headers[i])?"":text(localized(v));if(headers[i]==="Место"&&v>0&&v<=3)td.classList.add("podium");}
    });
  }
}
function tableRecords(host,rows){const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))];grid(host,keys,rows.map(r=>keys.map(k=>r[k])));}
function row(m){
  const score=m.score.every(v=>v!==null&&v!=="")?m.score.join(":"):"";
  return [localized(m.date),m.sides.map(([,c])=>c).join(" / "),m.year,m.competition,m.home,m.away,score,m.mode,m.status,m.periods.join(" / "),m.direct,m.change];
}
function group(matches, name, school){const out=new Map();for(const m of matches){if(!out.has(m[name]))out.set(m[name],[]);out.get(m[name]).push(m);}
  return [...out].sort(([a],[b])=>String(a).localeCompare(String(b),"ru")).map(([key,rows])=>[key,aggregate(rows,school)]);
}
function plot(host,groups,{clustered=false,showEmpty=false}={}){
  const keys=["wins","draws","losses"];const legend=add(host,"div",undefined,"legend");
  for(const k of keys){const l=add(legend,"span",caption[k]);l.style.setProperty("--key",tone[k]);}
  const grid=add(host,"div",undefined,"chart");const note=add(host,"p","Выберите полосу, чтобы увидеть распределение.","chart-note");note.setAttribute("aria-live","polite");
  const max=Math.max(1,...groups.map(([,m])=>m.sides));
  for(const [label,m] of groups){
    if(!m.sides&&!showEmpty)continue;
    const r=add(grid,"div",undefined,"chart-row");add(r,"time",localized(label));
    const btn=add(r,"button");btn.type="button";
    btn.dataset.label=label;
    if(clustered)btn.className="clustered";
    const detail=localized(label)+" · "+keys.map(k=>caption[k]+" "+m[k]).join(" · ");btn.title=detail;btn.setAttribute("aria-label",detail);
    keys.forEach(k=>{const b=add(btn,"span");b.dataset.series=k;b.dataset.value=m[k];
      b.style[clustered?"height":"width"]=m[k]/max*100+"%";b.style.backgroundColor=tone[k];});
    for(const event of ["click","focus","pointerenter"])btn.addEventListener(event,()=>note.textContent=detail);
    add(r,"span",m.sides);
  }
}
function comparisonBars(host,comparison){
  const [junior,atlant]=comparison.map(([,values])=>values);
  const keys=["sides","wins","draws","losses","gf","ga","win_rate"];
  grid(host,["КМЮ","КМЮ · шкала","Показатель","КМА · шкала","КМА"],keys.map(key=>{
    const max=key==="win_rate"?1:Math.max(1,junior[key],atlant[key]);
    const bar=(value,club)=>{
      const meter=document.createElement("meter");
      meter.min=0;meter.max=max;meter.value=value??0;meter.className=club==="КМЮ"?"junior":"first-place";
      meter.setAttribute("aria-label",club+" "+caption[key]+": "+text(value,key));return meter;
    };
    return [text(junior[key],key),bar(junior[key],"КМЮ"),caption[key],bar(atlant[key],"КМА"),text(atlant[key],key)];
  }));
}
function ranking(rows){
  const map=new Map();
  for(const item of rows){const key=JSON.stringify([item.player,item.team,item.year,item.competition]);if(!map.has(key))map.set(key,{...item,goals:0,games:new Set()});const player=map.get(key);player.goals+=item.goals;player.games.add(item.match);}
  const cmp=(a,b)=>a===b?0:a<b?-1:1;
  return [...map.values()].sort((a,b)=>b.goals-a.goals||cmp(a.name,b.name)||cmp(a.player,b.player));
}
function download(rows){
  const csvValue=x=>{let s=String(x??"");if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
  const payload="\ufeff"+rows.map(r=>r.map(csvValue).join(";")).join("\r\n");
  const url=URL.createObjectURL(new Blob([payload],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="krasnaya-mashina.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
const matchHeaders=["Дата","Команда школы","Год рождения","Соревнование","Хозяева","Гости","Счёт","Тип результата","Проверка","Периоды","Протокол","Изменение"];
const penaltyHeaders=["Удаления хозяев","Удаления гостей","Штраф хозяев, мин","Штраф гостей, мин"];
const ledgerHeaders=["Дата","Команда школы","Год","Соревнование","Хозяева","Гости","Счёт","Итог школы",
  "Тип результата","Проверка","1 период","2 период","3 период",...penaltyHeaders,"Протокол","ID","Последняя проверка","Изменение"];
function ledgerRow(m){
  const [side]=m.sides[0]??[];
  const difference=m.score[side]-m.score[1-side];
  const result=!m.confirmed||side===undefined?"":m.sides.length===2?"Дерби":difference>0?"Победа":difference<0?"Поражение":"Ничья";
  return [...row(m).slice(0,7),result,m.mode,m.status,...m.periods,
    ...(m.penalties??[null,null]),...(m.penalty_minutes??[null,null]),m.direct,m.id,m.reviewed,m.change];
}
function rating(host,players){
  if(!players.length){add(host,"p","Нет подтверждённых голов для выбранной группы","note");return;}
  const rows=players.slice(0,5).map((player,i)=>{
    const meter=document.createElement("meter");
    meter.min=0;meter.max=players[0].goals;meter.value=player.goals;
    meter.setAttribute("aria-label",player.name+": "+player.goals);
    if(i===0)meter.className="first-place";
    return [i+1,player.name,player.goals,meter];
  });
  grid(host,["Место","Спортсмен","Голы","Результативность"],rows);
}
function winTrend(host,weeks){
  const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
  svg.setAttribute("viewBox","0 0 400 125");svg.setAttribute("role","img");
  svg.setAttribute("aria-label","Доля побед по неделям, шкала 0–100%");
  let path="";
  weeks.forEach(([date,value],i)=>{
    if(value.win_rate===null){path+=" ";return;}
    const x=42+i*344/Math.max(1,weeks.length-1),y=105-value.win_rate*90;
    path+=(path.endsWith(" ")||!path?"M":"L")+x+","+y;
    const point=document.createElementNS(svg.namespaceURI,"circle");
    point.setAttribute("cx",x);point.setAttribute("cy",y);point.setAttribute("r",3);
    point.setAttribute("fill","#012b88");point.dataset.week=date;point.dataset.rate=value.win_rate;
    add(point,"title",localized(date)+": "+text(value.win_rate,"win_rate"));svg.append(point);
  });
  const line=document.createElementNS(svg.namespaceURI,"path");
  line.setAttribute("d",path.trim());line.setAttribute("fill","none");line.setAttribute("stroke","#012b88");
  svg.prepend(line);host.append(svg);
}
const metricRow=m=>Object.keys(caption).map(k=>text(m[k],k));
const leaderHeaders=["Спортсмен","Команда","Год рождения","Соревнование","Голы"];
const leaderRow=p=>[p.name,p.team,p.year,p.competition,p.goals];
const placeHeaders=["Команда","Год рождения","Соревнование","Группа","Место"];
const placeRow=p=>[p.team,p.year,p.competition,p.scope,p.place];
const competitionCodes={"Кубок Москвы":"КМ","Первенство Московской области":"ПМО",
  "Первенство ЦФО":"ЦФО","Первенство и Соревнование Москвы":"ПМ"};
function standingsTrend(host, observations){
  const series=new Map();
  for(const p of observations.filter(p=>p.place>0&&p.series_id&&p.stage&&p.format)){
    const key=[p.team,p.year,p.competition,p.scope,p.format,p.stage,p.series_id].join(" · ");
    const entries=series.get(key)||new Map();
    if(entries.has(p.date)&&entries.get(p.date)!==p.place)entries.set(p.date,null);
    else entries.set(p.date,p.place);
    series.set(key,entries);
  }
  const comparable=[...series].map(([key,v])=>[key,[...v].filter(([,n])=>n!==null).sort()]).filter(([,v])=>v.length>1);
  if(!comparable.length){add(host,"p","Нет сопоставимых подтверждённых наблюдений для графика.","note");return;}
  for(const [key,entries] of comparable){
    const p=panel(host,key.split(" · ").slice(0,6).join(" · "));
    const width=400,max=Math.max(...entries.map(([,v])=>v));
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 400 95");svg.setAttribute("role","img");
    svg.setAttribute("aria-label",entries.map(([d,v])=>localized(d)+": "+v+" место").join(", "));
    const line=document.createElementNS(svg.namespaceURI,"polyline");
    line.setAttribute("points",entries.map(([,v],i)=>(20+i*(width-40)/(entries.length-1))+","+(12+(v-1)*65/Math.max(1,max-1))).join(" "));
    line.setAttribute("fill","none");line.setAttribute("stroke","#EB3333");line.setAttribute("stroke-width","3");
    svg.append(line);p.append(svg);grid(p,["Дата","Место"],entries);
  }
}
function render(){
  const [team,year,competition,source]=choices.map(id=>byId(id).value);
  const from = byId("date-from").value;
  const to = byId("date-to").value;
  const reversed = from && to && from > to;
  byId("date-error").hidden = !reversed;
  byId("date-error").textContent = reversed ? "Дата начала позже даты окончания" : "";
  const dateSelected = row => (!from && !to) ||
    (!reversed && !!row.date && (!from || row.date >= from) && (!to || row.date <= to));
  const q=byId("query").value.trim().toLocaleLowerCase("ru");
  const selected=m=>dateSelected(m)&&(!source||m.source===source)&&(!team||m.sides.some(([,code])=>code===team))&&(!year||String(m.year)===year)&&(!competition||m.competition===competition)&&(!q||[m.home,m.away,m.id,m.date,localized(m.date),m.source,m.status,m.competition].join(" ").toLocaleLowerCase("ru").includes(q));
  const context=r=>dateSelected(r)&&(!source||r.source===source)&&(!team||r.team===team)&&(!year||String(r.year)===year)&&(!competition||(competitionCodes[r.competition]||r.competition)===competition);
  const matches=data.matches.filter(selected);
  const m=aggregate(matches,team), ids=new Set(matches.map(x=>x.id)), host=byId("view"), paper=byId("paper");
  const leaders=ranking(data.players.filter(x=>ids.has(x.match)&&(!team||x.team===team)));
  const places=data.standings.filter(r=>context(r)&&r.place>0).sort((a,b)=>a.place-b.place||
    (a.team>b.team?1:a.team<b.team?-1:0)||(a.year||0)-(b.year||0)||(a.competition>b.competition?1:a.competition<b.competition?-1:0));
  const coverage="Подтверждено "+m.matches+" из "+matches.length+" матчей выбранного реестра";
  const activeWeeks=new Map(group(matches.filter(x=>x.confirmed),"week",team));
  const weekly=[...new Set(data.matches.filter(x=>x.confirmed&&dateSelected(x)).map(x=>x.week))].sort()
    .map(week=>[week,activeWeeks.get(week)??aggregate([])]);
  host.replaceChildren();paper.replaceChildren();host.setAttribute("aria-labelledby","tab-"+active);
  tabs.forEach((_,i)=>{const current=i===active;const tab=byId("tab-"+i);tab.setAttribute("aria-selected",String(current));tab.tabIndex=current?0:-1;});
  add(host,"h2",tabs[active]);if(!matches.length)add(host,"p","По выбранным условиям матчей в снимке нет.","note");
  add(paper,"h1",localized("Красная машина · "+data.start+" — "+data.end));
  add(paper,"p",localized(data.snapshot_id+" · "+data.as_of)+" МСК","note");
  add(paper,"p",[team,year,competition].filter(Boolean).join(" / ")||"Все команды и соревнования");
  grid(paper,["Показатель","Факт"],Object.keys(caption).map(k=>[caption[k],text(m[k],k)]));
  add(paper,"p",coverage,"note");
  add(paper,"p","Нужна повторная проверка: "+(data.review_keys+data.open_issues)+" задач");
  grid(panel(paper,"Топ-5 снайперов"),leaderHeaders,leaders.slice(0,5).map(leaderRow));
  grid(panel(paper,"Лучшие подтверждённые места"),placeHeaders,places.slice(0,5).map(placeRow));
  if(active===0){
    add(host,"p",coverage,"coverage");
    cards(host,m);plot(panel(host,"Результаты выступлений по неделям"),weekly,{clustered:true,showEmpty:true});
    winTrend(panel(host,"Динамика доли побед"),weekly);
    grid(panel(host,"Недельная динамика и результативность"),
      ["Неделя с","Победы","Ничьи","Поражения","Забито","Пропущено","Доля побед"],
      weekly.map(([w,x])=>[w,x.wins,x.draws,x.losses,x.gf,x.ga,text(x.win_rate,"win_rate")]));
    grid(panel(host,"Лучшие подтверждённые места"),placeHeaders,places.slice(0,5).map(placeRow));
    grid(panel(host,"Топ-5 снайперов"),leaderHeaders,leaders.slice(0,5).map(leaderRow));
  }
  if(active===1){
    const p=panel(host,"Матчи по дате");
    const sort=add(p,"button",newestFirst?"Сначала старые":"Сначала новые","action");
    sort.type="button";sort.setAttribute("aria-label","Порядок дат");sort.setAttribute("aria-pressed",String(newestFirst));
    sort.onclick=()=>{newestFirst=!newestFirst;render();};
    const rows=(newestFirst?[...matches].sort((a,b)=>b.date.localeCompare(a.date)):matches).map(ledgerRow);
    const btn=add(p,"button","Скачать CSV","action");btn.type="button";btn.onclick=()=>download([ledgerHeaders,...rows]);grid(p,ledgerHeaders,rows);
  }
  if(active===2){
    const selectedGroups=data.matches.filter(m=>dateSelected(m)&&(!source||m.source===source)&&(!year||String(m.year)===year)&&(!competition||m.competition===competition)&&(!q||selected(m)));
    const comparison=["КМЮ","КМА"].map(c=>[c,aggregate(selectedGroups,c)]);
    plot(panel(host,"Результаты команд"),comparison);
    grid(panel(host,"Сравнение команд"),["Команда",...Object.values(caption)],comparison.map(([c,x])=>[c,...metricRow(x)]));
    comparisonBars(panel(host,"Сравнение команд по подтверждённым матчам"),comparison);
    const groups=comparison.flatMap(([club,total])=>[[club,"Все",...metricRow(total)],
      ...data.team_years[club].filter(age=>!year||String(age)===year).map(age=>
        [club,age,...metricRow(aggregate(selectedGroups.filter(match=>match.year===age),club))])]);
    grid(panel(host,"Команды по годам рождения"),["Команда","Год",...Object.values(caption)],groups);
    grid(panel(host,"Очные встречи КМЮ — КМА"),["Дата","Год","Соревнование","Хозяева","Гости","Счёт","Протокол"],
      selectedGroups.filter(x=>x.confirmed&&new Set(x.sides.map(([,c])=>c)).size===2)
        .map(x=>[x.date,x.year,x.competition,x.home,x.away,row(x)[6],x.direct]));
  }
  if(active===3){const p=panel(host,"Последние турнирные наблюдения");add(p,"p","Дата проверки относится к позиции. Изменение показано при наличии сопоставимой записи.","note");grid(p,["Команда","Год","Турнир","Группа","Формат","Место","Δ места","Очки","Игры","Дата позиции","Статус","Источник","Ссылка","Этап","Время проверки"],data.standings.filter(context).map(r=>[r.team,r.year,r.competition,r.scope,r.format,r.place,r.movement,r.points,r.games,r.date,r.status,r.source,r.url,r.stage,r.checked]));
    const observations=data.positions.filter(context);
    standingsTrend(panel(host,"Динамика турнирных позиций"),observations);
    grid(panel(host,"Датированные наблюдения"),["Дата","Команда","Год","Турнир","Формат","Группа","Место","Статус","Ссылка","Этап","Время проверки","Δ места"],
      observations.map(r=>[r.date,r.team,r.year,r.competition,r.format,r.scope,r.place,r.status,r.url,r.stage,r.checked,r.movement]));}
  if(active===4){const p=panel(host,"Снайперы по проверенным протоколам");add(p,"p","Рейтинг по голам. Победные буллиты и передачи исключены. Охват протоколов частичный.","note");
    const rows=ranking(data.players.filter(x=>ids.has(x.match)&&(!team||x.team===team)&&(!year||String(x.year)===year)&&(!competition||x.competition===competition)));const g=new Map();
    for(const e of rows){const key=[e.team,e.year,e.competition].join("|");const part=g.get(key)||[];if(part.length<5){part.push(e);g.set(key,part);}}
    grid(p,["Спортсмен","Команда","Год","Турнир","Голы","Матчи с голом","Пример протокола"],[...g.values()].flat().map(x=>[x.name,x.team,x.year,x.competition,x.goals,x.games.size,x.protocol]),"В этой выборке нет проверенных событий для рейтинга");
    const chart=panel(host,"Топ-5 снайперов выбранной группы");
    const picker=add(chart,"select");picker.setAttribute("aria-label","Группа рейтинга");
    for(const key of g.keys()){const option=add(picker,"option",key.split("|").join(" · "));option.value=key;}
    const graph=add(chart,"div");
    const show=()=>{graph.replaceChildren();rating(graph,g.get(picker.value)??[]);};
    picker.addEventListener("change",show);show();
  }
  if(active===5){
    matchCards(panel(host,"Карточки матчей"), [...matches,...data.scheduled.filter(selected)]);
    const headers=["Дата","Время МСК / тур","Турнир","Год","Хозяева","Гости","Статус","Протокол"];
    const calendar=x=>[x.date,x.tour,x.competition,x.year,x.home,x.away,x.status,x.direct];
    grid(panel(host,"Предстоящие матчи по официальному календарю"),headers,data.scheduled.filter(x=>x.direct&&selected(x)).map(calendar));
    grid(panel(host,"Завершённые матчи и записи на проверке"),headers,matches.map(calendar));
  }
  if(active===6){
    const p=panel(host,"Результат по соревнованиям"),groups=group(matches,"competition",team);
    grid(p,["Соревнование",...Object.values(caption)],groups.map(([k,v])=>[k,...metricRow(v)]));
    if(m.sides)add(p,"p",m.wins+" побед из "+m.sides+" участий, баланс шайб "+(m.gf-m.ga)+".");
    const withMost=groups.filter(([,v])=>v.sides).sort((a,b)=>b[1].sides-a[1].sides)[0];
    if(withMost)add(p,"p","Больше всего подтверждённых участий в "+withMost[0]+" ("+withMost[1].sides+").");
    if(m.sides)add(p,"p","Средняя результативность за участие: "+(m.gf/m.sides).toFixed(2).replace(".",",")+" забито и "+(m.ga/m.sides).toFixed(2).replace(".",",")+" пропущено.");
    add(p,"p",coverage,"coverage");
    plot(panel(host,"Участия по соревнованиям"),groups);
  }
  if(active===7){
    const p=panel(host,"Карточки, требующие внимания");const missing=matches.filter(m=>!m.direct).length;const incomplete=matches.filter(m=>!m.complete).length;
    add(p,"p",coverage,"coverage");
    add(p,"p","Историческая проверка: "+matches.filter(m=>m.status==="Историческая проверка").length+" · Без прямого протокола: "+missing+" · Неполные периоды: "+incomplete+" · Отметки очереди: "+data.review_keys+" · Расхождения: "+data.open_issues);
    grid(p,["Дата","Идентификатор записи","Подтверждение","Прямой протокол","Периоды","Источник"],
      matches.filter(m=>!m.confirmed||!m.direct||!m.complete).map(m=>
        [m.date,m.id,m.status,m.direct?"Есть":"Нет",m.complete?"Полные":"Неполные",m.source]));
    const source=panel(host,"Статус официальных источников");add(source,"p","Статус последнего сбора не доказывает полноту календаря.","note");
    grid(source,["Источник","Статус запросов","Журнал HTTP / последнее наблюдение"],data.sources.filter(s=>!source||s.name===source).map(s=>[s.name,s.state,s.probes.map(p=>p.status+": "+p.count+" ("+p.latest_utc+")").join(" · ")]));
    tableRecords(panel(host,"Охват соревнований"),data.coverage);tableRecords(panel(host,"Очередь повторных проверок"),data.reviews);tableRecords(panel(host,"Расхождения"),data.issues);
    tableRecords(panel(host,"Полнота данных об удалениях и штрафных минутах"),data.penalty_coverage??[]);
    tableRecords(panel(host,"Повторная проверка штрафов по протоколам"),(data.penalty_review??[]).filter(r=>ids.has(r["ID матча"])));
    if(data.penalty_conflicts) tableRecords(panel(host,"Открытые расхождения по штрафам"),data.penalty_conflicts.filter(r=>ids.has(r["ID матча"])));
  }
  if(active===9) matchCards(panel(host,"Избранные матчи"),
    [...matches,...data.scheduled.filter(selected)].filter(match=>favorites.has(match.id)));
  if(active===8){const p=panel(host,"Сводка для печати");const btn=add(p,"button","Печать","action");btn.type="button";btn.onclick=()=>window.print();for(const child of paper.children)p.append(child.cloneNode(true));}
}
const favoriteKey = "km-pwa-demo-favorites";
let savedFavorites = [];
try { savedFavorites = JSON.parse(localStorage.getItem(favoriteKey)) ?? []; } catch {}
const favorites = new Set(Array.isArray(savedFavorites) ? savedFavorites : []);
function matchCards(host, matches) {
  if (!matches.length) add(host,"p","В этой выборке нет матчей.","note");
  for (const match of matches) {
    const card = add(host,"details");
    const result = match.confirmed ? match.score.join(":") : match.status;
    add(card,"summary",localized(match.date)+" · "+match.home+" — "+match.away+" · "+result);
    add(card,"p",[match.source,match.competition,match.tour].filter(Boolean).join(" · "));
    add(card,"p","Периоды: "+match.periods.map(value=>value||"—").join(" / "));
    const sideStats = values => (values??[null,null]).map(value=>value??"—").join(" / ");
    add(card,"p","Удаления: "+sideStats(match.penalties)+" · Штрафные минуты: "+sideStats(match.penalty_minutes));
    const button = add(card,"button",favorites.has(match.id)?"Убрать из избранного":"В избранное","action");
    button.type="button";
    button.onclick=()=>{
      if (favorites.has(match.id)) favorites.delete(match.id); else favorites.add(match.id);
      try { localStorage.setItem(favoriteKey,JSON.stringify([...favorites])); } catch {}
      if (active===9) render();
      else button.textContent=favorites.has(match.id)?"Убрать из избранного":"В избранное";
    };
  }
}

render();
