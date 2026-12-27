// The part of the runner that picks the tests a change can affect (impact.mjs): which files git says changed, which files a test reads or loads,
// which lines of a script a test runs, and what that adds up to. No browser, a real git repository in a temporary folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { changedFiles, coverageToLines, cssUsageToLines, diffHunks, linesTouched, mergeRecords, parseHunks, readMap, selectTests, staticDependencies, stringLiterals, unionRanges, writeMap } from './impact.mjs';

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'impact-test-'));
const write = (root, file, text) => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), text); };
const git = (root, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] }).toString();

test('changedFiles lists what git sees as changed: edited, staged, new, deleted and renamed (both names)', () => {
	const root = temp();

	try {
		git(root, 'init', '-q');
		['edited.txt', 'staged.txt', 'gone.txt', 'old-name.txt', 'same.txt'].forEach((name, index) => write(root, 'dir/' + name, 'line ' + index + '\n'.repeat(1) + 'more text so that a rename is recognised\n'.repeat(6)));
		git(root, 'add', '.');
		git(root, 'commit', '-q', '-m', 'first');
		write(root, 'dir/edited.txt', 'changed\n');
		write(root, 'dir/staged.txt', 'staged\n');
		git(root, 'add', 'dir/staged.txt');
		write(root, 'dir/new file.txt', 'new\n');
		fs.rmSync(path.join(root, 'dir/gone.txt'));
		git(root, 'mv', 'dir/old-name.txt', 'dir/new-name.txt');

		assert.deepEqual(changedFiles({ cwd: root }), ['dir/edited.txt', 'dir/gone.txt', 'dir/new file.txt', 'dir/new-name.txt', 'dir/old-name.txt', 'dir/staged.txt']);
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});

test('changedFiles with a revision lists what changed since then, and a clean tree lists nothing', () => {
	const root = temp();

	try {
		git(root, 'init', '-q');
		write(root, 'a.txt', 'one\n');
		write(root, 'b.txt', 'one\n');
		git(root, 'add', '.');
		git(root, 'commit', '-q', '-m', 'first');
		write(root, 'b.txt', 'two\n');
		git(root, 'commit', '-q', '-am', 'second');

		assert.deepEqual(changedFiles({ cwd: root }), []);
		assert.deepEqual(changedFiles({ cwd: root, since: 'HEAD~1' }), ['b.txt']);

		write(root, 'a.txt', 'two\n');

		assert.deepEqual(changedFiles({ cwd: root, since: 'HEAD~1' }), ['a.txt', 'b.txt']);
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});

test('changedFiles: a revision that does not exist is an error, not "nothing changed"', () => {
	const root = temp();

	try {
		git(root, 'init', '-q');
		write(root, 'a.txt', 'one\n');
		git(root, 'add', '.');
		git(root, 'commit', '-q', '-m', 'first');

		assert.throws(() => changedFiles({ cwd: root, since: 'no-such-revision' }), /no-such-revision/);
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});

test('stringLiterals reads the strings of a script, not the quotes in its comments or regular expressions', () => {
	const source = [
		"const a = 'assets/js/one.js';",
		'const b = "assets/js/two.js"; // it\'s a "comment" with quotes',
		'/* a block comment with \'quotes\' */',
		"const re = /['\"]?([^'\")]+?)['\"]?/g;",
		'const c = `assets/pictures/${name}/three.png`;',
		"const d = 'with \\' escaped';",
		"const e = `nested ${ `inner/four.js` } done`;"
	].join('\n');
	const found = stringLiterals(source).map((literal) => literal.text);

	assert.ok(found.includes('assets/js/one.js'));
	assert.ok(found.includes('assets/js/two.js'));
	assert.ok(found.includes('assets/pictures/'), 'the static start of a template: ' + JSON.stringify(found));
	assert.ok(found.includes('/three.png'));
	assert.ok(found.includes("with ' escaped"));
	assert.ok(found.includes('inner/four.js'));
	assert.ok(!found.some((text) => /comment|quotes/.test(text)), 'nothing from the comments: ' + JSON.stringify(found));
	assert.ok(!found.some((text) => text.includes('[^')), 'nothing from the regular expression: ' + JSON.stringify(found));
});

// a small copy of the repository's shape: the site root, beta/emuos with the page, and the Look and feel tests
const site = () => {
	const root = temp();

	write(root, 'beta/emuos/assets/js/used.js', 'module.exports = 1;\n');
	write(root, 'beta/emuos/assets/js/other.js', 'module.exports = 2;\n');
	write(root, 'beta/emuos/assets/pictures/logo/a.png', 'png');
	write(root, 'beta/emuos/assets/data/catalog.json', '{}');
	write(root, 'beta/emuos/page.html', '<html></html>');
	write(root, 'site-icon.ico', 'ico');
	write(root, 'beta/emuos/scripts/tool.mjs', "import fs from 'node:fs';\nexport default fs.readFileSync(new URL('../assets/data/catalog.json', import.meta.url));\n");
	write(root, 'beta/emuos/tests/lookandfeel/helper.mjs', "export const config = 'assets/js/other.js';\n");

	return root;
};

test('staticDependencies finds the files and folders a test names, also when it joins them from a folder it named before', () => {
	const root = site();

	try {
		write(root, 'beta/emuos/tests/lookandfeel/a.test.mjs', [
			"import path from 'node:path';",
			"import fs from 'node:fs';",
			"import tool from '../../scripts/tool.mjs';",
			"import { config } from './helper.mjs';",
			"const emuos = path.resolve(here, '../..');",
			"const site = path.resolve(emuos, '../..');",
			"const logos = path.join(emuos, 'assets/pictures/logo');",
			"const used = createRequire(import.meta.url)('../../assets/js/used.js');",
			"fs.readFileSync(path.join(logos, 'a.png'));",
			"fs.readFileSync(path.join(site, 'site-icon.ico'));",
			"fs.readFileSync(path.join(emuos, 'page.html'));",
			"const words = ['assets', 'scripts', 'data', 'plain'];"
		].join('\n'));

		const deps = staticDependencies('beta/emuos/tests/lookandfeel/a.test.mjs', { root });

		assert.ok(deps.files.has('beta/emuos/tests/lookandfeel/a.test.mjs'), 'the test itself');
		assert.ok(deps.files.has('beta/emuos/assets/js/used.js'), 'a module it requires');
		assert.ok(deps.files.has('beta/emuos/assets/pictures/logo/a.png'), 'a file joined from a folder it named');
		assert.ok(deps.files.has('site-icon.ico'), 'a file of the site root');
		assert.ok(deps.files.has('beta/emuos/page.html'));
		assert.ok(deps.files.has('beta/emuos/tests/lookandfeel/helper.mjs'), 'a helper module it imports');
		assert.ok(deps.files.has('beta/emuos/scripts/tool.mjs'), 'a script it imports');
		assert.ok(deps.files.has('beta/emuos/assets/js/other.js'), 'what the helper names, through the helper');
		assert.ok(deps.files.has('beta/emuos/assets/data/catalog.json'), 'what the imported script reads');
		assert.ok(deps.dirs.has('beta/emuos/assets/pictures/logo'), 'a folder it names');
		// (the names are put together: written out, they would be looked up in the real repository and make this test depend on its folders)
		const bare = ['assets', 'scripts'].map((name) => ['beta', 'emuos', name].join('/'));

		assert.ok(![...deps.files, ...deps.dirs].some((name) => bare.includes(name)), 'a bare word that happens to be a folder name is not a dependency');
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});

test('staticDependencies: the start of a path that is built from a variable names the folder, and an address of the site names its file', () => {
	const root = site();

	try {
		write(root, 'beta/emuos/tests/lookandfeel/b.test.mjs', [
			'const one = path.join(emuos, `assets/pictures/logo/${key}-xmas.svg`);',
			"const two = url.startsWith('https://emupedia.net/') ? path.join(site, url.slice('https://emupedia.net/'.length)) : '';",
			"const three = 'https://emupedia.net/beta/emuos/assets/js/used.js';"
		].join('\n'));

		const deps = staticDependencies('beta/emuos/tests/lookandfeel/b.test.mjs', { root });

		assert.ok(deps.dirs.has('beta/emuos/assets/pictures/logo'), 'the folder before the variable');
		assert.ok(deps.files.has('beta/emuos/assets/js/used.js'), 'an address of the site');
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});

test('staticDependencies: a test that walks a folder tree and names no file depends on the whole tree', () => {
	const root = site();

	try {
		write(root, 'beta/emuos/tests/lookandfeel/walker.test.mjs', [
			"import fs from 'node:fs';",
			"const emuos = path.resolve(here, '../..');",
			"const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => entry.isDirectory() && walk(path.join(dir, entry.name)));",
			'walk(emuos);'
		].join('\n'));
		write(root, 'beta/emuos/tests/lookandfeel/lister.test.mjs', "const list = fs.readdirSync(path.join(emuos, 'assets/pictures/logo'));\n");

		assert.equal(staticDependencies('beta/emuos/tests/lookandfeel/walker.test.mjs', { root }).walks, true, 'it lists folders and names nothing');
		assert.equal(staticDependencies('beta/emuos/tests/lookandfeel/lister.test.mjs', { root }).walks, false, 'it names the folder it lists');
		assert.equal(staticDependencies('beta/emuos/tests/lookandfeel/a.test.mjs', { root }).walks, false, 'a test that lists nothing (a missing file reads as nothing)');
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});

const source = ['var a = 1;', 'function used() {', '\treturn 2;', '}', 'function unused() {', '\treturn 3;', '}', '', 'used();'].join('\n');
const offset = (line) => source.split('\n').slice(0, line - 1).reduce((sum, text) => sum + text.length + 1, 0);

test('coverageToLines: the lines of the ranges that ran, without the blocks that did not, and an inner block that ran inside one that did not', () => {
	const functions = [
		{ functionName: '', ranges: [{ startOffset: 0, endOffset: source.length, count: 1 }] },
		{ functionName: 'unused', ranges: [{ startOffset: offset(5), endOffset: offset(8) - 1, count: 0 }] }
	];

	assert.deepEqual(coverageToLines(source, functions), [[1, 4], [9, 9]]);

	// a function that never ran, with a block inside it that did (a callback the test runs through another path is not that, but V8 reports it so)
	const inner = [
		{ functionName: '', ranges: [{ startOffset: 0, endOffset: source.length, count: 1 }] },
		{ functionName: 'unused', ranges: [{ startOffset: offset(5), endOffset: offset(8) - 1, count: 0 }, { startOffset: offset(6), endOffset: offset(7) - 1, count: 2 }] }
	];

	assert.deepEqual(coverageToLines(source, inner), [[1, 4], [6, 6], [9, 9]]);
});

test('cssUsageToLines: every line but those that only hold the declarations of a style rule that no element matched', () => {
	const css = ['a { x: 1; }', '/* about b { } */', '@media (min-width: 1px) {', '  b {', '    y: 2;', '  }', '  c {', '    z: 3;', '  }', '}', '@font-face { font-family: f; }', 'd { w: "}"; }', '@keyframes k {', '  0% { q: 1; }', '}'].join('\n');
	const range = (text) => ({ startOffset: css.indexOf(text), endOffset: css.indexOf(text) + text.length });

	// Chrome names the rules that were used: a and c
	const used = [range('a { x: 1; }'), range('c {\n    z: 3;\n  }')];

	// the declarations of b are the only thing a change cannot matter to: its selector (a change of it can make it match), its braces, and a new rule between two rules still count
	assert.deepEqual(cssUsageToLines(css, used), [[1, 4], [6, 15]], 'only line 5 is left out');
	assert.deepEqual(cssUsageToLines(css, []), [[1, 4], [6, 7], [9, 15]], 'no rule used: the declarations of b and c are left out, a and d have theirs on the line of the selector');
	assert.deepEqual(cssUsageToLines('a {\n  x: 1;\n}\nb {\n  y: 2;\n}\n', [{ startOffset: 20, endOffset: 26 }]), [[1, 1], [3, 6]], 'a range inside the rule b (a few characters of it) makes b used: the declaration of a is left out');
});

test('parseHunks reads the ranges of a diff without context, in the coordinates of the old file', () => {
	const diff = ['diff --git a/x b/x', '--- a/x', '+++ b/x', '@@ -3 +3 @@', '-old', '+new', '@@ -10,2 +10,3 @@ function', '-a', '-b', '+c', '+d', '+e', '@@ -20,0 +23,2 @@', '+inserted', '+lines', '@@ -30,2 +32,0 @@', '-x', '-y'].join('\n');

	assert.deepEqual(parseHunks(diff).map(({ oldStart, oldCount, newStart, newCount }) => [oldStart, oldCount, newStart, newCount]), [[3, 1, 3, 1], [10, 2, 10, 3], [20, 0, 23, 2], [30, 2, 32, 0]]);
	assert.deepEqual(parseHunks(diff)[0].removed, ['old']);
	assert.deepEqual(parseHunks(diff)[0].added, ['new']);
	assert.deepEqual(parseHunks(diff)[2].removed, []);
});

test('diffHunks compares two texts (git, without context) and says nothing for equal texts', () => {
	const one = 'a\nb\nc\nd\ne\n';

	assert.deepEqual(diffHunks(one, one), []);
	assert.deepEqual(diffHunks(one, 'a\nB\nc\nd\ne\nf\n').map(({ oldStart, oldCount, newStart, newCount }) => [oldStart, oldCount, newStart, newCount]), [[2, 1, 2, 1], [5, 0, 6, 1]]);
});

test('linesTouched: a change in a line the test ran, a line added inside or next to what ran, a removed line; not one in code that did not run', () => {
	const covered = [[1, 4], [9, 9]];
	const hunk = (oldStart, oldCount, removed = [], added = []) => ({ oldStart, oldCount, newStart: oldStart, newCount: added.length, removed, added });

	assert.equal(linesTouched([hunk(3, 1, ['\treturn 2;'], ['\treturn 22;'])], covered), true, 'a changed line that ran');
	assert.equal(linesTouched([hunk(6, 1, ['\treturn 3;'], ['\treturn 33;'])], covered), false, 'a changed line that did not run');
	assert.equal(linesTouched([hunk(2, 0, [], ['\tdo();'])], covered), true, 'a line added inside a function that ran');
	assert.equal(linesTouched([hunk(4, 0, [], ['x();'])], covered), true, 'a line added right after what ran');
	assert.equal(linesTouched([hunk(5, 0, [], ['\tdo();'])], covered), false, 'a line added inside a function that did not run');
	assert.equal(linesTouched([hunk(8, 0, [], ['y();'])], covered), true, 'a line added right before what ran');
	assert.equal(linesTouched([hunk(9, 1, ['used();'], [])], covered), true, 'a removed line that ran');
	assert.equal(linesTouched([hunk(3, 1, ['\t// old words'], ['\t// new words'])], covered), false, 'only a comment changed');
	assert.equal(linesTouched([hunk(3, 1, ['\t/* old words */'], ['\t/* new words */'])], covered), false, 'only a block comment of one line changed');
	assert.equal(linesTouched([hunk(3, 1, ['\t/* old words */ x();'], ['\t/* new words */ y();'])], covered), true, 'a comment before code is not only a comment');
	assert.equal(linesTouched([hunk(2, 0, [], ['', ''])], covered), false, 'only empty lines added');
	assert.equal(linesTouched([hunk(6, 1, ['a'], ['b']), hunk(3, 1, ['c'], ['d'])], covered), true, 'one of several changes ran');
	assert.equal(linesTouched([], covered), false, 'no change');
});

test('unionRanges joins ranges that overlap or touch, and mergeRecords adds the pages of one test file up', () => {
	assert.deepEqual(unionRanges([[5, 6], [1, 2], [3, 3], [9, 9], [2, 4]]), [[1, 6], [9, 9]]);

	const merged = mergeRecords([
		{ served: ['a.js', 'x.css'], scripts: { 'a.js': { sha: '1', lines: [[1, 3]] } } },
		{ served: ['a.js', 'y.css'], scripts: { 'a.js': { sha: '1', lines: [[3, 5]] }, 'b.js': { sha: '2', lines: [[1, 1]] } } }
	]);

	assert.deepEqual(merged.served.slice().sort(), ['a.js', 'b.js', 'x.css', 'y.css'], 'every file a page asked for, and every script it ran');
	assert.deepEqual(merged.scripts['a.js'], { sha: '1', lines: [[1, 5]] });
	assert.deepEqual(merged.scripts['b.js'], { sha: '2', lines: [[1, 1]] });

	// the file changed while the run was on: two versions of a script say nothing about its lines, so it counts as a whole file
	const changed = mergeRecords([{ served: [], scripts: { 'a.js': { sha: '1', lines: [[1, 3]] } } }, { served: [], scripts: { 'a.js': { sha: '2', lines: [[1, 3]] } } }]);

	assert.equal(changed.scripts['a.js'], undefined);
	assert.ok(changed.served.includes('a.js'));
});

const known = (name, extra = {}) => ({ [name]: { result: 'passed', served: [], scripts: {}, ...extra } });
const dependencies = (files = [], dirs = []) => ({ files: new Set(files), dirs: new Set(dirs) });

test('selectTests: what runs and why', () => {
	const tests = {
		'never.ui.test.mjs': dependencies(['never.ui.test.mjs']),
		'failed.test.mjs': dependencies(['failed.test.mjs']),
		'self.test.mjs': dependencies(['self.test.mjs']),
		'reads.test.mjs': dependencies(['reads.test.mjs', 'data/catalog.json']),
		'folder.test.mjs': dependencies(['folder.test.mjs'], ['images/logo']),
		'page.ui.test.mjs': dependencies(['page.ui.test.mjs']),
		'quiet.test.mjs': dependencies(['quiet.test.mjs', 'data/other.json'])
	};
	const learned = {
		...known('failed.test.mjs', { result: 'failed' }),
		...known('self.test.mjs'),
		...known('reads.test.mjs'),
		...known('folder.test.mjs'),
		...known('page.ui.test.mjs', { served: ['index.html', 'style.css', 'script.js'] }),
		...known('quiet.test.mjs')
	};
	const run = (changed, extra = {}) => selectTests({ tests, learned, changed, hunksFor: () => null, ...extra });
	const why = (selection, name) => (selection.selected.get(name) || []).join(' | ');

	let selection = run([]);

	assert.deepEqual([...selection.selected.keys()].sort(), ['failed.test.mjs', 'never.ui.test.mjs'], 'with no change: only what never ran and what failed last time');
	assert.match(why(selection, 'never.ui.test.mjs'), /never run/);
	assert.match(why(selection, 'failed.test.mjs'), /failed/);

	selection = run(['self.test.mjs', 'data/catalog.json', 'images/logo/new.png', 'style.css', 'unrelated/readme.md']);

	assert.deepEqual([...selection.selected.keys()].sort(), ['failed.test.mjs', 'folder.test.mjs', 'never.ui.test.mjs', 'page.ui.test.mjs', 'reads.test.mjs', 'self.test.mjs']);
	assert.match(why(selection, 'self.test.mjs'), /self\.test\.mjs/);
	assert.match(why(selection, 'reads.test.mjs'), /data\/catalog\.json/);
	assert.match(why(selection, 'folder.test.mjs'), /images\/logo\/new\.png/);
	assert.match(why(selection, 'page.ui.test.mjs'), /style\.css/);
	assert.deepEqual(selection.unmatched, ['unrelated/readme.md'], 'a changed file that no test reads is said, not silently ignored');
	assert.ok(selection.skipped.includes('quiet.test.mjs'));
});

test('selectTests: a test that walks the whole tree is picked by any change, and a change that nothing else reads is then not unmatched', () => {
	const tests = { 'walk.test.mjs': { files: new Set(['walk.test.mjs']), dirs: new Set(), walks: true }, 'plain.test.mjs': dependencies(['plain.test.mjs']) };
	const learned = { ...known('walk.test.mjs'), ...known('plain.test.mjs') };
	const none = selectTests({ tests, learned, changed: [], hunksFor: () => null });
	const some = selectTests({ tests, learned, changed: ['docs/readme.md'], hunksFor: () => null });

	assert.deepEqual([...none.selected.keys()], [], 'no change, nothing to run');
	assert.deepEqual([...some.selected.keys()], ['walk.test.mjs']);
	assert.match(some.selected.get('walk.test.mjs').join(), /docs\/readme\.md/);
	assert.deepEqual(some.unmatched, [], 'the walker reads it');
});

test('selectTests: a script that a test ran is judged by the lines it ran, and by the whole file when that cannot be told', () => {
	const tests = { 'a.ui.test.mjs': dependencies(['a.ui.test.mjs']), 'b.ui.test.mjs': dependencies(['b.ui.test.mjs']), 'c.ui.test.mjs': dependencies(['c.ui.test.mjs']) };
	const learned = {
		...known('a.ui.test.mjs', { served: ['app.js'], scripts: { 'app.js': { sha: 'aaa', lines: [[1, 10]] } } }),
		...known('b.ui.test.mjs', { served: ['app.js'], scripts: { 'app.js': { sha: 'bbb', lines: [[50, 60]] } } }),
		...known('c.ui.test.mjs', { served: ['app.js'], scripts: {} })
	};
	const hunks = [{ oldStart: 5, oldCount: 1, newStart: 5, newCount: 1, removed: ['x'], added: ['y'] }];
	const asked = [];
	const selection = selectTests({ tests, learned, changed: ['app.js'], hunksFor: (file, sha) => { asked.push(sha); return sha === 'aaa' || sha === 'bbb' ? hunks : null; } });

	assert.deepEqual([...selection.selected.keys()].sort(), ['a.ui.test.mjs', 'c.ui.test.mjs'], 'a runs line 5, b only runs 50 to 60, c has no lines to judge by');
	assert.match((selection.selected.get('a.ui.test.mjs') || []).join(), /app\.js/);
	assert.deepEqual(selection.skipped, ['b.ui.test.mjs']);

	// the old version cannot be compared (nothing kept of it): the whole file counts
	const blind = selectTests({ tests, learned, changed: ['app.js'], hunksFor: () => null });

	assert.deepEqual([...blind.selected.keys()].sort(), ['a.ui.test.mjs', 'b.ui.test.mjs', 'c.ui.test.mjs']);
});

test('readMap and writeMap keep what was learned, and a missing, damaged or foreign file is an empty map', () => {
	const root = temp();
	const file = path.join(root, 'sub', 'map.json');

	try {
		assert.deepEqual(readMap(file), { version: 1, tests: {} });

		const map = { version: 1, tests: { 'a.test.mjs': { result: 'passed', served: ['x'], scripts: {} } } };

		writeMap(file, map);

		assert.deepEqual(readMap(file), map);
		assert.deepEqual(fs.readdirSync(path.dirname(file)), ['map.json'], 'no half-written copy is left behind');

		fs.writeFileSync(file, '{ not json');

		assert.deepEqual(readMap(file), { version: 1, tests: {} });

		fs.writeFileSync(file, JSON.stringify({ version: 99, tests: { x: {} } }));

		assert.deepEqual(readMap(file), { version: 1, tests: {} });
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});
