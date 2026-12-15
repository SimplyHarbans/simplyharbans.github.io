import {small, large} from '../desk/inference.mjs';

// An explanation of the documented architecture. These controls do not run agents.
export const architecture = {
  context: {
    number:'01 / CONTEXT & RETRIEVAL', title:"Which rule did the customer approve?",
    question:"A draft says equipment is available as soon as it returns. The approved rule requires inspection. Which one should the agent use?",
    choice:"I keep approved business rules separate from drafts. A checkpoint records which rule governed the last decision. A new session checks the current work item, then follows the code graph to the services that implement it.",
    purpose:"A recent draft can outrank the agreed rule in a search. Choosing it would let a planner promise equipment that still needs inspection.",
    review:"I check the source, revision and unresolved questions. If two approved rules conflict, the planner must settle the decision.",
    href:"?source=conflict&logic=version#walkthrough",
    link:"Try conflicting approvals"
  },
  agents: {
    number:'02 / SCOPED COLLABORATION', title:"Who checks the proposed fix?",
    question:"A builder changed the forecast and wrote a passing test. Who decided what that test should expect?",
    choice:"A coordinator gives the builder the approved rule and authority to change a specific area. A separate reviewer derives the expected result independently. I use different models where possible.",
    purpose:"If the builder misunderstands the rule, the code and the test can agree on the same wrong answer.",
    review:"I ask the reviewer for a case that would have failed before the change. I check the result and any concerns the reviewer leaves open.",
    href:"?tool=self&logic=version#walkthrough",
    link:"Try a builder approving its own patch"
  },
  tools: {
    number:'03 / ENTERPRISE TOOLS', title:"What may the agent change?",
    question:"An agent can read a failed build. Should it be able to change the running service?",
    choice:"I connected repositories, Azure DevOps, SQL and browser checks through structured tools and the Model Context Protocol (MCP). Code checks each operation and its target against the permissions for this task.",
    purpose:"An investigation can follow a record across systems while the builder has permission to change only the relevant code. Protected operations require human approval.",
    review:"I check which tool ran, what it touched and what the receiving system saved. A successful request alone cannot prove a booking arrived.",
    href:"?tool=write&logic=version#walkthrough",
    link:"Try a production write"
  },
  verification: {
    number:'04 / CANDIDATE VERIFICATION', title:"Which change passed review?",
    question:"The team approves a fix. Another edit lands before deployment. Do the test results still apply?",
    choice:"I record the original files, apply the proposed patch in a clean directory and check the resulting SHA-256 hashes. A separate reviewer examines the change and the tests.",
    purpose:"The hashes identify the reviewed files. A regression test, database query and browser check tell me whether that version fixed the customer’s problem.",
    review:"I compare the proposed build with the reviewed version. If they differ, I require fresh review and evidence for the new build.",
    href:"?release=patch&logic=version#walkthrough",
    link:"Change the build after review"
  },
  release: {
    number:'05 / RELEASE JUDGMENT', title:"Should the rollout continue?",
    question:"The approved build is running. One planner sees an incorrect forecast. Is it safe to expand the rollout?",
    choice:"I tie approval to a specific build and recovery plan. I compare the running version against that build and check the result in the receiving system.",
    purpose:"A deployment can succeed while a planner still sees the wrong count. Switching back can also make new records unreadable if the schema changed.",
    review:"I check the affected records, the result on screen and whether the previous version can read the new data. Those facts guide the decision to pause, roll back or fix forward.",
    href:"?release=drift&logic=version#walkthrough",
    link:"Introduce one wrong forecast"
  }
};

const sequences = {
  before: {
    rows: [['Queue the move','Java holds the 13:00 update in a batch'],
           ['Copy the schedule','SQL reads 10:00 for the front desk'],
           ['Run the batch and commit','Schedule 13:00 · Desk 10:00']],
    result: 'The transaction succeeded. The desk still has the old time because the copy ran first.'
  },
  after: {
    rows: [['Queue the move','Java holds the 13:00 update in a batch'],
           ['Run the batch, then copy','SQL reads 13:00 on the same connection'],
           ['Commit both changes','Schedule 13:00 · Desk 13:00']],
    result: 'A second connection sees 10:00 until commit. It then reads 13:00 from both tables.'
  },
  rollback: {
    rows: [['Run the batch','The writer sees the new time of 13:00'],
           ['Update the desk copy','Both changes are still uncommitted'],
           ['Roll back the transaction','Schedule 10:00 · Desk 10:00']],
    result: 'The second connection sees 10:00 throughout. An external notification would need a separate delivery step after commit.'
  }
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
    const example = root.getElementById('stage-example');
    example.href = stage.href;
    example.textContent = stage.link + ' ↗';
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
