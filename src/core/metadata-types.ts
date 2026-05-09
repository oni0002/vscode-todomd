import { CONTEXT_SYMBOL, PROJECT_SYMBOL, TAG_SYMBOL } from '../shared/constants';

/**
 * Discriminator for the three metadata flavors the extension recognizes.
 */
export type MetadataKind = 'tag' | 'project' | 'context';

/** Static descriptor for one MetadataKind. Centralizes per-kind configuration so views and commands read from one place. */
export type MetadataField = 'tags' | 'projects' | 'contexts';

export interface MetadataTypeDef {
    kind: MetadataKind;
    /** TaskItem field name holding values of this kind. */
    field: MetadataField;
    /** Inline symbol used in the document (e.g. "#", "+", "@"). */
    symbol: string;
    /** VS Code ThemeIcon name for sidebar entries. */
    icon: string;
    /** VS Code view ID for the sidebar panel. */
    viewId: string;
    /** Command ID for the expand-all action. */
    expandAllCommand: string;
    /** Command ID for the rename action. */
    renameCommand: string;
}

const TAG_TYPE: MetadataTypeDef = {
    kind: 'tag',
    field: 'tags',
    symbol: TAG_SYMBOL,
    icon: 'tag',
    viewId: 'todomd.tagsView',
    expandAllCommand: 'todomd.view.tags.expandAll',
    renameCommand: 'todomd.renameTag',
};

const PROJECT_TYPE: MetadataTypeDef = {
    kind: 'project',
    field: 'projects',
    symbol: PROJECT_SYMBOL,
    icon: 'repo',
    viewId: 'todomd.projectsView',
    expandAllCommand: 'todomd.view.projects.expandAll',
    renameCommand: 'todomd.renameProject',
};

const CONTEXT_TYPE: MetadataTypeDef = {
    kind: 'context',
    field: 'contexts',
    symbol: CONTEXT_SYMBOL,
    icon: 'mention',
    viewId: 'todomd.contextsView',
    expandAllCommand: 'todomd.view.contexts.expandAll',
    renameCommand: 'todomd.renameContext',
};

export const METADATA_TYPES: Readonly<Record<MetadataKind, MetadataTypeDef>> = {
    tag: TAG_TYPE,
    project: PROJECT_TYPE,
    context: CONTEXT_TYPE,
};
