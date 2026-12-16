import * as assert from 'assert';
import { TaskItem } from '../core/task-item';
import { emptyFilter } from '../sidebar/filters';
import { createSorter } from '../sidebar/sorters';
import { visibleTree } from '../sidebar/visible-tree';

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
});
