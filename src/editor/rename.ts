import * as vscode from 'vscode';
import * as path from 'path';
import { ConfigStore } from '../core/config';

export async function renameMetadata(
    config: ConfigStore,
    oldName: string,
    newName: string,
    prefixes: string[]
): Promise<boolean> {
    const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? '';
    if (!workspaceRoot) { return false; }

    const todoPath = path.join(workspaceRoot, config.todoFile);
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(todoPath));
    const edit = new vscode.WorkspaceEdit();

    const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
