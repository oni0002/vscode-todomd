import * as vscode from 'vscode';
import { Config } from '../core/config';
import { TodoStore } from '../core/todo-store';
import { TaskItem, walkTasks } from '../core/task-item';
import { resolveTodoPath } from '../shared/file-matcher';
import { TaskTreeItem } from './task-tree-item';
import { Filter, matchesFilter, describeFilter } from './filters';
import { SortType, Sorter, createSorter } from './sorters';
import { MetadataKind, METADATA_TYPES } from '../core/metadata-types';
import { wireTreeView } from './tree-view-helpers';
import { registerCommand } from '../shared/command-utils';

export function setupTasksView(context: vscode.ExtensionContext, config: Config, store: TodoStore): void {
    new TasksView(context, config, store);
}

class TasksView implements vscode.TreeDataProvider<TaskTreeItem> {
    private readonly _onDidChangeTreeData = new vscode.EventEmitter<TaskTreeItem | undefined | null | void>();
    public readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
    public refresh(): void { this._onDidChangeTreeData.fire(); }

    private treeView: vscode.TreeView<TaskTreeItem>;

    private _sortType: SortType | undefined;
    private isFlat = false;
    private hideCompleted = false;
    private sorter: Sorter = createSorter(undefined);
    private filter: Filter | undefined;

    constructor(
        private context: vscode.ExtensionContext,
        private config: Config,
        private store: TodoStore,
    ) {
        this.treeView = vscode.window.createTreeView('todomd.treeView', {
            treeDataProvider: this,
            manageCheckboxStateManually: true
        });
        wireTreeView(context, this.treeView, store, config, () => {
            this.updateBadge();
            this.refresh();
        });
        this.updateBadge();
        this.registerCommands();
    }

    private updateBadge() {
        const count = countIncomplete(this.store.tasks);
        this.treeView.badge = count > 0
            ? { value: count, tooltip: `${count} incomplete task${count === 1 ? '' : 's'}` }
            : undefined;
    }

    public get sortType(): SortType | undefined { return this._sortType; }

    private registerCommands() {
        this.context.subscriptions.push(
            registerCommand('todomd.view.toggleFlat', 'Failed to toggle flat view', () => this.toggleFlat()),
            registerCommand('todomd.view.toggleTree', 'Failed to toggle tree view', () => this.toggleFlat()),
            registerCommand('todomd.view.sort.none', 'Failed to clear sort', () => this.updateSort(undefined)),
            registerCommand('todomd.view.sort.priority', 'Failed to sort by priority', () => this.updateSort('Priority')),
            registerCommand('todomd.view.sort.dueDate', 'Failed to sort by due date', () => this.updateSort('DueDate')),
            registerCommand('todomd.view.filter.tag', 'Failed to filter by tag', () => this.promptFilter('tag')),
            registerCommand('todomd.view.filter.project', 'Failed to filter by project', () => this.promptFilter('project')),
            registerCommand('todomd.view.filter.context', 'Failed to filter by context', () => this.promptFilter('context')),
            registerCommand('todomd.view.filter.clear', 'Failed to clear filter', () => {
                this.clearFilter();
                this.updateViewDescription();
            }),
            registerCommand('todomd.view.hideCompleted', 'Failed to hide completed', () => this.toggleHideCompleted()),
            registerCommand('todomd.view.showCompleted', 'Failed to show completed', () => this.toggleHideCompleted()),
        );
    }

    private async promptFilter(kind: MetadataKind) {
        const names = this.store.getMetadataNames(kind);
        if (names.length === 0) {
            vscode.window.showInformationMessage(`No ${kind}s found in the current todo file.`);
            return;
        }
        const icon = METADATA_TYPES[kind].icon;
        const items = names.map(name => ({ label: `$(${icon}) ${name}`, name }));
        const selected = await vscode.window.showQuickPick(items, { canPickMany: true, placeHolder: `Select ${kind}s to filter by` });
        if (selected && selected.length > 0) {
            this.setFilter({ kind, values: selected.map(s => s.name) });
            this.updateViewDescription();
        }
    }

    public toggleHideCompleted() {
        this.hideCompleted = !this.hideCompleted;
        vscode.commands.executeCommand('setContext', 'todomd.hideCompleted', this.hideCompleted);
        this.updateViewDescription();
        this.refresh();
    }

    public toggleFlat() {
        this.isFlat = !this.isFlat;
        vscode.commands.executeCommand('setContext', 'todomd.isFlat', this.isFlat);
        this.updateViewDescription();
        this.refresh();
    }

    /**
     * Toggles or sets the sort type. Selecting the currently active type
     * clears it; this gives users a single-click "off" gesture.
     */
    public updateSort(type: SortType | undefined) {
        const newType = (this._sortType === type && type !== undefined) ? undefined : type;
        this._sortType = newType;
        this.sorter = createSorter(newType);
        this.refresh();
        this.updateViewDescription();
    }

    public setFilter(filter: Filter) {
        this.filter = filter;
        this.refresh();
    }

    public clearFilter() {
        this.filter = undefined;
        this.refresh();
    }

    public getFilter(): Filter | undefined {
        return this.filter;
    }

    public updateViewDescription() {
        const parts: string[] = [];
        if (this.isFlat) { parts.push('Flat'); }
        if (this.hideCompleted) { parts.push('Active only'); }
        if (this._sortType) { parts.push(`Sort: ${this._sortType}`); }

        const filter = this.getFilter();
        if (filter) {
            parts.push(describeFilter(filter));
        }
        this.treeView.description = parts.join(' | ');
    }

    getTreeItem(element: TaskTreeItem): vscode.TreeItem { return element; }

    getChildren(element?: TaskTreeItem): Thenable<TaskTreeItem[]> {
        const todoPath = resolveTodoPath(this.config.todoFile);
        if (!todoPath) { return Promise.resolve([]); }

        let tasks: TaskItem[];
        if (this.isFlat) {
            if (element) { return Promise.resolve([]); }
            tasks = flattenTasks(this.store.tasks);
        } else {
            tasks = element ? [...element.task.children] : [...this.store.tasks];
        }

        if (this.hideCompleted) { tasks = tasks.filter(t => !t.isCompleted); }
        if (this.filter) {
            tasks = this.isFlat
                ? tasks.filter(t => matchesFilter(t, this.filter!))
                : tasks.filter(t => this.shouldShow(t));
        }
        tasks.sort(this.sorter);

        const items = tasks.map(task => {
            const item = new TaskTreeItem(task, todoPath, this.config);
            if (this.isFlat) { item.collapsibleState = vscode.TreeItemCollapsibleState.None; }
            return item;
        });
        return Promise.resolve(items);
    }

    /**
     * In tree mode, a parent must remain visible if any descendant matches —
     * otherwise filter results would lose their hierarchical context.
     */
    private shouldShow(task: TaskItem): boolean {
        if (matchesFilter(task, this.filter!)) { return true; }
        if (task.children.length > 0) { return task.children.some(c => this.shouldShow(c)); }
        return false;
    }
}

function countIncomplete(tasks: TaskItem[]): number {
    let count = 0;
    walkTasks(tasks, t => { if (!t.isCompleted) { count++; } });
    return count;
}

function flattenTasks(tasks: TaskItem[]): TaskItem[] {
    const result: TaskItem[] = [];
    walkTasks(tasks, t => result.push(t));
    return result;
}
