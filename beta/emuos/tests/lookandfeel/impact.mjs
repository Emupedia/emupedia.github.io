// Which tests does a change affect? The runner (run.mjs) asks this module, so that a change runs the tests it can break and not the whole suite.
//
//   what changed        git: edited, staged, new, deleted and renamed files (changedFiles), optionally since a revision.
//   what a test uses    two kinds of evidence, joined:
//                       - read from the test's own source (staticDependencies): the files and folders it names, and what the modules it imports name,
//                       - recorded while the test ran (the harness writes it, mergeRecords joins it): every file its pages asked for, and for the scripts among
//                         them the lines that were run (V8 coverage, coverageToLines).
//   what that adds up to  selectTests: a test is picked when it never ran, failed last time, is itself changed, reads or loads a changed file, and for a script
//                       when a changed line is one the test ran (or sits right next to one): the old version of the script is kept (blob store) to find that out.
//
// What a test used last time is kept in .impact/map.json (git-ignored). A test that is not in it has never been seen and is always picked, so a map that is
// missing or cleared costs time, never a missed test. All paths here are relative to the site root (the repository), written with /.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export const repoRoot = path.resolve(here, '../../../..');
export const testsFolder = 'beta/emuos/tests/lookandfeel';
const emuosFolder = 'beta/emuos';
const unique = (list) => Array.from(new Set(list));
const slashes = (file) => file.split(path.sep).join('/');

// ---- what changed -------------------------------------------------------------------------------------------------------------------------------------------

const git = (cwd, args) => execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 }).toString();

// The files that differ from the last commit (staged or not, new ones too, a renamed file with both of its names), or from the revision "since".
export function changedFiles({ cwd = repoRoot, since = null } = {}) {
	const files = [];

	if (since) {
		try {
			git(cwd, ['rev-parse', '--verify', '--quiet', since + '^{commit}']);
		} catch (error) {
			throw new Error(`git does not know the revision ${since}`);
		}

		files.push(...git(cwd, ['diff', '--name-only', '-z', since]).split('\0'));
	}

	const parts = git(cwd, ['status', '--porcelain=v1', '-z', '--untracked-files=all']).split('\0');

	for (let i = 0; i < parts.length; i++) {
		const entry = parts[i];

		if (entry.length < 4) {
			continue;
		}

		files.push(entry.slice(3));

		// a rename or a copy is followed by the name it came from
		if (/[RC]/.test(entry.slice(0, 2))) {
			files.push(parts[++i]);
		}
	}

	return unique(files.filter(Boolean)).sort();
}

// ---- what a test names --------------------------------------------------------------------------------------------------------------------------------------

