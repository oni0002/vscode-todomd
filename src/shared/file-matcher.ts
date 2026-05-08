import * as vscode from 'vscode';
import * as path from 'path';

/**
 * Normalizes a file path to use forward slashes (cross-platform).
 */
function normalizePath(p: string): string {
    return p.replace(/\\/g, '/');
}

/**
 * Checks whether a given file name/path matches the configured todo file.
 * Accepts either a bare file name (e.g. "todo.md") or a path ending with it.
 */
export function isTodoFilePath(fileName: string, todoFile: string): boolean {
    const normalizedFile = normalizePath(fileName);
    const normalizedTodo = normalizePath(todoFile);
    return (
        normalizedFile === normalizedTodo ||
        normalizedFile.endsWith('/' + normalizedTodo)
    );
}

/**
 * Checks whether the given editor is editing the configured todo file.
 */
export function isTodoEditor(editor: vscode.TextEditor, todoFile: string): boolean {
    return isTodoFilePath(editor.document.fileName, todoFile);
}

/**
 * Resolves the absolute path to the todo file in the first workspace folder.
 * Returns undefined if no workspace is open.
 */
export function resolveTodoPath(todoFile: string): string | undefined {
    const folders = vscode.workspace.workspaceFolders;
    if (!folders || folders.length === 0) {
        return undefined;
    }
    return path.join(folders[0].uri.fsPath, todoFile);
}
