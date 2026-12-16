import * as vscode from 'vscode';
import { Config } from './core/config';
import { TodoStore } from './core/todo-store';
import { setupDecorator } from './editor/decorator';
import { setupCompletion } from './editor/completion';
import { setupEditorCommands } from './editor/commands';
import { setupContextKeys } from './editor/context-keys';
import { setupFileWatcher } from './core/watcher';
import { setupTasksView } from './sidebar/tasks-view';
import { setupWebTasksView } from './sidebar/web-tasks-view';
import { setupFilterView } from './sidebar/filter-view';
import { ViewState, setupViewCommands } from './sidebar/view-state';
import { setupRenameCommands } from './editor/rename';
import { setupStatusBar } from './sidebar/status-bar';

export function activate(context: vscode.ExtensionContext) {
    const configStore = new Config();
    const todoStore = new TodoStore(configStore);
    const viewState = new ViewState();
    context.subscriptions.push(configStore, todoStore, viewState);

    setupContextKeys(context, configStore);
    setupEditorCommands(context, todoStore, configStore);
    setupDecorator(context, configStore);
    setupCompletion(context, todoStore, configStore);
    setupFileWatcher(context, configStore, todoStore);
    setupViewCommands(context, viewState, configStore, todoStore);
    setupFilterView(context, todoStore, viewState);
    setupWebTasksView(context, configStore, todoStore, viewState);
    setupTasksView(context, configStore, todoStore, viewState);
    setupRenameCommands(context, todoStore, configStore);
    setupStatusBar(context, todoStore, configStore);
    todoStore.refresh();
}

export function deactivate() { }
