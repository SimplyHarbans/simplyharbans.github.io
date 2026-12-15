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
