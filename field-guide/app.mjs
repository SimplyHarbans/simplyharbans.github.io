import {walkthroughs} from './walkthroughs.mjs';
import {topics} from './topics.mjs';
const $=id=>document.getElementById(id);
const areas=[...new Set(topics.map(r=>r.area))];
areas.forEach(a=>$('area').add(new Option(a,a)));
let practice=false;
const example={
 'port-call/':['BE12','BE13','BE14','AG14','AG15','AG17','SD17','SE13','EV17'],
 'lab/#cache':['SD03','SD13','SD19','SD20','RG02','SE08','EV19'],
 'lab/#retrieval':['RG07','RG16','SE02','SE06','EV20','EV06'],
 'lab/#release':['DP14','DP15','EV12','EV13','EV01','EV11','AG16','SE18'],
 'lab/#judge':['EV03','EV04','EV05','EV02']
};
const related={BE:'work/wideroe-norwegian/',AG:'ai-engineering/#architecture',LM:'ai-engineering/#evaluation',RG:'lab/#retrieval',SD:'lab/#cache',DP:'work/wideroe-norwegian/',SE:'ai-engineering/#architecture',EV:'ai-engineering/#evaluation'};
function entry(r){
 const d=document.createElement('details');d.id=r.id;
 const title=document.createElement('summary'),number=document.createElement('span');number.textContent=r.id;
 title.append(number,r.topic);d.append(title);
 const info=document.createElement('div');
 const prompt=document.createElement('p');prompt.textContent=r.question;
 const answer=document.createElement('p');answer.textContent=r.meaning+(walkthroughs[r.id]?' '+walkthroughs[r.id]:'');answer.hidden=practice;
 const reveal=document.createElement('button');reveal.textContent='Reveal concept';reveal.hidden=!practice;
 reveal.onclick=()=>{answer.hidden=false;reveal.hidden=true;answer.tabIndex=-1;answer.focus()};
 const label=document.createElement('strong');label.textContent=r.area;
 const link=document.createElement('a'),ex=Object.keys(example).find(k=>example[k].includes(r.id));
 link.href='../'+(ex||related[r.id.slice(0,2)]);
 link.textContent=ex?'Try the related exercise ↗':'Related case ↗';
 const direct=document.createElement('a');direct.href='#'+r.id;direct.textContent='Link to '+r.id;
 info.append(label,prompt,reveal,answer,link,direct);
 const scenarios={SE14:'source=conflict',SE12:'tool=self',BE12:'events=duplicate',EV02:'logic=arrival',EV12:'events=ordered&logic=arrival',SE13:'release=approval',SD18:'release=runtime',DP14:'release=drift',DP17:'release=slow'};
 if(scenarios[r.id]){
   const replay=document.createElement('a');
   replay.href='../ai-engineering/?'+scenarios[r.id]+(scenarios[r.id].includes('logic=')?'':'&logic=version')+'#walkthrough';
   replay.textContent='See this decision in a forecast ↗';
   info.append(replay);
 }
 d.append(info);
 return d;
}
function draw(){
 const q=$('query').value.trim().toLowerCase();
 const rows=topics.filter(r=>(!$('area').value||$('area').value===r.area)&&Object.values(r).join(' ').toLowerCase().includes(q));
 $('topics').replaceChildren(...rows.map(entry));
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
$('query').oninput=$('area').onchange=draw;
$('clear').onclick=()=>{history.replaceState(null,'',location.pathname);reset()};
$('practice').onclick=()=>{practice=!practice;$('practice').setAttribute('aria-pressed',String(practice));draw()};
$('random').onclick=()=>{
 const nodes=$('topics').children;
 if(!nodes.length)return;
 show(nodes[Math.floor(Math.random()*nodes.length)]);
};
draw();window.addEventListener('hashchange',route);route();
