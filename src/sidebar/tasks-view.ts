import * as vscode from 'vscode';
import { Config } from '../core/config';
import { TodoStore } from '../core/todo-store';
import { TaskItem } from '../core/task-item';
import { resolveTodoPath } from '../shared/file-matcher';
import { TaskTreeItem } from './task-tree-item';
import { Filter, matchesFilter, describeFilter } from './filters';
import { SortType, Sorter, createSorter } from './sorters';
import { MetadataKind, METADATA_TYPES } from '../core/metadata-types';
import { wireTreeView } from './tree-view-helpers';

export class TasksView implements vscode.TreeDataProvider<TaskTreeItem> {
    private readonly _onDidChangeTreeData = new vscode.EventEmitter<TaskTreeItem | undefined | null | void>();
    public readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
    public refresh(): void { this._onDidChangeTreeData.fire(); }

    private treeView: vscode.TreeView<TaskTreeItem>;

    private _sortType: SortType = 'None';
    private isFlat = false;
    private hideCompleted = false;
    private sorter: Sorter = createSorter('None');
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
        wireTreeView(context, this.treeView, store, config, () => this.refresh());
        context.subscriptions.push(store.onDidChangeTasks(() => this.updateBadge()));
        this.updateBadge();
        this.registerCommands();
    }

    private updateBadge() {
        const count = countIncomplete(this.store.tasks);
        this.treeView.badge = count > 0
            ? { value: count, tooltip: `${count} incomplete task${count === 1 ? '' : 's'}` }
            : undefined;
    }

    public get sortType(): SortType { return this._sortType; }

    private registerCommands() {
        this.context.subscriptions.push(
            vscode.commands.registerCommand('todomd.view.toggleFlat', () => this.toggleFlat()),
            vscode.commands.registerCommand('todomd.view.toggleTree', () => this.toggleFlat()),
            vscode.commands.registerCommand('todomd.view.sort.none', () => this.updateSort('None')),
            vscode.commands.registerCommand('todomd.view.sort.priority', () => this.updateSort('Priority')),
            vscode.commands.registerCommand('todomd.view.sort.dueDate', () => this.updateSort('DueDate')),
            vscode.commands.registerCommand('todomd.view.filter.tag', () => this.promptFilter('tag')),
            vscode.commands.registerCommand('todomd.view.filter.project', () => this.promptFilter('project')),
            vscode.commands.registerCommand('todomd.view.filter.context', () => this.promptFilter('context')),
            vscode.commands.registerCommand('todomd.view.filter.clear', () => {
                this.clearFilter();
                this.updateViewDescription();
            }),
            vscode.commands.registerCommand('todomd.view.hideCompleted', () => this.toggleHideCompleted()),
            vscode.commands.registerCommand('todomd.view.showCompleted', () => this.toggleHideCompleted()),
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
     * Toggles or sets the sort type. Selecting the active type (other than
     * 'None') clears it; this gives users a single-click "off" gesture.
     */
    public updateSort(type: SortType) {
        const newType = (this._sortType === type && type !== 'None') ? 'None' : type;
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
        if (this._sortType !== 'None') { parts.push(`Sort: ${this._sortType}`); }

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
    for (const task of tasks) {
        if (!task.isCompleted) { count++; }
        count += countIncomplete(task.children);
    }
    return count;
}

function flattenTasks(tasks: TaskItem[]): TaskItem[] {
    const result: TaskItem[] = [];
    for (const task of tasks) {
        result.push(task);
        if (task.children.length > 0) { result.push(...flattenTasks(task.children)); }
    }
    return result;
}
