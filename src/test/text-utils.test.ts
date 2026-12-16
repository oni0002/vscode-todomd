import * as assert from 'assert';
import { DUE_DATE_PATTERN } from '../shared/constants';
import { updatePriority } from '../shared/text-utils';

suite('updatePriority', () => {
    test('adds priority', () => {
        assert.strictEqual(updatePriority('- [ ] Task', 'A'), '- [ ] (A) Task');
    });

    test('replaces and removes priority', () => {
        assert.strictEqual(updatePriority('- [ ] (A) Task', 'B'), '- [ ] (B) Task');
        assert.strictEqual(updatePriority('- [ ] (A) Task', undefined), '- [ ] Task');
    });

    test('keeps indentation of nested tasks', () => {
        assert.strictEqual(updatePriority('  - [ ] Task', 'A'), '  - [ ] (A) Task');
        assert.strictEqual(updatePriority('\t- [x] (A) Task', 'C'), '\t- [x] (C) Task');
        assert.strictEqual(updatePriority('    - [ ] (A) Task', undefined), '    - [ ] Task');
    });
});

suite('DUE_DATE_PATTERN', () => {
    test('does not match inside overdue:', () => {
        const text = '- [ ] Task overdue:2026-01-01 due:2026-02-02';
        assert.strictEqual(text.replace(DUE_DATE_PATTERN, ''), '- [ ] Task overdue:2026-01-01');
    });
});
