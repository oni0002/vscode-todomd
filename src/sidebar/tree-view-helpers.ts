import * as vscode from 'vscode';
import { Config } from '../core/config';
import { TodoStore } from '../core/todo-store';
import { closeTask, openTask } from '../editor/task-edit';
import { TaskTreeItem } from './task-tree-item';
import { ensureTodoEditor } from '../editor/todo-editor';

/**
 * Wires shared TreeView behavior: registers the view for disposal, refreshes
 * on store change, and handles checkbox toggles by editing the todo file.
 */
export function wireTreeView<T extends vscode.TreeItem>(
    context: vscode.ExtensionContext,
    treeView: vscode.TreeView<T>,
    store: TodoStore,
    config: Config,
    onRefresh: () => void,
): void {
    context.subscriptions.push(
        treeView,
        store.onDidChangeTasks(onRefresh),
        treeView.onDidChangeCheckboxState(event => handleCheckboxChange(event, config)),
    );
}

async function handleCheckboxChange(
    event: vscode.TreeCheckboxChangeEvent<vscode.TreeItem>,
    config: Config,
): Promise<void> {
    for (const [item, state] of event.items) {
        if (item instanceof TaskTreeItem) {
            await setTaskCompleted(config, item.task.lineIndex, state === vscode.TreeItemCheckboxState.Checked);
        }
    }
}

/** todoファイルを(必要なら開いて)編集し、指定行のタスクの完了状態を変える。 */
export async function setTaskCompleted(config: Config, line: number, completed: boolean): Promise<void> {
    const editor = await ensureTodoEditor(config);
    if (!editor) { return; }
    if (completed) { await closeTask(editor, line, config.recordCompletionDate); }
    else { await openTask(editor, line); }
}
