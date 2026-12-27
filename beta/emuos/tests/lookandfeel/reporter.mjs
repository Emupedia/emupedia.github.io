// The test reporter of the Look and feel tests (node --test --test-reporter=reporter.mjs, run.mjs does that).
// Every line carries the time of day and the seconds since the start of the run, every test its duration, and at the end come a table with
// the time of every file (and how busy the machine was while it ran) and the slowest tests, so that how long things take is on record.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const pad = (number, width = 2) => String(number).padStart(width, '0');

// 19:41:07.123
export const clock = (date = new Date()) => `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
// 2026-12-12 19:41:07
export const dayAndClock = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${clock(date).slice(0, 8)}`;
// 842 ms, 12.4 s
export const duration = (ms) => (ms >= 1000 ? (ms / 1000).toFixed(1) + ' s' : Math.round(ms) + ' ms');

const cpuTimes = () => os.cpus().reduce((sum, cpu) => ({ idle: sum.idle + cpu.times.idle, total: sum.total + cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.irq + cpu.times.idle }), { idle: 0, total: 0 });
const busyPercent = (from, to) => (to.total > from.total ? Math.round(100 * (1 - (to.idle - from.idle) / (to.total - from.total))) : 0);
const shortName = (file) => String(file || '(run)').replace(/^.*[\\/]/, '');

export default async function* reporter(source) {
	const testsBegan = Date.now();
	// run.mjs says when the run began (before it started Chrome), so that its own lines and these lines count from the same moment
	const began = Number(process.env.LOOKANDFEEL_RUN_STARTED) || testsBegan;
	const stamp = () => `${clock()} +${((Date.now() - began) / 1000).toFixed(1).padStart(6)} s`;
	const files = new Map();
	const finished = [];
	const failures = [];
	let passed = 0;
	let failed = 0;
	let skipped = 0;
	let todo = 0;

	// for the runner (run.mjs), which keeps what each file did: how it ended, and how long every test took. It is written whenever a file is done (the next one starts)
	// and at the end, so that a run that is stopped halfway still leaves what its finished files did.
	const writeSummary = () => {
		if (!process.env.LOOKANDFEEL_IMPACT_DIR) {
			return;
		}

		const summary = { files: {}, tests: finished.slice() };

		files.forEach((row) => { summary.files[row.name] = { tests: row.tests, failed: row.failed, ms: row.last - row.first }; });

		try { fs.writeFileSync(path.join(process.env.LOOKANDFEEL_IMPACT_DIR, 'results.json'), JSON.stringify(summary)); } catch (error) { /* the run goes on without it */ }
	};

	const touch = (file) => {
		const key = shortName(file);
		let entry = files.get(key);

		if (!entry) {
			// every file before this one is done
			writeSummary();
			entry = { name: key, first: Date.now(), last: Date.now(), cpuFirst: cpuTimes(), cpuLast: cpuTimes(), tests: 0, failed: 0 };
			files.set(key, entry);
		}

		entry.last = Date.now();
		entry.cpuLast = cpuTimes();

		return entry;
	};

	yield `${stamp()}  start ${dayAndClock()}, node ${process.version}\n`;

	for await (const { type, data } of source) {
		if (type === 'test:start' && data.file) {
			touch(data.file);
		} else if (type === 'test:pass' || type === 'test:fail') {
			const entry = touch(data.file);
			const isSuite = data.details && data.details.type === 'suite';
			const indent = '  '.repeat(data.nesting || 0);
			const ms = data.details ? data.details.duration_ms : 0;
			// a test marked todo is expected to fail until what it describes is done: it runs, does not fail the suite, and is shown as a todo
			const isTodo = Boolean(data.todo) && type === 'test:fail';
			const mark = isTodo ? '☐' : type === 'test:fail' ? '✖' : data.skip ? '↷' : '✔';

			if (!isSuite) {
				entry.tests++;

				if (isTodo) { todo++; } else if (type === 'test:fail') { failed++; entry.failed++; } else if (data.skip) { skipped++; } else { passed++; }

				finished.push({ file: entry.name, name: data.name, ms, result: isTodo ? 'todo' : type === 'test:fail' ? 'failed' : data.skip ? 'skipped' : 'passed' });
			}

			yield `${stamp()}  ${indent}${mark} ${data.name} (${duration(ms)})\n`;

			if (type === 'test:fail' && !isTodo) {
				const error = data.details && data.details.error;
				const message = error ? String((error.cause && error.cause.message) || error.message || error).split('\n').filter((line) => line.trim()).slice(0, 6).join('\n') : 'failed';
				// a test (or suite) fails because one of its subtests failed: the cause is reported with that subtest, not again with the parent
				const onlyBecauseOfSubtests = error && error.failureType === 'subtestsFailed';

				if (!isSuite && !onlyBecauseOfSubtests) {
					failures.push({ file: entry.name, name: data.name, message });
					yield message.split('\n').map((line) => `${' '.repeat(stamp().length + 2)}${indent}  ${line}\n`).join('');
				}
			}
		} else if (type === 'test:stdout' || type === 'test:stderr') {
			const message = String(data.message).replace(/\s+$/, '');

			if (message) {
				yield `${stamp()}  ${type === 'test:stderr' ? '! ' : ''}${message.split('\n').join('\n' + ' '.repeat(stamp().length + 2))}\n`;
			}
		}
	}

	const total = Date.now() - testsBegan;
	const rows = Array.from(files.values());

	writeSummary();

	const width = Math.max(...rows.map((row) => row.name.length), 4);

	yield `\n${stamp()}  time per file (from its first to its last test; CPU = how busy the whole machine was meanwhile)\n`;

	for (const row of rows) {
		// the machine load over less than a second says nothing
		const cpu = row.last - row.first >= 1000 ? String(busyPercent(row.cpuFirst, row.cpuLast)).padStart(3) + '%' : '  - ';

		yield `${' '.repeat(stamp().length + 2)}${row.name.padEnd(width)}  ${String(row.tests).padStart(3)} tests  ${duration(row.last - row.first).padStart(7)}  CPU ${cpu}${row.failed ? '  FAILED ' + row.failed : ''}\n`;
	}

	yield `\n${stamp()}  slowest tests\n`;

	for (const slow of finished.sort((a, b) => b.ms - a.ms).slice(0, 10)) {
		yield `${' '.repeat(stamp().length + 2)}${duration(slow.ms).padStart(7)}  ${slow.file}: ${slow.name}\n`;
	}

	if (failures.length) {
		yield `\n${stamp()}  failed\n`;

		for (const failure of failures) {
			yield `${' '.repeat(stamp().length + 2)}${failure.file}: ${failure.name}\n${failure.message.split('\n').map((line) => `${' '.repeat(stamp().length + 6)}${line}\n`).join('')}`;
		}
	}

	yield `\n${stamp()}  ${passed + failed + skipped + todo} tests: ${passed} passed, ${failed} failed${skipped ? ', ' + skipped + ' skipped' : ''}${todo ? ', ' + todo + ' todo (known problems, they do not fail the run)' : ''}, ${duration(total)} (${dayAndClock()})\n`;
}
