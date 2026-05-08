import * as vscode from 'vscode';
import { ConfigStore } from '../core/config';
import { TodoStore } from '../core/todo-store';
import { handleCheckboxChange } from './checkbox';

/**
 * Shared scaffolding for tree views: refresh event, tree-data refresh on
 * store changes, and checkbox-change wiring. Subclasses implement
 * `getTreeItem` / `getChildren` and own the actual `TreeView` instance.
 */
export abstract class AbstractTreeView<T extends vscode.TreeItem> implements vscode.TreeDataProvider<T>, vscode.Disposable {
    protected readonly _onDidChangeTreeData = new vscode.EventEmitter<T | undefined | null | void>();
    public readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

    constructor(
        protected context: vscode.ExtensionContext,
        protected config: ConfigStore,
        protected store: TodoStore,
    ) { }

    protected wireRefreshAndCheckbox(treeView: vscode.TreeView<T>): void {
        this.context.subscriptions.push(treeView);
        this.context.subscriptions.push(this.store.onDidChangeTasks(() => this.refresh()));
        this.context.subscriptions.push(
            treeView.onDidChangeCheckboxState(event =>
                handleCheckboxChange(event, this.config)
            )
        );
    }

    public refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    public abstract dispose(): void;
    public abstract getTreeItem(element: T): vscode.TreeItem;
    public abstract getChildren(element?: T): vscode.ProviderResult<T[]>;
}