// The strings of a script, in order. Comments and regular expressions are skipped (a quote in them starts nothing), and a template with ${} gives its
// fixed parts: { text, dynamic: true } for each (the first one is the start of a path that is built from a variable).
export function stringLiterals(source) {
	const found = [];
	const length = source.length;
	const regexAfter = new Set(['', '(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^']);
	const regexWords = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do']);
	let last = '';
	let lastWord = '';

	const readEscape = (i) => ({ text: source[i + 1] === undefined ? '' : source[i + 1], next: i + 2 });
	const scanQuoted = (start) => {
		const quote = source[start];
		let text = '';
		let i = start + 1;

		while (i < length && source[i] !== quote && source[i] !== '\n') {
			if (source[i] === '\\') {
				const escape = readEscape(i);

				text += escape.text;
				i = escape.next;
			} else {
				text += source[i++];
			}
		}

		found.push({ text, dynamic: false });

		return i + 1;
	};
	const scanRegex = (start) => {
		let i = start + 1;
		let inClass = false;

		while (i < length && source[i] !== '\n') {
			if (source[i] === '\\') {
				i += 2;
			} else if (source[i] === '[') {
				inClass = true;
				i++;
			} else if (source[i] === ']') {
				inClass = false;
				i++;
			} else if (source[i] === '/' && !inClass) {
				i++;

				while (/[a-z]/i.test(source[i] || '')) {
					i++;
				}

				return i;
			} else {
				i++;
			}
		}

		return i;
	};
	let scanCode;
	const scanTemplate = (start) => {
		let text = '';
		let dynamic = false;
		let i = start + 1;

		while (i < length && source[i] !== '`') {
			if (source[i] === '\\') {
				const escape = readEscape(i);

				text += escape.text;
				i = escape.next;
			} else if (source[i] === '$' && source[i + 1] === '{') {
				found.push({ text, dynamic: true });
				text = '';
				dynamic = true;
				i = scanCode(i + 2, true);
			} else {
				text += source[i++];
			}
		}

		found.push({ text, dynamic });

		return i + 1;
	};

	// reads code up to the end of the script, or (inside ${ }) up to the } that closes it; returns where it stopped
	scanCode = (start, inTemplate) => {
		let depth = 0;
		let i = start;

		while (i < length) {
			const ch = source[i];

			if (ch === '/' && source[i + 1] === '/') {
				while (i < length && source[i] !== '\n') {
					i++;
				}
			} else if (ch === '/' && source[i + 1] === '*') {
				const end = source.indexOf('*/', i + 2);

				i = end < 0 ? length : end + 2;
			} else if (ch === '/' && (regexAfter.has(last) || regexWords.has(lastWord))) {
				i = scanRegex(i);
				last = '/';
				lastWord = '';
			} else if (ch === '\'' || ch === '"') {
				i = scanQuoted(i);
				last = '"';
				lastWord = '';
			} else if (ch === '`') {
				i = scanTemplate(i);
				last = '"';
				lastWord = '';
			} else {
				if (ch === '{') {
					depth++;
				} else if (ch === '}') {
					if (inTemplate && depth === 0) {
						return i + 1;
					}

					depth--;
				}

				if (/\s/.test(ch)) {
					i++;
					continue;
				}

				if (/[A-Za-z0-9_$]/.test(ch)) {
					const begin = i;

					while (i < length && /[A-Za-z0-9_$]/.test(source[i])) {
						i++;
					}

					lastWord = source.slice(begin, i);
					last = 'a';
					continue;
				}

				last = ch;
				lastWord = '';
				i++;
			}
		}

		return i;
	};

	scanCode(0, false);

	return found;
}

