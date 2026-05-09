import * as assert from 'assert';
import { TaskItem } from '../core/task-item';

suite('TaskItem Test Suite', () => {
    const createTask = (): TaskItem => {
        const t = new TaskItem({ label: 'Task', lineIndex: 0, isCompleted: false });
        t.children = [];
        t.tags = [];
        t.projects = [];
        t.contexts = [];
        return t;
    };

    test('Tag check', () => {
        const task = createTask();
        task.tags = ['bug', 'feature'];

        const hasTag = (t: TaskItem, tag: string) => t.tags.includes(tag);
        assert.strictEqual(hasTag(task, 'bug'), true);
        assert.strictEqual(hasTag(task, 'feature'), true);
        assert.strictEqual(hasTag(task, 'docs'), false);
    });
});
