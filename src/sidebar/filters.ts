import { TaskItem } from '../core/task-item';
import { isOverdue } from '../shared/date-utils';

/** 種別内はOR、種別間とクエリはANDで絞り込む。クエリ内の #tag +project @context も同じ規則。 */
export interface Filter {
    query: string;
    projects: string[];
    contexts: string[];
    tags: string[];
    overdue: boolean;
}

export function emptyFilter(): Filter {
    return { query: '', projects: [], contexts: [], tags: [], overdue: false };
}

export function isFilterActive(f: Filter): boolean {
    return f.query.trim() !== '' || f.overdue || f.projects.length + f.contexts.length + f.tags.length > 0;
}

export function matchesFilter(task: TaskItem, f: Filter): boolean {
    if (f.overdue && (task.isCompleted || !task.due || !isOverdue(task.due))) { return false; }
    if (f.projects.length > 0 && !f.projects.some(v => task.projects.includes(v))) { return false; }
    if (f.contexts.length > 0 && !f.contexts.some(v => task.contexts.includes(v))) { return false; }
    if (f.tags.length > 0 && !f.tags.some(v => task.tags.includes(v))) { return false; }

    // #tag / +project / @context は完全一致ではなく前方一致にする。入力途中で結果が空にならないため
    const words = f.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const byKind: Record<string, string[]> = { '#': [], '+': [], '@': [] };
    const plain: string[] = [];
    for (const w of words) {
        if (w in byKind) { continue; }
        if (w[0] in byKind) { byKind[w[0]].push(w.slice(1)); } else { plain.push(w); }
    }
    const anyStarts = (values: string[], prefixes: string[]) =>
        prefixes.length === 0 || prefixes.some(p => values.some(v => v.toLowerCase().startsWith(p)));
    if (!anyStarts(task.tags, byKind['#']) || !anyStarts(task.projects, byKind['+']) || !anyStarts(task.contexts, byKind['@'])) {
        return false;
    }
    if (plain.length === 0) { return true; }
    const haystack = [task.label, ...task.notes, task.due ? `due:${task.due}` : ''].join('\n').toLowerCase();
    return plain.every(w => haystack.includes(w));
}
