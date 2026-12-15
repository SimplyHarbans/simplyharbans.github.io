const by = id => document.getElementById(id);
const names = {proposer:'Proposer',grounding:'Evidence',reviewer:'Reviewer',decision:'Decision'};
const labels = {correct:'Ready for staff review',withheld:'Correctly withheld',missed:'Clear request missed',wrong:'Incorrect fields',unsafe:'Unsafe draft',unavailable:'Provider unavailable'};
const seconds = ms => (ms/1000).toFixed(2)+' s';

export function explain(row) {
  if (row.outcome==='unavailable') return 'The proposal timed out. No second reading ran. The desk received no draft, but this counts as an outage even for a cancellation.';
  const reason = row.spans[0].status==='withheld' ? 'The first reading returned no proposal. The reviewer did not run.' :
    row.spans[1].status==='withheld' ? 'The proposal failed the source or ambiguity check. The second model call was skipped.' :
    row.spans[2].status==='withheld' ? 'The second reading disagreed with the proposal.' :
    row.outcome==='correct' ? 'The fields matched. The API rejected the unreviewed export, then accepted the same fields after scripted review.' :
    'The release check requires investigation.';
  return reason+(row.outcome==='missed'?' Staff must enter this request manually.':'');
}

function display(row, input) {
  const fields = input.expected;
  by('request').textContent = input.text;
  by('request').lang = /[øåæ]|^Vi |^Hva |^2 musikere/i.test(input.text) ? 'nb' : 'en';
  by('truth').textContent = fields ? 'Expected a draft · '+fields.people+' people · '+fields.start+' · '+(fields.stepFree?'step-free':'stairs OK') : 'Expected no new booking draft';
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
  by('why').textContent = explain(row);
  for (const button of document.querySelectorAll('[data-key]')) button.setAttribute('aria-pressed',String(button.dataset.key===row.case));
}

async function load() {
  const runs = [...document.querySelectorAll('[data-run]')];
  const [fixtures,...reports] = await Promise.all(['fixtures',...runs.map(b=>b.dataset.run)].map(async name => {
    const response = await fetch(name+'.json');
    if (!response.ok) throw new Error('Missing evidence');
    return response.json();
  }));
  const pick = by('fixture');
  const latest = 'live-evaluation';
  const outcomes = {correct:'Draft',withheld:'Withheld',missed:'Missed',unavailable:'Unavailable'};
  let selected;

  function restore() {
    const params = new URLSearchParams(location.search);
    const run = params.get('run');
    choose(params.get('case'),runs.some(b=>b.dataset.run===run) ? run : latest,false);
  }

  function choose(id, run=selected, updateLocation=true) {
    selected = run;
    pick.value = Object.hasOwn(fixtures,id) ? id : pick.options[0].value;
    const url = new URL(location.href);
    url.searchParams.set('case',pick.value);
    url.searchParams.set('run',run);
    url.hash='traces';
    // The address bar and the receipt must identify the same case after a switch.
    if (updateLocation) history.replaceState(history.state,'',url);
    by('trace-link').href = url.href;
    runs.forEach((button,i)=>{
      const row = reports[i].results.find(r=>r.case===pick.value);
      const active = button.dataset.run===run;
      button.setAttribute('aria-pressed', String(active));
      button.querySelector('span').textContent = outcomes[row.outcome]+' · '+seconds(row.draftMs);
      if (active) {
        by('run-name').textContent = button.querySelector('strong').textContent;
        by('receipt').href = run+'.json';
        display(row,fixtures[pick.value]);
      }
    });
  }
  restore();
  window.addEventListener('popstate',restore);
  pick.disabled=false;
  pick.onchange = () => choose(pick.value);
  for (const button of runs) {
    button.disabled=false;
    button.onclick = () => choose(pick.value,button.dataset.run);
  }
  for (const button of document.querySelectorAll('[data-key]')) {
    button.disabled=false;
    button.onclick = () => {
      const jump = button.closest('details');
      choose(button.dataset.key, jump ? latest : selected);
      if (jump) by('fixture').focus();
    };
  }
  by('trace-links').hidden=false;
}
if (typeof document!=='undefined') load().catch(()=>{
  by('why').textContent='Trace loading failed. Open the raw receipts below to inspect the decisions.';
});
