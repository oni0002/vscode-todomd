import { TaskItem } from '../core/task-item';

export type SortType = 'Priority' | 'DueDate';

export type Sorter = (a: TaskItem, b: TaskItem) => number;

function compareNullable(a: string | undefined, b: string | undefined): number {
    if (a === b) { return 0; }
    if (a === undefined) { return 1; }
    if (b === undefined) { return -1; }
    return a.localeCompare(b);
}

const byLineIndex: Sorter = (a, b) => a.lineIndex - b.lineIndex;

const byPriority: Sorter = (a, b) =>
    compareNullable(a.priority, b.priority) || (a.lineIndex - b.lineIndex);

const byDueDate: Sorter = (a, b) =>
    compareNullable(a.due, b.due) || (a.lineIndex - b.lineIndex);

export function createSorter(type: SortType | undefined): Sorter {
    switch (type) {
        case 'Priority': return byPriority;
        case 'DueDate': return byDueDate;
        default: return byLineIndex;
    }
}
