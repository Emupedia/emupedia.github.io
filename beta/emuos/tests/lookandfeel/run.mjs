// Runs the Look and feel tests the way that is kind to the machine:
//   - ONE headless Chrome for the whole run (starting a Chrome costs seconds and a lot of CPU; each page only gets a context of its own in it,
//     see LOOKANDFEEL_CHROME_PORT in harness.mjs),
//   - the test files one after the other, never side by side,
//   - Chrome and the tests at below-normal priority, so the rest of the machine (and other sessions) keep running smoothly,
//   - a watchdog: when the whole machine stays at the CPU limit for too long, the run is stopped and everything it started is cleaned up,
//   - a time limit for the whole run, and nothing left behind (browser, helper processes, profile folder).
//
//   node tests/lookandfeel/run.mjs                 all test files
//   node tests/lookandfeel/run.mjs menu menufit    only the files whose name starts with one of these
//   node tests/lookandfeel/run.mjs --unit          only the files that need no browser
//   options: --max-cpu=90 (percent)  --patience=15 (seconds at the limit)  --limit=600 (seconds for the run)
//
// Every line of the output has the time of day and the seconds since the start, every test its duration, and the end has a table with the time of
// each file and the slowest tests (reporter.mjs). The output is also kept in last-run.log, and one line per run is added to run-history.log, both
// in this folder (git-ignored), so that how long the tests take is on record: read them before saying that something got faster or slower.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { clock, dayAndClock, duration } from './reporter.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const chromePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const args = process.argv.slice(2);
const option = (name, fallback) => {
	const hit = args.find((arg) => arg.startsWith('--' + name + '='));

	return hit ? Number(hit.split('=')[1]) : fallback;
};
const maxCpu = option('max-cpu', 90);
const patience = option('patience', 15);
const limit = option('limit', 600);
const unitOnly = args.includes('--unit');
const wanted = args.filter((arg) => !arg.startsWith('--'));
// every file in one node process (starting a process for each file costs about a second each); --isolate gives each file a process of its own again

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const killTree = (pid) => { try { spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' }); } catch (error) { /* already gone */ } };
const belowNormal = (pid) => { try { os.setPriority(pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (error) { /* the process is gone */ } };

const files = fs.readdirSync(here)
	.filter((name) => name.endsWith('.test.mjs'))
	.filter((name) => !unitOnly || !name.endsWith('.ui.test.mjs'))
	.filter((name) => !wanted.length || wanted.some((prefix) => name === prefix || name.startsWith(prefix + '.')))
	.sort();

if (!files.length) {
	console.error('no test file matches ' + (wanted.join(', ') || '(everything)'));
	process.exit(2);
}

// what the run prints (also into last-run.log), with the time of day and the seconds since the start like the reporter does
const began = Date.now();
const logFile = path.join(here, 'last-run.log');
const historyFile = path.join(here, 'run-history.log');
const log = fs.createWriteStream(logFile);
const say = (text, toError = false) => {
	const line = `${clock()} +${((Date.now() - began) / 1000).toFixed(1).padStart(6)} s  ${text}\n`;

	log.write(line);
	(toError ? process.stderr : process.stdout).write(line);
};

const needsBrowser = files.some((name) => name.endsWith('.ui.test.mjs'));
let chrome = null;
let tests = null;
let userDir = null;
let stopped = '';

const cpuTimes = () => os.cpus().reduce((sum, cpu) => ({ idle: sum.idle + cpu.times.idle, total: sum.total + cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.irq + cpu.times.idle }), { idle: 0, total: 0 });
const cleanUp = async () => {
	if (tests) { killTree(tests.pid); }
	if (chrome) { killTree(chrome.pid); }

	if (userDir) {
		// Chrome's helper processes may hold a file of the profile for a few seconds after they are killed
		for (let attempt = 0; attempt < 25; attempt++) {
			try { fs.rmSync(userDir, { recursive: true, force: true }); break; } catch (error) { await sleep(400); }
		}

		if (fs.existsSync(userDir)) {
			say('could not remove ' + userDir, true);
		}
	}
};

process.on('SIGINT', async () => { await cleanUp(); process.exit(130); });
process.on('SIGTERM', async () => { await cleanUp(); process.exit(143); });

const env = { ...process.env, LOOKANDFEEL_RUN_STARTED: String(began) };
const started = began;

if (needsBrowser) {
	const port = 9300 + Math.floor(Math.random() * 600);

	userDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lookandfeel-ui-'));
	chrome = spawn(chromePath, ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + userDir, '--window-size=1400,900', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync', 'about:blank'], { stdio: 'ignore' });
	belowNormal(chrome.pid);

	let ready = false;
	const chromeAsked = Date.now();

	for (let i = 0; i < 100 && chrome.exitCode === null && !ready; i++) {
		try { await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); ready = true; } catch (error) { await sleep(50); }
	}

	if (!ready) {
		say('Chrome did not answer on port ' + port, true);
		await cleanUp();
		process.exit(2);
	}

	say(`Chrome ready after ${duration(Date.now() - chromeAsked)} (port ${port})`);
	env.LOOKANDFEEL_CHROME_PORT = String(port);
}

say(`${dayAndClock()}, node ${process.version}, ${os.cpus().length} cores, machine CPU limit ${maxCpu}% for ${patience} s, time limit ${limit} s`);
say(`running ${files.length} file${files.length === 1 ? '' : 's'} one after the other${needsBrowser ? ' in one shared Chrome' : ''}: ${files.join(' ')}`);

tests = spawn(process.execPath, ['--test', '--test-reporter=' + pathToFileURL(path.join(here, 'reporter.mjs')).href, '--test-concurrency=1', '--test-timeout=60000', ...(process.argv.includes('--isolate') ? [] : ['--test-isolation=none']), ...files.map((name) => path.join(here, name))], { stdio: ['ignore', 'pipe', 'pipe'], env });
belowNormal(tests.pid);

// what the reporter prints already has its time stamps: show it as it comes and keep it in last-run.log
for (const stream of [tests.stdout, tests.stderr]) {
	stream.on('data', (chunk) => { process.stdout.write(chunk); log.write(chunk); });
}

// the watchdog: the CPU of the whole machine, once a second
let before = cpuTimes();
let busySince = 0;
let peak = 0;
let sum = 0;
let samples = 0;
const watchdog = setInterval(async () => {
	const now = cpuTimes();
	const total = now.total - before.total;
	const busy = total > 0 ? 100 * (1 - (now.idle - before.idle) / total) : 0;

	before = now;
	peak = Math.max(peak, busy);
	sum += busy;
	samples++;

	if (busy >= maxCpu) {
		busySince = busySince || Date.now();
	} else {
		busySince = 0;
	}

	if (busySince && Date.now() - busySince >= patience * 1000) {
		stopped = `the machine was at ${Math.round(busy)}% CPU for ${patience} s`;
	} else if (Date.now() - started >= limit * 1000) {
		stopped = `the run took longer than ${limit} s`;
	}

	if (stopped) {
		clearInterval(watchdog);
		say('STOPPED: ' + stopped, true);
		await cleanUp();
	}
}, 1000);

const code = await new Promise((resolve) => tests.on('exit', (exitCode) => resolve(exitCode)));

clearInterval(watchdog);
await cleanUp();

const seconds = (Date.now() - started) / 1000;
const verdict = stopped ? 'STOPPED (' + stopped + ')' : code === 0 ? 'ALL PASSED' : 'FAILED';
const average = samples ? Math.round(sum / samples) : 0;

say(`${verdict} in ${duration(seconds * 1000)}, CPU of the machine: average ${average}%, peak ${Math.round(peak)}%`);
// one line per run, to compare runs later: when, how it ended, how long, how busy the machine was, which Chrome, which files
fs.appendFileSync(historyFile, `${dayAndClock()} | ${verdict} | ${seconds.toFixed(1)} s | CPU avg ${average}% peak ${Math.round(peak)}% | ${needsBrowser ? 'shared Chrome' : 'no browser'} | ${files.length} files: ${wanted.length ? files.join(' ') : 'all'}\n`);
await new Promise((resolve) => log.end(resolve));
process.exit(stopped ? 3 : code === null ? 1 : code);
