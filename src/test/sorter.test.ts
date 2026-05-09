import * as assert from 'assert';
import { TaskItem } from '../core/task-item';
import { createSorter } from '../sidebar/sorters';

suite('Sorter Test Suite', () => {

    const createTask = (): TaskItem => {
        const t = new TaskItem({ label: 'Task', lineIndex: 0, isCompleted: false });
        t.children = [];
        t.tags = [];
        t.projects = [];
        t.contexts = [];
        return t;
    };

    test('PrioritySorter sorts correctly', () => {
        const compare = createSorter('Priority');

        const taskA = createTask(); taskA.priority = 'A';
        const taskB = createTask(); taskB.priority = 'B';
        const taskNone = createTask();

        assert.strictEqual(compare(taskA, taskB) < 0, true);
        assert.strictEqual(compare(taskB, taskA) > 0, true);
        assert.strictEqual(compare(taskA, taskNone) < 0, true);
        assert.strictEqual(compare(taskNone, taskB) > 0, true);

        const taskA2 = createTask(); taskA2.priority = 'A';
        assert.strictEqual(compare(taskA, taskA2), 0);
    });

    test('DueDateSorter sorts correctly', () => {
        const compare = createSorter('DueDate');

        const taskFar = createTask(); taskFar.due = '2025-01-01';
        const taskNear = createTask(); taskNear.due = '2024-01-01';
        const taskNone = createTask();

        assert.strictEqual(compare(taskNear, taskFar) < 0, true);
        assert.strictEqual(compare(taskFar, taskNear) > 0, true);
        assert.strictEqual(compare(taskNear, taskNone) < 0, true);
        assert.strictEqual(compare(taskNone, taskNear) > 0, true);

        const taskNear2 = createTask(); taskNear2.due = '2024-01-01';
        assert.strictEqual(compare(taskNear, taskNear2), 0);
    });
});
