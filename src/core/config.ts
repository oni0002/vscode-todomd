import * as vscode from 'vscode';

export interface ConfigStore {
    readonly todoFile: string;
    readonly dateDisplayFormat: string;
    readonly metadataKeys: string[];
    readonly recordCompletionDate: boolean;
    readonly onDidChangeConfig: vscode.Event<void>;
}

export class Config implements ConfigStore {
    public todoFile: string = 'todo.md';
    public dateDisplayFormat: string = 'relative';
    public metadataKeys: string[] = [];
    public recordCompletionDate: boolean = true;

    private _onDidChangeConfig: vscode.EventEmitter<void> = new vscode.EventEmitter<void>();
    public readonly onDidChangeConfig: vscode.Event<void> = this._onDidChangeConfig.event;
    private _configListener: vscode.Disposable;

    public constructor() {
        this.load();
        this._configListener = vscode.workspace.onDidChangeConfiguration(e => {
            if (e.affectsConfiguration('todomd')) {
                this.load();
                this._onDidChangeConfig.fire();
            }
        });
    }

    public dispose(): void {
        this._configListener.dispose();
        this._onDidChangeConfig.dispose();
    }

    public load(): void {
        const config = vscode.workspace.getConfiguration('todomd');
        this.todoFile = config.get<string>('todoFile', 'todo.md');
        this.dateDisplayFormat = config.get<string>('dateDisplayFormat', 'relative');
        this.metadataKeys = config.get<string[]>('metadataKeys', []);
        this.recordCompletionDate = config.get<boolean>('recordCompletionDate', true);
    }
}
