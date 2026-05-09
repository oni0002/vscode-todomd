import * as vscode from 'vscode';
import { ConfigStore } from '../core/config';
import { TodoStore } from '../core/todo-store';
import { closeTask, openTask } from '../core/todo-service';
import { TaskTreeItem } from './task-tree-item';
import { isTodoFilePath, resolveTodoPath } from '../shared/file-matcher';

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
            treeView.onDidChangeCheckboxState(event => this.handleCheckboxChange(event))
        );
    }

    private async handleCheckboxChange(event: vscode.TreeCheckboxChangeEvent<any>): Promise<void> {
        let targetEditor = vscode.window.activeTextEditor;

        const todoPath = resolveTodoPath(this.config.todoFile);
        if (!todoPath) { return; }

        if (!targetEditor || !isTodoFilePath(targetEditor.document.uri.fsPath, this.config.todoFile)) {
            const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(todoPath));
            targetEditor = await vscode.window.showTextDocument(doc, { preserveFocus: true, preview: false });
        }

        if (targetEditor) {
            for (const [item, state] of event.items) {
                if (item instanceof TaskTreeItem) {
                    if (state === vscode.TreeItemCheckboxState.Checked) {
                        await closeTask(targetEditor, item.task.lineIndex, this.config.recordCompletionDate);
                    } else {
                        await openTask(targetEditor, item.task.lineIndex);
                    }
                }
            }
        }
    }

    public refresh(): void {
        this._onDidChangeTreeData.fire();
    }

    public abstract dispose(): void;
    public abstract getTreeItem(element: T): vscode.TreeItem;
    public abstract getChildren(element?: T): vscode.ProviderResult<T[]>;
}
