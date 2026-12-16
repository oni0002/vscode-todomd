import * as vscode from 'vscode';
import { Config } from '../core/config';
import { Filter, emptyFilter } from './filters';
import { SortType, Sorter, createSorter } from './sorters';
import { TodoStore } from '../core/todo-store';
import { pickFilters } from './filter-picker';
import { registerCommand } from '../shared/command-utils';

/** サイドバーの表示状態(絞り込み・並べ替え・表示形式) */
export class ViewState implements vscode.Disposable {
    private _filter: Filter = emptyFilter();
    private _sortType: SortType | undefined;
    private _flat = false;
    private _hideCompleted = false;
    private readonly emitter = new vscode.EventEmitter<void>();
    public readonly onDidChange = this.emitter.event;

    public get filter(): Filter { return this._filter; }
    public get sortType(): SortType | undefined { return this._sortType; }
    public get flat(): boolean { return this._flat; }
    public get hideCompleted(): boolean { return this._hideCompleted; }
    public get sorter(): Sorter { return createSorter(this._sortType); }

    public setFilter(filter: Filter): void {
        this._filter = filter;
        this.emitter.fire();
    }

    public setSort(type: SortType | undefined): void {
        this._sortType = type;
        this.emitter.fire();
    }

    public toggleSort(type: SortType | undefined): void {
        this._sortType = this._sortType === type ? undefined : type;
        this.emitter.fire();
    }

    public toggleFlat(): void {
        this._flat = !this._flat;
        vscode.commands.executeCommand('setContext', 'todomd.isFlat', this._flat);
        this.emitter.fire();
    }

    public toggleHideCompleted(): void {
        this._hideCompleted = !this._hideCompleted;
        vscode.commands.executeCommand('setContext', 'todomd.hideCompleted', this._hideCompleted);
        this.emitter.fire();
    }

    /** ビュー見出しに出す現在の表示条件 */
    public describe(): string {
        const parts: string[] = [];
        if (this._flat) { parts.push('Flat'); }
        if (this._hideCompleted) { parts.push('Active only'); }
        if (this._sortType) { parts.push(`Sort: ${this._sortType}`); }
        return parts.join(' | ');
    }

    public dispose(): void { this.emitter.dispose(); }
}

export function setupViewCommands(context: vscode.ExtensionContext, state: ViewState, config: Config, store: TodoStore): void {
    context.subscriptions.push(
        registerCommand('todomd.view.filter', 'Failed to open filter', () => pickFilters(store, state)),
        registerCommand('todomd.view.toggleFlat', 'Failed to toggle flat view', () => state.toggleFlat()),
        registerCommand('todomd.view.toggleTree', 'Failed to toggle tree view', () => state.toggleFlat()),
        registerCommand('todomd.view.sort.none', 'Failed to clear sort', () => state.toggleSort(undefined)),
        registerCommand('todomd.view.sort.priority', 'Failed to sort by priority', () => state.toggleSort('Priority')),
        registerCommand('todomd.view.sort.dueDate', 'Failed to sort by due date', () => state.toggleSort('DueDate')),
        registerCommand('todomd.view.hideCompleted', 'Failed to hide completed', () => state.toggleHideCompleted()),
        registerCommand('todomd.view.showCompleted', 'Failed to show completed', () => state.toggleHideCompleted()),
        registerCommand('todomd.showOverdue', 'Failed to show overdue tasks', async () => {
            state.setFilter({ ...emptyFilter(), overdue: true });
            await vscode.commands.executeCommand('todomd.webView.focus');
        }),
    );
}
