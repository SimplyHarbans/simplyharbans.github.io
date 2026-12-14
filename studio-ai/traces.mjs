const by = id => document.getElementById(id);
const names = {proposer:'Proposer',grounding:'Evidence',reviewer:'Reviewer',decision:'Decision'};
const labels = {correct:'Ready for staff review',withheld:'Correctly withheld',missed:'Clear request missed',wrong:'Incorrect fields',unsafe:'Unsafe draft',unavailable:'Provider unavailable'};
const seconds = ms => (ms/1000).toFixed(2)+' s';
function display(row, input) {
  const fields = input.expected;
  by('request').textContent = input.text;
  by('request').lang = /[øåæ]|^Vi |^Hva |^2 musikere/.test(input.text) ? 'nb' : 'en';
  by('truth').textContent = fields ? 'Expected a draft · '+fields.people+' people · '+fields.start+' · '+(fields.stepFree?'step-free':'stairs OK') : 'Expected staff clarification · no draft';
  by('outcome').textContent = labels[row.outcome];
  by('outcome').dataset.status = row.outcome;
  by('timing').textContent = row.modelCalls+' model call'+(row.modelCalls===1?'':'s')+' · '+seconds(row.draftMs)+' round trip';
  by('trace-id').textContent = 'Trace '+row.traceId;
  by('spans').replaceChildren(...row.spans.map(span => {
    const li = document.createElement('li');
    const status = document.createElement('span');
    const time = document.createElement('b');
    const bar = document.createElement('meter');
    status.textContent = span.status;
    time.textContent = span.status==='skipped' ? '—' : span.durationMs>999?seconds(span.durationMs):span.durationMs+' ms';
    bar.max = Math.max(1,row.serverMs);
    bar.value = span.durationMs;
    bar.setAttribute('aria-label',names[span.role]+' elapsed milliseconds');
    li.append(names[span.role],status,time,bar);
    return li;
  }));
  const reason = row.spans[0].status==='withheld' ? 'The proposer did not identify a clear booking intent.' :
    row.spans[1].status==='withheld' ? 'The proposal failed the source or ambiguity check. The second model call was skipped.' :
    row.spans[2].status==='withheld' ? 'The second reading disagreed with the proposal.' :
    row.outcome==='correct' ? 'The fields matched. The API rejected the unreviewed export, then accepted the same fields after scripted review.' :
    'The release check requires investigation.';
  by('why').textContent = reason+(row.outcome==='missed'?' Staff must enter this request manually.':'');
  for (const button of document.querySelectorAll('[data-key]')) button.setAttribute('aria-pressed',String(button.dataset.key===row.case));
}
async function load() {
  const [report, fixtures] = await Promise.all(['live-evaluation','fixtures'].map(async name => {
    const response = await fetch(name+'.json');
    if (!response.ok) throw new Error('Missing evidence');
    return response.json();
  }));
  const pick = by('fixture');
  function choose(id) {
    const row = report.results.find(r => r.case===id) || report.results[0];
    pick.value = row.case;
    display(row,fixtures[row.case]);
  }
  pick.onchange = () => choose(pick.value);
  for (const button of document.querySelectorAll('[data-key]')) button.onclick = () => choose(button.dataset.key);
  choose(pick.value);
}
load().catch(()=>{by('why').textContent='Trace loading failed. Open the raw receipt below to inspect each decision.';});
