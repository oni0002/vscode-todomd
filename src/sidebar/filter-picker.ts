import * as vscode from 'vscode';
import { TodoStore } from '../core/todo-store';
import { ViewState } from './view-state';
import { MetadataKind, METADATA_TYPES } from '../core/metadata-types';
import { SortType } from './sorters';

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
