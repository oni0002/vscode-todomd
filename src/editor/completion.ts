import * as vscode from 'vscode';
import { TodoStore } from '../core/todo-store';
import { Config } from '../core/config';
import { getFormattedDuePresets } from '../shared/date-utils';
import { CONTEXT_SYMBOL, PROJECT_SYMBOL, TAG_SYMBOL, DUE_KEY, TASK_LINE_PATTERN } from '../shared/constants';
import { isTodoFilePath } from '../shared/file-matcher';

export function setupCompletion(context: vscode.ExtensionContext, store: TodoStore, config: Config) {
    const completionProvider = new CompletionProvider(store, config);
    context.subscriptions.push(
        vscode.languages.registerCompletionItemProvider(
            ['markdown', 'plaintext'],
            completionProvider,
            CONTEXT_SYMBOL, PROJECT_SYMBOL, TAG_SYMBOL, ':'
        )
    );
}

/**
 * Provides completion items for metadata (projects, contexts, tags, due dates).
 */
export class CompletionProvider implements vscode.CompletionItemProvider {
    constructor(private store: TodoStore, private config: Config) { }

    public provideCompletionItems(
        document: vscode.TextDocument,
        position: vscode.Position,
        token: vscode.CancellationToken,
        context: vscode.CompletionContext
    ): vscode.ProviderResult<vscode.CompletionItem[]> {

        if (!isTodoFilePath(document.fileName, this.config.todoFile)) {return [];}

        const line = document.lineAt(position);
        const lineText = line.text;
        if (!TASK_LINE_PATTERN.test(lineText)) { return []; }

        const charBefore = lineText.charAt(position.character - 1);
        const metadata = this.store.getUniqueMetadata();
        let items: vscode.CompletionItem[] = [];

        if (charBefore === CONTEXT_SYMBOL) {
            items = metadata.contexts.map(c => {
                const item = new vscode.CompletionItem(c, vscode.CompletionItemKind.Keyword);
                item.detail = 'Context';
                return item;
            });
        } else if (charBefore === PROJECT_SYMBOL) {
            items = metadata.projects.map(p => {
                const item = new vscode.CompletionItem(p, vscode.CompletionItemKind.Field);
                item.detail = 'Project';
                return item;
            });
        } else if (charBefore === TAG_SYMBOL) {
            items = metadata.tags.map(t => {
                const item = new vscode.CompletionItem(t, vscode.CompletionItemKind.Constant);
                item.detail = 'Tag';
                return item;
            });
        } else if (charBefore === ':') {
            // Due Date
            // Check if preceded by dueKey
            const prefix = lineText.substring(0, position.character);
            if (prefix.endsWith(`${DUE_KEY}:`)) {
                items = this.getDueDateItems();
            }
        }

        return items;
    }

    private getDueDateItems(): vscode.CompletionItem[] {
        return getFormattedDuePresets().map(p => {
            const item = new vscode.CompletionItem(p.dateStr, vscode.CompletionItemKind.Value);
            item.detail = p.detail;
            item.sortText = p.dateStr;
            item.filterText = `${p.dateStr} ${p.label}`;
            item.documentation = `${p.label} (${p.dateStr})`;
            return item;
        });
    }
}
