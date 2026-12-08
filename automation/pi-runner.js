import { fork } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { worker, safeEnv, parseArtifacts } from './runtime.js';
import { DEFAULT_MODEL, DEFAULT_PROVIDER, DEFAULT_THINKING, thinkingForTask } from './settings.js';

// One credential-isolated process, with a new in-memory Pi session per task.
export class PiRunner {
  constructor({ workerPath = worker, startupTimeout = 90000, signal, onEvent = () => {} } = {}) {
    this.workerPath = workerPath; this.startupTimeout = startupTimeout;
    this.signal = signal; this.onEvent = onEvent; this.sequence = 0;
    this.child = null; this.ready = null; this.pending = null; this.closed = false;
    this.onAbort = () => this.fail(signal.reason instanceof Error ? signal.reason : new Error('Pi run cancelled.'));
    signal?.addEventListener('abort', this.onAbort, { once: true });
  }
  start() {
    if (this.closed) return Promise.reject(new Error('Pi runner is closed.'));
    if (this.signal?.aborted) return Promise.reject(this.signal.reason);
    if (this.ready) return this.ready;
    const started = performance.now();
    const child = fork(this.workerPath, ['--ipc'], { env: safeEnv(true), execArgv: [],
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'], windowsHide: true });
    this.child = child;
    this.onEvent('worker_start', { at: Date.now(), workerPid: child.pid });
    this.ready = new Promise((resolve, reject) => { this.readyResolve = resolve; this.readyReject = reject; });
    // Prewarming can run concurrently with the release timer. Its failure is
    // observed by the waiter/generator, not emitted as an unhandled rejection.
    this.ready.catch(() => {});
    this.startupTimer = setTimeout(() => this.fail(new Error('Pi prewarm timed out; no model request started.')), this.startupTimeout);
    child.stdout.on('data', () => {});
    child.stderr.on('data', () => {}); // Never print raw provider output or credentials.
    child.on('error', () => { if (this.child === child) this.fail(new Error('Unable to start Pi worker.')); });
    child.on('exit', (code, signal) => {
      if (this.child === child) this.fail(new Error(`Pi worker exited (${code ?? signal}); no automatic task replay.`));
    });
    child.on('message', message => {
      if (this.child !== child) return;
      if (message?.type === 'ready') {
        if (message.provider !== DEFAULT_PROVIDER || message.model !== DEFAULT_MODEL || message.thinking !== DEFAULT_THINKING) {
          this.fail(new Error('Prepared Pi model or effort does not match project settings.')); return;
        }
        clearTimeout(this.startupTimer);
        this.readyDetails = { ...message, workerPid: child.pid, durationMs: Math.round(performance.now() - started) };
        this.onEvent('worker_ready', this.readyDetails);
        this.readyResolve(this.readyDetails);
      } else if (this.pending && message?.id === this.pending.id) {
        if (message.type === 'event' && ['model_request_started', 'first_stream_event'].includes(message.stage)) {
          this.onEvent(message.stage, { at: message.at, ...this.pending.context, workerPid: child.pid });
        } else if (message.type === 'result' || message.type === 'error') {
          const pending = this.pending;
          this.pending = null;
          clearTimeout(pending.timer);
          if (message.type === 'error') pending.reject(new Error(message.error || 'Pi task failed.'));
          else {
            try {
              const encoded = JSON.stringify(message.result);
              if (encoded.length > 2000000) throw new Error('Pi result exceeds the output limit.');
              const mode = pending.taskMode;
              const result = parseArtifacts(encoded, mode);
              if (result._meta?.model !== DEFAULT_MODEL || result._meta?.provider !== DEFAULT_PROVIDER || result._meta?.thinking !== pending.expectedThinking) throw new Error('Pi result model/effort mismatch.');
              pending.resolve(result);
            } catch (error) { pending.reject(error); }
          }
        }
      }
    });
    return this.ready;
  }
  isReady() {
    return !!this.child?.connected && this.readyDetails?.workerPid === this.child.pid;
  }
  async generate(task, timeout) {
    if (JSON.stringify(task).length > 2000000) throw new Error('Pi task exceeds the input limit.');
    await this.start();
    this.signal?.throwIfAborted();
    if (this.closed || !this.isReady()) throw new Error('Pi runner was disposed or became unavailable before task dispatch.');
    if (this.pending) throw new Error('Pi runner accepts only one task at a time.');
    const id = String(++this.sequence);
    const context = { year: task.year, day: task.day, part: task.part, requestId: id };
    const expectedThinking = thinkingForTask(task);
    const taskMode = task?.mode === 'solve' || task?.mode === 'finalize' ? task.mode : 'full';
    const child = this.child;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.fail(new Error('Pi task timed out.')), timeout);
      this.pending = { id, context, expectedThinking, taskMode, resolve, reject, timer };
      try {
        this.onEvent('task_dispatched', { at: Date.now(), ...context, workerPid: child.pid });
        if (this.child !== child || this.pending?.id !== id) return; // A callback may cancel synchronously.
        child.send({ type: 'solve', id, task }, error => { if (error && this.pending?.id === id) this.fail(new Error('Pi IPC send failed.')); });
      } catch { this.fail(new Error('Pi task dispatch failed.')); }
    });
  }
  fail(error) {
    clearTimeout(this.startupTimer);
    this.readyReject?.(error);
    this.readyReject = null; this.readyResolve = null; this.ready = null; this.readyDetails = null;
    if (this.pending) { clearTimeout(this.pending.timer); this.pending.reject(error); this.pending = null; }
    const child = this.child;
    this.child = null;
    if (child) child.kill();
  }
  dispose() {
    this.closed = true;
    this.signal?.removeEventListener('abort', this.onAbort);
    this.fail(new Error('Pi runner disposed.'));
  }
}
