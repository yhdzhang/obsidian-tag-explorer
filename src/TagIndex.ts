import { App, TFile, getAllTags } from "obsidian";

/**
 * Normalized tag string: leading '#' stripped, case preserved.
 * e.g. "project/Work"
 */
export type NormalizedTag = string;

/**
 * A node in the hierarchical tag tree.
 * Intermediate parent nodes (e.g. "project" when only "project/work" exists)
 * are created automatically by buildTree().
 */
export interface TagTreeNode {
	/** The single path segment of this node, e.g. "work" */
	segment: string;
	/** Full tag path from root, e.g. "project/work" */
	fullTag: NormalizedTag;
	/** Depth from root, 0-indexed */
	depth: number;
	children: Map<string, TagTreeNode>;
	/** Files that have exactly this full tag (not just a parent) */
	files: Set<TFile>;
}

export type ChangeListener = () => void;

export class TagIndex {
	private app: App;

	/** Flat map from normalized tag → files that have that tag */
	private index: Map<NormalizedTag, Set<TFile>> = new Map();

	/** Subscribers notified after any index mutation */
	private listeners: Set<ChangeListener> = new Set();

	constructor(app: App) {
		this.app = app;
	}

	// ----------------------------------------------------------------
	// Public API
	// ----------------------------------------------------------------

	/**
	 * Subscribe to index changes.
	 * @returns an unsubscribe function
	 */
	subscribe(listener: ChangeListener): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	/** Returns all normalized tags currently in the index, sorted. */
	getTags(): NormalizedTag[] {
		return Array.from(this.index.keys()).sort();
	}

	/** Returns all files associated with a given tag. */
	getFilesForTag(tag: NormalizedTag): TFile[] {
		return Array.from(this.index.get(tag) ?? []);
	}

	/** Returns all markdown files in the vault, sorted by basename. */
	getAllFiles(): TFile[] {
		return this.app.vault
			.getMarkdownFiles()
			.sort((a, b) => a.basename.localeCompare(b.basename));
	}

	/** Returns files that have no tags, sorted by basename. */
	getUntaggedFiles(): TFile[] {
		const taggedFiles = new Set<TFile>();
		for (const files of this.index.values()) {
			for (const f of files) taggedFiles.add(f);
		}
		return this.app.vault
			.getMarkdownFiles()
			.filter((f) => !taggedFiles.has(f))
			.sort((a, b) => a.basename.localeCompare(b.basename));
	}

	/**
	 * Returns the first normalized tag for a file (determines its folder).
	 * "First" follows the order getAllTags() returns: frontmatter first, then inline.
	 * Returns null if the file has no tags.
	 */
	getFirstTagForFile(file: TFile): NormalizedTag | null {
		const cache = this.app.metadataCache.getFileCache(file);
		if (!cache) return null;
		const tags = getAllTags(cache);
		if (!tags || tags.length === 0) return null;
		return this.normalizeTag(tags[0]);
	}

	/**
	 * Builds a hierarchical tree from the flat index.
	 * Creates intermediate parent nodes for nested tags
	 * (e.g. "project" node is auto-created when "project/work" exists).
	 */
	buildTree(): TagTreeNode[] {
		const roots = new Map<string, TagTreeNode>();

		for (const fullTag of this.index.keys()) {
			this.ensureTreePath(roots, fullTag.split("/"), fullTag, 0);
		}

		return this.sortedNodes(roots);
	}

	// ----------------------------------------------------------------
	// Index mutation (called from main.ts event handlers)
	// ----------------------------------------------------------------

	/** Full rebuild from scratch — called once on plugin load. */
	rebuild(): void {
		this.index.clear();
		for (const file of this.app.vault.getMarkdownFiles()) {
			this.indexFile(file);
		}
		this.notify();
	}

	/**
	 * Re-index a single file after its metadata has changed.
	 * Removes stale entries then re-adds with fresh cache data.
	 */
	updateFile(file: TFile): void {
		this.removeFile(file);
		this.indexFile(file);
		this.notify();
	}

	/** Remove a file from the index and notify listeners. */
	removeFileAndNotify(file: TFile): void {
		this.removeFile(file);
		this.notify();
	}

	// ----------------------------------------------------------------
	// Helpers
	// ----------------------------------------------------------------

	/** Strip leading '#' and preserve case. */
	normalizeTag(raw: string): NormalizedTag {
		return raw.replace(/^#/, "").trim();
	}

	private indexFile(file: TFile): void {
		const cache = this.app.metadataCache.getFileCache(file);
		if (!cache) return;
		if (cache.frontmatter?.ignore_tags) return;

		const rawTags = getAllTags(cache);
		if (!rawTags || rawTags.length === 0) return;

		const seen = new Set<NormalizedTag>();
		for (const raw of rawTags) {
			const tag = this.normalizeTag(raw);
			if (seen.has(tag)) continue;
			seen.add(tag);

			if (!this.index.has(tag)) {
				this.index.set(tag, new Set());
			}
			this.index.get(tag)!.add(file);
		}
	}

	private removeFile(file: TFile): void {
		for (const [tag, files] of this.index) {
			files.delete(file);
			if (files.size === 0) {
				this.index.delete(tag);
			}
		}
	}

	private notify(): void {
		for (const listener of this.listeners) {
			listener();
		}
	}

	/**
	 * Recursively ensures the tree path for a full tag exists.
	 * E.g. for "project/work/sprint" it creates/reuses nodes at each level.
	 */
	private ensureTreePath(
		nodes: Map<string, TagTreeNode>,
		segments: string[],
		originalFullTag: NormalizedTag,
		depth: number
	): TagTreeNode {
		const segment = segments[0];
		// The fullTag for this node is the path from root up to this segment
		const fullTagUpToHere = originalFullTag
			.split("/")
			.slice(0, depth + 1)
			.join("/");

		if (!nodes.has(segment)) {
			nodes.set(segment, {
				segment,
				fullTag: fullTagUpToHere,
				depth,
				children: new Map(),
				files: new Set(),
			});
		}

		const node = nodes.get(segment)!;

		if (segments.length === 1) {
			// Leaf: attach the files from the index
			const fileSet = this.index.get(originalFullTag);
			if (fileSet) {
				for (const f of fileSet) {
					node.files.add(f);
				}
			}
		} else {
			// Recurse into children
			this.ensureTreePath(
				node.children,
				segments.slice(1),
				originalFullTag,
				depth + 1
			);
		}

		return node;
	}

	private sortedNodes(map: Map<string, TagTreeNode>): TagTreeNode[] {
		return Array.from(map.values()).sort((a, b) =>
			a.segment.localeCompare(b.segment)
		);
	}
}
