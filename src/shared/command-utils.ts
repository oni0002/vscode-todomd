import * as vscode from 'vscode';

/**
 * Registers a VS Code command with uniform error handling: uncaught errors from
 * the handler are surfaced as an error message instead of being silently swallowed.
 */
export function registerCommand<A extends unknown[]>(
    id: string,
    label: string,
    handler: (...args: A) => Promise<void> | void,
): vscode.Disposable {
    return vscode.commands.registerCommand(id, async (...args: A) => {
        try {
            await handler(...args);
        } catch (error) {
            const detail = error instanceof Error ? error.message : String(error);
            vscode.window.showErrorMessage(`${label}: ${detail}`);
        }
    });
}
