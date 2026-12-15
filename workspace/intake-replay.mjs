import { small, large } from '../desk/inference.mjs';

// Operator-supplied date and duration stay separate from recorded model fields.
export function compare(index) {
  const a = small[index], b = large[index];
  if (!Number.isInteger(index) || !a || !b || a.text !== b.text) throw Error('Unpaired input');
  return [a, b].map(({text, duration, candidate, status, export: output}, i) => {
    const supported = status === 'grounded' && output?.schema === 'timbre.intake.v1'
      && ['people','start','stepFree'].every(k => candidate?.[k] === output[k])
      && ['groupQuote','timeQuote','accessQuote'].every(k => candidate[k] && text.includes(candidate[k]));
    return { text, duration, model: i ? '1.5B' : '0.5B', draft: supported ? output : null,
      phrases: supported ? [candidate.groupQuote, candidate.timeQuote, candidate.accessQuote] : [] };
  });
}
export function rehearsal(index, model) {
  const result = compare(index)[model];
  if (!result?.draft) throw Error('Clarify the request before booking');
  const {people, start, stepFree} = result.draft;
  return {title:'Studio session · Qwen '+result.model, musician:'Fjord ensemble',
    message:result.text, people, start, stepFree, durationMinutes:120, replay:{index,model:result.model}};
}
export const messages = small.map(item => item.text);

export function matchesReplay(request) {
  const {index, model} = request.replay;
  if (!Number.isInteger(index) || index < 0 || index >= messages.length) return false;
  const result = compare(index).find(row => row.model === model);
  return Boolean(result?.draft) && request.message === result.text &&
    ['people', 'start', 'stepFree'].every(key => request[key] === result.draft[key]);
}
