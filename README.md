# DSH subagent model info / 子智能体模型信息

[![npm](https://img.shields.io/npm/v/@luziyang2026/dsh-subagent-model-info.svg)](https://www.npmjs.com/package/@luziyang2026/dsh-subagent-model-info)
[![license](https://img.shields.io/npm/l/@luziyang2026/dsh-subagent-model-info.svg)](LICENSE)

在 **DSH 0.3.0-rc.3 新版会话面板 → 子智能体列表**中，每个任务名称下面显示：

**`提供商 ID · 模型 ID · 推理强度（有记录时）`**

悬停行可查看完整信息。尚未发起模型调用时标注“待用”；已有实际调用时以实际记录为准，另在悬停信息中展示不同的待用模型。模型信息缺失、外部子智能体、读取失败、需迁移会话格式均明确区分，失败时可重试。

## 安装与使用

在 DSH 插件管理中添加此本地目录，或通过 npm 包 `@luziyang2026/dsh-subagent-model-info` 安装，打开会话面板即可。无需配置提供商或密钥。安装会影响当前 profile 下所有会话。

源码仓库：<https://github.com/AbelKeithsun/dsh-subagent-model-info>。

保留宿主任务名称点击导航、状态、耗时、排序、折叠、停止确认及右侧打开子会话的功能。插件替换 `conversation.session.panel.activity.item.actions` 的 `subagents` 条目（优先级 -10；宿主按数字升序选最低值），重建同等的右侧打开按钮，并注册对应 `details` 条目。卸载后宿主原有条目恢复。

## 数据与兼容性边界

- 按 **子会话 ID** 读取 `modelSelection.lastUsed`，其次 `next`；不根据名称、顺序或主会话模型猜测。
- 通过标准 `useSessions` selector 订阅投影；仅在可见行缺数据时补读投影，最多 3 个并发，同一请求合并；不轮询、不打开子会话历史、不改变路由或模型策略。
- 使用官方 keyed slots 渲染 React 内容，不使用 MutationObserver、DOM 写入或 React 私有字段。
- 宿主暂未提供行内副标题专用槽。插件通过现有 actions 槽输出只读副标题，局部 CSS 以 `[data-activity-row]` / `[data-activity-actions]` 语义属性为二行布局兼容面；这些属性若改名需要更新样式。仅含本插件组件的行受影响。
- 提供商显示实际路由 ID，而非未经验证的商业品牌名；历史中换过模型时这里只显示最近实际调用，并非完整模型使用历史。
- 不增强旧树形子智能体菜单，不提供旧插件的 460px 菜单加宽和 composer 标签；本插件聚焦新版列表，不修改原生模型选择器。
- 英文/中文元数据与 UI；跟随宿主深浅主题。当前支持声明 `>=0.3.0-rc.3 <0.4.0-0`，实际运行验证以本文下方记录为准。

## 开发

零运行时 npm 依赖；React 由 DSH module loader 提供。

```sh
npm run check
```

编辑 `src/` 后生成并分发 `client.js`。构建只嵌入本仓库纯函数、翻译与样式，不导入宿主 Client 实现包。插件无主机后台服务、不收集遥测、不访问凭据。

## 验证记录

0.1.0 的 actions 注册使用了错误的优先级 +10，导致宿主 priority 0 仍被选中。0.1.1 改为 -10，并加入真实 Client 注册配置的回归测试。安装成功及槽位 active 仍不等于已完成视觉验收；当前系统屏幕录制/辅助功能权限未授予，真实截图待验收。

## License

MIT. Independent implementation; DSH API/markup contracts referenced from the installed 0.3.0-rc.3 distribution. No code or artwork copied from the old model-tags plugin.
