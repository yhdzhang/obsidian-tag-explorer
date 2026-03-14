import { App, FuzzyMatch, FuzzySuggestModal, setIcon } from "obsidian";
import { LUCIDE_ICON_LIST } from "./lucide-icon-list";

export class IconPickerModal extends FuzzySuggestModal<string> {
	private onChoose: (icon: string) => void;

	constructor(app: App, onChoose: (icon: string) => void) {
		super(app);
		this.onChoose = onChoose;
		this.setPlaceholder("Search icons…");
	}

	getItems(): string[] {
		return LUCIDE_ICON_LIST;
	}

	getItemText(icon: string): string {
		return icon;
	}

	renderSuggestion(match: FuzzyMatch<string>, el: HTMLElement): void {
		el.addClass("tag-explorer-icon-suggestion");
		const preview = el.createEl("span", { cls: "tag-explorer-icon-preview" });
		setIcon(preview, match.item);
		el.createEl("span", { cls: "tag-explorer-icon-name", text: match.item });
	}

	onChooseItem(icon: string, _evt: MouseEvent | KeyboardEvent): void {
		this.onChoose(icon);
	}
}
