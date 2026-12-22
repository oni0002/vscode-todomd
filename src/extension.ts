import * as vscode from 'vscode';
import { Config } from './core/config';
import { TodoStore } from './core/todo-store';
import { setupDecorator } from './editor/decorator';
import { setupSemanticTokens } from './editor/semantic-tokens';
import { setupCompletion } from './editor/completion';
import { setupEditorCommands } from './editor/commands';
import { setupContextKeys } from './editor/context-keys';
import { setupFileWatcher } from './core/watcher';
import { setupWebTasksView } from './sidebar/web-tasks-view';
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
    setupSemanticTokens(context, configStore);
    setupCompletion(context, todoStore, configStore);
    setupFileWatcher(context, configStore, todoStore);
    setupViewCommands(context, viewState, configStore, todoStore);
    setupWebTasksView(context, configStore, todoStore, viewState);
    setupRenameCommands(context, todoStore, configStore);
    setupStatusBar(context, todoStore, configStore);
    todoStore.refresh();
}

export function deactivate() { }
