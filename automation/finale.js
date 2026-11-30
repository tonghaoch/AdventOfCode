// Explicit known event metadata: never infer the finale from the latest released day.
export function isFinalDay(year, day) {
  return (year >= 2015 && year <= 2024 && day === 25) || (year === 2025 && day === 12);
}
export function completedEventYear(text) {
  const match = String(text).replace(/\s+/g, ' ').match(/(?:You've|You\u2019ve|You have) (?:finished|completed) every puzzle in Advent of Code (\d{4})\b/i);
  return match ? Number(match[1]) : null;
}
export function recordFinalStar(state, completed, evidence) {
  state.finalStar = { status: completed ? 'complete' : 'awaiting_manual_claim', evidence };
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
