import { COMPLETED_KEY, COMPLETED_VALUE_PATTERN } from './constants';
import { formatDate } from './date-utils';

export function getToggledText(lineText: string, toCompleted: boolean, recordCompletionDate = true): string {
    const m = lineText.match(/^(\s*-\s*\[)([\sxX])(\].*)$/);
    if (!m) {return lineText;}

    const prefix = m[1];
    const suffix = m[3];

    if (toCompleted) {
        let n = `${prefix}x${suffix}`;
        if (recordCompletionDate && !n.includes(`${COMPLETED_KEY}:`)) {
            n = n.trimEnd() + ` ${COMPLETED_KEY}:${formatDate(new Date())}`;
        }
        return n;
    }
    let n = `${prefix} ${suffix}`;
    return n.replace(COMPLETED_VALUE_PATTERN, '');
}

export function updatePriority(text: string, value: string | undefined): string {
    let result = text.replace(/^(\s*-\s*\[[ xX]\]\s)\([A-Z]\)\s+/, '$1');
    if (value) {
        result = result.replace(/^(\s*-\s*\[[ xX]\]\s)/, `$1(${value}) `);
    }
    return result;
}

export function getIndentLevel(text: string): number {
    const match = text.match(/^(\s*)/);
    return match ? match[1].length : 0;
}
