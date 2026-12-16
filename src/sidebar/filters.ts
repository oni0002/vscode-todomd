import { TaskItem } from '../core/task-item';
import { isOverdue } from '../shared/date-utils';

/** 種別内はOR、種別間とクエリはANDで絞り込む。 */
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

    const words = f.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) { return true; }
    // 記号付きで含めるので "#bug" や "+app" のような検索もできる
    const haystack = [
        task.label,
        ...task.notes,
        ...task.projects.map(v => `+${v}`),
        ...task.contexts.map(v => `@${v}`),
        ...task.tags.map(v => `#${v}`),
        task.due ? `due:${task.due}` : '',
    ].join('\n').toLowerCase();
    return words.every(w => haystack.includes(w));
}
