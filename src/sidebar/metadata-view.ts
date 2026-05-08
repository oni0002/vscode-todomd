import * as vscode from 'vscode';
import { TodoStore } from '../core/todo-store';
import { TaskItem } from '../core/task-item';
import { renameMetadata } from '../core/todo-service';
import { ConfigStore } from '../core/config';
import { MetadataTypeDef } from '../core/metadata-types';
import { resolveTodoPath } from '../shared/file-matcher';
import { TaskTreeItem } from './task-tree-item';
import { AbstractTreeView } from './tree-view-base';

type MetadataElement = MetadataTreeItem | TaskTreeItem;

export class MetadataView extends AbstractTreeView<MetadataElement> {
    private treeView: vscode.TreeView<MetadataElement>;

    constructor(
        context: vscode.ExtensionContext,
        store: TodoStore,
        config: ConfigStore,
        protected readonly typeDef: MetadataTypeDef,
    ) {
        super(context, config, store);
        this.treeView = vscode.window.createTreeView(typeDef.viewId, {
            treeDataProvider: this,
            manageCheckboxStateManually: true,
            showCollapseAll: true
        });
        this.wireRefreshAndCheckbox(this.treeView);
        this.context.subscriptions.push(
            vscode.commands.registerCommand(typeDef.expandAllCommand, () => this.expandAll()),
            vscode.commands.registerCommand(typeDef.renameCommand, (item: MetadataTreeItem) => this.rename(item))
        );
    }

    public dispose() {
        this.treeView.dispose();
    }

    public async expandAll() {
        const roots = await this.getChildren();
        if (!roots) {return;}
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
        if (!(item instanceof MetadataTreeItem)) {return;}

        const newName = await vscode.window.showInputBox({
            prompt: `Enter new name (without prefix)`,
            value: item.name
        });
        if (!newName || newName === item.name) {return;}

        try {
            const success = await renameMetadata(this.config, item.name, newName, this.typeDef.renamePrefixes);
            if (!success) {vscode.window.showErrorMessage(`Failed to rename.`);}
        } catch (e) {
            vscode.window.showErrorMessage(`Failed to open todo file for renaming.`);
        }
    }

    getTreeItem(element: MetadataElement): vscode.TreeItem { return element; }

    getChildren(element?: MetadataElement): vscode.ProviderResult<MetadataElement[]> {
        if (!element) {
            return this.store.getMetadataNames(this.typeDef.kind).map(name => {
                const tasks = this.tasksFor(name);
                return new MetadataTreeItem(name, tasks.length, this.typeDef.icon, this.typeDef.contextValue);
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
