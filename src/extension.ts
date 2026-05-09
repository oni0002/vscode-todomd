import * as vscode from 'vscode';
import { Config } from './core/config';
import { TodoStore } from './core/todo-store';
import { setupDecorator } from './editor/decorator';
import { setupCompletion } from './editor/completion';
import { setupEditorCommands } from './editor/commands';
import { registerEditorEvents } from './editor/events';
import { setupFileWatcher } from './core/watcher';
import { TasksView } from './sidebar/tasks-view';
import { MetadataView } from './sidebar/metadata-view';
import { METADATA_TYPES } from './core/metadata-types';

export function activate(context: vscode.ExtensionContext) {
    const configStore = new Config();
    const todoStore = new TodoStore(configStore);
    context.subscriptions.push(configStore, todoStore);

    registerEditorEvents(context);
    setupEditorCommands(context, todoStore, configStore);
    setupDecorator(context, configStore);
    setupCompletion(context, todoStore, configStore);
    setupFileWatcher(context, configStore, todoStore);
    new TasksView(context, configStore, todoStore);
    new MetadataView(context, todoStore, configStore, METADATA_TYPES.tag);
    new MetadataView(context, todoStore, configStore, METADATA_TYPES.project);
    new MetadataView(context, todoStore, configStore, METADATA_TYPES.context);

    todoStore.refresh();
}

export function deactivate() { }
