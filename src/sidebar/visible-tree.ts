import { TaskItem, walkTasks } from '../core/task-item';
import { Filter, isFilterActive, matchesFilter } from './filters';
import { Sorter } from './sorters';

export interface VisibleNode {
    task: TaskItem;
    children: VisibleNode[];
}

export interface VisibleOptions {
    filter: Filter;
    hideCompleted: boolean;
    flat: boolean;
    sorter: Sorter;
}

/**
 * 絞り込み・並べ替え後に表示するタスクの木を作る。
 * ツリー表示では、一致するタスクが子孫にあれば親を残して階層を保つ。
 */
export function visibleTree(tasks: TaskItem[], o: VisibleOptions): VisibleNode[] {
    const active = isFilterActive(o.filter);
    const isShown = (t: TaskItem): boolean => {
        if (o.hideCompleted && t.isCompleted) { return false; }
        if (!active || matchesFilter(t, o.filter)) { return true; }
        return !o.flat && t.children.some(isShown);
    };

    if (o.flat) {
        const all: TaskItem[] = [];
        walkTasks(tasks, t => all.push(t));
        return all.filter(isShown).sort(o.sorter).map(task => ({ task, children: [] }));
    }
    const build = (list: TaskItem[]): VisibleNode[] =>
        list.filter(isShown).sort(o.sorter).map(task => ({ task, children: build(task.children) }));
    return build(tasks);
}
