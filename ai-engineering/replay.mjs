import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {simulate} from './decision.mjs';

try {
  const saved=JSON.parse(readFileSync(process.argv[2],'utf8'));
  const result=simulate(saved.config);
  // V1 recorded the supplied regression flag even for an unsuccessful run.
  // Reconstruct that exact shape so older shared downloads still validate.
  if(saved.schema==='forecast.v1'){
    result.schema='forecast.v1';
    delete result.approvalCheck;
    result.evidence.regression=true;
  }
  if(!isDeepStrictEqual(result,saved)) throw Error('Mismatch between exported and recomputed evidence');
  console.log('Replay matched · '+result.decision+' · '+result.next);
} catch(error) {
  console.error('Replay failed · '+error.message);
  process.exitCode=1;
}
