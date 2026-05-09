import * as vscode from 'vscode';
import { Config } from '../core/config';
import {
    PROJECT_PATTERN, CONTEXT_PATTERN, TAG_PATTERN, META_PATTERN,
    TASK_LINE_PATTERN, COMPLETED_TASK_PATTERN,
    DUE_KEY, isStandardMetaKey,
} from '../shared/constants';
import { isTodoEditor } from '../shared/file-matcher';
import { debounce } from '../shared/debounce';
import { isOverdue } from '../shared/date-utils';

type DecorationKey =
    | 'project' | 'context' | 'meta' | 'completed' | 'tag'
    | 'priorityA' | 'priorityB' | 'priorityC' | 'priorityDefault' | 'overdue';

const DECORATION_DEFS: Record<DecorationKey, vscode.DecorationRenderOptions> = {
    project:       { color: new vscode.ThemeColor('todomd.project'), fontWeight: 'bold' },
    context:       { color: new vscode.ThemeColor('todomd.context'), fontWeight: 'bold' },
    meta:          { color: new vscode.ThemeColor('todomd.metadata'), fontStyle: 'italic' },
    completed:     { textDecoration: 'line-through', opacity: '0.5' },
    tag:           { color: new vscode.ThemeColor('todomd.tag'), fontWeight: 'bold' },
    priorityA:     { color: new vscode.ThemeColor('todomd.priorityA'), fontWeight: 'bold' },
    priorityB:     { color: new vscode.ThemeColor('todomd.priorityB'), fontWeight: 'bold' },
    priorityC:     { color: new vscode.ThemeColor('todomd.priorityC'), fontWeight: 'bold' },
    priorityDefault: { color: new vscode.ThemeColor('todomd.priority') },
    overdue:       { color: new vscode.ThemeColor('todomd.overdue'), fontWeight: 'bold' },
};

function createDecorationTypes(): Record<DecorationKey, vscode.TextEditorDecorationType> {
    return Object.fromEntries(
        (Object.entries(DECORATION_DEFS) as [DecorationKey, vscode.DecorationRenderOptions][])
            .map(([key, opts]) => [key, vscode.window.createTextEditorDecorationType(opts)])
    ) as Record<DecorationKey, vscode.TextEditorDecorationType>;
}

interface PriorityDecorations {
    completed: vscode.DecorationOptions[];
    priorityA: vscode.DecorationOptions[];
    priorityB: vscode.DecorationOptions[];
    priorityC: vscode.DecorationOptions[];
    priorityDefault: vscode.DecorationOptions[];
}

function detectPriorityDecorations(document: vscode.TextDocument): PriorityDecorations {
    const result: PriorityDecorations = {
        completed: [], priorityA: [], priorityB: [], priorityC: [], priorityDefault: [],
    };

    for (let i = 0; i < document.lineCount; i++) {
        const line = document.lineAt(i);
        const taskMatch = line.text.match(TASK_LINE_PATTERN);
        if (!taskMatch) {continue;}

        if (COMPLETED_TASK_PATTERN.test(line.text)) {
            result.completed.push({ range: line.range });
        }

        const contentStart = taskMatch[0].length;
        const content = line.text.substring(contentStart);
        const priorityMatch = content.match(/^\s*(\([A-Z]\))/);
        if (!priorityMatch) {continue;}

        const fn = priorityMatch[1];
        const char = fn[1];
        const offset = priorityMatch[0].indexOf(fn);
        const pStart = contentStart + (priorityMatch.index || 0) + offset;
        const range = new vscode.Range(i, pStart, i, pStart + fn.length);

        if (char === 'A') {result.priorityA.push({ range });}
        else if (char === 'B') {result.priorityB.push({ range });}
        else if (char === 'C') {result.priorityC.push({ range });}
        else {result.priorityDefault.push({ range });}
    }
    return result;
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

        const text = editor.document.getText();
        const rangeOf = (start: number, end: number) =>
            new vscode.Range(editor.document.positionAt(start), editor.document.positionAt(end));

        const projectDecs: vscode.DecorationOptions[] = [];
        for (const m of text.matchAll(PROJECT_PATTERN)) {
            projectDecs.push({ range: rangeOf(m.index, m.index + m[0].length) });
        }

        const contextDecs: vscode.DecorationOptions[] = [];
        for (const m of text.matchAll(CONTEXT_PATTERN)) {
            contextDecs.push({ range: rangeOf(m.index, m.index + m[0].length) });
        }

        const tagDecs: vscode.DecorationOptions[] = [];
        for (const m of text.matchAll(TAG_PATTERN)) {
            const hashIndex = m[0].indexOf('#');
            tagDecs.push({ range: rangeOf(m.index + hashIndex, m.index + m[0].length) });
        }

        const allowedKeys = this.config.metadataKeys || [];
        const metaDecs: vscode.DecorationOptions[] = [];
        const overdueDecs: vscode.DecorationOptions[] = [];
        for (const m of text.matchAll(META_PATTERN)) {
            const [key, value] = m[0].split(':');
            if (!isStandardMetaKey(key) && !allowedKeys.includes(key)) { continue; }
            const range = rangeOf(m.index, m.index + m[0].length);
            if (key === DUE_KEY && value && isOverdue(value)) {
                overdueDecs.push({ range });
            } else {
                metaDecs.push({ range });
            }
        }

        const priorities = detectPriorityDecorations(editor.document);

        const decsMap: Record<DecorationKey, vscode.DecorationOptions[]> = {
            project:       projectDecs,
            context:       contextDecs,
            meta:          metaDecs,
            completed:     priorities.completed,
            tag:           tagDecs,
            priorityA:     priorities.priorityA,
            priorityB:     priorities.priorityB,
            priorityC:     priorities.priorityC,
            priorityDefault: priorities.priorityDefault,
            overdue:       overdueDecs,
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
