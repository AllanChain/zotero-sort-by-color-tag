import { BasicTool, unregister } from "zotero-plugin-toolkit";
import { config } from "../../package.json";

export { createZToolkit };

function createZToolkit() {
  const _ztoolkit = new ZoteroToolkit();
  initZToolkit(_ztoolkit);
  return _ztoolkit;
}

function initZToolkit(_ztoolkit: ReturnType<typeof createZToolkit>) {
  const env = __env__;
  _ztoolkit.basicOptions.log.prefix = `[${config.addonName}]`;
  _ztoolkit.basicOptions.log.disableConsole = env === "production";
  _ztoolkit.basicOptions.api.pluginID = config.addonID;
}

/**
 * On-demand toolkit: only the modules used by this plugin are bundled.
 *
 * Add the modules you need to the class below, e.g. `UI: UITool`,
 * `Keyboard: KeyboardManager`, `Reader: ReaderTool`,
 * `ExtraField: ExtraFieldTool`, `FieldHooks: FieldHookManager`,
 * `Patch: typeof PatchHelper`, `LargePrefObject: typeof LargePrefHelper`,
 * `Guide: typeof GuideHelper`.
 */
class ZoteroToolkit extends BasicTool {
  /**
   * Unregister everything created by the modules.
   */
  unregisterAll() {
    unregister(this);
  }
}
