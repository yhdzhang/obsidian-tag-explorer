import { Plugin, TAbstractFile, TFile, WorkspaceLeaf } from "obsidian";
import { TagIndex } from "./TagIndex";
import {
	TagNavigatorView,
	TAG_NAVIGATOR_VIEW_TYPE,
} from "./TagNavigatorView";

interface PluginData {
	tagIcons: Record<string, string>;
}

const DEFAULT_DATA: PluginData = {
	tagIcons: {},
};

export default class TagFirstPlugin extends Plugin {
	private tagIndex!: TagIndex;
	private pluginData!: PluginData;

	async onload(): Promise<void> {
		this.pluginData = Object.assign({}, DEFAULT_DATA, await this.loadData());

		this.tagIndex = new TagIndex(this.app);

		// Register the sidebar view
		this.registerView(
			TAG_NAVIGATOR_VIEW_TYPE,
			(leaf: WorkspaceLeaf) =>
				new TagNavigatorView(
					leaf,
					this.tagIndex,
					this.pluginData.tagIcons,
					(tag, icon) => this.saveIconChange(tag, icon),
				)
		);

		// Ribbon icon
		this.addRibbonIcon("tag", "Tag Explorer", () => {
			this.activateView();
		});

		// Command palette entry
		this.addCommand({
			id: "open-tag-navigator",
			name: "Open Tag Explorer",
			callback: () => this.activateView(),
		});

		// ---- Event listeners ----

		this.registerEvent(
			this.app.metadataCache.on("changed", (file: TFile) => {
				this.tagIndex.updateFile(file);
			})
		);

		// Remove a file from the index when it is deleted from the vault.
		this.registerEvent(
			this.app.vault.on("delete", (abstractFile: TAbstractFile) => {
				if (abstractFile instanceof TFile) {
					this.tagIndex.removeFileAndNotify(abstractFile);
				}
			})
		);

		// When a file is renamed/moved (by the user or by this plugin),
		// re-index it. TFile is mutated in-place by Obsidian so our
		// Set<TFile> references in the index remain valid.
		this.registerEvent(
			this.app.vault.on(
				"rename",
				(abstractFile: TAbstractFile, _oldPath: string) => {
					if (abstractFile instanceof TFile) {
						this.tagIndex.updateFile(abstractFile);
					}
				}
			)
		);

		// Build the initial index once the workspace (and vault cache) is ready,
		// then open the sidebar.
		this.app.workspace.onLayoutReady(() => {
			this.tagIndex.rebuild();
			this.activateView();
		});
	}

	async onunload(): Promise<void> {
		// Detach any open Tag Navigator leaves; this calls onClose() on each.
		this.app.workspace.detachLeavesOfType(TAG_NAVIGATOR_VIEW_TYPE);
		// Note: events registered via this.registerEvent() are automatically
		// cleaned up by the Plugin base class.
	}

	// ----------------------------------------------------------------
	// Icon persistence
	// ----------------------------------------------------------------

	async saveIconChange(tag: string, icon: string): Promise<void> {
		if (icon === "") {
			delete this.pluginData.tagIcons[tag];
		} else {
			this.pluginData.tagIcons[tag] = icon;
		}
		await this.saveData(this.pluginData);
	}

	// ----------------------------------------------------------------
	// View management
	// ----------------------------------------------------------------

	private async activateView(): Promise<void> {
		// If already open, just reveal it
		const existing = this.app.workspace.getLeavesOfType(
			TAG_NAVIGATOR_VIEW_TYPE
		);
		if (existing.length > 0) {
			this.app.workspace.revealLeaf(existing[0]);
			return;
		}

		// Otherwise open in the left sidebar
		const leaf = this.app.workspace.getLeftLeaf(false);
		if (!leaf) return;

		await leaf.setViewState({
			type: TAG_NAVIGATOR_VIEW_TYPE,
			active: true,
		});

		this.app.workspace.revealLeaf(leaf);
	}
}
