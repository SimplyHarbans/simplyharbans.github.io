import {lessons,latency,replayPath} from './paths.mjs';
import {walkthroughs} from './walkthroughs.mjs?v=2';
import {topics} from './topics.mjs';
const $=id=>document.getElementById(id);
const areas=[...new Set(topics.map(r=>r.area))];
areas.forEach(a=>$('area').add(new Option(a,a)));
let practice=false;
const example={
 'port-call/#planner':['BE01','BE06','BE12','BE13','BE14','AG14','AG15','AG17','SD17','SE13','EV17'],
 'lab/?limit=100#cache':['SD03','RG02'],
 'lab/#cache':['SD13','SD19','SD20','SE08','EV19'],
 'lab/#retrieval':['RG07','RG16','SE02','SE06','EV20','EV06'],
 'lab/#release':['DP14','DP15','EV12','EV13','EV01','EV11','AG16','SE18'],
 'lab/#judge':['EV03','EV04','EV05','EV02']
};
const readings={
 ...Object.fromEntries([...Object.values(lessons),latency].map(([id,,slug,title])=>[id,[slug,title]])),
 EV15:['review-time','How does review affect the queue?'],
 AG07:['first-note','What survives a new recording?'],
 AG12:['model-change','What survives a model change?'],
 AG17:['invisible-booking','Should I book again?'],
 SE02:['retrieval','Which policy applies?'],
 SD02:['ready-but-unavailable','Why did all 16 requests time out?']
};
const related={BE:'work/wideroe-norwegian/',AG:'ai-engineering/#architecture',LM:'ai-engineering/#evaluation',RG:'lab/#retrieval',SD:'lab/#cache',DP:'work/wideroe-norwegian/',SE:'ai-engineering/#architecture',EV:'ai-engineering/#evaluation'};
function entry(r){
 const d=document.createElement('details');d.id=r.id;
 const title=document.createElement('summary'),number=document.createElement('span');number.textContent=r.id;
 title.append(number,r.topic);d.append(title);
 const info=document.createElement('div');
 const prompt=document.createElement('p');prompt.textContent=r.question;
 const answer=document.createElement('p');answer.className='answer';answer.textContent=r.meaning+(walkthroughs[r.id]?' '+walkthroughs[r.id]:'');answer.hidden=practice;
 const reveal=document.createElement('button');reveal.textContent='Reveal concept';reveal.hidden=!practice;
 reveal.onclick=()=>{answer.hidden=false;reveal.hidden=true;answer.tabIndex=-1;answer.focus()};
 const label=document.createElement('strong');label.textContent=r.area;
 const reading=readings[r.id];
 const link=document.createElement('a'),ex=Object.keys(example).find(k=>example[k].includes(r.id));
 link.href='../'+(ex||related[r.id.slice(0,2)]);
 link.textContent=ex?'Try the related exercise ↗':'Related case ↗';
 const direct=document.createElement('a');direct.href='#'+r.id;direct.textContent='Link to '+r.id;
 info.append(label,prompt,reveal,answer);
 if(ex||!reading)info.append(link);
 if(reading){
   const article=document.createElement('a');
   article.href='../blog/'+reading[0]+'/';
   article.textContent=reading[1]+' ↗';
   info.append(article);
 }
 const path=replayPath(r.id);
 if(path){
   const replay=document.createElement('a');
   replay.href=path;
   replay.textContent='Replay the forecast ↗';
   info.append(replay);
 }
 info.append(direct);
 d.append(info);
 return d;
}
function draw(){
 const q=$('query').value.trim().toLowerCase();
 const rows=topics.filter(r=>(!$('area').value||$('area').value===r.area)&&Object.values(r).join(' ').toLowerCase().includes(q));
 // Keep each open question in place when switching practice mode or narrowing results.
 const open=new Set([...$('topics').querySelectorAll('details[open]')].map(d=>d.id));
 $('topics').replaceChildren(...rows.map(r=>{
   const topic=entry(r);topic.open=open.has(r.id);return topic;
 }));
 $('count').textContent=rows.length?rows.length+' of 160 concepts · '+(practice?'Answers hidden':'Open a topic to explore it'):'No matches. Clear filters or try a shorter term.';
 $('random').disabled=!rows.length;
}
function reset(){$('query').value='';$('area').value='';draw()}
function show(item){
 item.open=true;item.querySelector('summary').focus({preventScroll:true});item.scrollIntoView({block:'start'});
}
function route(){
 const id=location.hash.slice(1);
 if(!topics.some(r=>r.id===id))return;
 if(!$(id))reset();
 show($(id));
}
// A repeated link to the current hash produces no hashchange event.
document.querySelector('.route').addEventListener('click',event=>{
 const link=event.target.closest('a');
 if(link&&link.hash&&link.href===location.href&&!event.metaKey&&!event.ctrlKey&&!event.shiftKey&&!event.altKey){event.preventDefault();route()}
});
$('query').oninput=$('area').onchange=draw;
$('clear').onclick=()=>{history.replaceState(null,'',location.pathname);reset()};
$('practice').onclick=()=>{practice=!practice;$('practice').setAttribute('aria-pressed',String(practice));draw()};
$('random').onclick=()=>{
 const nodes=$('topics').children;
 if(!nodes.length)return;
 const item=nodes[Math.floor(Math.random()*nodes.length)];
 if(practice){
   item.querySelector('button').hidden=false;
   item.querySelector('.answer').hidden=true;
 }
 history.replaceState(null,'','#'+item.id);
 show(item);
};
draw();window.addEventListener('hashchange',route);route();
