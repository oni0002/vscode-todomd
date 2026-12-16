import * as vscode from 'vscode';

export class Config implements vscode.Disposable {
    public todoFile!: string;
    public dateDisplayFormat!: string;
    public metadataKeys!: string[];
    public recordCompletionDate!: boolean;
    public showStatusBar!: boolean;
    public sidebarStyle!: string;
    public groupByHeading!: boolean;
    public archiveHeadings!: string[];

    private _onDidChangeConfig = new vscode.EventEmitter<void>();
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
        this.showStatusBar = config.get<boolean>('showStatusBar', true);
        this.sidebarStyle = config.get<string>('sidebarStyle', 'webview');
        this.groupByHeading = config.get<boolean>('groupByHeading', true);
        this.archiveHeadings = config.get<string[]>('archiveHeadings', ['Archive', 'Archived']);
    }
}
