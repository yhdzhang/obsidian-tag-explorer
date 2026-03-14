import { ItemView, Menu, TFile, WorkspaceLeaf, setIcon } from "obsidian";
import { TagIndex, TagTreeNode } from "./TagIndex";
import { IconPickerModal } from "./IconPickerModal";

export const TAG_NAVIGATOR_VIEW_TYPE = "tag-explorer-navigator";

const KEY_ALL = "__all__";
const KEY_UNTAGGED = "__untagged__";

export class TagNavigatorView extends ItemView {
	private tagIndex: TagIndex;
	private tagIcons: Record<string, string>;
	private onIconChange: (tag: string, icon: string) => Promise<void>;
	private expandedTags: Set<string> = new Set();
	private activeTag: string | null = null;
	private unsubscribeIndex: (() => void) | null = null;

	constructor(
		leaf: WorkspaceLeaf,
		tagIndex: TagIndex,
		tagIcons: Record<string, string>,
		onIconChange: (tag: string, icon: string) => Promise<void>,
	) {
		super(leaf);
		this.tagIndex = tagIndex;
		this.tagIcons = tagIcons;
		this.onIconChange = onIconChange;
	}

	getViewType(): string { return TAG_NAVIGATOR_VIEW_TYPE; }
	getDisplayText(): string { return "Tag Explorer"; }
	getIcon(): string { return "tag"; }

	async onOpen(): Promise<void> {
		this.unsubscribeIndex = this.tagIndex.subscribe(() => this.render());
		this.render();
	}

	async onClose(): Promise<void> {
		if (this.unsubscribeIndex) {
			this.unsubscribeIndex();
			this.unsubscribeIndex = null;
		}
	}

	// ----------------------------------------------------------------
	// Rendering
	// ----------------------------------------------------------------

	render(): void {
		const container = this.contentEl;
		container.empty();
		container.addClass("tag-explorer-view");

		// ---- Notes section ----
		container.createEl("div", { cls: "nav-heading", text: "Notes" });
		this.renderSpecialRow(container, KEY_ALL, "Notes", this.tagIndex.getAllFiles());
		this.renderSpecialRow(container, KEY_UNTAGGED, "Untagged", this.tagIndex.getUntaggedFiles());

		// ---- Tags section ----
		const tree = this.tagIndex.buildTree();
		if (tree.length > 0) {
			container.createEl("div", { cls: "nav-heading tag-explorer-section-sep", text: "Tags" });
			for (const node of tree) {
				this.renderTagNode(container, node);
			}
		}
	}

	private renderSpecialRow(
		parent: HTMLElement,
		key: string,
		label: string,
		files: TFile[]
	): void {
		const isExpanded = this.expandedTags.has(key);
		const isActive = this.activeTag === key;
		const hasFiles = files.length > 0;

		// Wrapper
		const folder = parent.createEl("div", { cls: "tree-item nav-folder" });

		// Title row
		const titleRow = folder.createEl("div", {
			cls: "tree-item-self is-clickable mod-collapsible nav-folder-title" +
				(isActive ? " is-active" : ""),
		});

		// Chevron — is-collapsed on the indicator itself, not the parent
		const chevronEl = titleRow.createEl("div", {
			cls: "tree-item-icon collapse-icon nav-folder-collapse-indicator" +
				(isExpanded ? "" : " is-collapsed"),
		});
		if (hasFiles) setIcon(chevronEl, "right-triangle");

		titleRow.createEl("div", {
			cls: "tree-item-inner nav-folder-title-content",
			text: label,
		});

		if (hasFiles) {
			titleRow
				.createEl("span", { cls: "tag-explorer-tag-count" })
				.setText(String(files.length));
		}

		titleRow.addEventListener("click", (e) => {
			e.stopPropagation();
			if (this.expandedTags.has(key)) {
				this.expandedTags.delete(key);
			} else {
				this.expandedTags.add(key);
			}
			this.activeTag = key;
			this.render();
		});

		// Children
		if (hasFiles && isExpanded) {
			const children = folder.createEl("div", {
				cls: "tree-item-children nav-folder-children",
			});
			for (const file of files) {
				this.renderFileItem(children, file);
			}
		}
	}

