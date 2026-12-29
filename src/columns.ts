import { getLocaleID, getString } from "./utils/locale";
import { getPref } from "./utils/prefs";

type Colors = Map<string, { color: string; position: number }>;

let sortedOnFirstRender = false;

function maySortActivaPane() {
  if (!getPref("sort-on-first-render")) return;
  if (sortedOnFirstRender) return;
  sortedOnFirstRender = true;
  // @ts-expect-error Wrong Zotero typing
  Zotero.getActiveZoteroPane().itemsView.sort();
}

export function registerExtraColumn() {
  Zotero.ItemTreeManager.registerColumn({
    pluginID: addon.data.config.addonID,
    dataKey: "color-tag",
    label: getString("tag-column"),
    minWidth: 30,
    zoteroPersist: ["width", "hidden", "sortDirection"],
    flex: 0.2,
    dataProvider: (item: Zotero.Item, dataKey: string) => {
      const tagColors = Zotero.Tags.getColors(item.libraryID) as Colors;
      const maxTags = Zotero.Tags.MAX_COLORED_TAGS;
      const maxWeight = (1 << maxTags) - 1;
      let weight = 0;
      for (const { tag: tagName } of item.getTags()) {
        const tag = tagColors.get(tagName);
        if (tag === undefined || tag.position < 0 || tag.position >= maxTags) {
          continue;
        }
        weight |= 1 << (maxTags - 1 - tag.position);
      }
      // Zotero forces the secondary column the same direction of the primary sort
      // We have to change the order of the tags in order to control secondary sorts
      if (getPref("secondary-ascending")) weight = maxWeight - weight;
      const dataString = weight.toString(2).padStart(maxTags, "0");
      const colors = item
        .getTags()
        .map(({ tag: tagName }) => tagColors.get(tagName))
        .filter((x) => x !== undefined)
        .sort((tag1, tag2) => tag1.position - tag2.position)
        .map((tag) => tag.color);
      return dataString + "|" + JSON.stringify(colors);
    },
    renderCell(index, data, column, isFirstColumn, doc) {
      maySortActivaPane();
      const div = doc.createElement("span");
      div.className = `cell colored-tag-swatches ${column.className}`;
      const sepIndex = typeof data === "string" ? data.indexOf("|") : -1;
      if (sepIndex !== -1) {
        const colors = JSON.parse(data.slice(sepIndex + 1)) as string[];
        for (const color of colors) {
          const span = doc.createElement("span");
          span.className = "colored tag-swatch";
          span.style.color = color;
          div.appendChild(span);
        }
      }
      return div;
    },
  });
}
