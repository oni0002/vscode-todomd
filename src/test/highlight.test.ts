import * as assert from 'assert';
import { scanHighlights } from '../core/highlight';

const text = (lines: string[], spans: { line: number; start: number; end: number }[]) =>
    spans.map(s => lines[s.line].slice(s.start, s.end));

suite('scanHighlights', () => {
    test('markers and plain metadata are split from overdue dates', () => {
        const lines = ['- [ ] (A) Task +proj @ctx #tag due:2000-01-01 key:x', '- [ ] Other due:2999-01-01 plain:y'];
        const h = scanHighlights(lines, ['key']);
        assert.deepStrictEqual(text(lines, h.markers), ['+proj', '@ctx', '#tag']);
        assert.deepStrictEqual(text(lines, h.overdue), ['due:2000-01-01']);
        assert.deepStrictEqual(text(lines, h.meta), ['key:x', 'due:2999-01-01']);
        assert.deepStrictEqual(h.priorities.map(p => [p.letter, lines[0].slice(p.span.start, p.span.end)]), [['A', '(A)']]);
    });

    test('code blocks and non-task lines are ignored', () => {
        const h = scanHighlights(['```', '- [ ] +a', '```', 'text #b', '- [x] done #c'], []);
        assert.strictEqual(h.markers.length, 1);
        assert.strictEqual(h.completed.length, 1);
    });
});