	private renderTagNode(parent: HTMLElement, node: TagTreeNode): void {
		const hasChildren = node.children.size > 0;
		const hasFiles = node.files.size > 0;
		const isExpanded = this.expandedTags.has(node.fullTag);
		const isActive = this.activeTag === node.fullTag;
		const isExpandable = hasChildren || hasFiles;

		// Wrapper
		const folder = parent.createEl("div", { cls: "tree-item nav-folder" });

		// Title row
		const titleRow = folder.createEl("div", {
			cls: "tree-item-self is-clickable mod-collapsible nav-folder-title" +
				(isActive ? " is-active" : ""),
		});

		// Chevron
		const chevronEl = titleRow.createEl("div", {
			cls: "tree-item-icon collapse-icon nav-folder-collapse-indicator" +
				(isExpanded ? "" : " is-collapsed"),
		});
		if (isExpandable) setIcon(chevronEl, "right-triangle");

		// Label: custom icon (or default hash) + tag segment name
		const iconName = this.tagIcons[node.fullTag] ?? "hash";
		const labelEl = titleRow.createEl("div", {
			cls: "tree-item-inner nav-folder-title-content tag-explorer-tag-label",
		});
		setIcon(labelEl.createEl("span", { cls: "tag-explorer-hash-icon" }), iconName);
		labelEl.appendText(node.segment);

		const total = this.countFilesRecursive(node);
		if (total > 0) {
			titleRow
				.createEl("span", { cls: "tag-explorer-tag-count" })
				.setText(String(total));
		}

		titleRow.addEventListener("click", (e) => {
			e.stopPropagation();
			if (this.expandedTags.has(node.fullTag)) {
				this.expandedTags.delete(node.fullTag);
			} else {
				this.expandedTags.add(node.fullTag);
			}
			this.activeTag = node.fullTag;
			this.render();
		});

		// Right-click → icon picker
		titleRow.addEventListener("contextmenu", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const menu = new Menu();

			menu.addItem((item) =>
				item.setTitle("Edit icon")
					.setIcon("palette")
					.onClick(() => {
						new IconPickerModal(this.app, async (icon) => {
							await this.onIconChange(node.fullTag, icon);
							this.render();
						}).open();
					})
			);

			if (this.tagIcons[node.fullTag]) {
				menu.addSeparator();
				menu.addItem((item) =>
					item.setTitle("Reset to default icon")
						.setIcon("rotate-ccw")
						.onClick(async () => {
							await this.onIconChange(node.fullTag, "");
							this.render();
						})
				);
			}

			menu.showAtMouseEvent(e);
		});

		// Children
		if (isExpandable && isExpanded) {
			const children = folder.createEl("div", {
				cls: "tree-item-children nav-folder-children",
			});

			for (const child of this.sortedNodes(node.children)) {
				this.renderTagNode(children, child);
			}

			if (hasFiles) {
				const sorted = Array.from(node.files).sort((a, b) =>
					a.basename.localeCompare(b.basename)
				);
				for (const file of sorted) {
					this.renderFileItem(children, file);
				}
			}
		}
	}

	private renderFileItem(parent: HTMLElement, file: TFile): void {
		const fileEl = parent.createEl("div", { cls: "tree-item nav-file" });
		const titleEl = fileEl.createEl("div", {
			cls: "tree-item-self is-clickable nav-file-title",
		});
		titleEl.createEl("div", {
			cls: "tree-item-inner nav-file-title-content",
			text: file.basename,
		}).title = file.path;

		titleEl.addEventListener("click", (e) => {
			e.stopPropagation();
			this.app.workspace.getLeaf(false).openFile(file);
		});

		titleEl.addEventListener("contextmenu", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const menu = new Menu();

			// "Open in…" variants — added manually so they're always present
			menu.addItem((item) =>
				item.setTitle("Open in new tab")
					.setIcon("file-plus")
					.onClick(() => this.app.workspace.getLeaf("tab").openFile(file))
			);
			menu.addItem((item) =>
				item.setTitle("Open to the right")
					.setIcon("separator-vertical")
					.onClick(() => this.app.workspace.getLeaf("split").openFile(file))
			);
			menu.addItem((item) =>
				item.setTitle("Open in new window")
					.setIcon("picture-in-picture-2")
					.onClick(() => this.app.workspace.getLeaf("window").openFile(file))
			);
			menu.addSeparator();

			// All other native items (rename, delete, move, reveal in finder, etc.)
			const leaf = this.app.workspace.getLeaf(false);
			this.app.workspace.trigger("file-menu", menu, file, "tag-explorer-navigator", leaf);

			menu.showAtMouseEvent(e);
		});
	}

	// ----------------------------------------------------------------
	// Helpers
	// ----------------------------------------------------------------

	private countFilesRecursive(node: TagTreeNode): number {
		let count = node.files.size;
		for (const child of node.children.values()) {
			count += this.countFilesRecursive(child);
		}
		return count;
	}

	private sortedNodes(map: Map<string, TagTreeNode>): TagTreeNode[] {
		return Array.from(map.values()).sort((a, b) =>
			a.segment.localeCompare(b.segment)
		);
	}
}
