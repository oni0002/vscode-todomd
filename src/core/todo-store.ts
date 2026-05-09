import * as vscode from 'vscode';
import * as path from 'path';
import { TaskItem, walkTasks } from './task-item';
import { Config } from './config';
import { parse } from './parser';
import { MetadataKind, METADATA_TYPES } from './metadata-types';
import { isTodoFilePath } from '../shared/file-matcher';

export interface UniqueMetadata {
    contexts: string[];
    projects: string[];
    tags: string[];
}

/**
 * Store class responsible for managing the state of todo tasks.
 * Handles task parsing and data retrieval.
 */
export class TodoStore implements vscode.Disposable {
    private _tasks: TaskItem[] = [];
    private _config: Config;

    private _onDidChangeTasks = new vscode.EventEmitter<void>();
    /** Event fired when the tasks list is updated. */
    public readonly onDidChangeTasks: vscode.Event<void> = this._onDidChangeTasks.event;

    constructor(config: Config) {
        this._config = config;
    }

    public get tasks(): TaskItem[] {
        return this._tasks;
    }

    public get config(): Config {
        return this._config;
    }

    public dispose(): void {
        this._onDidChangeTasks.dispose();
    }

    public async refresh(): Promise<void> {
        if (!vscode.workspace.workspaceFolders) {
            this._tasks = [];
            vscode.commands.executeCommand('setContext', 'todomd.todoFileExists', false);
            this._onDidChangeTasks.fire();
            return;
        }

        const workspaceRoot = vscode.workspace.workspaceFolders[0].uri.fsPath;
        const todoUri = vscode.Uri.file(path.join(workspaceRoot, this._config.todoFile));

        try {
            // Priority: Open Document (Dirty or not) -> File System
            const openDoc = vscode.workspace.textDocuments.find(d => isTodoFilePath(d.uri.fsPath, this._config.todoFile));

            let fileContent: string;
            if (openDoc) {
                fileContent = openDoc.getText();
            } else {
                const bytes = await vscode.workspace.fs.readFile(todoUri);
                fileContent = new TextDecoder().decode(bytes);
            }

            this._tasks = parse(fileContent, this.resolveTabSize(openDoc, todoUri), this._config);
            vscode.commands.executeCommand('setContext', 'todomd.todoFileExists', true);
            this._onDidChangeTasks.fire();
        } catch {
            this._tasks = [];
            vscode.commands.executeCommand('setContext', 'todomd.todoFileExists', false);
            this._onDidChangeTasks.fire();
        }
    }

    private resolveTabSize(openDoc: vscode.TextDocument | undefined, todoUri: vscode.Uri): number {
        if (openDoc) {
            const visibleEditor = vscode.window.visibleTextEditors.find(e => e.document === openDoc);
            if (visibleEditor && typeof visibleEditor.options.tabSize === 'number') {
                return visibleEditor.options.tabSize;
            }
        }
        return vscode.workspace
            .getConfiguration('editor', openDoc?.uri ?? todoUri)
            .get<number>('tabSize', 4);
    }

    /** Returns sorted unique names for the given metadata kind. */
    public getMetadataNames(kind: MetadataKind): string[] {
        return this.getUniqueMetadata()[METADATA_TYPES[kind].field];
    }

    /** Returns a flat list of tasks containing the given metadata value. */
    public getTasksByMetadata(kind: MetadataKind, name: string): TaskItem[] {
        const { field } = METADATA_TYPES[kind];
        const results: TaskItem[] = [];
        walkTasks(this._tasks, t => {
            if (t[field].includes(name)) { results.push(t); }
        });
        return results;
    }

    /** Returns sorted unique names for all metadata kinds. */
    public getUniqueMetadata(): UniqueMetadata {
        const contexts = new Set<string>();
        const projects = new Set<string>();
        const tags = new Set<string>();

        walkTasks(this._tasks, t => {
            t.contexts.forEach(c => contexts.add(c));
            t.projects.forEach(p => projects.add(p));
            t.tags.forEach(tag => tags.add(tag));
        });

        return {
            contexts: Array.from(contexts).sort(),
            projects: Array.from(projects).sort(),
            tags: Array.from(tags).sort()
        };
    }
}
