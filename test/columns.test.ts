import { assert } from "chai";
import { config } from "../package.json";

const SECONDARY_ASC_PREF = `${config.prefsPrefix}.secondary-ascending`;
const TEST_TAG_0 = "__test_color_0__";
const TEST_TAG_1 = "__test_color_1__";
const TEST_TAG_LAST = "__test_color_8__";
const TEST_TAG_PLAIN = "__test_plain__";
const COLOR_0 = "#ff0000";
const COLOR_1 = "#00ff00";
const COLOR_LAST = "#0000ff";

function findPluginColumn() {
  const columns = Zotero.ItemTreeManager.getCustomColumns(undefined, {
    pluginID: config.addonID,
  });
  assert.lengthOf(columns, 1, "color-tag column should be registered");
  return columns[0];
}

function sortItemsViewBy(
  itemsView: _ZoteroTypes.ItemTree,
  dataKey: string,
  direction: 1 | -1,
) {
  const cols = itemsView._getColumns() as Array<{
    dataKey: string;
    sortDirection?: 1 | -1;
  }>;
  const colIndex = cols.findIndex((c) => c.dataKey === dataKey);
  assert.isAtLeast(colIndex, 0, `column ${dataKey} should exist in itemsView`);
  if (cols[colIndex].sortDirection !== direction) {
    itemsView.toggleSort(colIndex);
  }
  if (cols[colIndex].sortDirection !== direction) {
    itemsView.toggleSort(colIndex);
  }
}

async function createItemWithTags(libraryID: number, tags: string[]) {
  const item = new Zotero.Item("journalArticle");
  item.libraryID = libraryID;
  item.setField("title", `Sort Test ${tags.join(",") || "none"}`);
  for (const tag of tags) {
    item.addTag(tag);
  }
  await item.saveTx();
  return item;
}

