// 插件模板入口：声明式界面 + 宿主能力。
// 约定：module.exports = { activate, render, onAction, onEvent }；
// 用户每次交互（输入 / 点击）后宿主会调用 onAction 再重新调用 render；
// 面板显隐、作品 / 章节 / 选区 / 主题变化时会调用 onEvent（可省略）。
// 可用构造器：ui.root / column / row / section / text / input / select / segmented / button / chip / card / badge / divider / spacer / empty。
// 宿主能力见 docs/PLUGIN_ARCH.md 5.3 节：host.storage、host.clipboard、host.editor、host.ai.chat、host.net.fetch 等。

let clicks = 0;

module.exports = {
  activate(ctx) {
    try {
      const saved = host.storage.get("clicks");
      if (typeof saved === "number") clicks = saved;
    } catch (e) {
      // 插件存储不可用（例如权限被撤销）时保持默认值。
    }
  },
  render(ctx) {
    return ui.root([
      ui.section({ title: "示例面板" }, [
        ui.text("已点击 " + clicks + " 次（面板：" + ctx.panel.title + "）", { variant: "muted" }),
        ui.button({
          id: "click",
          label: "点我 +1",
          variant: "primary",
          action: "click",
        }),
      ]),
    ]);
  },
  onEvent(event, payload) {
    // panelShown / panelHidden / workChanged / chapterChanged / selectionChanged / themeChanged
  },
  onAction(action, payload) {
    if (action === "click") {
      clicks += 1;
      try {
        host.storage.set("clicks", clicks);
      } catch (e) {
        // 存储失败不影响本次使用。
      }
    }
  },
};
