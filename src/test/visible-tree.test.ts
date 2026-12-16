import * as assert from 'assert';
import { TaskItem } from '../core/task-item';
import { emptyFilter } from '../sidebar/filters';
import { createSorter } from '../sidebar/sorters';
import { VisibleGroup, countIncomplete, groupByHeading, hasMultipleHeadings, visibleTree } from '../sidebar/visible-tree';

suite('visibleTree', () => {
    const t = (label: string, lineIndex: number, data: Partial<TaskItem> = {}) =>
        new TaskItem({ label, lineIndex, isCompleted: false, ...data });
    const base = { filter: emptyFilter(), hideCompleted: false, flat: false, sorter: createSorter(undefined) };
    const labels = (nodes: { task: TaskItem }[]) => nodes.map(n => n.task.label);

    const child = t('child', 1, { tags: ['bug'] });
    const parent = t('parent', 0, { children: [child] });
    const other = t('other', 2);

    test('keeps ancestors of matching tasks', () => {
        const tree = visibleTree([parent, other], { ...base, filter: { ...emptyFilter(), tags: ['bug'] } });
        assert.deepStrictEqual(labels(tree), ['parent']);
        assert.deepStrictEqual(labels(tree[0].children), ['child']);
    });

    test('flat mode lists every matching task without nesting', () => {
        const tree = visibleTree([parent, other], { ...base, flat: true, filter: { ...emptyFilter(), tags: ['bug'] } });
        assert.deepStrictEqual(labels(tree), ['child']);
    });

    test('hideCompleted hides completed tasks and their subtree', () => {
        const done = t('done', 0, { isCompleted: true, children: [t('sub', 1)] });
        assert.deepStrictEqual(labels(visibleTree([done, other], { ...base, hideCompleted: true })), ['other']);
    });

    test('groupByHeading groups root nodes by heading in first-appearance order', () => {
        const a = t('a', 0, { heading: 'Work' }), b = t('b', 1, { heading: 'Home' }), c = t('c', 2, { heading: 'Work' }), d = t('d', 3);
        const entries = groupByHeading(visibleTree([a, b, c, d], base));
        assert.deepStrictEqual(entries.map(e => 'heading' in e ? e.heading : e.task.label), ['Work', 'Home', 'd']);
        assert.deepStrictEqual(labels((entries[0] as VisibleGroup).children), ['a', 'c']);
    });

    test('hasMultipleHeadings needs two distinct headings', () => {
        assert.strictEqual(hasMultipleHeadings([t('a', 0, { heading: 'X' }), t('b', 1, { heading: 'X' })]), false);
        assert.strictEqual(hasMultipleHeadings([t('a', 0, { heading: 'X' }), t('b', 1, { heading: 'Y' })]), true);
    });

    test('countIncomplete counts descendants', () => {
        const nodes = visibleTree([t('p', 0, { children: [t('c', 1), t('d', 2, { isCompleted: true })] })], base);
        assert.strictEqual(countIncomplete(nodes), 2);
    });
});
