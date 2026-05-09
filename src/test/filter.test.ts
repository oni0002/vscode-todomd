import * as assert from 'assert';
import { TaskItem } from '../core/task-item';
import { createFilter } from '../sidebar/filters';

suite('Filter Test Suite', () => {
    const createMockTask = (tags: string[] = []): TaskItem => {
        const t = new TaskItem({ label: 'Task', lineIndex: 0, isCompleted: false });
        t.children = [];
        t.tags = tags;
        t.projects = [];
        t.contexts = [];
        return t;
    };

    test('TagFilter', () => {
        const filter = createFilter('tag', ['urgent']);
        const taskWithTag = createMockTask(['urgent', 'bug']);
        const taskWithoutTag = createMockTask(['feature']);

        assert.strictEqual(filter.shouldInclude(taskWithTag), true);
        assert.strictEqual(filter.shouldInclude(taskWithoutTag), false);
    });
});
