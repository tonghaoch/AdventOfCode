import { load } from 'cheerio';
import { setTimeout as delay } from 'node:timers/promises';
import { aocNetworkError } from './network-error.js';
import { canBeFinalDay, completedEventYear } from './finale.js';
import { AOC_REQUEST_INTERVAL_MS } from './settings.js';

export function parseCalendar(html, year) {
  const $ = load(html);
  const days = new Set();
  $('a[href]').each((_, el) => {
    const match = $(el).attr('href').match(new RegExp(`^/${year}/day/(\\d+)$`));
    if (match) days.add(Number(match[1]));
  });
  return [...days].sort((a, b) => a - b);
}

function isFinalClaimForm($, form) {
  if (form.find('textarea,select').toArray().some(el => $(el).attr('disabled') === undefined)) return false;
  let submits = 0;
  for (const el of form.find('input,button').toArray()) {
    const control = $(el);
    if (control.attr('disabled') !== undefined) continue;
    const type = (control.attr('type') || (el.tagName === 'button' ? 'submit' : 'text')).toLowerCase();
    if (type !== 'hidden' && type !== 'submit') return false;
    if (type === 'submit') submits++;
  }
  return submits === 1;
}

export function parsePuzzle(html) {
  const $ = load(html);
  const articles = $('article.day-desc').toArray().map(el => $.html(el));
  const main = $('main').text();
  const eventYear = completedEventYear(main);
  if (!articles.length && eventYear === null) throw new Error('No puzzle found; check release date and login.');
  const answers = [];
  $('main p').each((_, el) => {
    if ($(el).text().includes('Your puzzle answer was')) answers.push($(el).find('code').text());
  });
  const complete = eventYear !== null || /Both parts of this puzzle are complete|You have completed every puzzle/.test(main);
  const mainForms = $('main form').toArray();
  const level2Forms = mainForms.filter(el =>
    $(el).find('input[name="level"]').toArray().some(input => $(input).attr('value') === '2'));
  const hasFinalClaimForm = !complete && answers.length === 1 && level2Forms.length === 1 && isFinalClaimForm($, $(level2Forms[0]));
  const awaitingFinalStar = !complete && answers.length === 1 && articles.length >= 2 && $('.user').length > 0 && mainForms.length === 0;
  const finalStar = (eventYear !== null && answers.length <= 1) || (complete && answers.length === 1) || hasFinalClaimForm || awaitingFinalStar;
  return {
    articles, answers, complete,
    ...(eventYear !== null ? { eventYear } : {}),
    ...(finalStar ? { finalStar: true } : {}),
  };
}

