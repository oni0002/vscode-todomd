import * as vscode from 'vscode';
import { setPriority, setDueDate, addMetadata, getDueDate, toggleTask } from './task-edit';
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
        registerCommand('todomd.toggle', 'Failed to toggle task', () => runToggle(config)),
        registerCommand('todomd.setPriority', 'Failed to set priority', () => pickAndSetPriority(config)),
        registerCommand('todomd.setDue', 'Failed to set due date', () => pickAndSetDueDate(config)),
        registerCommand('todomd.setContext', 'Failed to set context', () => pickAndAddMetadata(todo, 'context', config)),
        registerCommand('todomd.setProject', 'Failed to set project', () => pickAndAddMetadata(todo, 'project', config)),
        registerCommand('todomd.setTag', 'Failed to set tag', () => pickAndAddMetadata(todo, 'tag', config)),
    );
}

function activeTodoEditor(config: Config): vscode.TextEditor | undefined {
    const editor = vscode.window.activeTextEditor;
    if (!editor || !isTodoEditor(editor, config.todoFile)) { return undefined; }
    return editor;
}

async function runToggle(config: Config) {
    const editor = activeTodoEditor(config);
    if (!editor) { return; }
    await toggleTask(editor, config.recordCompletionDate);
}

async function pickAndSetPriority(config: Config) {
    const editor = activeTodoEditor(config);
    if (!editor) { return; }

    const priorities = Array.from({ length: 26 }, (_, i) => `(${String.fromCharCode(65 + i)})`);
    const selected = await vscode.window.showQuickPick(['(None)', ...priorities], { placeHolder: 'Select Priority' });
    if (!selected) { return; }

    const priority = selected === '(None)' ? '' : selected;
    await setPriority(editor, priority);
}

async function pickAndSetDueDate(config: Config) {
    const editor = activeTodoEditor(config);
    if (!editor) { return; }

    const { current, today } = getDueDate(editor);
    const presets = getFormattedDuePresets();
    const items: vscode.QuickPickItem[] = [
        ...presets.map(p => ({
            label: `$(calendar) ${p.label}`,
            description: p.dateStr,
            detail: p.detail,
        })),
        { label: '$(close) Remove Due Date', description: '', detail: 'Clear due date' },
        { label: '$(pencil) Custom', description: '', detail: 'Enter manually' }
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

    await setDueDate(editor, input || '');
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

async function pickAndAddMetadata(store: TodoStore, kind: MetadataKind, config: Config) {
    const editor = activeTodoEditor(config);
    if (!editor) { return; }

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

    if (value) { await addMetadata(editor, symbol, value); }
}
