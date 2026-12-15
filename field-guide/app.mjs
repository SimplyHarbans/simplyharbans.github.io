import {examples,readings,replayPath} from './paths.mjs?v=2';
import {walkthroughs} from './walkthroughs.mjs?v=2';
import {topics} from './topics.mjs';
const $=id=>document.getElementById(id);
const areas=[...new Set(topics.map(r=>r.area))];
areas.forEach(a=>$('area').add(new Option(a,a)));
let practice=false;
const pathSteps=[...document.querySelectorAll('.route a[href^="#"]')];
const related={
 BE:['timbre/#architecture','Studio architecture'],
 AG:['ai-engineering/#architecture','Agent responsibilities'],
 LM:['ai-engineering/#evaluation','Compare two models'],
 RG:['lab/#retrieval','Test retrieval'],
 SD:['studio-ai/#traces','Explore inference traces'],
 DP:['studio-ai/#launch','Run a private model'],
 SE:['ai-engineering/#architecture','Tool permissions'],
 EV:['ai-engineering/#evaluation','Compare two models']
};
function anchor(href,text){
 const link=document.createElement('a');
 link.href=href;
 link.textContent=text;
 return link;
}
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
 info.append(label,prompt,reveal,answer);
 const links=document.createElement('div');
 links.className='topic-links';
 const reading=readings[r.id],replay=replayPath(r.id);
 const example=examples[r.id]||(!reading&&!replay&&related[r.id.slice(0,2)]);
 if(example)links.append(anchor('../'+example[0],example[1]+' ↗'));
 if(reading)links.append(anchor('../blog/'+reading[0]+'/',reading[1]+' ↗'));
 if(replay)links.append(anchor(replay,'Replay the forecast ↗'));
 links.append(anchor('#'+r.id,'Link to '+r.id),anchor('#query','Back to search ↑'));
 const step=pathSteps.findIndex(link=>link.hash==='#'+r.id);
 if(step!==-1){
   const next=pathSteps[step+1];
   links.append(next?anchor(next.hash,next.textContent+' →'):anchor('../lab/#release','Review the trial release ↗'));
 }
 info.append(links);
 d.append(info);
 return d;
}
function draw(){
 const q=$('query').value.trim().toLowerCase();
 const rows=topics.filter(r=>(!$('area').value||$('area').value===r.area)&&[...Object.values(r),walkthroughs[r.id]].join(' ').toLowerCase().includes(q));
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
$('main').addEventListener('click',event=>{
 const link=event.target.closest('a');
 if(!link||link.href!==location.href||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
 if(topics.some(topic=>link.hash==='#'+topic.id)){event.preventDefault();route()}
});
$('query').oninput=$('area').onchange=draw;
$('clear').onclick=()=>{history.replaceState(history.state,'',location.pathname+location.search);reset()};
$('practice').onclick=()=>{practice=!practice;$('practice').setAttribute('aria-pressed',String(practice));draw()};
$('random').onclick=()=>{
 const nodes=$('topics').children;
 if(!nodes.length)return;
 const item=nodes[Math.floor(Math.random()*nodes.length)];
 if(practice){
   item.querySelector('button').hidden=false;
   item.querySelector('.answer').hidden=true;
 }
 history.replaceState(history.state,'','#'+item.id);
 show(item);
};
draw();window.addEventListener('hashchange',route);route();
