import * as assert from 'assert';
import { describeDate, formatDate, getFormattedDuePresets } from '../shared/date-utils';

suite('getFormattedDuePresets', () => {
    test('offers only Today, Tomorrow and Next Week', () => {
        const presets = getFormattedDuePresets(new Date(2026, 11, 30));
        assert.deepStrictEqual(
            presets.map(p => [p.label, p.dateStr]),
            [['Today', '2026-12-30'], ['Tomorrow', '2026-12-31'], ['Next Week', '2027-01-06']],
        );
    });
});

suite('describeDate', () => {
    const daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return formatDate(d); };

    test('completed dates read as "N days ago"', () => {
        assert.strictEqual(describeDate(daysAgo(0), true, false), 'Today');
        assert.strictEqual(describeDate(daysAgo(1), true, false), 'Yesterday');
        assert.strictEqual(describeDate(daysAgo(11), true, false), '11 days ago');
    });

    test('due dates and iso format are unchanged', () => {
        assert.strictEqual(describeDate(daysAgo(3), false, false), '-3 days');
        assert.strictEqual(describeDate('2026-12-05', true, true), '2026-12-05');
    });
});
