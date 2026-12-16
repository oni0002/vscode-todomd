import * as vscode from 'vscode';
import { Config } from '../core/config';
import { TodoStore } from '../core/todo-store';
import { TaskItem, walkTasks } from '../core/task-item';
import { resolveTodoPath } from '../shared/file-matcher';
import { TaskTreeItem } from './task-tree-item';
import { isFilterActive } from './filters';
import { ViewState } from './view-state';
import { VisibleEntry, VisibleNode, countIncomplete as countVisibleIncomplete, groupByHeading, hasMultipleHeadings, isGroup, visibleTree } from './visible-tree';
import { wireTreeView } from './tree-view-helpers';

export function setupTasksView(context: vscode.ExtensionContext, config: Config, store: TodoStore, state: ViewState): void {
    new TasksView(context, config, store, state);
}

/** 見出しごとのグループ行 */
class GroupTreeItem extends vscode.TreeItem {
    constructor(public readonly children: VisibleNode[], heading: string) {
        super(heading, vscode.TreeItemCollapsibleState.Expanded);
        this.description = String(countVisibleIncomplete(children));
    }
}

class TasksView implements vscode.TreeDataProvider<TaskTreeItem | GroupTreeItem> {
    private readonly _onDidChangeTreeData = new vscode.EventEmitter<TaskTreeItem | GroupTreeItem | undefined | null | void>();
    public readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

    private treeView: vscode.TreeView<TaskTreeItem | GroupTreeItem>;

    constructor(
        context: vscode.ExtensionContext,
        private config: Config,
        private store: TodoStore,
        private state: ViewState,
    ) {
        this.treeView = vscode.window.createTreeView('todomd.treeView', {
            treeDataProvider: this,
            manageCheckboxStateManually: true
        });
        wireTreeView(context, this.treeView, store, config, () => this.refreshAll());
        context.subscriptions.push(state.onDidChange(() => this.refreshAll()), config.onDidChangeConfig(() => this.refreshAll()));
        this.refreshAll();
    }

    private refreshAll() {
        const count = countIncomplete(this.store.tasks);
        // 非表示のビューのバッジもアクティビティバーに合算されるため、表示中の方式でだけ出す
        this.treeView.badge = count > 0 && this.config.sidebarStyle !== 'webview'
            ? { value: count, tooltip: `${count} incomplete task${count === 1 ? '' : 's'}` }
            : undefined;
        this.treeView.description = this.state.describe();
        // 絞り込みで0件になったときに空のツリーだけが残らないよう案内を出す
        this.treeView.message = isFilterActive(this.state.filter) && this.visible().length === 0
            ? 'No tasks match the current filter.'
            : undefined;
        this._onDidChangeTreeData.fire();
    }

    private visible(): VisibleEntry[] {
        const nodes = visibleTree(this.store.tasks, {
            filter: this.state.filter,
            hideCompleted: this.state.hideCompleted,
            flat: this.state.flat,
            sorter: this.state.sorter,
        });
        return this.config.groupByHeading && !this.state.flat && hasMultipleHeadings(this.store.tasks) ? groupByHeading(nodes) : nodes;
    }

    getTreeItem(element: TaskTreeItem | GroupTreeItem): vscode.TreeItem { return element; }

    getChildren(element?: TaskTreeItem | GroupTreeItem): (TaskTreeItem | GroupTreeItem)[] {
        const todoPath = resolveTodoPath(this.config.todoFile);
        if (!todoPath) { return []; }
        const filterActive = isFilterActive(this.state.filter);
        const toItem = (e: VisibleEntry) => isGroup(e)
            ? new GroupTreeItem(e.children, e.heading)
            : new TaskTreeItem(e, todoPath, this.config, filterActive);
        if (element instanceof GroupTreeItem) { return element.children.map(toItem); }
        return (element ? element.node.children : this.visible()).map(toItem);
    }
}

function countIncomplete(tasks: TaskItem[]): number {
    let count = 0;
    walkTasks(tasks, t => { if (!t.isCompleted) { count++; } });
    return count;
}
