import * as vscode from 'vscode';
import { setPriority, setDueDate, addMetadata, getTaskDate, toggleTask as toggleTaskFn } from '../core/todo-service';
import { TodoStore } from '../core/todo-store';
import { ConfigStore } from '../core/config';
import { getFormattedDuePresets } from '../shared/date-utils';
import { isTodoEditor } from '../shared/file-matcher';

function wrapCommand<A extends unknown[]>(
    label: string,
    handler: (...args: A) => Promise<void> | void,
): (...args: A) => Promise<void> {
    return async (...args: A) => {
        try {
            await handler(...args);
        } catch (error) {
            const detail = error instanceof Error ? error.message : String(error);
            vscode.window.showErrorMessage(`${label}: ${detail}`);
        }
    };
}

export function setupEditorCommands(context: vscode.ExtensionContext, todo: TodoStore, config: ConfigStore) {
    context.subscriptions.push(
        vscode.commands.registerCommand('todomd.toggle',
            wrapCommand('Failed to toggle task', () => toggleTask(config))),
        vscode.commands.registerCommand('todomd.setPriority',
            wrapCommand('Failed to set priority', () => pickAndSetPriority(config))),
        vscode.commands.registerCommand('todomd.setDue',
            wrapCommand('Failed to set due date', () => pickAndSetDueDate(config))),
        vscode.commands.registerCommand('todomd.setContext',
            wrapCommand('Failed to set context', () => pickAndAddMetadata(todo, 'context', '@', config))),
        vscode.commands.registerCommand('todomd.setProject',
            wrapCommand('Failed to set project', () => pickAndAddMetadata(todo, 'project', '+', config))),
        vscode.commands.registerCommand('todomd.setTag',
            wrapCommand('Failed to set tag', () => pickAndAddMetadata(todo, 'tag', '#', config))),
    );
}

function activeTodoEditor(config: ConfigStore): vscode.TextEditor | undefined {
    const editor = vscode.window.activeTextEditor;
    if (!editor || !isTodoEditor(editor, config.todoFile)) {return undefined;}
    return editor;
}

async function toggleTask(config: ConfigStore) {
    const editor = activeTodoEditor(config);
    if (!editor) {return;}
    await toggleTaskFn(editor, undefined, config.recordCompletionDate);
}

async function pickAndSetPriority(config: ConfigStore) {
    const editor = activeTodoEditor(config);
    if (!editor) {return;}

    const priorities = Array.from({ length: 26 }, (_, i) => `(${String.fromCharCode(65 + i)})`);
    const selected = await vscode.window.showQuickPick(['(None)', ...priorities], { placeHolder: 'Select Priority' });
    if (!selected) {return;}

    const priority = selected === '(None)' ? '' : selected;
    await setPriority(editor, priority);
}

async function pickAndSetDueDate(config: ConfigStore) {
    const editor = activeTodoEditor(config);
    if (!editor) {return;}

    const { current, today } = getTaskDate(editor);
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
    if (!selected) {return;}

    let input = selected.description;
    if (selected.label === '$(pencil) Custom') {
        input = await vscode.window.showInputBox({
            placeHolder: 'YYYY-MM-DD',
            value: current || today,
            prompt: 'Set Due Date (YYYY-MM-DD)'
        });
    }
    if (input === undefined) {return;}

    await setDueDate(editor, input || '');
}

async function pickAndAddMetadata(store: TodoStore, type: 'context' | 'project' | 'tag', prefix: string, config: ConfigStore) {
    const editor = activeTodoEditor(config);
    if (!editor) {return;}

    interface MetadataPickItem extends vscode.QuickPickItem {
        value?: string;
        type: 'item' | 'new';
    }

    const metadata = store.getUniqueMetadata();
    const items =
        type === 'context' ? metadata.contexts :
        type === 'project' ? metadata.projects :
                             metadata.tags;
    const icon = type === 'context' ? '$(mention)' : type === 'project' ? '$(project)' : '$(tag)';

    const quickPickItems: MetadataPickItem[] = [
        { label: '$(add) New', description: `Add new ${type}`, type: 'new' },
        { label: '', kind: vscode.QuickPickItemKind.Separator } as MetadataPickItem,
        ...items.map(label => ({ label: `${icon} ${label}`, value: label, type: 'item' } as MetadataPickItem))
    ];

    const selected = await vscode.window.showQuickPick(quickPickItems, { placeHolder: `Select ${type}` });
    if (!selected) {return;}

    let value = selected.value;
    if (selected.type === 'new') {
        const input = await vscode.window.showInputBox({ prompt: `Enter new ${type} name` });
        if (!input) {return;}
        value = input;
    }

    if (value) {await addMetadata(editor, prefix, value);}
}
