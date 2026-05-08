import * as vscode from 'vscode';
import { ConfigStore } from './config';
import { TodoStore } from './todo-store';
import { isTodoFilePath } from '../shared/file-matcher';

export function setupFileWatcher(context: vscode.ExtensionContext, config: ConfigStore, todo: TodoStore) {
    const watcher = new FileWatcher();
    context.subscriptions.push(watcher);
    watcher.watch(config.todoFile);

    // Register event listeners
    context.subscriptions.push(
        config.onDidChangeConfig(() => {
            watcher.watch(config.todoFile);
            todo.refresh();
        }),
        watcher.onDidChange(() => {
            todo.refresh();
        }),
        vscode.workspace.onDidChangeTextDocument(event => {
            if (isTodoFilePath(event.document.fileName, config.todoFile)) {
                todo.refresh();
            }
        })
    );
}

/**
 * Manages file system watching.
 * Emits events when the watched file is created, changed, or deleted.
 */
export class FileWatcher implements vscode.Disposable {
    private fileWatcher: vscode.FileSystemWatcher | undefined;
    private currentFileName: string | undefined;

    private _onDidChange = new vscode.EventEmitter<void>();
    public readonly onDidChange = this._onDidChange.event;

    /**
     * Updates the watcher to monitor a specific filename.
     * If the filename hasn't changed, this is a no-op.
     */
    public watch(fileName: string) {
        if (this.currentFileName === fileName && this.fileWatcher) {
            return;
        }

        this.currentFileName = fileName;
        this.disposeWatcher();

        if (vscode.workspace.workspaceFolders) {
            const pattern = new vscode.RelativePattern(vscode.workspace.workspaceFolders[0], fileName);
            this.fileWatcher = vscode.workspace.createFileSystemWatcher(pattern);

            this.fileWatcher.onDidChange(() => this._onDidChange.fire());
            this.fileWatcher.onDidCreate(() => this._onDidChange.fire());
            this.fileWatcher.onDidDelete(() => this._onDidChange.fire());
        }
    }

    private disposeWatcher() {
        this.fileWatcher?.dispose();
        this.fileWatcher = undefined;
    }

    public dispose() {
        this.disposeWatcher();
        this._onDidChange.dispose();
    }
}

