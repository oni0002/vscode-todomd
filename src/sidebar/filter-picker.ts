import * as vscode from 'vscode';
import { TodoStore } from '../core/todo-store';
import { ViewState } from './view-state';
import { MetadataKind, METADATA_TYPES } from '../core/metadata-types';

interface FilterPickItem extends vscode.QuickPickItem {
    kind?: vscode.QuickPickItemKind;
    group?: 'overdue' | MetadataKind;
    value?: string;
}

/** 選択UIはWebviewの枠で切れないようネイティブのQuickPickを使い、選ぶたびに反映する。 */
export function pickFilters(store: TodoStore, model: ViewState): void {
    const current = model.filter;
    const unique = store.getUniqueMetadata();
    const items: FilterPickItem[] = [{ label: 'Overdue', group: 'overdue' }];
    const selected: FilterPickItem[] = current.overdue ? [items[0]] : [];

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
    picker.placeholder = 'Filter tasks';
    picker.items = items;
    picker.selectedItems = selected;
    picker.onDidChangeSelection(picked => {
        const valuesOf = (kind: MetadataKind) => picked.filter(p => p.group === kind).map(p => p.value!);
        model.setFilter({
            ...model.filter,
            overdue: picked.some(p => p.group === 'overdue'),
            projects: valuesOf('project'),
            contexts: valuesOf('context'),
            tags: valuesOf('tag'),
        });
    });
    // 選ぶたびに反映済みなので、OKは閉じるだけ
    picker.onDidAccept(() => picker.hide());
    picker.onDidHide(() => picker.dispose());
    picker.show();
}
