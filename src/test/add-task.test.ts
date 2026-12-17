import * as assert from 'assert';
import { addTaskUnderHeading } from '../core/add-task';

suite('addTaskUnderHeading', () => {
    test('見出しの節の末尾(次の見出しの手前)に足す', () => {
        const src = '## A\n\n- [ ] a1\n  note\n\n## B\n- [ ] b1\n';
        assert.strictEqual(addTaskUnderHeading(src, 'A', 'new'), '## A\n\n- [ ] a1\n  note\n- [ ] new\n\n## B\n- [ ] b1\n');
    });
    test('最後の節はファイル末尾に足し、CRLFを保つ', () => {
        assert.strictEqual(addTaskUnderHeading('## A\r\n- [ ] a\r\n', 'A', 'x'), '## A\r\n- [ ] a\r\n- [ ] x\r\n');
    });
    test('空の節は見出しの直後に足す', () => {
        assert.strictEqual(addTaskUnderHeading('## A\n\n## B\n', 'A', 'x'), '## A\n- [ ] x\n\n## B\n');
    });
    test('見出しがなければ undefined', () => {
        assert.strictEqual(addTaskUnderHeading('## A\n', 'Z', 'x'), undefined);
    });
});
