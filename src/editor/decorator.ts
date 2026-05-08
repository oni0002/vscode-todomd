import * as vscode from 'vscode';
import { ConfigStore } from '../core/config';
import {
    PROJECT_PATTERN, CONTEXT_PATTERN, TAG_PATTERN, META_PATTERN,
    TASK_LINE_PATTERN, COMPLETED_TASK_PATTERN,
    DUE_KEY, COMPLETED_KEY,
} from '../shared/constants';
import { isTodoEditor } from '../shared/file-matcher';
import { debounce } from '../shared/debounce';
import { isOverdue } from '../shared/date-utils';

type DecorationKey =
    | 'project' | 'context' | 'meta' | 'completed' | 'tag'
    | 'priorityA' | 'priorityB' | 'priorityC' | 'priorityOther' | 'overdue';

const DECORATION_DEFS: Record<DecorationKey, vscode.DecorationRenderOptions> = {
    project:       { color: new vscode.ThemeColor('todomd.project'), fontWeight: 'bold' },
    context:       { color: new vscode.ThemeColor('todomd.context'), fontWeight: 'bold' },
    meta:          { color: new vscode.ThemeColor('todomd.metadata'), fontStyle: 'italic' },
    completed:     { textDecoration: 'line-through', opacity: '0.5' },
    tag:           { color: new vscode.ThemeColor('todomd.tag'), fontWeight: 'bold' },
    priorityA:     { color: new vscode.ThemeColor('todomd.priorityA'), fontWeight: 'bold' },
    priorityB:     { color: new vscode.ThemeColor('todomd.priorityB'), fontWeight: 'bold' },
    priorityC:     { color: new vscode.ThemeColor('todomd.priorityC'), fontWeight: 'bold' },
    priorityOther: { color: new vscode.ThemeColor('todomd.priority') },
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
    priorityOther: vscode.DecorationOptions[];
}

function detectPriorityDecorations(document: vscode.TextDocument): PriorityDecorations {
    const result: PriorityDecorations = {
        completed: [], priorityA: [], priorityB: [], priorityC: [], priorityOther: [],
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
        else {result.priorityOther.push({ range });}
    }
    return result;
}

export function setupDecorator(context: vscode.ExtensionContext, config: ConfigStore) {
    const decorator = new Decorator(config);
    context.subscriptions.push(decorator);

    if (vscode.window.activeTextEditor && vscode.window.activeTextEditor.document.languageId === 'markdown') {
        decorator.update(vscode.window.activeTextEditor);
    }
}

export class Decorator implements vscode.Disposable {
    private types = createDecorationTypes();
    private disposables: vscode.Disposable[] = [];

    constructor(private config: ConfigStore) {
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
        const decorateMatches = (regex: RegExp, callback?: (match: RegExpExecArray) => vscode.Range | null) => {
            const ranges: vscode.DecorationOptions[] = [];
            regex.lastIndex = 0;
            let match;
            while ((match = regex.exec(text))) {
                if (callback) {
                    const range = callback(match);
                    if (range) {ranges.push({ range });}
                } else {
                    const startPos = editor.document.positionAt(match.index);
                    const endPos = editor.document.positionAt(match.index + match[0].length);
                    ranges.push({ range: new vscode.Range(startPos, endPos) });
                }
            }
            return ranges;
        };

        const projectDecs = decorateMatches(PROJECT_PATTERN);
        const contextDecs = decorateMatches(CONTEXT_PATTERN);
        const tagDecs = decorateMatches(TAG_PATTERN, (match) => {
            const fullMatch = match[0];
            const hashIndex = fullMatch.indexOf('#');
            const startPos = editor.document.positionAt(match.index + hashIndex);
            const endPos = editor.document.positionAt(match.index + fullMatch.length);
            return new vscode.Range(startPos, endPos);
        });

        const allowedKeys = this.config.metadataKeys || [];
        const isStandard = (k: string) => ([DUE_KEY, COMPLETED_KEY] as string[]).includes(k);

        const overdueDecs: vscode.DecorationOptions[] = [];
        const metaDecs = decorateMatches(META_PATTERN, (match) => {
            const [key, value] = match[0].split(':');
            if (!isStandard(key) && !allowedKeys.includes(key)) {
                return null;
            }
            const startPos = editor.document.positionAt(match.index);
            const endPos = editor.document.positionAt(match.index + match[0].length);
            const range = new vscode.Range(startPos, endPos);
            if (key === DUE_KEY && value && isOverdue(value)) {
                overdueDecs.push({ range });
                return null;
            }
            return range;
        });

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
            priorityOther: priorities.priorityOther,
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
