import * as assert from 'assert';
import { getToggledText, updatePriority } from '../shared/text-utils';
import { formatDate } from '../shared/date-utils';

suite('Task Text Modification Test Suite', () => {
    test('getToggledText', () => {
        const today = formatDate(new Date());

        assert.strictEqual(getToggledText('- [ ] Task', true), `- [x] Task completed:${today}`);
        assert.strictEqual(getToggledText('  - [ ] Indented', true), `  - [x] Indented completed:${today}`);
        assert.strictEqual(getToggledText(`- [ ] Task completed:${today}`, true), `- [x] Task completed:${today}`);

        assert.strictEqual(getToggledText(`- [x] Task completed:${today}`, false), '- [ ] Task');
        assert.strictEqual(getToggledText(`- [X] Task completed:${today}`, false), '- [ ] Task');

        assert.strictEqual(getToggledText('Not a task', true), 'Not a task');
    });

    test('updatePriority', () => {
        const line = '- [ ] Task';

        let updated = updatePriority(line, 'A');
        assert.strictEqual(updated, '- [ ] (A) Task');

        updated = updatePriority(updated, 'B');
        assert.strictEqual(updated, '- [ ] (B) Task');

        updated = updatePriority(updated, undefined);
        assert.strictEqual(updated, '- [ ] Task');
    });
});