describe("color-tag column", function () {
  let libraryID: number;
  const createdItemIDs: number[] = [];
  let columnKey: string;
  let column: _ZoteroTypes.ItemTreeManager.ItemTreeCustomColumnOptions;
  let originalColors:
    Map<string, { color: string; position: number }> | undefined;
  let originalSecondaryAsc: unknown;
  let originalSortField: string | false;
  let originalSortDirection: 1 | -1 | false;

  let pos0And1: Zotero.Item;
  let pos0: Zotero.Item;
  let pos1: Zotero.Item;
  let posLast: Zotero.Item;
  let uncolored: Zotero.Item;
  let none: Zotero.Item;
  let outOfOrder: Zotero.Item;

  before(async function () {
    libraryID = Zotero.Libraries.userLibraryID;
    column = findPluginColumn();
    columnKey = column.dataKey;
    originalColors = new Map(Zotero.Tags.getColors(libraryID));
    originalSecondaryAsc = Zotero.Prefs.get(SECONDARY_ASC_PREF, true);

    const pane = Zotero.getActiveZoteroPane();
    originalSortField = pane.getSortField();
    originalSortDirection = pane.getSortDirection();

    const lastPos = Zotero.Tags.MAX_COLORED_TAGS - 1;
    await Zotero.Tags.setColor(libraryID, TEST_TAG_0, COLOR_0, 0);
    await Zotero.Tags.setColor(libraryID, TEST_TAG_1, COLOR_1, 1);
    await Zotero.Tags.setColor(libraryID, TEST_TAG_LAST, COLOR_LAST, lastPos);

    pos0And1 = await createItemWithTags(libraryID, [TEST_TAG_0, TEST_TAG_1]);
    pos0 = await createItemWithTags(libraryID, [TEST_TAG_0]);
    pos1 = await createItemWithTags(libraryID, [TEST_TAG_1]);
    posLast = await createItemWithTags(libraryID, [TEST_TAG_LAST]);
    uncolored = await createItemWithTags(libraryID, [TEST_TAG_PLAIN]);
    none = await createItemWithTags(libraryID, []);
    outOfOrder = await createItemWithTags(libraryID, [
      TEST_TAG_LAST,
      TEST_TAG_PLAIN,
      TEST_TAG_0,
      TEST_TAG_1,
    ]);

    createdItemIDs.push(
      pos0And1.id,
      pos0.id,
      pos1.id,
      posLast.id,
      uncolored.id,
      none.id,
      outOfOrder.id,
    );
  });

  after(async function () {
    if (createdItemIDs.length) {
      await Zotero.Items.erase(createdItemIDs);
    }

    for (const tagName of [TEST_TAG_0, TEST_TAG_1, TEST_TAG_LAST]) {
      await (
        Zotero.Tags.setColor as (
          libraryID: number,
          name: string,
          color?: string,
          position?: number,
        ) => Promise<void>
      )(libraryID, tagName);
    }
    if (originalColors) {
      for (const [tagName, { color, position }] of originalColors.entries()) {
        await Zotero.Tags.setColor(libraryID, tagName, color, position);
      }
    }

    if (originalSecondaryAsc === undefined) {
      Zotero.Prefs.clear(SECONDARY_ASC_PREF, true);
    } else {
      Zotero.Prefs.set(SECONDARY_ASC_PREF, originalSecondaryAsc, true);
    }

    const pane = Zotero.getActiveZoteroPane();
    if (pane.itemsView && originalSortField && originalSortDirection) {
      sortItemsViewBy(pane.itemsView, originalSortField, originalSortDirection);
      await pane.itemsView.sort();
    }
  });

  it("produces fixed-width descending sort keys when secondary-ascending is false", function () {
    Zotero.Prefs.set(SECONDARY_ASC_PREF, false, true);
    const maxTags = Zotero.Tags.MAX_COLORED_TAGS;
    const keyPattern = new RegExp(`^[01]{${maxTags}}$`);

    const getKey = (item: Zotero.Item) =>
      Zotero.ItemTreeManager.getCustomCellData(item, columnKey);

    const kPos0And1 = getKey(pos0And1);
    const kPos0 = getKey(pos0);
    const kPos1 = getKey(pos1);
    const kPosLast = getKey(posLast);
    const kUncolored = getKey(uncolored);
    const kNone = getKey(none);

    for (const data of [kPos0And1, kPos0, kPos1, kPosLast, kUncolored, kNone]) {
      const prefix = data.slice(0, data.indexOf("|"));
      assert.match(prefix, keyPattern);
    }

    assert.strictEqual(kUncolored, kNone);
    assert.isTrue(kNone.endsWith("|[]"));

    assert.isTrue(kPos0And1 > kPos0, `${kPos0And1} should be > ${kPos0}`);
    assert.isTrue(kPos0 > kPos1, `${kPos0} should be > ${kPos1}`);
    assert.isTrue(kPos1 > kPosLast, `${kPos1} should be > ${kPosLast}`);
    assert.isTrue(kPosLast > kNone, `${kPosLast} should be > ${kNone}`);
  });

  it("produces fixed-width ascending sort keys when secondary-ascending is true", function () {
    Zotero.Prefs.set(SECONDARY_ASC_PREF, true, true);
    const maxTags = Zotero.Tags.MAX_COLORED_TAGS;
    const keyPattern = new RegExp(`^[01]{${maxTags}}$`);

    const getKey = (item: Zotero.Item) =>
      Zotero.ItemTreeManager.getCustomCellData(item, columnKey);

    const kPos0And1 = getKey(pos0And1);
    const kPos0 = getKey(pos0);
    const kPos1 = getKey(pos1);
    const kPosLast = getKey(posLast);
    const kUncolored = getKey(uncolored);
    const kNone = getKey(none);

    for (const data of [kPos0And1, kPos0, kPos1, kPosLast, kUncolored, kNone]) {
      const prefix = data.slice(0, data.indexOf("|"));
      assert.match(prefix, keyPattern);
    }

    assert.strictEqual(kUncolored, kNone);
    assert.isTrue(kNone.endsWith("|[]"));

    assert.isTrue(kPos0And1 < kPos0, `${kPos0And1} should be < ${kPos0}`);
    assert.isTrue(kPos0 < kPos1, `${kPos0} should be < ${kPos1}`);
    assert.isTrue(kPos1 < kPosLast, `${kPos1} should be < ${kPosLast}`);
    assert.isTrue(kPosLast < kNone, `${kPosLast} should be < ${kNone}`);
  });

  it("renders only colored tag swatches in position order", function () {
    assert.isFunction(column.renderCell);
    const doc = Zotero.getMainWindow().document;
    const data = Zotero.ItemTreeManager.getCustomCellData(
      outOfOrder,
      columnKey,
    );

    const cell = column.renderCell!(
      0,
      data,
      { ...column, className: "color-tag" },
      false,
      doc,
    );

    const swatches = Array.from(
      cell.querySelectorAll<HTMLElement>(".tag-swatch"),
    );
    assert.lengthOf(swatches, 3);

    const normalizeColor = (color: string) => {
      const el = doc.createElement("span");
      el.style.color = color;
      return el.style.color;
    };

    assert.deepEqual(
      swatches.map((el) => el.style.color),
      [COLOR_0, COLOR_1, COLOR_LAST].map(normalizeColor),
    );
  });

  it("sorts items in itemsView without throwing", async function () {
    Zotero.Prefs.set(SECONDARY_ASC_PREF, true, true);
    const pane = Zotero.getActiveZoteroPane();
    assert.isOk(pane.collectionsView, "collectionsView should exist");
    assert.isOk(pane.itemsView, "itemsView should exist");

    await pane.collectionsView.selectLibrary(libraryID);
    const itemsView = pane.itemsView;
    sortItemsViewBy(itemsView, columnKey, 1);
    await itemsView.sort();

    const expectedOrder = [pos0And1.id, pos0.id, pos1.id, posLast.id, none.id];
    const expectedSet = new Set(expectedOrder);
    const actualOrder = pane
      .getSortedItems(true)
      .filter((id) => expectedSet.has(id));

    assert.deepEqual(actualOrder, expectedOrder);
  });

  it("builds the item context menu without throwing", async function () {
    const pane = Zotero.getActiveZoteroPane();
    assert.isOk(pane.collectionsView, "collectionsView should exist");
    await pane.collectionsView.selectLibrary(libraryID);
    await pane.selectItems([pos0.id]);
    await pane.buildItemContextMenu();
  });

  it("handles missing or empty cell data in renderCell without throwing", function () {
    assert.isFunction(column.renderCell);
    const doc = Zotero.getMainWindow().document;

    for (const input of [undefined as unknown as string, ""]) {
      const cell = column.renderCell!(
        0,
        input,
        { ...column, className: "color-tag" },
        false,
        doc,
      );
      assert.isTrue(
        cell.classList.contains("colored-tag-swatches"),
        "cell should have colored-tag-swatches class",
      );
      assert.lengthOf(cell.querySelectorAll(".tag-swatch"), 0);
    }
  });
});