// What a literal can be as a path: a file or a folder that exists (candidates are relative paths or addresses of the site; the bases are absolute folders)
const addressOfSite = /^https?:\/\/[^/]+\/(.*)$/;
const looksLikePath = (text) => text.length >= 3 && text.length <= 240 && !/[\n\r*?<>|"]/.test(text) && (text.includes('/') || /\.[A-Za-z0-9]{1,6}$/.test(text));
const isModule = (file) => /\.(mjs|js|cjs)$/.test(file);
// the harness is imported by every page test and only names the catalogs it can serve: what a page test uses is recorded when it runs, not read from there
const notFollowed = new Set(['harness.mjs', 'reporter.mjs', 'run.mjs', 'impact.mjs', 'mutations.mjs']);

// The files and folders a test (and the helper modules it imports) names in its source: { files: Set, dirs: Set, walks: boolean }, relative to the site root, the test itself included.
export function staticDependencies(testFile, { root = repoRoot } = {}) {
	const files = new Set();
	const dirs = new Set();
	const visited = new Set();
	const inside = (absolute) => { const relative = path.relative(root, absolute); return relative && !relative.startsWith('..') && !path.isAbsolute(relative); };
	const exists = (absolute) => { try { return fs.statSync(absolute); } catch (error) { return null; } };

	const visit = (file) => {
		if (visited.has(file)) {
			return;
		}

		visited.add(file);
		files.add(file);

		let text;

		try { text = fs.readFileSync(path.join(root, file), 'utf8'); } catch (error) { return; }

		const literals = [];

		for (const literal of stringLiterals(text)) {
			let name = literal.text;

			// the start of a path that a variable finishes names the folder before it
			if (literal.dynamic) {
				name = name.includes('/') ? name.slice(0, name.lastIndexOf('/') + 1) : '';
			}

			if (looksLikePath(name)) {
				literals.push(name);
			}
		}

		const fixed = [path.join(root, emuosFolder), root, path.dirname(path.join(root, file))];
		const bases = new Set(fixed.map((base) => path.resolve(base)));
		const hits = new Map();
		const resolveAgainst = (base, name) => {
			const candidates = [path.resolve(base, name)];
			const address = addressOfSite.exec(name);

			if (address) {
				candidates.push(path.resolve(root, address[1]));
			}

			for (const candidate of candidates) {
				const stat = inside(candidate) && !bases.has(candidate) ? exists(candidate) : null;

				if (stat) {
					hits.set(candidate, { directory: stat.isDirectory(), relativeImport: /^\.\.?\//.test(name) });
				}
			}
		};

		fixed.forEach((base) => literals.forEach((name) => resolveAgainst(base, name)));

		// what is joined from a folder the test named before: 'a.png' from the folder it got as 'assets/images/logo'
		const named = Array.from(hits).filter(([, hit]) => hit.directory).map(([absolute]) => absolute);

		// (a name that climbs up, "../..", is read from where the code stands, not from a folder it named)
		named.forEach((base) => literals.forEach((name) => !name.startsWith('/') && !name.startsWith('.') && resolveAgainst(base, name)));

		for (const [absolute, hit] of hits) {
			const relative = slashes(path.relative(root, absolute));

			if (hit.directory) {
				dirs.add(relative);
			} else {
				files.add(relative);

				// a helper module of the tests or a script of the site tools is read the same way (the page's own scripts are not: they are what is under test)
				if (hit.relativeImport && isModule(relative) && /^(beta\/emuos\/(tests\/lookandfeel|scripts)\/)/.test(relative) && !notFollowed.has(path.basename(relative))) {
					visit(relative);
				}
			}
		}
	};

	visit(testFile);

	// A test that lists folders and names no file or folder (a walk over the whole site, such as the guard against an old name) reads everything: any change can matter to it
	let own = '';

	try { own = fs.readFileSync(path.join(root, testFile), 'utf8'); } catch (error) { /* a test that is not there lists nothing */ }

	const walks = /\breaddirSync\s*\(/.test(own) && dirs.size === 0 && Array.from(files).every((file) => file === testFile || /^beta\/emuos\/(tests\/lookandfeel|scripts)\//.test(file));

	return { files, dirs, walks };
}

// ---- which lines of a script ran ----------------------------------------------------------------------------------------------------------------------------

// Joins ranges of lines that overlap or touch: [[5,6],[1,2],[3,3]] is [[1,3],[5,6]].
export function unionRanges(ranges) {
	const sorted = ranges.map(([from, to]) => [from, to]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	const joined = [];

	for (const range of sorted) {
		const previous = joined[joined.length - 1];

		if (previous && range[0] <= previous[1] + 1) {
			previous[1] = Math.max(previous[1], range[1]);
		} else {
			joined.push(range);
		}
	}

	return joined;
}

// The lines of a script that V8 says ran, as ranges of line numbers (from 1). "functions" is the answer of Profiler.takePreciseCoverage for the script (detailed): ranges
// that lie inside each other, the inner one overriding the outer one, a count of 0 for a block that did not run. A line counts as run when any character on it that is not
// white space ran (a comment inside a block that ran counts too: the change of a comment is judged apart, see linesTouched).
export function coverageToLines(source, functions) {
	const text = source.replace(/^\uFEFF/, '');
	const counts = new Int32Array(text.length).fill(-1);
	const ranges = functions.flatMap((fn) => fn.ranges);

	ranges.sort((a, b) => (b.endOffset - b.startOffset) - (a.endOffset - a.startOffset));

	for (const range of ranges) {
		counts.fill(range.count, Math.max(0, range.startOffset), Math.min(text.length, range.endOffset));
	}

	const covered = [];
	let line = 1;
	let ran = false;

	for (let i = 0; i < text.length; i++) {
		if (text[i] === '\n') {
			if (ran) {
				covered.push([line, line]);
			}

			line++;
			ran = false;
		} else if (!ran && counts[i] > 0 && !/\s/.test(text[i])) {
			ran = true;
		}
	}

	if (ran) {
		covered.push([line, line]);
	}

	return unionRanges(covered);
}

// The style rules of a style sheet, as [start, end, where the declarations begin] offsets: every rule with a selector, also inside @media and the like, but not what an at-rule holds that is not a style rule
// (@font-face, @keyframes with their steps, @page) and not a rule inside a rule. Comments, strings and url(...) are read as what they are, so a brace in them is not one.
export function cssRuleRanges(text) {
	const rules = [];
	const stack = [];
	const containers = new Set(['media', 'supports', 'layer', 'container', 'document', '-moz-document', 'scope']);
	let preludeStart = -1;
	let parentheses = 0;

	for (let i = 0; i < text.length; i++) {
		const ch = text[i];

		if (ch === '/' && text[i + 1] === '*') {
			const close = text.indexOf('*/', i + 2);

			i = close < 0 ? text.length : close + 1;
		} else if (ch === '"' || ch === '\'') {
			if (preludeStart < 0) {
				preludeStart = i;
			}

			for (i++; i < text.length && text[i] !== ch && text[i] !== '\n'; i++) {
				if (text[i] === '\\') {
					i++;
				}
			}
		} else if (ch === '(') {
			parentheses++;

			if (preludeStart < 0) {
				preludeStart = i;
			}
		} else if (ch === ')') {
			parentheses = Math.max(0, parentheses - 1);
		} else if (parentheses > 0) {
			continue;
		} else if (ch === '{') {
			const prelude = text.slice(preludeStart < 0 ? i : preludeStart, i).trim();
			const outer = stack[stack.length - 1];
			let kind = 'other';

			if (prelude.startsWith('@')) {
				kind = containers.has((/^@([\w-]+)/.exec(prelude) || [])[1]) && (!outer || outer.kind === 'container') ? 'container' : 'other';
			} else if (!outer || outer.kind === 'container') {
				kind = 'rule';
			}

			stack.push({ kind, start: preludeStart < 0 ? i : preludeStart, body: i + 1 });
			preludeStart = -1;
		} else if (ch === '}') {
			const block = stack.pop();

			if (block && block.kind === 'rule') {
				rules.push([block.start, i + 1, block.body]);
			}

			preludeStart = -1;
		} else if (ch === ';') {
			preludeStart = -1;
		} else if (preludeStart < 0 && !/\s/.test(ch)) {
			preludeStart = i;
		}
	}

	return rules;
}

// The lines of a style sheet that count as run: every line, except those that hold only the declarations of style rules that no element matched. "used" are the ranges that Chrome names as the
// rules that an element matched ({ startOffset, endOffset }; Chrome names only these). A rule counts as used when a range of Chrome overlaps it. What is not the
// declarations of an unused style rule (selectors, comments, @media and @font-face lines, braces, @keyframes) always counts: Chrome says nothing about it, and a change there can matter to any page that loads the sheet.
export function cssUsageToLines(text, used) {
	const source = text.replace(/^\uFEFF/, '');
	const dead = new Uint8Array(source.length);

	for (const [start, end, body] of cssRuleRanges(source)) {
		// only the declarations of a rule that nothing matched: not its selector (a change of it can make the rule match), not its braces
		if (!used.some((range) => range.startOffset < end && range.endOffset > start)) {
			dead.fill(1, body, end - 1);
		}
	}

	const covered = [];
	let line = 1;
	let ran = false;

	for (let i = 0; i < source.length; i++) {
		if (source[i] === '\n') {
			if (ran) {
				covered.push([line, line]);
			}

			line++;
			ran = false;
		} else if (!ran && !dead[i] && !/\s/.test(source[i])) {
			ran = true;
		}
	}

	if (ran) {
		covered.push([line, line]);
	}

	return unionRanges(covered);
}

// ---- what changed in a script -------------------------------------------------------------------------------------------------------------------------------

// The hunks of a diff made without context (git diff -U0): { oldStart, oldCount, newStart, newCount, removed, added }. For a hunk that adds lines only (oldCount 0)
// oldStart is the line after which they come.
export function parseHunks(diff) {
	const hunks = [];
	let current = null;

	for (const line of diff.split('\n')) {
		const header = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);

		if (header) {
			current = { oldStart: Number(header[1]), oldCount: header[2] === undefined ? 1 : Number(header[2]), newStart: Number(header[3]), newCount: header[4] === undefined ? 1 : Number(header[4]), removed: [], added: [] };
			hunks.push(current);
		} else if (current && line.startsWith('-')) {
			current.removed.push(line.slice(1));
		} else if (current && line.startsWith('+')) {
			current.added.push(line.slice(1));
		}
	}

	return hunks;
}

// What differs between two texts, as hunks in the line numbers of the old one (git compares them, which is exact and fast).
export function diffHunks(oldText, newText) {
	if (oldText === newText) {
		return [];
	}

	const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'impact-diff-'));

	try {
		fs.writeFileSync(path.join(folder, 'old'), oldText);
		fs.writeFileSync(path.join(folder, 'new'), newText);

		const result = spawnSync('git', ['diff', '--no-index', '--no-color', '--no-ext-diff', '--text', '--unified=0', 'old', 'new'], { cwd: folder, maxBuffer: 64 * 1024 * 1024 });

		// 0: equal, 1: different
		if (result.status !== 0 && result.status !== 1) {
			throw new Error('git diff failed: ' + String(result.stderr));
		}

		return parseHunks(String(result.stdout));
	} finally {
		fs.rmSync(folder, { recursive: true, force: true });
	}
}

// Is one of the changes in code that a test ran? "covered" are the ranges of lines the test ran (in the old file). A change of lines that ran, a line removed that ran, and a line added
// right inside or next to what ran count; a change of comments and empty lines only does not.
export function linesTouched(hunks, covered) {
	const ran = (line) => covered.some(([from, to]) => line >= from && line <= to);
	const cosmetic = (lines) => lines.every((line) => { const text = line.trim(); return text === '' || text.startsWith('//') || (text.startsWith('/*') && text.indexOf('*/') === text.length - 2); });

	for (const hunk of hunks) {
		if (cosmetic(hunk.removed) && cosmetic(hunk.added)) {
			continue;
		}

		if (hunk.oldCount === 0) {
			// lines added after the line oldStart: between that one and the next
			if (ran(hunk.oldStart) || ran(hunk.oldStart + 1)) {
				return true;
			}
		} else {
			for (let line = hunk.oldStart; line < hunk.oldStart + hunk.oldCount; line++) {
				if (ran(line)) {
					return true;
				}
			}
		}
	}

	return false;
}

// The hunks that turn the script as a test last saw it (kept under its fingerprint in the blob folder) into what is in the working tree now, or null when that
// cannot be told (the old version was not kept, the file is gone): the whole file then counts as changed.
export function hunksFromBlobs({ blobs, root = repoRoot }) {
	return (file, sha) => {
		try {
			return diffHunks(fs.readFileSync(path.join(blobs, sha), 'utf8'), fs.readFileSync(path.join(root, file), 'utf8'));
		} catch (error) {
			return null;
		}
	};
}

// ---- what a test did, joined --------------------------------------------------------------------------------------------------------------------------------

// The records that the pages of one test file left ({ served: [files], scripts: { file: { sha, lines } } }) as one. A script whose version differs between the records (the file was
// changed while the run was on), or that one page asked for and did not get lines of, has no lines: it counts as a whole file.
export function mergeRecords(records) {
	const served = new Set();
	const scripts = {};
	const spoiled = new Set();

	for (const record of records) {
		(record.served || []).forEach((file) => served.add(file));

		for (const [file, script] of Object.entries(record.scripts || {})) {
			served.add(file);

			if (scripts[file] && scripts[file].sha !== script.sha) {
				spoiled.add(file);
			} else if (scripts[file]) {
				scripts[file].lines = unionRanges(scripts[file].lines.concat(script.lines));
			} else {
				scripts[file] = { sha: script.sha, lines: unionRanges(script.lines) };
			}
		}
	}

	for (const record of records) {
		for (const file of record.served || []) {
			if (scripts[file] && !(record.scripts && record.scripts[file]) && /\.(m?js|css)$/.test(file)) {
				spoiled.add(file);
			}
		}
	}

	spoiled.forEach((file) => delete scripts[file]);

	return { served: Array.from(served).sort(), scripts };
}

// ---- what to run --------------------------------------------------------------------------------------------------------------------------------------------

// tests:   { name: { files: Set, dirs: Set, walks?: boolean } }   what each test names in its source (staticDependencies)
// learned: { name: { result, served: [files], scripts: { file: { sha, lines } } } }   what each test did the last time it ran (the map)
// changed: [files]   hunksFor(file, sha): the hunks from the version of the script the test saw to now, or null when that cannot be told
// Returns { selected: Map(name -> reasons), skipped: [names], unmatched: [changed files that no test reads or loads] }
export function selectTests({ tests, learned, changed, hunksFor }) {
	const selected = new Map();
	const used = new Set();
	const inFolder = (file, folder) => file.startsWith(folder + '/');

	for (const name of Object.keys(tests).sort()) {
		const { files, dirs } = tests[name];
		const entry = learned[name];
		const served = new Set(entry ? entry.served : []);
		const reasons = [];

		if (!entry) {
			reasons.push('never run');
		} else if (entry.result !== 'passed') {
			reasons.push('failed the last time');
		}

		for (const file of changed) {
			const folder = Array.from(dirs).find((dir) => inFolder(file, dir));

			if (tests[name].walks) {
				used.add(file);
				reasons.push(file + ' (the test reads every file of the site)');
			} else if (files.has(file)) {
				used.add(file);
				reasons.push(file === name || file.endsWith('/' + name) ? file + ' (the test itself)' : file + ' (named by the test)');
			} else if (folder) {
				used.add(file);
				reasons.push(file + ' (in ' + folder + ', which the test reads)');
			} else if (served.has(file)) {
				used.add(file);

				const script = entry.scripts && entry.scripts[file];

				if (!script) {
					reasons.push(file + ' (loaded by the page)');
				} else {
					const hunks = hunksFor(file, script.sha);

					if (hunks === null) {
						reasons.push(file + ' (loaded by the page, the old version is gone, so the whole file counts)');
					} else if (linesTouched(hunks, script.lines)) {
						reasons.push(file + ' (lines the page ran)');
					}
				}
			}
		}

		if (reasons.length) {
			selected.set(name, reasons);
		}
	}

	// a file that a test names or loads is "used" even when its own change did not pick the test (a script changed where the test did not run)
	for (const name of Object.keys(tests)) {
		const entry = learned[name];
		const served = new Set(entry ? entry.served : []);

		changed.forEach((file) => { if (tests[name].files.has(file) || Array.from(tests[name].dirs).some((dir) => inFolder(file, dir)) || served.has(file)) { used.add(file); } });
	}

	return { selected, skipped: Object.keys(tests).sort().filter((name) => !selected.has(name)), unmatched: changed.filter((file) => !used.has(file)) };
}

// ---- what was learned ---------------------------------------------------------------------------------------------------------------------------------------

export const emptyMap = () => ({ version: 1, tests: {} });

export function readMap(file) {
	try {
		const map = JSON.parse(fs.readFileSync(file, 'utf8'));

		return map && map.version === 1 && map.tests && typeof map.tests === 'object' ? map : emptyMap();
	} catch (error) {
		return emptyMap();
	}
}

// written whole or not at all: another run may read the map while this one writes it
export function writeMap(file, map) {
	fs.mkdirSync(path.dirname(file), { recursive: true });

	const partial = file + '.' + process.pid + '.tmp';

	fs.writeFileSync(partial, JSON.stringify(map));
	fs.renameSync(partial, file);
}
