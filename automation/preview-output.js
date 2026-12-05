import { output as ui } from './output.js';

// Static fixtures only. Never import clients, workers, or credential loaders here.
ui.info('STATIC PREVIEW: all events below are examples, not a real run.');
ui.title('AoC / Setup');
ui.info('Local only; no network requests, model calls, or system environment changes.');
ui.section('1/4  AoC session');
ui.detail('Browser DevTools > Application/Storage > Cookies > session');
ui.warn('Credentials are saved as PLAINTEXT in Git-ignored .aoc/credentials.json.');
ui.detail('POSIX mode 0600; on Windows, restrict directory ACLs.');
ui.detail('Example prompt (the cookie is never displayed):');
process.stdout.write(`${ui.prompt('AoC session cookie (hidden): ')}\n`);
ui.success('Cookie received; login has not been checked.');
ui.section('2/4  Tool identity');
ui.field('User-Agent', 'github.com/YOUR_NAME/AdventOfCode (contact: YOU@example.com)');
ui.section('3/4  Git author');
ui.field('Current name', 'Example Author');
ui.field('Current email', 'author@example.com');
ui.section('4/4  Review and save');
ui.field('Credentials', '.aoc/credentials.json');
ui.field('Git scope', 'This repository only');
ui.success('Example: credentials and local Git identity saved.');
ui.warn('Existing AOC_SESSION/AOC_USER_AGENT environment variables take precedence.');
ui.info('Example cancellation: credentials and Git configuration were not changed.');
ui.section('Next');
ui.detail('npm run aoc -- doctor --year 2024 --day 1');

ui.title('AoC / Solve 2024 / Day 12');
ui.field('Submission', 'Disabled');
ui.field('Git commit', 'Disabled');
ui.section('Part 1');
ui.run('Pi attempt 1/3');
ui.timing('generation_started at 2024-12-12T05:00:03.120Z part=1');
ui.success('Locally verified. Candidate and artifacts saved.');
ui.field('Cache', '.aoc/<account>/2024/12/');
ui.info('No AoC submission or Git commit. Local verification does not mean AoC has accepted the answer.');

ui.title('AoC / Rebuild and recovery');
ui.info('Isolated resumable run; old solutions and accepted answers are not supplied to Pi.');
ui.run('Revalidate saved candidate');
ui.success('Matched the accepted answer locally; no POST.');
ui.success('Published JavaScript solution and committed locally. No push performed.');

ui.title('AoC / Release waiting');
ui.field('Release', 'December 12 00:00 EST (UTC-5), 05:00 UTC');
ui.run('Time until direct puzzle request: 0h 1m 0s.');
ui.timing('prewarm_started at 2024-12-12T04:59:00.000Z (release -60000ms)');
ui.warn('Keep this process running; it cannot wake a sleeping computer.');
ui.warn('Release check 1/5: puzzle GET returned 404; retrying at the configured interval.');
ui.success('Puzzle available; handing the fetched statement to prepared Pi.');

ui.title('AoC / Submission and final star');
ui.run('Submitting to AoC (POST; will not auto-retry)');
ui.success('AoC acceptance confirmed.');
ui.run('Submitting the final-star form once; no model or guessed answer.');
ui.success('Final star confirmed after form submission.');
ui.warn('Alternate outcome: no eligible final-star form; nothing submitted.');

ui.title('AoC / Errors and cancellation');
ui.error('AoC session expired or login required.');
ui.detail('Refresh the cookie with: npm run aoc -- setup');
ui.error('Previous submission outcome uncertain. Check AoC manually; no automatic resubmission.');
ui.error('AoC cooldown active. Rerun after the reported cooldown time.');
ui.warn('Run cancelled; prepared Pi and pending HTTP work are being stopped.');

ui.title('AoC / Doctor, audit, and evaluation');
ui.info('Live report commands keep JSON on stdout and diagnostics on stderr.');
ui.success('Authenticated GET completed.');
ui.run('Evaluation: day 1 part 1, single');
ui.warn('Example evaluation result: wrong_answer; no answer value printed.');
ui.json({ example: true, authenticatedGet: 'ok', onlineComplete: false });
ui.note('End of static preview. No files, credentials, network, or Git settings were accessed.');
