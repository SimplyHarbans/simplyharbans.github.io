import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {simulate} from './decision.mjs';

try {
  const saved=JSON.parse(readFileSync(process.argv[2],'utf8'));
  const result=simulate(saved.config);
  if(!isDeepStrictEqual(result,saved)) throw Error('Mismatch between exported and recomputed evidence');
  console.log('Replay matched · '+result.decision+' · '+result.next);
} catch(error) {
  console.error('Replay failed · '+error.message);
  process.exitCode=1;
}
