import * as vscode from 'vscode';
import { randomBytes } from 'crypto';
import { TodoStore } from '../core/todo-store';
import { ViewState } from './view-state';
import { Filter } from './filters';
import { MetadataKind, METADATA_TYPES } from '../core/metadata-types';
import { SortType } from './sorters';

export function setupFilterView(context: vscode.ExtensionContext, store: TodoStore, model: ViewState): void {
    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider('todomd.filterView', new FilterViewProvider(context.extensionUri, store, model)),
    );
}

const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === 'string');

/** Webviewからのメッセージは入口で一度だけ検証する。 */
function parseFilter(v: unknown): Filter | undefined {
    const f = v as Partial<Filter> | null;
    if (!f || typeof f.query !== 'string' || typeof f.overdue !== 'boolean'
        || !isStringArray(f.projects) || !isStringArray(f.contexts) || !isStringArray(f.tags)) {
        return undefined;
    }
    return { query: f.query, projects: f.projects, contexts: f.contexts, tags: f.tags, overdue: f.overdue };
}

class FilterViewProvider implements vscode.WebviewViewProvider {
    constructor(
        private readonly extensionUri: vscode.Uri,
        private readonly store: TodoStore,
        private readonly model: ViewState,
    ) { }

    resolveWebviewView(view: vscode.WebviewView): void {
        const { webview } = view;
        const mediaRoot = vscode.Uri.joinPath(this.extensionUri, 'media');
        webview.options = { enableScripts: true, localResourceRoots: [mediaRoot] };

        const nonce = randomBytes(16).toString('base64');
        const asset = (name: string) => webview.asWebviewUri(vscode.Uri.joinPath(mediaRoot, name));
        webview.html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
<link rel="stylesheet" href="${asset('filter.css')}">
</head>
<body>
<div id="box">
<input id="query" type="text" placeholder="Search tasks" aria-label="Search tasks">
<button id="clear" title="Clear search" aria-label="Clear search" hidden><svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M8 8.707l3.646 3.647.708-.707L8.707 8l3.647-3.646-.707-.708L8 7.293 4.354 3.646l-.707.708L7.293 8l-3.646 3.646.707.708L8 8.707z"/></svg></button>
<button id="filter" title="Filter" aria-label="Filter"><svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M6 12v-1h4v1H6zM4 7h8v1H4V7zm10-4v1H2V3h12z"/></svg></button>
</div>
<div id="chips"></div>
<script nonce="${nonce}" src="${asset('filter.js')}"></script>
</body>
</html>`;

        const post = () => webview.postMessage({
            type: 'state',
            filter: this.model.filter,
        });

        view.onDidDispose(() => subscriptions.forEach(d => d.dispose()));
        const subscriptions = [
            this.model.onDidChange(post),
            webview.onDidReceiveMessage((msg: { type?: string; filter?: unknown }) => {
                if (msg.type === 'ready') { post(); return; }
                if (msg.type === 'openMenu') { void vscode.commands.executeCommand('todomd.view.filter'); return; }
                if (msg.type === 'change') {
                    const filter = parseFilter(msg.filter);
                    if (filter) { this.model.setFilter(filter); }
                }
            }),
        ];
    }
}

interface FilterPickItem extends vscode.QuickPickItem {
    kind?: vscode.QuickPickItemKind;
    group?: 'overdue' | 'sort' | MetadataKind;
    value?: string;
}

/** 選択UIはWebviewの枠で切れないようネイティブのQuickPickを使い、選ぶたびに反映する。 */
export function pickFilters(store: TodoStore, model: ViewState): void {
    const current = model.filter;
    const unique = store.getUniqueMetadata();
    const items: FilterPickItem[] = [{ label: 'Overdue', group: 'overdue' }];
    const selected: FilterPickItem[] = current.overdue ? [items[0]] : [];

    // 並べ替えは排他選択(複数選択のQuickPick内で、選んだ方だけが残るようにする)
    items.push({ label: 'Sort', kind: vscode.QuickPickItemKind.Separator });
    const sortItems: FilterPickItem[] = [
        { label: '$(arrow-up) Priority', group: 'sort', value: 'Priority' },
        { label: '$(calendar) Due Date', group: 'sort', value: 'DueDate' },
    ];
    for (const item of sortItems) {
        items.push(item);
        if (model.sortType === item.value) { selected.push(item); }
    }

    for (const def of Object.values(METADATA_TYPES)) {
        const names = unique[def.field];
        if (names.length === 0) { continue; }
        items.push({ label: `${def.kind[0].toUpperCase()}${def.kind.slice(1)}s`, kind: vscode.QuickPickItemKind.Separator });
        for (const name of names) {
            const item: FilterPickItem = { label: `$(${def.icon}) ${name}`, group: def.kind, value: name };
            items.push(item);
            if (current[def.field].includes(name)) { selected.push(item); }
        }
    }

    const picker = vscode.window.createQuickPick<FilterPickItem>();
    picker.canSelectMany = true;
    picker.placeholder = 'Filter and sort tasks';
    // Webviewからの起動直後にフォーカスが戻って閉じるのを防ぎ、結果を見ながら選べるようにする
    picker.ignoreFocusOut = true;
    picker.items = items;
    picker.selectedItems = selected;
    picker.onDidChangeSelection(picked => {
        const sorts = picked.filter(p => p.group === 'sort');
        if (sorts.length > 1) {
            const keep = sorts.find(p => p.value !== model.sortType)!;
            picker.selectedItems = picked.filter(p => p.group !== 'sort' || p === keep);
            model.setSort(keep.value as SortType);
            return;
        }
        model.setSort(sorts[0]?.value as SortType | undefined);
        const valuesOf = (kind: MetadataKind) => picked.filter(p => p.group === kind).map(p => p.value!);
        model.setFilter({
            ...model.filter,
            overdue: picked.some(p => p.group === 'overdue'),
            projects: valuesOf('project'),
            contexts: valuesOf('context'),
            tags: valuesOf('tag'),
        });
    });
    picker.onDidHide(() => picker.dispose());
    picker.show();
}
