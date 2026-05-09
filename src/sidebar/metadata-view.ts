import * as vscode from 'vscode';
import { TodoStore } from '../core/todo-store';
import { TaskItem } from '../core/task-item';
import { renameMetadata } from '../editor/rename';
import { Config } from '../core/config';
import { MetadataTypeDef } from '../core/metadata-types';
import { resolveTodoPath } from '../shared/file-matcher';
import { TaskTreeItem } from './task-tree-item';
import { wireTreeView } from './tree-view-helpers';
import { registerCommand } from '../shared/command-utils';

type MetadataElement = MetadataTreeItem | TaskTreeItem;

export function setupMetadataView(
    context: vscode.ExtensionContext,
    store: TodoStore,
    config: Config,
    typeDef: MetadataTypeDef,
): void {
    new MetadataView(context, store, config, typeDef);
}

class MetadataView implements vscode.TreeDataProvider<MetadataElement> {
    private readonly _onDidChangeTreeData = new vscode.EventEmitter<MetadataElement | undefined | null | void>();
    public readonly onDidChangeTreeData = this._onDidChangeTreeData.event;
    public refresh(): void { this._onDidChangeTreeData.fire(); }

    private treeView: vscode.TreeView<MetadataElement>;

    constructor(
        context: vscode.ExtensionContext,
        private store: TodoStore,
        private config: Config,
        private readonly typeDef: MetadataTypeDef,
    ) {
        this.treeView = vscode.window.createTreeView(typeDef.viewId, {
            treeDataProvider: this,
            manageCheckboxStateManually: true,
            showCollapseAll: true
        });
        wireTreeView(context, this.treeView, store, config, () => this.refresh());
        context.subscriptions.push(
            registerCommand(typeDef.expandAllCommand, `Failed to expand all ${typeDef.kind}s`,
                () => this.expandAll()),
            registerCommand(typeDef.renameCommand, `Failed to rename ${typeDef.kind}`,
                (item: MetadataTreeItem) => this.rename(item)),
        );
    }

    public async expandAll() {
        const roots = await this.getChildren();
        if (!roots) { return; }
        for (const root of roots) {
            if (root instanceof MetadataTreeItem) {
                try {
                    await this.treeView.reveal(root, { expand: true });
                } catch {
                    // reveal can fail if the item is not visible; ignore silently
                }
            }
        }
    }

    public async rename(item: MetadataTreeItem) {
        if (!(item instanceof MetadataTreeItem)) { return; }

        const newName = await vscode.window.showInputBox({
            prompt: `Enter new name (without prefix)`,
            value: item.name
        });
        if (!newName || newName === item.name) { return; }

        const success = await renameMetadata(this.config, item.name, newName, [this.typeDef.symbol]);
        if (!success) { vscode.window.showErrorMessage(`Failed to rename.`); }
    }

    getTreeItem(element: MetadataElement): vscode.TreeItem { return element; }

    getChildren(element?: MetadataElement): vscode.ProviderResult<MetadataElement[]> {
        if (!element) {
            return this.store.getMetadataNames(this.typeDef.kind).map(name => {
                const tasks = this.tasksFor(name);
                return new MetadataTreeItem(name, tasks.length, this.typeDef.icon, this.typeDef.kind);
            });
        }
        if (element instanceof MetadataTreeItem) {
            const todoPath = resolveTodoPath(this.config.todoFile) ?? '';
            return this.tasksFor(element.name).map(task => {
                const item = new TaskTreeItem(task, todoPath, this.config);
                item.collapsibleState = vscode.TreeItemCollapsibleState.None;
                return item;
            });
        }
        return [];
    }

    // Required by reveal(): roots have no parent.
    getParent(): vscode.ProviderResult<MetadataElement> {
        return null;
    }

    private tasksFor(name: string): TaskItem[] {
        return this.store.getTasksByMetadata(this.typeDef.kind, name);
    }
}

export class MetadataTreeItem extends vscode.TreeItem {
    constructor(
        public readonly name: string,
        public readonly count: number,
        iconName: string,
        contextValueName: string
    ) {
        super(name, vscode.TreeItemCollapsibleState.Collapsed);
        this.description = String(count);
        this.id = `${contextValueName}:${name}`;
        this.contextValue = contextValueName;
        this.iconPath = new vscode.ThemeIcon(iconName);
    }
}
