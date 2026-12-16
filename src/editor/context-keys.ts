import * as vscode from 'vscode';
import { Config } from '../core/config';
import { TASK_LINE_PATTERN } from '../shared/constants';
import { isTodoFilePath } from '../shared/file-matcher';

export function setupContextKeys(context: vscode.ExtensionContext, config: Config) {
    const update = (editor: vscode.TextEditor | undefined) => {
        const isTodoFile = !!editor && isTodoFilePath(editor.document.fileName, config.todoFile);
        const isTask = isTodoFile && TASK_LINE_PATTERN.test(editor.document.lineAt(editor.selection.active.line).text);
        vscode.commands.executeCommand('setContext', 'todomd.isTodoFile', isTodoFile);
        vscode.commands.executeCommand('setContext', 'todomd.isTaskLine', isTask);
    };
    context.subscriptions.push(
        vscode.window.onDidChangeTextEditorSelection(e => update(e.textEditor)),
        vscode.window.onDidChangeActiveTextEditor(update),
        config.onDidChangeConfig(() => update(vscode.window.activeTextEditor)),
    );
    update(vscode.window.activeTextEditor);
}
