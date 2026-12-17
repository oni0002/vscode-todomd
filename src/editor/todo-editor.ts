import * as vscode from 'vscode';
import { Config } from '../core/config';
import { addTaskUnderHeading } from '../core/add-task';
import { isTodoFilePath, resolveTodoPath } from '../shared/file-matcher';
import { closeTask, openTask } from './task-edit';

/** todoファイルを編集できるエディタを返す。アクティブでなければ、フォーカスを奪わずに開く。 */
export async function ensureTodoEditor(config: Config): Promise<vscode.TextEditor | undefined> {
    const todoPath = resolveTodoPath(config.todoFile);
    if (!todoPath) { return undefined; }
    const active = vscode.window.activeTextEditor;
    if (active && isTodoFilePath(active.document.uri.fsPath, config.todoFile)) { return active; }
    const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(todoPath));
    return vscode.window.showTextDocument(doc, { preserveFocus: true, preview: false });
}

/** todoファイルを(必要なら開いて)編集し、指定行のタスクの完了状態を変える。 */
export async function setTaskCompleted(config: Config, line: number, completed: boolean): Promise<void> {
    const editor = await ensureTodoEditor(config);
    if (!editor) { return; }
    if (completed) { await closeTask(editor, line, config.recordCompletionDate); }
    else { await openTask(editor, line); }
}

/** 見出しの節の末尾に、入力されたタイトルのタスクを足す。 */
export async function addTaskToHeading(config: Config, heading: string): Promise<void> {
    const title = await vscode.window.showInputBox({ prompt: `New task in "${heading}"`, placeHolder: 'Task title' });
    if (!title) { return; }
    const editor = await ensureTodoEditor(config);
    if (!editor) { return; }
    const text = addTaskUnderHeading(editor.document.getText(), heading, title);
    if (text === undefined) { return; }
    await editor.edit(b => b.replace(new vscode.Range(0, 0, editor.document.lineCount, 0), text));
}
