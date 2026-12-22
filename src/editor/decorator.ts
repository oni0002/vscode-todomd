import * as vscode from 'vscode';
import { Config } from '../core/config';
import { Span, scanHighlights } from '../core/highlight';
import { isTodoEditor } from '../shared/file-matcher';
import { debounce } from '../shared/debounce';

// +project/@context/#tag と key:value の色は、テーマに追従するセマンティックトークンで付ける(semantic-tokens.ts)
type DecorationKey =
    | 'completed'
    | 'priorityA' | 'priorityB' | 'priorityC' | 'priorityDefault' | 'overdue';

const DECORATION_DEFS: Record<DecorationKey, vscode.DecorationRenderOptions> = {
    completed:     { textDecoration: 'line-through', opacity: '0.5' },
    priorityA:     { color: new vscode.ThemeColor('todomd.priorityA'), fontWeight: 'bold' },
    priorityB:     { color: new vscode.ThemeColor('todomd.priorityB'), fontWeight: 'bold' },
    priorityC:     { color: new vscode.ThemeColor('todomd.priorityC'), fontWeight: 'bold' },
    priorityDefault: { color: new vscode.ThemeColor('todomd.priority') },
    overdue:       { color: new vscode.ThemeColor('todomd.overdue') },
};

function createDecorationTypes(): Record<DecorationKey, vscode.TextEditorDecorationType> {
    return Object.fromEntries(
        (Object.entries(DECORATION_DEFS) as [DecorationKey, vscode.DecorationRenderOptions][])
            .map(([key, opts]) => [key, vscode.window.createTextEditorDecorationType(opts)])
    ) as Record<DecorationKey, vscode.TextEditorDecorationType>;
}


export function setupDecorator(context: vscode.ExtensionContext, config: Config) {
    const decorator = new Decorator(config);
    context.subscriptions.push(decorator);

    if (vscode.window.activeTextEditor && vscode.window.activeTextEditor.document.languageId === 'markdown') {
        decorator.update(vscode.window.activeTextEditor);
    }
}

export class Decorator implements vscode.Disposable {
    private types = createDecorationTypes();
    private disposables: vscode.Disposable[] = [];

    constructor(private config: Config) {
        this.registerEvents();
    }

    private registerEvents() {
        const updateActive = () => {
            const editor = vscode.window.activeTextEditor;
            if (editor && editor.document.languageId === 'markdown') {
                this.update(editor);
            }
        };

        this.disposables.push(
            vscode.window.onDidChangeActiveTextEditor(editor => {
                if (editor && editor.document.languageId === 'markdown') {this.update(editor);}
            }),
            vscode.workspace.onDidChangeTextDocument(debounce(event => {
                const active = vscode.window.activeTextEditor;
                if (active && event.document === active.document && event.document.languageId === 'markdown') {
                    this.update(active);
                }
            }, 150)),
            this.config.onDidChangeConfig(updateActive),
        );
    }

    public update(editor: vscode.TextEditor) {
        if (!editor || editor.document.languageId !== 'markdown') {return;}
        if (!isTodoEditor(editor, this.config.todoFile)) {return;}

        const doc = editor.document;
        const lines = Array.from({ length: doc.lineCount }, (_, i) => doc.lineAt(i).text);
        const h = scanHighlights(lines, this.config.metadataKeys || []);

        const ranges = (spans: Span[]): vscode.DecorationOptions[] =>
            spans.map(s => ({ range: new vscode.Range(s.line, s.start, s.line, s.end) }));
        const priority = (pick: (letter: string) => boolean) =>
            ranges(h.priorities.filter(p => pick(p.letter)).map(p => p.span));

        const decsMap: Record<DecorationKey, vscode.DecorationOptions[]> = {
            completed:       ranges(h.completed),
            priorityA:       priority(l => l === 'A'),
            priorityB:       priority(l => l === 'B'),
            priorityC:       priority(l => l === 'C'),
            priorityDefault: priority(l => !'ABC'.includes(l)),
            overdue:         ranges(h.overdue),
        };
        for (const key of Object.keys(decsMap) as DecorationKey[]) {
            editor.setDecorations(this.types[key], decsMap[key]);
        }
    }

    public dispose() {
        Object.values(this.types).forEach(t => t.dispose());
        this.disposables.forEach(d => d.dispose());
    }
}
