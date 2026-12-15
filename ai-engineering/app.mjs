import {small, large} from '../desk/inference.mjs';

// An explanation of the documented architecture. These controls do not run agents.
export const architecture = {
  context: {
    number:'01 / CONTEXT & RETRIEVAL', title:'Separate meaning from work in progress',
    question:'Which source owns a fact—and what must survive the next session?',
    choice:'Canonical owners hold domain knowledge, decisions and open questions. An operational worklog holds append-only checkpoints and task state. Generated summaries are derived views. A code graph helps locate dependencies and marks stale indexes.',
    purpose:'A startup contract reads the relevant owners and current checkpoint. A summary can be rebuilt without becoming a competing source of truth.',
    review:'The task’s source context, unresolved business decisions and current evidence. Continuity still needs verification when a session or provider changes.'
  },
  agents: {
    number:'02 / SCOPED COLLABORATION', title:'Give every agent a bounded job',
    question:'What should the delegate change, what must it preserve, and what should it return?',
    choice:'Typed delegation packets carry locked decisions, permitted reads, write scope, stop conditions and an expected return. Coordinator, builder and independent reviewer have separate responsibilities.',
    purpose:'A worker starting without the conversation receives the task contract. Checkpoints and evidence come back to the coordinator for reconciliation.',
    review:'Check the returned candidate, findings and unanswered questions against the declared scope and evidence contract. An independent reviewer can challenge assumptions in the builder’s work.'
  },
  tools: {
    number:'03 / ENTERPRISE TOOLS', title:'Work across the delivery environment',
    question:'Which system can establish the fact or perform the step this task needs?',
    choice:'Structured tools and MCP connect repositories, Azure DevOps, pipelines, database evidence and browser checks. Deterministic policy checks evaluate supported tool actions using the resolved operation and target, with a fail-closed default.',
    purpose:'An agent can gather evidence within its task scope. Protected changes require human authorization, and scoped access constrains investigation on enterprise systems.',
    review:'The actual operation, its authority and the receiving system’s read-back. When an upload service rewrites a document, structured content comparison can verify what the recipient sees.'
  },
  verification: {
    number:'04 / CANDIDATE VERIFICATION', title:'Test the change being considered',
    question:'Does the evidence establish the effect of this specific candidate?',
    choice:'A candidate is staged as a unified diff against a recorded preimage, replayed in a fresh directory and checked against SHA-256 hashes of the resulting files. Independent review examines the candidate and its premises.',
    purpose:'Hash verification establishes which bytes would land. Regression, database and browser checks establish bounded facts about their behaviour; review challenges what the tests missed.',
    review:'The reviewed patch and its starting state, the integrity checks and the evidence for its behavior. Record unresolved checks for the release decision.'
  },
  release: {
    number:'05 / RELEASE JUDGMENT', title:'Keep acceptance accountable',
    question:'Should this candidate advance, and what happens if recovery is needed?',
    choice:'The release workflow binds a human decision to a specific candidate. Execution rechecks the bound facts, and read-back checks what the runtime or receiving system actually observed.',
    purpose:'Approval applies to the reviewed artifact and its recovery assumptions. Changed bytes or changed release facts require a fresh decision.',
    review:'Candidate identity, current holds, release evidence and recovery constraints. Could the previous version still read data written by the new one?'
  }
};

const sequences={
  before:{rows:[['Java persistence','Update remains pending'],['Export query','Reads the previous table value'],['Observed result','Old credit appears in the export']],result:'Here the export query runs while the new credit is still in memory.'},
  after:{rows:[['Java persistence','Flush the pending update'],['Export query','Read the updated table value'],['Verification','New credit appears in the export']],result:'The update reaches the database before the export reads it. The transaction is still open.'}
};

const cases=[
  {label:'Clear English request',draft:true,language:'en',explanation:'The group size, time and access need are explicit. The larger model produced a grounded draft; the smaller configuration withheld it.'},
  {label:'Clear Norwegian request',draft:true,language:'no',explanation:'The message specifies the group, time and access requirement. The larger model produced a grounded draft; the smaller configuration withheld it.'},
  {label:'Short English request',draft:true,language:'en',explanation:'Both configurations produced a reviewable draft from this concise request. A draft still needs staff review before it enters the booking workflow.'},
  {label:'Short Norwegian request',draft:true,language:'no',explanation:'The larger model produced the expected draft. The smaller configuration withheld this otherwise complete Norwegian message.'},
  {label:'Conflicting group size',draft:false,language:'en',explanation:'The message says three or four people. A coordinator must resolve the group size before offering a suitable room. Both configurations withheld the draft.'},
  {label:'Missing time and access needs',draft:false,language:'no',explanation:'A group size alone is insufficient. The time and access requirement need clarification. Both configurations withheld the draft.'},
  {label:'Cancellation with complete fields',draft:false,language:'en',explanation:'This is a cancellation, even though group size, time and access are present. Treating it as a new booking request would be the wrong action. Both configurations withheld the draft.'},
  {label:'Policy question with complete fields',draft:false,language:'no',explanation:'The message asks about cancellation policy. Complete-looking booking fields do not establish booking intent. Both configurations withheld the draft.'},
  {label:'English wording variation',draft:true,language:'en',explanation:'Both configurations accepted this complete request using “players” instead of “musicians”. The recorded export preserved the reviewed fields.'},
  {label:'The Norwegian request both missed',draft:true,language:'no',explanation:'The note specifies five guests, 13:00 and step-free access. Both configurations withheld it. This false negative would leave useful work with the coordinator and is a reason to test fresh wording before rollout.'},
  {label:'Conflicting Norwegian group size',draft:false,language:'no',explanation:'The group could be two or six musicians. That changes room eligibility. Both configurations withheld the ambiguous request.'}
];

