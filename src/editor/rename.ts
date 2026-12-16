import * as vscode from 'vscode';
import * as path from 'path';
import { Config } from '../core/config';
import { escapeRegExp } from '../shared/text-utils';
import { TodoStore } from '../core/todo-store';
import { METADATA_TYPES } from '../core/metadata-types';
import { registerCommand } from '../shared/command-utils';

export async function renameMetadata(
    config: Config,
    oldName: string,
    newName: string,
    prefixes: string[]
): Promise<boolean> {
    const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? '';
    if (!workspaceRoot) { return false; }

    const todoPath = path.join(workspaceRoot, config.todoFile);
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(todoPath));
    const edit = new vscode.WorkspaceEdit();

    const prefixGroup = prefixes.map(escapeRegExp).join('|');
    const regex = new RegExp(`(?<=^|\\s)(${prefixGroup})${escapeRegExp(oldName)}(?=\\s|$)`, 'g');

    for (let i = 0; i < doc.lineCount; i++) {
        const line = doc.lineAt(i);
        let match;
        while ((match = regex.exec(line.text)) !== null) {
            const startPos = new vscode.Position(i, match.index);
            const endPos = new vscode.Position(i, match.index + match[0].length);
            const matchedPrefix = match[1];
            edit.replace(doc.uri, new vscode.Range(startPos, endPos), `${matchedPrefix}${newName}`);
        }
    }

    return vscode.workspace.applyEdit(edit);
}

export function setupRenameCommands(context: vscode.ExtensionContext, store: TodoStore, config: Config): void {
    for (const def of Object.values(METADATA_TYPES)) {
        context.subscriptions.push(registerCommand(def.renameCommand, `Failed to rename ${def.kind}`, async () => {
            const names = store.getMetadataNames(def.kind);
            if (names.length === 0) {
                vscode.window.showInformationMessage(`No ${def.kind}s found in the current todo file.`);
                return;
            }
            const oldName = await vscode.window.showQuickPick(names, { placeHolder: `Select ${def.kind} to rename` });
            if (!oldName) { return; }
            const newName = await vscode.window.showInputBox({ prompt: 'Enter new name (without prefix)', value: oldName });
            if (!newName || newName === oldName) { return; }
            if (!await renameMetadata(config, oldName, newName, [def.symbol])) {
                vscode.window.showErrorMessage('Failed to rename.');
            }
        }));
    }
}