export function parseSubmission(html) {
  const $ = load(html);
  const text = ($('main article').text() || $('main').text()).trim();
  const eventYear = completedEventYear(text);
  if (eventYear !== null) return { status: 'event_complete', eventYear, text };
  const units = { h: 3600, m: 60, s: 1 };
  let seconds = 0;
  for (const m of text.matchAll(/(\d+)\s*(h|m|s)(?:\b|inute|econd|our)/g)) seconds += Number(m[1]) * units[m[2]];
  if (/one minute/.test(text)) seconds = Math.max(seconds, 60);
  if (/That's the right answer/.test(text)) return { status: 'correct', text };
  if (/That's not the right answer/.test(text)) return { status: 'wrong', text, wait: Math.max(seconds, 60) };
  if (/too recently|left to wait/.test(text)) return { status: 'cooldown', text, wait: Math.max(seconds, 60) };
  if (/already complete|right level/.test(text)) return { status: 'reconcile', text };
  return { status: 'unknown', text };
}

// Parse a dedicated final-star form, never an ordinary answer-entry form.
// Hidden values remain in memory and are submitted verbatim, not guessed or logged.
export function parseFinalClaimPage(html, year, day) {
  if (!canBeFinalDay(year, day)) throw new Error('Final-star claiming requires an eligible final day.');
  const $ = load(html);
  if (!$('.user').length) throw new Error('Authenticated AoC page required for final-star claiming.');
  const puzzle = parsePuzzle(html);
  if (puzzle.eventYear !== undefined && puzzle.eventYear !== year) throw new Error('Final-star page belongs to a different year.');
  if (puzzle.complete) return { puzzle, form: null };
  if (!puzzle.answers[0]) return { puzzle, form: null };
  const candidates = $('main form').toArray().filter(el => $(el).find('input[name="level"]').toArray().some(input => $(input).attr('value') === '2'));
  if (!candidates.length) return { puzzle, form: null };
  if (candidates.length !== 1) throw new Error('Ambiguous final-star forms; refusing to choose.');
  const form = $(candidates[0]);
  const pageUrl = `https://adventofcode.com/${year}/day/${day}`;
  let action;
  try { action = new URL(form.attr('action') || '', pageUrl); } catch { throw new Error('Invalid final-star form action.'); }
  const expected = `${pageUrl}/answer`;
  if (action.href !== expected || (form.attr('method') || 'get').toLowerCase() !== 'post') throw new Error('Final-star form must POST to the exact same-origin final-day answer endpoint.');
  if (form.attr('enctype') && form.attr('enctype').toLowerCase() !== 'application/x-www-form-urlencoded') throw new Error('Unsupported final-star form encoding.');
  if (form.attr('onsubmit') !== undefined || form.find('fieldset,select,textarea,[form]').length || $('base').length) throw new Error('Unsupported dynamic or complex final-star form.');
  const id = form.attr('id');
  if (id && $('[form]').toArray().some(el => $(el).attr('form') === id)) throw new Error('External form-associated controls are not supported.');
  const fields = [], submits = [], names = new Set();
  for (const el of form.find('input,button').toArray()) {
    const control = $(el);
    if (control.attr('disabled') !== undefined) continue;
    if (['formaction', 'formmethod', 'formenctype', 'onclick'].some(key => control.attr(key) !== undefined)) throw new Error('Submit-control overrides are not supported.');
    const type = (control.attr('type') || (el.tagName === 'button' ? 'submit' : 'text')).toLowerCase();
    if (type !== 'hidden' && type !== 'submit') throw new Error('Final-star form contains an editable answer or unsupported control; no answer will be invented.');
    if (el.tagName === 'button' && type !== 'submit') throw new Error('Unsupported final-star button type.');
    if (type === 'submit') submits.push(control.attr('value') || control.text().trim());
    const name = control.attr('name');
    if (!name) continue;
    if (names.has(name)) throw new Error('Duplicate form field names are not supported.');
    names.add(name);
    fields.push([name, control.attr('value') || '']);
  }
  if (submits.length !== 1 || !submits[0]?.trim()) throw new Error('Exactly one enabled final-star submit button is required.');
  if (fields.find(([name]) => name === 'level')?.[1] !== '2') throw new Error('Invalid final-star level field.');
  return { puzzle, form: { action: action.pathname, fields, label: submits[0].trim() } };
}

export class AocClient {
  constructor({ session, userAgent, fetchImpl = fetch, interval = AOC_REQUEST_INTERVAL_MS, onRedirect = () => {}, signal,
    now = Date.now, sleep = (ms, abortSignal) => delay(ms, undefined, { signal: abortSignal }) }) {
    if (!session || !/^[a-zA-Z0-9]+$/.test(session)) throw new Error('Set AOC_SESSION to your session cookie value.');
    if (!userAgent || /[\r\n]/.test(userAgent)) throw new Error('Set AOC_USER_AGENT with a contact URL or email.');
    this.session = session;
    this.userAgent = userAgent;
    this.fetch = fetchImpl;
    this.interval = interval;
    this.now = now;
    this.sleep = sleep;
    this.last = null;
    this.onRedirect = onRedirect;
    this.signal = signal;
    this.queue = Promise.resolve();
  }
  request(path, body, options = {}) {
    // Input download may overlap model inference, never another AoC request.
    const request = this.queue.then(() => this.performRequest(path, body, options));
    this.queue = request.then(() => undefined, () => undefined);
    return request;
  }
  async performRequest(path, body, { signal: externalSignal = this.signal } = {}) {
    const waitMs = this.last === null ? 0 : Math.max(0, this.last + this.interval - this.now());
    await this.sleep(waitMs, externalSignal);
    this.last = this.now();
    let method = body ? 'POST' : 'GET';
    let url = new URL(path, 'https://adventofcode.com');
    if (url.origin !== 'https://adventofcode.com' || url.username || url.password) throw new Error('Unsafe AoC request URL');
    let response;
    const timeoutSignal = AbortSignal.timeout(30000);
    const signal = externalSignal ? AbortSignal.any([externalSignal, timeoutSignal]) : timeoutSignal;
    for (let hop = 0; ; hop++) {
      try {
        response = await this.fetch(url.href, {
          method, redirect: 'manual', signal,
          headers: { Cookie: `session=${this.session}`, 'User-Agent': this.userAgent,
            ...(method === 'POST' ? {
              'Content-Type': 'application/x-www-form-urlencoded', Origin: url.origin,
              Referer: new URL(path.replace(/\/answer$/, ''), url.origin).href,
            } : {}),
          },
          ...(method === 'POST' ? { body: new URLSearchParams(body) } : {}),
        });
      } catch (error) { throw aocNetworkError(error, method, path, hop ? 'following same-origin redirect' : 'connecting/sending'); }
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const status = response.status;
      const location = response.headers.get('location');
      await response.body?.cancel().catch(() => {});
      let target;
      try { target = new URL(location, url); } catch { /* refuse below */ }
      if (!location || !target || target.origin !== 'https://adventofcode.com' || target.username || target.password) throw new Error(`AoC HTTP ${status}: unsafe or missing redirect target; no credentials forwarded.`);
      if (hop >= 3) throw new Error('AoC redirect limit reached; stopped without retry.');
      if (method === 'POST' && [307, 308].includes(status)) throw new Error(`AoC HTTP ${status}: refusing to replay answer POST; submission outcome uncertain.`);
      this.onRedirect({ status, fromMethod: method, nextMethod: 'GET', sameOrigin: true });
      method = 'GET'; // No POST body, content headers, or answer is replayed.
      url = target;
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      const error = new Error(`AoC ${method} ${path}: HTTP ${response.status}; stopped without retry.`);
      error.httpStatus = response.status;
      throw error;
    }
    let text;
    try { text = await response.text(); }
    catch (error) { throw aocNetworkError(error, method, path, 'reading response body'); }
    if (/Please log in|Puzzle inputs differ by user/.test(text)) throw new Error('AoC session expired or login required.');
    if (!body && !path.endsWith('/input') && !load(text)('.user').length) throw new Error('AoC did not confirm authenticated user.');
    return text;
  }
  calendar(year, { signal } = {}) { return this.request(`/${year}`, undefined, { signal }).then(html => parseCalendar(html, year)); }
  puzzle(year, day, { signal } = {}) { return this.request(`/${year}/day/${day}`, undefined, { signal }).then(parsePuzzle); }
  async puzzleAtRelease(year, day, { signal } = {}) {
    try { return await this.puzzle(year, day, { signal }); }
    catch (error) {
      // Only this direct release probe classifies 404 as possibly not unlocked.
      // Login failures, other HTTP errors, malformed HTML and network errors propagate.
      if (error.httpStatus === 404) error.code = 'PUZZLE_UNAVAILABLE';
      throw error;
    }
  }
  input(year, day) { return this.request(`/${year}/day/${day}/input`); }
  finalClaimPage(year, day) {
    if (!canBeFinalDay(year, day)) throw new Error('Not an eligible final day.');
    return this.request(`/${year}/day/${day}`).then(html => parseFinalClaimPage(html, year, day));
  }
  async submit(year, day, part, answer) {
    const html = await this.request(`/${year}/day/${day}/answer`, { level: String(part), answer });
    const result = parseSubmission(html);
    if (result.status !== 'unknown') return result;
    // PRG-style responses may be the puzzle page rather than a verdict article.
    // Only an authenticated page containing this exact accepted answer proves success.
    const $ = load(html);
    if ($('.user').length && $('article.day-desc').length) {
      const puzzle = parsePuzzle(html);
      if (puzzle.answers[part - 1] === answer) return { status: 'correct', text: 'Accepted answer confirmed on authenticated puzzle page after submission.' };
      return { status: 'reconcile', text: 'Puzzle page returned without confirmation of this answer; inspect online state before any retry.' };
    }
    return result;
  }
}
