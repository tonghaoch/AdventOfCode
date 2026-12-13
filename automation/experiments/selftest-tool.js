import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Type } from 'typebox';
import { saveArtifacts, runTests } from '../runtime.js';

// Only accepts code strings; no paths, commands, hidden inputs, or expected answers.
export function createSelfTestTool(limit = 3) {
  const history = [];
  const tool = {
    name: 'self_test', label: 'Run local self-tests', executionMode: 'sequential',
    description: `Run candidate JS solution and node:test source on your own test inputs. Up to ${limit} executions. No hidden judge or reference answers. Final answer must still be the complete artifact JSON.`,
    parameters: Type.Object({ solution: Type.String({ minLength: 1, maxLength: 200000 }), tests: Type.String({ minLength: 1, maxLength: 200000 }) }, { additionalProperties: false }),
    async execute(_id, params, signal) {
      if (history.length >= limit) return { content: [{ type: 'text', text: 'Self-test budget exhausted. Return final artifact JSON now.' }], details: {} };
      signal?.throwIfAborted();
      const entry = { call: history.length + 1, status: 'running' };
      history.push(entry);
      const dir = await mkdtemp(path.join(os.tmpdir(), 'aoc-selftest-'));
      try {
        await saveArtifacts(dir, { ...params, explanation: 'Local self-test only.' });
        entry.report = await runTests(dir);
        entry.status = 'passed';
      } catch (e) { entry.status = 'failed'; entry.report = e.message; }
      finally { await rm(dir, { recursive: true, force: true }); }
      return { content: [{ type: 'text', text: JSON.stringify({ status: entry.status, report: entry.report.slice(-12000), remaining: limit - history.length }) }], details: {} };
    },
  };
  return { tool, history };
}
