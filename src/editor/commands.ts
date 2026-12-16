import * as vscode from 'vscode';
import { setPriority, setDueDate, addMetadata, getDueDate, toggleTask } from './task-edit';
import { ensureTodoEditor } from './todo-editor';
import { archiveCompleted } from '../core/archive';
import { TodoStore } from '../core/todo-store';
import { Config } from '../core/config';
import { getFormattedDuePresets } from '../shared/date-utils';
import { isTodoEditor } from '../shared/file-matcher';
import { MetadataKind, METADATA_TYPES } from '../core/metadata-types';
import { registerCommand } from '../shared/command-utils';

export function setupEditorCommands(context: vscode.ExtensionContext, todo: TodoStore, config: Config) {
    context.subscriptions.push(
        registerCommand('todomd.addTask', 'Failed to add task', () => addTask(config)),
        registerCommand('todomd.createTodoFile', 'Failed to create todo file', () => createTodoFile(config)),
        registerCommand('todomd.toggle', 'Failed to toggle task', (ctx?: unknown) => runToggle(config, ctx)),
        registerCommand('todomd.setPriority', 'Failed to set priority', (ctx?: unknown) => pickAndSetPriority(config, ctx)),
        registerCommand('todomd.setDue', 'Failed to set due date', (ctx?: unknown) => pickAndSetDueDate(config, ctx)),
        registerCommand('todomd.setContext', 'Failed to set context', (ctx?: unknown) => pickAndAddMetadata(todo, 'context', config, ctx)),
        registerCommand('todomd.setProject', 'Failed to set project', (ctx?: unknown) => pickAndAddMetadata(todo, 'project', config, ctx)),
        registerCommand('todomd.setTag', 'Failed to set tag', (ctx?: unknown) => pickAndAddMetadata(todo, 'tag', config, ctx)),
        registerCommand('todomd.archiveCompleted', 'Failed to archive completed tasks', () => runArchive(config)),
    );
}

function activeTodoEditor(config: Config): vscode.TextEditor | undefined {
    const editor = vscode.window.activeTextEditor;
    if (!editor || !isTodoEditor(editor, config.todoFile)) { return undefined; }
    return editor;
}

/** サイドバーの右クリックからは対象行が渡される。エディタ操作では未指定で、カーソル/選択範囲が対象になる。 */
async function resolveTarget(config: Config, ctx: unknown): Promise<{ editor: vscode.TextEditor; line?: number } | undefined> {
    const line = (ctx as { line?: unknown } | undefined)?.line;
    if (typeof line === 'number' && Number.isInteger(line) && line >= 0) {
        const editor = await ensureTodoEditor(config);
        return editor && line < editor.document.lineCount ? { editor, line } : undefined;
    }
    const editor = activeTodoEditor(config);
    return editor && { editor };
}

async function runToggle(config: Config, ctx: unknown) {
    const target = await resolveTarget(config, ctx);
    if (!target) { return; }
    await toggleTask(target.editor, config.recordCompletionDate, target.line);
}

async function runArchive(config: Config) {
    if (config.archiveHeadings.length === 0) {
        vscode.window.showWarningMessage('Set todomd.archiveHeadings to choose the archive heading.');
        return;
    }
    const editor = await ensureTodoEditor(config);
    if (!editor) { return; }
    const tabSize = typeof editor.options.tabSize === 'number' ? editor.options.tabSize : 4;
    const { text, moved } = archiveCompleted(editor.document.getText(), tabSize, config);
    if (moved === 0) {
        vscode.window.showInformationMessage('No completed tasks to archive.');
        return;
    }
    const all = new vscode.Range(0, 0, editor.document.lineCount, 0);
    await editor.edit(b => b.replace(all, text));
    vscode.window.showInformationMessage(`Archived ${moved} task${moved === 1 ? '' : 's'}.`);
}

