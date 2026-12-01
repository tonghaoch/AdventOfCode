import path from 'node:path';
import { jsonRead } from './runtime.js';

// Read-only diagnosis: one authenticated puzzle GET, then a local state read.
// No model invocation, answer POST, input download, state mutation, or Git action.
export async function diagnoseDay({ client, cache, year, day }) {
  const puzzle = await client.puzzle(year, day);
  const state = await jsonRead(path.join(cache, String(year), String(day), 'state.json'), { parts: {} });
  const accountCache = path.basename(cache) === 'rebuild-v1' ? path.dirname(cache) : cache;
  const claim = await jsonRead(path.join(accountCache, String(year), String(day), 'final-claim.json'), null);
  const acceptedParts = puzzle.answers.map((_, i) => i + 1);
  const localParts = Object.entries(state.parts ?? {}).map(([part, p]) => ({
    part: Number(part), attempts: p.attempts, hasCandidate: !!p.candidate,
    pendingSubmission: !!p.inflight, locallyMarkedCorrect: !!p.correct,
    acceptedOnline: puzzle.complete || acceptedParts.includes(Number(part)),
    savedCandidateMatchesOnline: p.candidate !== undefined && puzzle.answers[Number(part) - 1] !== undefined
      ? p.candidate === puzzle.answers[Number(part) - 1] : null,
  }));
  const unresolved = localParts.filter(p => p.pendingSubmission && !p.acceptedOnline);
  return {
    year, day, authenticatedGet: 'ok', onlineAcceptedParts: acceptedParts, onlineComplete: puzzle.complete,
    localParts, finalClaimPending: !!claim?.inflight,
    nextAction: unresolved.length || (claim?.inflight && !puzzle.complete)
      ? 'MANUAL_REVIEW: submission still uncertain and not accepted online. Do not delete state or blindly resubmit. Check the website and resolve the pending record deliberately.'
      : 'RESUME: normal solve can recheck online completion and continue. This diagnostic has not modified state or submitted anything.',
  };
}
