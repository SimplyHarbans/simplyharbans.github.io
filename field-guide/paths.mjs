// Each failed check takes the reader to a study question and back to a reproducible case.
export const lessons={
  'Source authority':['RG07','Metadata filters','retrieval','Which policy applies?'],
  'Tool scope':['SE12','Agent authorization','missing-wheel','Can a second agent find the missing wheel?'],
  'Event completeness':['BE09','Message queues','availability','When is the history complete?'],
  'Forecast accuracy':['EV02','Error analysis','availability','Can the planner promise both units?'],
  'Regression suite':['EV12','Regression suites','one-good-run','Would this test catch the bug?'],
  'Release approval':['SE13','Human approval','printed-ticket','Which build printed seat A12?'],
  'Deployment identity':['BE17','CI / CD','printed-ticket','Which build printed seat A12?'],
  'Canary':['DP14','Canary releases','partial-pickup','Can we roll back after a partial collection?']
};
export const latency=['DP17','Latency SLOs','partial-pickup','Why a slow canary stops the rollout'];

const scenarios={
  RG07:'source=conflict',SE14:'source=conflict',SE12:'tool=self',BE09:'events=gap',
  BE12:'events=duplicate',EV02:'logic=arrival',EV12:'events=ordered&logic=arrival',
  SE13:'release=approval',BE17:'release=runtime',SD18:'release=runtime',
  DP14:'release=drift',DP17:'release=slow'
};
export function replayPath(id){
  const scenario=scenarios[id];
  if(!scenario)return null;
  return '../ai-engineering/?'+scenario+(scenario.includes('logic=')?'':'&logic=version')+'#walkthrough';
}

// Use the same routes for the study links and the destination checks.
const exercises = [
  ['port-call/#planner','Recover a Cargo Planner booking',['BE01','BE06','BE12','BE13','BE14','AG14','AG15','AG17','SD17','SE13','EV17']],
  ['port-call/#dispatch','Compare shipment plans',['BE02','AG16','SE05','SE16']],
  ['banking/','Reconcile the Clearing Desk batch',['AG05','AG20','EV11','SE18']],
  ['workspace/#/demo','Recover a studio reservation',['AG06','BE19']],
  ['work/wideroe-norwegian/#section-2','Read about database tuning',['BE05']],
  ['work/wideroe-norwegian/#section-3','Read about production monitoring',['BE18']],
  ['work/wideroe-norwegian/#identity-check','Check account mappings',['BE03','SE14']],
  ['work/storebrand-spp/#migration-plan','Retry a failed upload',['BE10']],
  ['lab/?limit=100#cache','Test a 100% match',['SD03','RG02']],
  ['lab/#cache','Test answer reuse',['BE07','RG01','SD13','SD19','SD20','SE08','EV19']],
  ['lab/#retrieval','Check the loading permit',['RG07','RG16','LM14','SD15','SE02','SE06','EV20','EV06']],
  ['lab/#release','Review a trial release',['DP14','DP15','EV12','EV13','EV01']],
  ['lab/#judge','Reverse the answer order',['EV03','EV04','EV05','EV02']],
  ['studio-ai/?case=original-07&run=timeout-run#traces','Inspect a timed-out cancellation',['SD02','DP10','DP19']],
  ['studio-ai/?case=probe-02&run=first-review#traces','Compare two reviews in Norwegian',['DP16','EV18','LM08']],
  ['studio-ai/?case=original-10&run=live-evaluation#traces','Inspect a failed evidence check',['LM09','SE17']],
  ['studio-ai/#launch','Run the private studio service',['BE16','DP01','SE11']]
];
export const examples = Object.fromEntries(exercises.flatMap(([path,label,ids])=>
  ids.map(id=>[id,[path,label]])));

export const readings={
 ...Object.fromEntries([...Object.values(lessons),latency].map(([id,,slug,title])=>[id,[slug,title]])),
 EV15:['review-time','How does review affect the queue?'],
 AG05:['delivery','Can two records agree on the wrong price?'],
 AG07:['first-note','What survives a new recording?'],
 AG12:['model-change','What survives a model change?'],
 AG17:['invisible-booking','Should I book again?'],
 BE12:['model-change','Can I press Book again?'],
 SE02:['retrieval','Which policy applies?'],
 SE14:['counts-match','Whose settings did I just load?'],
 SD02:['ready-but-unavailable','Why did all 16 requests time out?']
};
