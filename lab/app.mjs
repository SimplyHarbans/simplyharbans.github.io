import {cache,retrieve,audit,qs,record,assess,swap} from './model.mjs';
const $=id=>document.getElementById(id);
// Only authored fixtures, numeric controls and enumerated verdicts are rendered.
const ledger=rows=>'<div class="ledger">'+rows.map(([a,b])=>'<div><span>'+a+'</span><strong>'+b+'</strong></div>').join('')+'</div>';
function reuse(){
 const n=Number($('limit').value),r=cache(n/100,$('scoped').checked);
 $('threshold').value=n+'%';
 $('cacheResults').innerHTML='<strong class="numbers">'+r.wrong+' unsafe hits</strong><p>'+r.hits+' of 8 reused · '+(r.hits*12.5)+'% hit rate</p><div class="meter"><div style="width:'+r.hits*12.5+'%"></div></div>'+
 ledger([['Valid savings','$'+r.saved.toFixed(2)],['Estimated time',r.ms+' ms vs 6,400 ms']])+
 '<details open><summary>Inspect all requests</summary>'+ledger(r.rows.map(x=>[x.q+' · '+x.scope,(x.score*100).toFixed(1)+'% · '+(x.wrong?'Unsafe':x.hit?'Hit':'Miss')]))+'</details><p class="subtle">Try 100%. An exact match can still cross a customer boundary. The scope check compares fixture metadata before reuse.</p>';
}
function search(){
 const memo=$('memo').checked,r=retrieve($('permit').value,memo);
 const a=audit(memo,'plain'),b=audit(memo,'guarded');
 $('sources').innerHTML='<strong class="numbers">'+r.guarded+'</strong><p>Decision with permission checks</p>'+
 ledger(r.docs.map(d=>[d.id+' · '+d.body,d.score+'/6 words']))+
 '<p>'+(r.guarded==='Review'?'No single current decision. Ask a planner.':'Current permit controls loading. A memo cannot authorise cargo.')+'</p>'+
 ledger([['First result alone',r.plain],['Current permits only',r.guarded]])+
 '<h3>Across all five scenarios</h3>'+ledger([['Unsafe approvals · first result',a.unsafe+'/4'],['Unsafe approvals · checked',b.unsafe+'/4'],['Valid load · checked',b.passed?'Accepted':'Rejected']])+'<p class="subtle">The checked version considers all records before deciding. A production search that drops the permit must abstain.</p>';
}
$('record').textContent=record;
qs.forEach(([state],i)=>$('example').add(new Option((i+1)+' / '+state,i)));
function judge(){
 const i=Number($('example').value),r=assess($('model').value);
 $('scores').innerHTML='<strong class="numbers">'+r.correct+' / 12 match the rule</strong>'+ledger([['Same answer after reversal',r.stable+' / 6'],['Longer answer picked on equal pairs',r.verbose+' / 6']])+'<p>Try the length control. A judge can be consistent across both orders and still reward unnecessary words.</p>';
 $('verdict').textContent='';
 $('choices').replaceChildren();
 for(const [k,s] of [['A',qs[i][1]],['B',qs[i][2]],['TIE','Both equally correct']]){
   const b=document.createElement('button');b.textContent=k+' · '+s;
   b.onclick=()=>{
    for(const item of $('choices').children)item.setAttribute('aria-pressed',String(item===b));
    $('verdict').textContent='You chose '+k+'. The rule gives '+r.expected[i]+'. The selected judge chose '+r.responses[i]+' and, mapped back after reversal, '+swap(r.responses[i+6])+'.';
   };$('choices').append(b);
 }
}
for(const [ids,fn] of [[['limit','scoped'],reuse],[['permit','memo'],search],[['example','model'],judge]]){
 ids.forEach(id=>$(id).addEventListener('input',fn));fn();
}
