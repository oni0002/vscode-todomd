import { COMPLETED_KEY, COMPLETED_DATE_PATTERN } from './constants';
import { formatDate } from './date-utils';

export function getToggledText(lineText: string, completed: boolean, recordDate = true): string {
    const m = lineText.match(/^(\s*-\s*\[)([\sxX])(\].*)$/);
    if (!m) { return lineText; }

    const prefix = m[1];
    const suffix = m[3];

    if (completed) {
        let n = `${prefix}x${suffix}`;
        if (recordDate) {
            n = n.replace(COMPLETED_DATE_PATTERN, '').trimEnd() + ` ${COMPLETED_KEY}:${formatDate(new Date())}`;
        }
        return n;
    }
    let n = `${prefix} ${suffix}`;
    return n.replace(COMPLETED_DATE_PATTERN, '');
}

export function updatePriority(text: string, value: string | undefined): string {
    let result = text.replace(/^(\s*-\s*\[[ xX]\]\s)\([A-Z]\)\s+/, '$1');
    if (value) {
        result = result.replace(/^(\s*-\s*\[[ xX]\]\s)/, `$1(${value}) `);
    }
    return result;
}

/** Markdownの見出し行なら階層(#の数)と本文を返す。 */
export function parseHeading(line: string): { level: number; text: string } | undefined {
    const m = /^ {0,3}(#{1,6})\s+(.+?)(?:\s+#+)?\s*$/.exec(line);
    return m ? { level: m[1].length, text: m[2] } : undefined;
}

export function escapeRegExp(str: string): string {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function getIndentLevel(text: string, tabSize = 1): number {
    const match = text.match(/^(\s*)/);
    if (!match) { return 0; }
    let level = 0;
    for (const char of match[1]) {
        level += char === '\t' ? tabSize : 1;
    }
    return level;
}
