import * as vscode from 'vscode';
import * as path from 'path';
import { TaskItem } from './task-item';
import { ConfigStore } from './config';
import { TodoParser } from './parser';
import { MetadataKind } from './metadata-types';
import { isTodoFilePath } from '../shared/file-matcher';
import { debounce } from '../shared/debounce';

export interface UniqueMetadata {
    contexts: string[];
    projects: string[];
    tags: string[];
}

export interface TodoStore {
    readonly tasks: TaskItem[];
    readonly config: ConfigStore;
    readonly onDidChangeTasks: vscode.Event<void>;
    refresh(): void;
    /** Returns sorted unique names for the given metadata kind. */
    getMetadataNames(kind: MetadataKind): string[];
    /** Returns a flat list of tasks containing the given metadata value. */
    getTasksByMetadata(kind: MetadataKind, name: string): TaskItem[];
    /** Returns sorted unique names for all metadata kinds. */
    getUniqueMetadata(): UniqueMetadata;
}

/**
 * Store class responsible for managing the state of todo tasks.
 * Handles task parsing and data retrieval.
 */
export class TodoStoreImpl implements TodoStore {
    private _tasks: TaskItem[] = [];
    private _config: ConfigStore;

    private _onDidChangeTasks: vscode.EventEmitter<void> = new vscode.EventEmitter<void>();
    /** Event fired when the tasks list is updated. */
    public readonly onDidChangeTasks: vscode.Event<void> = this._onDidChangeTasks.event;

    constructor(config: ConfigStore) {
        this._config = config;
        this._doRefresh();
    }

    public get tasks(): TaskItem[] {
        return this._tasks;
    }

    public get config(): ConfigStore {
        return this._config;
    }

    public readonly refresh = debounce(() => this._doRefresh(), 200);

    private async _doRefresh(): Promise<void> {
        if (!vscode.workspace.workspaceFolders) {
            this._tasks = [];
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

            const tabSize = vscode.workspace.getConfiguration('editor').get<number>('tabSize', 4);
            const parser = new TodoParser(this._config);
            this._tasks = parser.parse(fileContent, tabSize);
            this._onDidChangeTasks.fire();
        } catch {
            this._tasks = [];
            this._onDidChangeTasks.fire();
        }
    }

    private static readonly KIND_FIELD: Record<MetadataKind, 'tags' | 'projects' | 'contexts'> = {
        tag: 'tags', project: 'projects', context: 'contexts',
    };

    public getMetadataNames(kind: MetadataKind): string[] {
        return this.getUniqueMetadata()[TodoStoreImpl.KIND_FIELD[kind]];
    }

    public getTasksByMetadata(kind: MetadataKind, name: string): TaskItem[] {
        const field = TodoStoreImpl.KIND_FIELD[kind];
        const results: TaskItem[] = [];
        const traverse = (tasks: TaskItem[]) => {
            for (const t of tasks) {
                if (t[field].includes(name)) { results.push(t); }
                traverse(t.children);
            }
        };
        traverse(this._tasks);
        return results;
    }

    /**
     * Aggregates all unique metadata (contexts, projects, tags) from tasks.
     */
    public getUniqueMetadata(): { contexts: string[], projects: string[], tags: string[] } {
        const contexts = new Set<string>();
        const projects = new Set<string>();
        const tags = new Set<string>();

        const traverse = (tasks: TaskItem[]) => {
            tasks.forEach(t => {
                t.contexts.forEach(c => contexts.add(c));
                t.projects.forEach(p => projects.add(p));
                t.tags.forEach(g => tags.add(g));
                traverse(t.children);
            });
        };
        traverse(this._tasks);

        return {
            contexts: Array.from(contexts).sort(),
            projects: Array.from(projects).sort(),
            tags: Array.from(tags).sort()
        };
    }
}
