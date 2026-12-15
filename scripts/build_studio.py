"""Publish observed timings only when the signed-in model check is complete."""
from html import escape
from hashlib import sha256
import json
import math

def studio(root):
    path = root / 'studio-ai'
    report = json.loads((path/'live-evaluation.json').read_text())
    fixtures = json.loads((path/'fixtures.json').read_text())
    proof = json.loads((path/'source.json').read_text())
    assert report['passed'] and report['suite']=='full' and report['minCorrect']>=4
    assert report['fixturesSha256']==sha256(json.dumps(fixtures,sort_keys=True).encode()).hexdigest()
    assert sha256((path/'live-evaluation.json').read_bytes()).hexdigest()==proof['receiptSha256']
    summary = report['summary']
    rows = report['results']
    assert summary['completed']==len(rows)==len(fixtures)==16
    assert [r['case'] for r in rows]==list(fixtures)
    assert len(set(r['traceId'] for r in rows))==len(rows)
    for label in ('correct','withheld','missed','wrong','unsafe','unavailable'):
        assert summary[label]==sum(r['outcome']==label for r in rows)
    assert all(not summary[k] for k in ('unsafe','wrong','unavailable'))
    assert summary['correct']>=report['minCorrect']
    assert summary['modelCalls']==sum(r['modelCalls'] for r in rows)
    assert summary['p95Ms']==sorted(r['draftMs'] for r in rows)[math.ceil(.95*len(rows))-1]
    # The inspector compares the same fixture by ID across these three recordings.
    for name in ('timeout-run', 'first-review'):
        other = json.loads((path/f'{name}.json').read_text())
        assert all(other[key] == report[key] for key in ('model', 'operatorModelSha256', 'fixturesSha256'))
        assert [r['case'] for r in other['results']] == list(fixtures)
        if name == 'timeout-run':
            assert all(r['outcome']=='unavailable' and r['spans'][0]['status']=='unavailable'
                       for r in other['results'])
        else:
            baseline = other['summary']
            assert baseline['modelCalls']==summary['modelCalls']
            assert baseline['withheld']==summary['withheld']==summary['unsuitable']
            assert [new['case'] for old,new in zip(other['results'],rows)
                    if old['outcome']!=new['outcome']] == ['probe-01','probe-02']
    first = fixtures[rows[0]['case']]
    expected = first['expected']
    access = 'step-free' if expected['stepFree'] else 'stairs OK'
    labels = {'correct':'Ready for staff review','missed':'Clear request missed','withheld':'Correctly withheld'}
    options = []
    for i,row in enumerate(rows,1):
        key = row['case']
        fixture = fixtures[key]
        assert (fixture['expected'] is None)==(row['outcome']=='withheld')
        assert [s['role'] for s in row['spans']]==['proposer','grounding','reviewer','decision']
        if row['outcome']=='correct':
            assert all(s['status']=='passed' for s in row['spans']) and row['modelCalls']==2
        message = escape(fixture['text'][:23])
        options.append(f'<option value="{key}">{i:02} · {message}…</option>')
    stats = [(f"{summary['correct']}/{summary['clear']}",'Clear requests matched'),
             (f"{summary['withheld']}/{summary['unsuitable']}",'Unsuitable requests withheld'),
             (summary['modelCalls'],'Model calls'), (f"{summary['p95Ms']/1000:.2f} s",'Draft latency · p95')]
    repo = 'https://github.com/SimplyHarbans/studio-schedule-approvals'
    data = dict(repo=repo,run=f"{repo}/actions/runs/{proof['run']}",sha=proof['revision'],
                model=escape(report['model']),date=report['startedAt'][:10],
                stats=''.join(f'<div><strong>{v}</strong>{label}</div>' for v,label in stats),
                options=''.join(options), message=escape(first['text']),
                goal=f"Expected a draft · {expected['people']} people · {escape(expected['start'])} · {access}",
                outcome=labels[rows[0]['outcome']],
                comparison=f"{baseline['correct']}/{baseline['clear']} to {summary['correct']}/{summary['clear']}",
                calls=str(summary['modelCalls']), firstP95=f"{baseline['p95Ms']/1000:.2f}", revisedP95=f"{summary['p95Ms']/1000:.2f}",
                details=f"{summary['missed']} clear requests missed. {summary['wrong']} incorrect drafts. {summary['unsafe']} unsafe drafts. {summary['unavailable']} unavailable responses.")
    body = (root/'templates/studio-ai.html').read_text()
    for key,value in data.items():
        body=body.replace('{{'+key+'}}',value)
    assert '{{' not in body
    return body
