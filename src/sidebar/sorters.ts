import { TaskItem } from '../core/task-item';

export type SortType = 'Priority' | 'DueDate';

export type Sorter = (a: TaskItem, b: TaskItem) => number;

const byLineIndex: Sorter = (a, b) => a.lineIndex - b.lineIndex;

const byPriority: Sorter = (a, b) => {
    const pA = a.priority || 'ZZ';
    const pB = b.priority || 'ZZ';
    return pA !== pB ? pA.localeCompare(pB) : a.lineIndex - b.lineIndex;
};

const byDueDate: Sorter = (a, b) => {
    const dA = a.due || '9999-99-99';
    const dB = b.due || '9999-99-99';
    return dA !== dB ? dA.localeCompare(dB) : a.lineIndex - b.lineIndex;
};

export function createSorter(type: SortType | undefined): Sorter {
    switch (type) {
        case 'Priority': return byPriority;
        case 'DueDate': return byDueDate;
        default: return byLineIndex;
    }
}
