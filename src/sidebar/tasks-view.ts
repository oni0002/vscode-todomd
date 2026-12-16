import * as vscode from 'vscode';
import { Config } from '../core/config';
import { TodoStore } from '../core/todo-store';
import { TaskItem, walkTasks } from '../core/task-item';
import { resolveTodoPath } from '../shared/file-matcher';
import { TaskTreeItem } from './task-tree-item';
import { isFilterActive } from './filters';
import { ViewState } from './view-state';
import { VisibleNode, visibleTree } from './visible-tree';
import { wireTreeView } from './tree-view-helpers';

export function setupTasksView(context: vscode.ExtensionContext, config: Config, store: TodoStore, state: ViewState): void {
    new TasksView(context, config, store, state);
}

class TasksView implements vscode.TreeDataProvider<TaskTreeItem> {
    private readonly _onDidChangeTreeData = new vscode.EventEmitter<TaskTreeItem | undefined | null | void>();
    public readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

    private treeView: vscode.TreeView<TaskTreeItem>;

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

    private visible(): VisibleNode[] {
        return visibleTree(this.store.tasks, {
            filter: this.state.filter,
            hideCompleted: this.state.hideCompleted,
            flat: this.state.flat,
            sorter: this.state.sorter,
        });
    }

    getTreeItem(element: TaskTreeItem): vscode.TreeItem { return element; }

    getChildren(element?: TaskTreeItem): TaskTreeItem[] {
        const todoPath = resolveTodoPath(this.config.todoFile);
        if (!todoPath) { return []; }
        const nodes = element ? element.node.children : this.visible();
        const filterActive = isFilterActive(this.state.filter);
        return nodes.map(node => new TaskTreeItem(node, todoPath, this.config, filterActive));
    }
}

function countIncomplete(tasks: TaskItem[]): number {
    let count = 0;
    walkTasks(tasks, t => { if (!t.isCompleted) { count++; } });
    return count;
}
