import * as assert from 'assert';
import { archiveCompleted } from '../core/archive';
import { Config } from '../core/config';

suite('archiveCompleted', () => {
    const config = { todoFile: 'todo.md', metadataKeys: [], archiveHeadings: ['Archive', 'Archived'] } as unknown as Config;
    const run = (lines: string[], cfg = config) => archiveCompleted(lines.join('\n'), 4, cfg);

    test('moves completed blocks (with notes) to the end of an existing archive section', () => {
        const r = run(['## Work', '- [x] A', '  note', '- [ ] B', '', '## Archive', '', '- [x] Old', '', '## Home', '- [ ] C']);
        assert.strictEqual(r.moved, 1);
        assert.strictEqual(r.text, ['## Work', '- [ ] B', '', '## Archive', '', '- [x] Old', '- [x] A', '  note', '', '## Home', '- [ ] C'].join('\n'));
    });

    test('creates the archive section when missing', () => {
        const r = run(['## Work', '- [x] A', '- [ ] B', '']);
        assert.strictEqual(r.text, ['## Work', '- [ ] B', '', '## Archive', '', '- [x] A', ''].join('\n'));
    });

    test('keeps completed parents that still have open children, and completed children of open parents', () => {
        const input = ['- [x] A', '  - [ ] A1', '- [ ] B', '  - [x] B1'];
        assert.strictEqual(run(input).moved, 0);
    });

    test('preserves CRLF line endings', () => {
        const r = archiveCompleted('- [x] A\r\n- [ ] B\r\n', 4, config);
        assert.strictEqual(r.text, '- [ ] B\r\n\r\n## Archive\r\n\r\n- [x] A\r\n');
    });
});
