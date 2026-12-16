import * as assert from 'assert';
import { TaskItem } from '../core/task-item';
import { emptyFilter, isFilterActive, matchesFilter } from '../sidebar/filters';

suite('Filter Test Suite', () => {
    const task = (data: Partial<TaskItem> = {}) =>
        new TaskItem({ label: 'Task', lineIndex: 0, isCompleted: false, ...data });

    test('empty filter matches everything and is inactive', () => {
        assert.strictEqual(isFilterActive(emptyFilter()), false);
        assert.strictEqual(matchesFilter(task(), emptyFilter()), true);
    });

    test('values within a kind are OR, kinds are AND', () => {
        const t = task({ tags: ['bug'], projects: ['app'] });
        assert.strictEqual(matchesFilter(t, { ...emptyFilter(), tags: ['urgent', 'bug'] }), true);
        assert.strictEqual(matchesFilter(t, { ...emptyFilter(), tags: ['bug'], projects: ['web'] }), false);
    });

    test('query searches label, notes and tokens, all words required', () => {
        const t = task({ label: 'Write docs', notes: ['see https://example.com/spec'], tags: ['bug'] });
        const q = (query: string) => matchesFilter(t, { ...emptyFilter(), query });
        assert.strictEqual(q('DOCS'), true);
        assert.strictEqual(q('example.com'), true);
        assert.strictEqual(q('#bug write'), true);
        assert.strictEqual(q('write missing'), false);
    });

    test('query tokens #tag +project @context match by prefix, OR within a kind', () => {
        const t = task({ label: 'Fix', tags: ['bugfix'], projects: ['app'], contexts: ['work'] });
        const q = (query: string) => matchesFilter(t, { ...emptyFilter(), query });
        assert.strictEqual(q('#bug'), true);
        assert.strictEqual(q('#urgent #bugfix'), true);
        assert.strictEqual(q('#bug +web'), false);
        assert.strictEqual(q('+app @work fix'), true);
        assert.strictEqual(q('#'), true);
        // 記号付きトークンは本文には当たらない
        assert.strictEqual(matchesFilter(task({ label: 'see #bug' }), { ...emptyFilter(), query: '#bug' }), false);
    });

    test('overdue ignores completed tasks and future dates', () => {
        const f = { ...emptyFilter(), overdue: true };
        assert.strictEqual(matchesFilter(task({ due: '2000-01-01' }), f), true);
        assert.strictEqual(matchesFilter(task({ due: '2000-01-01', isCompleted: true }), f), false);
        assert.strictEqual(matchesFilter(task({ due: '2999-01-01' }), f), false);
        assert.strictEqual(matchesFilter(task(), f), false);
    });
});
