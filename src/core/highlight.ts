import {
    PROJECT_PATTERN, CONTEXT_PATTERN, TAG_PATTERN, META_PATTERN,
    TASK_LINE_PATTERN, COMPLETED_TASK_PATTERN,
    DUE_KEY, isStandardMetaKey,
} from '../shared/constants';
import { isOverdue } from '../shared/date-utils';

export interface Span { line: number; start: number; end: number }

export interface Highlights {
    /** +project @context #tag */
    markers: Span[];
    /** 期限切れでない key:value */
    meta: Span[];
    overdue: Span[];
    completed: Span[];
    priorities: { letter: string; span: Span }[];
}

/** タスク行から、色づけする範囲を求める。コードブロック内は対象外。 */
export function scanHighlights(lines: string[], allowedKeys: string[]): Highlights {
    const out: Highlights = { markers: [], meta: [], overdue: [], completed: [], priorities: [] };
    let inCodeBlock = false;
    lines.forEach((text, line) => {
        if (/^\s*```/.test(text)) { inCodeBlock = !inCodeBlock; return; }
        if (inCodeBlock) { return; }

        const taskMatch = text.match(TASK_LINE_PATTERN);
        if (!taskMatch) { return; }
        const span = (start: number, end: number): Span => ({ line, start, end });

        if (COMPLETED_TASK_PATTERN.test(text)) { out.completed.push(span(0, text.length)); }

        const contentStart = taskMatch[0].length;
        const priorityMatch = text.substring(contentStart).match(/^\s*(\([A-Z]\))/);
        if (priorityMatch) {
            const start = contentStart + priorityMatch[0].indexOf(priorityMatch[1]);
            out.priorities.push({ letter: priorityMatch[1][1], span: span(start, start + 3) });
        }

        // パターンは直前の空白も含むので、記号の位置から範囲を取る
        for (const pattern of [PROJECT_PATTERN, CONTEXT_PATTERN, TAG_PATTERN]) {
            for (const m of text.matchAll(pattern)) {
                const start = m.index + m[0].search(/[+@#]/);
                out.markers.push(span(start, m.index + m[0].length));
            }
        }
        for (const m of text.matchAll(META_PATTERN)) {
            const [key, value] = m[0].split(':');
            if (!isStandardMetaKey(key) && !allowedKeys.includes(key)) { continue; }
            const s = span(m.index, m.index + m[0].length);
            if (key === DUE_KEY && value && isOverdue(value)) { out.overdue.push(s); } else { out.meta.push(s); }
        }
    });
    return out;
}
