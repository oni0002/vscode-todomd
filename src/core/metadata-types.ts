import { CONTEXT_SYMBOL, PROJECT_SYMBOL, TAG_SYMBOL } from '../shared/constants';

/**
 * Discriminator for the three metadata flavors the extension recognizes.
 */
export type MetadataKind = 'tag' | 'project' | 'context';

/**
 * Static descriptor for one MetadataKind. Centralizes the symbol/icon/prefix
 * triplet so that views, commands, and renamers all read from one place.
 */
export interface MetadataTypeDef {
    kind: MetadataKind;
    /** Inline symbol used in the document (e.g. "#", "+", "@"). */
    symbol: string;
    /**
     * Prefixes recognized when renaming (e.g. tag also matches "tag:" key form).
     * Used by metadata-rename / view rename actions.
     */
    renamePrefixes: string[];
    /** VS Code ThemeIcon name for sidebar entries. */
    icon: string;
    /** Used as TreeItem `contextValue` and as part of the menu `when` clause. */
    contextValue: string;
    /** VS Code view ID for the sidebar panel. */
    viewId: string;
    /** Command ID for the expand-all action. */
    expandAllCommand: string;
    /** Command ID for the rename action. */
    renameCommand: string;
}

const TAG_TYPE: MetadataTypeDef = {
    kind: 'tag',
    symbol: TAG_SYMBOL,
    renamePrefixes: [TAG_SYMBOL],
    icon: 'tag',
    contextValue: 'tag',
    viewId: 'todomd.tagsView',
    expandAllCommand: 'todomd.view.tags.expandAll',
    renameCommand: 'todomd.renameTag',
};

const PROJECT_TYPE: MetadataTypeDef = {
    kind: 'project',
    symbol: PROJECT_SYMBOL,
    renamePrefixes: [PROJECT_SYMBOL],
    icon: 'repo',
    contextValue: 'project',
    viewId: 'todomd.projectsView',
    expandAllCommand: 'todomd.view.projects.expandAll',
    renameCommand: 'todomd.renameProject',
};

const CONTEXT_TYPE: MetadataTypeDef = {
    kind: 'context',
    symbol: CONTEXT_SYMBOL,
    renamePrefixes: [CONTEXT_SYMBOL],
    icon: 'mention',
    contextValue: 'context',
    viewId: 'todomd.contextsView',
    expandAllCommand: 'todomd.view.contexts.expandAll',
    renameCommand: 'todomd.renameContext',
};

export const METADATA_TYPES: Readonly<Record<MetadataKind, MetadataTypeDef>> = {
    tag: TAG_TYPE,
    project: PROJECT_TYPE,
    context: CONTEXT_TYPE,
};
