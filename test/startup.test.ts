import { assert } from "chai";
import { config } from "../package.json";

describe("startup", function () {
  it("should have plugin instance defined and initialized", function () {
    assert.isNotEmpty(Zotero[config.addonInstance]);
    assert.isTrue(Zotero[config.addonInstance].data.initialized);
  });

  it("should register the color-tag column with a localized label", function () {
    const columns = Zotero.ItemTreeManager.getCustomColumns(undefined, {
      pluginID: config.addonID,
    });
    assert.lengthOf(columns, 1, "custom column should be registered");
    const column = columns[0];
    assert.isTrue(Zotero.ItemTreeManager.isCustomColumn(column.dataKey));
    assert.isString(column.label);
    assert.isNotEmpty(column.label);
    assert.notStrictEqual(column.label, `${config.addonRef}-tag-column`);
  });
});
