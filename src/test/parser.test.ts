import * as assert from 'assert';
import { parse } from '../core/parser';
import { Config } from '../core/config';

suite('Parser Test Suite', () => {
    const mockConfig = {
        todoFile: 'TODO.md',
        metadataKeys: []
    } as unknown as Config;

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
});
