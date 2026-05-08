import * as vscode from 'vscode';
import { closeTask, openTask } from '../core/todo-service';
import { ConfigStore } from '../core/config';
import { TaskTreeItem } from './task-tree-item';
import { resolveTodoPath } from '../shared/file-matcher';

export async function handleCheckboxChange(
    event: vscode.TreeCheckboxChangeEvent<any>,
    config: ConfigStore
): Promise<void> {
    let targetEditor = vscode.window.activeTextEditor;

    const todoPath = resolveTodoPath(config.todoFile);
    if (!todoPath) {return;}

    const todoUri = vscode.Uri.file(todoPath);
    if (!targetEditor || targetEditor.document.uri.fsPath.toLowerCase() !== todoUri.fsPath.toLowerCase()) {
        const doc = await vscode.workspace.openTextDocument(todoUri);
        targetEditor = await vscode.window.showTextDocument(doc, { preserveFocus: true, preview: false });
    }

    if (targetEditor) {
        for (const [item, state] of event.items) {
            if (item instanceof TaskTreeItem) {
                if (state === vscode.TreeItemCheckboxState.Checked) {
                    await closeTask(targetEditor, item.task.lineIndex, config.recordCompletionDate);
                } else {
                    await openTask(targetEditor, item.task.lineIndex);
                }
            }
        }
    }
}
