// Historical fixed-schedule metadata only: never hardcode or guess future event lengths.
export function knownFinalDay(year) {
  if (!Number.isInteger(year)) return null;
  if (year >= 2015 && year <= 2024) return 25;
  if (year === 2025) return 12;
  return null;
}
export function isFinalDay(year, day) {
  return knownFinalDay(year) === day;
}
export function canBeFinalDay(year, day) {
  if (!Number.isInteger(year) || year < 2015 || !Number.isInteger(day) || day < 1 || day > 25) return false;
  const known = knownFinalDay(year);
  return known === null || known === day;
}
export function isFinalPuzzle(puzzle, year, day) {
  if (isFinalDay(year, day)) return true;
  if (!canBeFinalDay(year, day) || !puzzle) return false;
  if (puzzle.eventYear !== undefined && puzzle.eventYear !== year) return false;
  if (Array.isArray(puzzle.answers) && puzzle.answers.length >= 2) return false;
  if (puzzle.finalStar === true) return true;
  if (puzzle.eventYear !== undefined && puzzle.eventYear === year) return true;
  if (puzzle.complete === true && Array.isArray(puzzle.answers) && puzzle.answers.length === 1) return true;
  return false;
}
export function completedEventYear(text) {
  const match = String(text).replace(/\s+/g, ' ').match(/(?:You've|You\u2019ve|You have) (?:finished|completed) every puzzle in Advent of Code (\d{4})\b/i);
  return match ? Number(match[1]) : null;
}
export function recordFinalStar(state, completed, evidence) {
  state.finalStar = { status: completed ? 'complete' : 'awaiting_claim', evidence };
  if (completed && state.parts[2]) {
    const legacy = state.parts[2];
    if (legacy.inflight) {
      (legacy.submissionHistory ??= []).push({ ...legacy.inflight, resolution: 'final-star completion confirmed', evidence });
      delete legacy.inflight;
    }
    legacy.kind = 'final_star';
    legacy.correct = true;
  }
}
