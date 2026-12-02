// Normalize transport/timer wrappers to the CLI's explicit cancellation reason.
export function normalizeCancellation(error, signal) {
  return signal?.aborted ? signal.reason : error;
}
export function exitCodeFor(error) {
  return ['WAIT_CANCELLED', 'RUN_CANCELLED'].includes(error?.code) ? 130 : 1;
}
