import * as assert from 'assert';
import { parse } from '../core/parser';
import { Config } from '../core/config';

suite('Parser Test Suite', () => {
    const mockConfig = {
        todoFile: 'TODO.md',
        metadataKeys: [],
        archiveHeadings: ['Archive', 'Archived']
    } as unknown as Config;

    test('Tasks record the heading they sit under', () => {
        const input = ['# TODO', '## Work', '- [ ] A', '  - [ ] A1', '## Home ##', '- [ ] B', '```', '## not a heading', '```', '- [ ] C'].join('\n');
        const tasks = parse(input, 4, mockConfig);
        assert.deepStrictEqual(tasks.map(t => t.heading), ['Work', 'Home', 'Home']);
        assert.strictEqual(tasks[0].children[0].heading, 'Work');
        assert.strictEqual(parse('- [ ] X', 4, mockConfig)[0].heading, undefined);
    });

    test('A heading ends the previous task\'s nesting', () => {
        const tasks = parse(['- [ ] A', '## H', '  - [ ] B'].join('\n'), 4, mockConfig);
        assert.deepStrictEqual(tasks.map(t => t.label), ['A', 'B']);
    });

    test('Sections under archive headings are ignored until a heading of the same or higher level', () => {
        const input = ['## Work', '- [ ] A', '## archived', '- [x] B', '  note', '### Old', '- [x] C', '## Home', '- [ ] D', '# Archive', '- [ ] E'].join('\n');
        assert.deepStrictEqual(parse(input, 4, mockConfig).map(t => t.label), ['A', 'D']);
        assert.strictEqual(parse(input, 4, { ...mockConfig, archiveHeadings: [] } as unknown as Config).length, 5);
    });

    test('Parse single task', () => {
        const tasks = parse('- [ ] Task 1', 4, mockConfig);
        assert.strictEqual(tasks.length, 1);
        assert.strictEqual(tasks[0].label, 'Task 1');
        assert.strictEqual(tasks[0].isCompleted, false);
    });

    test('Parse completed task', () => {
        const tasks = parse('- [x] Task 1', 4, mockConfig);
        assert.strictEqual(tasks.length, 1);
        assert.strictEqual(tasks[0].isCompleted, true);
    });

    test('Parse nested tasks', () => {
        const input = [
            '- [ ] Parent',
            '    - [ ] Child 1',
            '    - [ ] Child 2'
        ].join('\n');
        const tasks = parse(input, 4, mockConfig);
        assert.strictEqual(tasks.length, 1);
        assert.strictEqual(tasks[0].children.length, 2);
        assert.strictEqual(tasks[0].children[0].label, 'Child 1');
    });

    test('Parse metadata', () => {
        const input = '- [ ] Task +Project @Context #tag due:2024-01-01';
        const tasks = parse(input, 4, mockConfig);
        const t = tasks[0];
        assert.deepStrictEqual(t.projects, ['Project']);
        assert.deepStrictEqual(t.contexts, ['Context']);
        assert.deepStrictEqual(t.tags, ['tag']);
        assert.strictEqual(t.due, '2024-01-01');
    });

    test('Parse metadata with Japanese values', () => {
        const input = '- [ ] タスク +プロジェクト @コンテキスト #タグ due:2024-01-01';
        const tasks = parse(input, 4, mockConfig);
        const t = tasks[0];
        assert.deepStrictEqual(t.projects, ['プロジェクト']);
        assert.deepStrictEqual(t.contexts, ['コンテキスト']);
        assert.deepStrictEqual(t.tags, ['タグ']);
    });

    test('URL schemes are not parsed as metadata', () => {
        const config = { todoFile: 'TODO.md', metadataKeys: ['https', 'http'], archiveHeadings: [] } as unknown as Config;
        const input = '- [ ] Read https://example.com and http://foo.bar/baz due:2024-01-01';
        const tasks = parse(input, 4, config);
        const t = tasks[0];
        assert.strictEqual(t.due, '2024-01-01');
        assert.strictEqual(t.metadata['https'], undefined);
        assert.strictEqual(t.metadata['http'], undefined);
        assert.ok(t.label.includes('https://example.com'), `label should retain URL: ${t.label}`);
        assert.ok(t.label.includes('http://foo.bar/baz'), `label should retain URL: ${t.label}`);
    });

    test('Numeric-only #123 is not a tag', () => {
        const [task] = parse('- [ ] Fix #123 #2024-q1 #bug', 4, mockConfig);
        assert.deepStrictEqual(task.tags, ['2024-q1', 'bug']);
    });

    test('Custom metadata value keeps colons', () => {
        const cfg = { todoFile: 'TODO.md', metadataKeys: ['key'], archiveHeadings: [] } as unknown as Config;
        const [task] = parse('- [ ] Task key:a:b', 4, cfg);
        assert.strictEqual(task.metadata['key'], 'a:b');
        assert.strictEqual(task.label, 'Task');
    });

    test('Indented non-task lines become notes of the nearest parent', () => {
        const input = [
            '- [ ] Parent',
            '  - see https://example.com',
            '  - [ ] Child',
            '    memo for child',
            '- [ ] Sibling',
            '# Heading',
        ].join('\n');
        const [parent, sibling] = parse(input, 4, mockConfig);
        assert.deepStrictEqual(parent.notes, ['see https://example.com']);
        assert.deepStrictEqual(parent.children[0].notes, ['memo for child']);
        assert.deepStrictEqual(sibling.notes, []);
    });
});
