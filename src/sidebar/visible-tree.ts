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

/** 見出しごとにまとめた行。heading の有無で VisibleNode と区別する。 */
export interface VisibleGroup {
    heading: string;
    children: VisibleNode[];
}

export type VisibleEntry = VisibleNode | VisibleGroup;

export const isGroup = (e: VisibleEntry): e is VisibleGroup => 'heading' in e;

/** 見出しが2種類以上あるときだけグループ化する(見出し1つだけだと階層が増えるだけのため) */
export function hasMultipleHeadings(tasks: TaskItem[]): boolean {
    return new Set(tasks.map(t => t.heading).filter(Boolean)).size >= 2;
}

/** 先頭階層のノードを見出しごとにまとめる。見出しのないタスクはそのまま残し、並び順は最初の出現位置で決める。 */
export function groupByHeading(nodes: VisibleNode[]): VisibleEntry[] {
    const groups = new Map<string, VisibleGroup>();
    const entries: VisibleEntry[] = [];
    for (const node of nodes) {
        const heading = node.task.heading;
        if (!heading) { entries.push(node); continue; }
        let group = groups.get(heading);
        if (!group) {
            group = { heading, children: [] };
            groups.set(heading, group);
            entries.push(group);
        }
        group.children.push(node);
    }
    return entries;
}

/** グループ右に出す未完了数 */
export function countIncomplete(nodes: VisibleNode[]): number {
    return nodes.reduce((n, v) => n + (v.task.isCompleted ? 0 : 1) + countIncomplete(v.children), 0);
}
