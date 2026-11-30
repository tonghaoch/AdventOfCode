import { load } from 'cheerio';
import { aocNetworkError } from './network-error.js';
import { completedEventYear } from './finale.js';

export function parseCalendar(html, year) {
  const $ = load(html);
  const days = new Set();
  $('a[href]').each((_, el) => {
    const match = $(el).attr('href').match(new RegExp(`^/${year}/day/(\\d+)$`));
    if (match) days.add(Number(match[1]));
  });
  return [...days].sort((a, b) => a - b);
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
  return { articles, answers, complete, ...(eventYear !== null ? { eventYear } : {}) };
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

export class AocClient {
  constructor({ session, userAgent, fetchImpl = fetch, interval = 3000, onRedirect = () => {} }) {
    if (!session || !/^[a-zA-Z0-9]+$/.test(session)) throw new Error('Set AOC_SESSION to your session cookie value.');
    if (!userAgent || /[\r\n]/.test(userAgent)) throw new Error('Set AOC_USER_AGENT with a contact URL or email.');
    this.session = session;
    this.userAgent = userAgent;
    this.fetch = fetchImpl;
    this.interval = interval;
    this.last = 0;
    this.onRedirect = onRedirect;
  }
  async request(path, body) {
    await new Promise(resolve => setTimeout(resolve, Math.max(0, this.last + this.interval - Date.now())));
    this.last = Date.now();
    let method = body ? 'POST' : 'GET';
    let url = new URL(path, 'https://adventofcode.com');
    if (url.origin !== 'https://adventofcode.com' || url.username || url.password) throw new Error('Unsafe AoC request URL');
    let response;
    const signal = AbortSignal.timeout(30000);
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
    if (!response.ok) throw new Error(`AoC ${method} ${path}: HTTP ${response.status}; stopped without retry.`);
    let text;
    try { text = await response.text(); }
    catch (error) { throw aocNetworkError(error, method, path, 'reading response body'); }
    if (/Please log in|Puzzle inputs differ by user/.test(text)) throw new Error('AoC session expired or login required.');
    if (!body && !path.endsWith('/input') && !load(text)('.user').length) throw new Error('AoC did not confirm authenticated user.');
    return text;
  }
  calendar(year) { return this.request(`/${year}`).then(html => parseCalendar(html, year)); }
  puzzle(year, day) { return this.request(`/${year}/day/${day}`).then(parsePuzzle); }
  input(year, day) { return this.request(`/${year}/day/${day}/input`); }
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