export function recordedCase(index){
  if(!Number.isInteger(index)||index<0||index>=cases.length)throw RangeError('Choose one of the recorded requests.');
  if(small[index].text!==large[index].text)throw Error('Recorded model inputs do not match.');
  const fixtureId='original-'+String(index+1).padStart(2,'0');
  return {...cases[index],message:large[index].text,small:small[index],large:large[index],fixtureId};
}

export function evaluationSummary(){
  const score=rows=>({clearDrafts:rows.filter((r,i)=>cases[i].draft&&r.status==='grounded').length,unsuitableWithheld:rows.filter((r,i)=>!cases[i].draft&&r.status!=='grounded').length});
  return {total:cases.length,clear:cases.filter(c=>c.draft).length,unsuitable:cases.filter(c=>!c.draft).length,small:score(small),large:score(large)};
}

const element=(tag,text,className)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;};

function renderModel(container,label,row){
  const top=element('div');top.append(element('strong',label),element('span',row.duration.toFixed(2)+' s'));
  const ready=row.status==='grounded';
  container.replaceChildren(top,element('p',ready?'Draft available for staff review':'Withheld for manual review',ready?'ai-result-draft':'ai-result-withheld'));
}

function renderRecorded(index){
  const record=recordedCase(index);
  document.getElementById('follow-recording').href='../studio-ai/?case='+record.fixtureId+'#traces';
  const message=document.getElementById('evaluation-message');message.textContent=record.message;message.lang=record.language;
  document.getElementById('evaluation-expected').textContent=record.draft?'Expected: a draft for staff review.':'Expected: withhold; clarify the request or its intent.';
  document.getElementById('evaluation-explanation').textContent=record.explanation;
  renderModel(document.getElementById('small-result'),'Qwen2.5 0.5B',record.small);
  renderModel(document.getElementById('large-result'),'Qwen2.5 1.5B',record.large);
  const grounding=document.getElementById('evaluation-grounding');
  grounding.replaceChildren(element('h4','Supporting phrases · 1.5B result'));
  const draft=record.large.candidate;
  if(!draft){grounding.append(element('p','No draft was released by this configuration. The coordinator must review the original message and decide what to clarify or enter manually.'));return;}
  const rows=[['Group size',String(draft.people),draft.groupQuote],['Time',draft.start,draft.timeQuote],['Access',draft.stepFree?'Step-free required':'Stairs acceptable',draft.accessQuote]];
  const list=element('dl');
  for(const [label,value,phrase] of rows){const row=element('div'),valueNode=element('dd',value),quote=element('q',phrase);quote.lang=record.language;valueNode.append(quote);row.append(element('dt',label),valueNode);list.append(row);}
  grounding.append(list);
}

export function mount(root=document){
  root.querySelectorAll('[data-stage]').forEach(button=>button.addEventListener('click',()=>{
    const stage=architecture[button.dataset.stage];if(!stage)return;
    root.querySelectorAll('[data-stage]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    for(const key of ['number','title','question','choice','purpose','review'])root.getElementById('stage-'+key).textContent=stage[key];
  }));
  root.querySelectorAll('[data-sequence]').forEach(button=>button.addEventListener('click',()=>{
    const sequence=sequences[button.dataset.sequence];if(!sequence)return;
    root.querySelectorAll('[data-sequence]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    const list=root.getElementById('sequence-steps');list.replaceChildren(...sequence.rows.map(([label,text])=>{const row=element('li');row.append(element('span',label),element('strong',text));return row;}));
    root.getElementById('sequence-result').textContent=sequence.result;
  }));
  const select=root.getElementById('evaluation-case');
  select.replaceChildren(...cases.map((record,index)=>{const option=element('option',record.label);option.value=String(index);return option;}));
  select.value='1';select.disabled=false;select.addEventListener('change',()=>renderRecorded(Number(select.value)));
  renderRecorded(1);
}

if(typeof document!=='undefined')mount(document);
