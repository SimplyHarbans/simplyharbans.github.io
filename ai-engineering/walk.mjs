import {lessons,latency} from '../field-guide/paths.mjs';
import {choices,defaults,simulate} from './decision.mjs?v=4';
const get=id=>document.getElementById(id);
const form=get('inputs');
const params=new URLSearchParams(location.search);
const fields=Object.keys(choices);
const fill=config=>fields.forEach(k=>form.elements[k].value=config[k]);
fill(Object.fromEntries(fields.map(k=>[k,choices[k].includes(params.get(k))?params.get(k):defaults[k]])));

let report;
function node(tag,text){
  const el=document.createElement(tag);
  el.textContent=text;
  return el;
}
function show(units){return units===null?'Unknown':units.join(' + ')||'None'}
function update(changeUrl=true){
  report=simulate(Object.fromEntries(new FormData(form)));
  get('sequence').replaceChildren(...['A','B'].map(id=>{
    const row=document.createElement('div');
    row.append(node('b',id));
    for(const [,v,type] of report.stream.filter(([key])=>key===id)){
      const chip=node('span',v+' · '+type);
      chip.dataset.event=type;
      row.append(chip);
    }
    return row;
  }));
  get('forecast').textContent=report.units===null?'Unknown':report.units.length+(report.units.length===1?' unit':' units');
  get('passes').textContent=report.suite.filter(t=>t.pass).length+' / '+report.suite.length;
  get('verdict').textContent=report.decision;
  const blocker=report.checks.find(c=>c.status==='Hold');
  get('verdict').dataset.ready=String(!blocker);
  get('remedy').textContent=blocker?'First blocker · '+blocker.stage:report.next;
  get('checks').replaceChildren(...report.checks.map(({stage,status,detail})=>{
    const li=document.createElement('li'), disclosure=document.createElement('details'), summary=node('summary',stage);
    const state=node('b',status);
    state.dataset.check=status;
    summary.append(state);
    const [id,topic,slug,title]=stage==='Canary'&&report.config.release==='slow'?latency:lessons[stage];
    const note=node('p',detail+' '), link=node('a',topic+' ↗');
    link.href='../field-guide/#'+id;
    const article=node('a',title+' ↗');
    article.href='../blog/'+slug+'/';
    note.append(link,' · ',article);
    disclosure.append(summary,note);
    disclosure.open=status==='Hold';
    li.append(disclosure); return li;
  }));
  get('examples').replaceChildren(...report.suite.map(t=>node('li',t.name+' · '+show(t.actual)+' (expected '+show(t.want)+')')));
  const url=new URL(location.href);
  url.search=new URLSearchParams(report.config);
  url.hash='walkthrough';
  get('permalink').href=url.href;
  if(changeUrl){
    // Copying the address after editing must reproduce the visible verdict.
    const current = new URL(location.href);
    for (const [key,value] of Object.entries(report.config)) current.searchParams.set(key,value);
    current.hash = 'walkthrough';
    history.replaceState(history.state,'',current);
  }
  get('fix').disabled=report.config.logic==='version';
}
form.addEventListener('change',()=>update());
get('fix').addEventListener('click',()=>{form.elements.logic.value='version';update()});
get('reset').addEventListener('click',()=>{fill(defaults);update()});
get('export').addEventListener('click',()=>{
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'}));
  link.download='forecast-trace.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
});
update(false);
