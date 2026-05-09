import * as vscode from 'vscode';
import { Config } from './core/config';
import { TodoStore } from './core/todo-store';
import { setupDecorator } from './editor/decorator';
import { setupCompletion } from './editor/completion';
import { setupEditorCommands } from './editor/commands';
import { setupContextKeys } from './editor/context-keys';
import { setupFileWatcher } from './core/watcher';
import { setupTasksView } from './sidebar/tasks-view';
import { setupMetadataView } from './sidebar/metadata-view';
import { setupStatusBar } from './sidebar/status-bar';
import { METADATA_TYPES } from './core/metadata-types';

export function activate(context: vscode.ExtensionContext) {
    const configStore = new Config();
    const todoStore = new TodoStore(configStore);
    context.subscriptions.push(configStore, todoStore);

    setupContextKeys(context);
    setupEditorCommands(context, todoStore, configStore);
    setupDecorator(context, configStore);
    setupCompletion(context, todoStore, configStore);
    setupFileWatcher(context, configStore, todoStore);
    setupTasksView(context, configStore, todoStore);
    setupMetadataView(context, todoStore, configStore, METADATA_TYPES.tag);
    setupMetadataView(context, todoStore, configStore, METADATA_TYPES.project);
    setupMetadataView(context, todoStore, configStore, METADATA_TYPES.context);
    setupStatusBar(context, todoStore, configStore);
    todoStore.refresh();
}

export function deactivate() { }