async function pickAndSetPriority(config: Config, ctx: unknown) {
    const target = await resolveTarget(config, ctx);
    if (!target) { return; }

    const priorities = Array.from({ length: 26 }, (_, i) => `(${String.fromCharCode(65 + i)})`);
    const selected = await vscode.window.showQuickPick(['(None)', ...priorities], { placeHolder: 'Select Priority' });
    if (!selected) { return; }

    const priority = selected === '(None)' ? '' : selected;
    await setPriority(target.editor, priority, target.line);
}

async function pickAndSetDueDate(config: Config, ctx: unknown) {
    const target = await resolveTarget(config, ctx);
    if (!target) { return; }

    const { current, today } = getDueDate(target.editor, target.line);
    const presets = getFormattedDuePresets();
    const items: vscode.QuickPickItem[] = [
        ...presets.map(p => ({
            label: `$(calendar) ${p.label}`,
            description: p.dateStr,
        })),
        { label: '$(pencil) Custom' },
        { label: '$(close) Remove' },
    ];
    const selected = await vscode.window.showQuickPick(items, { placeHolder: 'Select Due Date' });
    if (!selected) { return; }

    let input = selected.description;
    if (selected.label === '$(pencil) Custom') {
        input = await vscode.window.showInputBox({
            placeHolder: 'YYYY-MM-DD',
            value: current || today,
            prompt: 'Set Due Date (YYYY-MM-DD)'
        });
    }
    if (input === undefined) { return; }

    await setDueDate(target.editor, input || '', target.line);
}

async function addTask(config: Config) {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders) {
        vscode.window.showWarningMessage('Open a workspace folder first.');
        return;
    }
    const title = await vscode.window.showInputBox({ prompt: 'New task', placeHolder: 'Task title' });
    if (!title) { return; }

    const uri = vscode.Uri.joinPath(folders[0].uri, config.todoFile);
    let existing = '';
    try {
        const bytes = await vscode.workspace.fs.readFile(uri);
        existing = new TextDecoder().decode(bytes);
    } catch {
        existing = '# TODO\n\n';
    }
    const separator = existing.endsWith('\n') ? '' : '\n';
    const newContent = `${existing}${separator}- [ ] ${title}\n`;
    await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(newContent));
    const action = await vscode.window.showInformationMessage(`Task added: ${title}`, 'Open');
    if (action === 'Open') { await vscode.window.showTextDocument(uri); }
}

async function createTodoFile(config: Config) {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders) { return; }
    const uri = vscode.Uri.joinPath(folders[0].uri, config.todoFile);
    try {
        await vscode.workspace.fs.stat(uri);
    } catch {
        const starter = '# TODO\n\n- [ ] My first task\n';
        await vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(starter));
    }
    await vscode.window.showTextDocument(uri);
}

async function pickAndAddMetadata(store: TodoStore, kind: MetadataKind, config: Config, ctx: unknown) {
    const target = await resolveTarget(config, ctx);
    if (!target) { return; }

    interface MetadataPickItem extends vscode.QuickPickItem {
        value?: string;
        type: 'item' | 'new';
    }

    const { icon, symbol } = METADATA_TYPES[kind];
    const items = store.getMetadataNames(kind);

    const quickPickItems: MetadataPickItem[] = [
        { label: '$(add) New', description: `Add new ${kind}`, type: 'new' },
        { label: '', kind: vscode.QuickPickItemKind.Separator } as MetadataPickItem,
        ...items.map(label => ({ label: `$(${icon}) ${label}`, value: label, type: 'item' } as MetadataPickItem))
    ];

    const selected = await vscode.window.showQuickPick(quickPickItems, { placeHolder: `Select ${kind}` });
    if (!selected) { return; }

    let value = selected.value;
    if (selected.type === 'new') {
        const input = await vscode.window.showInputBox({ prompt: `Enter new ${kind} name` });
        if (!input) { return; }
        value = input;
    }

    if (value) { await addMetadata(target.editor, symbol, value, target.line); }
}
