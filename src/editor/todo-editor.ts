import * as vscode from 'vscode';
import { Config } from '../core/config';
import { isTodoFilePath, resolveTodoPath } from '../shared/file-matcher';

/** todoファイルを編集できるエディタを返す。アクティブでなければ、フォーカスを奪わずに開く。 */
export async function ensureTodoEditor(config: Config): Promise<vscode.TextEditor | undefined> {
    const todoPath = resolveTodoPath(config.todoFile);
    if (!todoPath) { return undefined; }
    const active = vscode.window.activeTextEditor;
    if (active && isTodoFilePath(active.document.uri.fsPath, config.todoFile)) { return active; }
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(todoPath));
    return vscode.window.showTextDocument(doc, { preserveFocus: true, preview: false });
}
