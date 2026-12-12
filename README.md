# 西浦社区

阶段五前端演示。首页包含办事工具和分视角动态流，资料库提供 Wiki、教师目录和防重发布。地图提供室外建筑白模与室内 SVG 平面示意。校园护照整合演示账号、成长记录和隐私偏好。我的动态可筛选和删除，帖子详情带滑出抽屉和固定互动栏。

## 项目材料

- [项目介绍 PDF](docs/project-intro.pdf)
- [Gallery 封面 PNG · 1600 × 900](docs/brand/xipugw-gallery-cover-1600x900.png)
- [方形 Logo PNG · 1024 × 1024](docs/brand/xipugw-logo-square-1024.png)

## 本地运行

```sh
npm ci
npm run dev
npm run build
```

`npm run preview` 可以预览构建后的 `dist/`。项目沿用 React、Vite、Tailwind CSS、Radix Dialog 和 Lucide。

| 位置 | 职责 |
| --- | --- |
| `src/main.jsx` | 应用入口和启动错误兜底 |
| `src/phase-one/PhaseOneApp.jsx` | 四个入口、URL 片段和弹层状态 |
| `src/phase-one/Navigation.jsx` | 顶栏、全站搜索、移动底栏和桌面导航轨 |
| `src/phase-one/Home.jsx`、`home.css` | 办事工具、行动通知、校园动态与筛选 |
| `src/phase-one/Library.jsx`、`Wiki.jsx`、`wiki.css` | 资料库、教师目录、词条详情与评价 |
| `src/phase-one/Search.jsx`、`Composer.jsx` | 统一搜索和可关联词条的发布器 |
| `src/phase-one/map/` | 校区与楼层切换、本地矢量几何、室外白模、室内 SVG、相机手势和地点抽屉 |
| `src/phase-one/Authentication.jsx`、`account.js` | 邮箱认证交互、账号边界、等级和经验规则 |
| `src/phase-one/Passport.jsx` | 个人名片、等级、徽章、活动、隐私与演示同步 |
| `src/phase-one/MyPosts.jsx`、`my-posts.css` | 我的动态、筛选、统计和删除确认 |
| `src/phase-one/PostDetail.jsx`、`post-detail.css`、`tactile.css` | 帖子详情、固定评论和互动栏、全站按压反馈 |
| `src/phase-one/Contribution.jsx`、`Panels.jsx` | 纠错、共建建议、采纳、讨论、清单与系统分工表 |
| `src/phase-one/design.css`、`community.css` | 全局 Design Tokens 和社区交互样式 |
| `src/phase-one/data.js`、`phase-one.seed.json` | 统一词条、动态、教师、地图数据及同义词检索 |
| `src/phase-one/store.js` | 写入校验、身份与权限、经验事件、交互持久化和演示重置 |
| `src/guide-data.js`、`src/data/` | 原始指南与共享种子 JSON |
| `src/App.jsx`、`src/CampusMap.jsx` 等 | 上一版完整演示的视图与交互源码 |

`Entity` 包含原始指南中的直接答案、操作步骤、完成标志、异常处理与来源，并补充分类、适用范围、维护组、评分、体验标签和可选地图位置。`Feed.entityIds` 关联词条，已解决动态带有 `bestAnswer`，往届动态带有 `archiveNotice`。`Faculty.office` 通过 `buildingId`、`floor` 和 `roomCode` 定位，楼栋、楼层、房间及地点评价均可通过 `entityId` 对应词条。

本地状态保存在当前浏览器。旧版清单和公共内容可迁移，旧版演示身份需重新认证。认证仅接受 `@student.xjtlu.edu.cn` 和 `@xjtlu.edu.cn`，页面使用演示验证码 `202688`，不发送邮件。本地存储保留邮箱哈希。身份、权限、同步和维护员职能都属于本地演示，没有远程账号或共享数据库。地图无需地图服务账户或 API Key。

游客可以浏览并勾选本地清单。启用未认证账号后可收藏词条和模拟同步。认证后才开放发帖、评论、收藏帖子、评价、有用和纠错。同一条有用标记反复切换不会重复加经验。认证匿名使用统一的公开署名，等级和入学资料不会随匿名内容显示。账号 `freshman-demo@student.xjtlu.edu.cn` 可以管理预置的本人示例帖，普通账号仅管理自行发布的动态。

**自测路径**

1. 用游客或未认证账号点击「发布」「回复」「有用」和地图「写评价」。填写演示邮箱及验证码后继续原操作，再到「我的」检查 XP。
2. 在搜索框输入 `MTH101` 或 `FB 456`，从结果的办公室号直达 FB 4F。手机可在地图双指缩放，拖动地点面板把手时只调整面板。
3. 提交认证匿名回复或评价，检查公开页面只显示匿名署名。完成四阶段清单后刷新，确认 XP、身份、收藏和偏好保留。
4. 本地测试维护员时可使用认证弹窗内给出的专用演示地址。该身份通过同样的验证码流程，随后可以采纳最佳答案、处理纠错和更新核验日期。
5. 从首页或我的动态打开帖子，用返回键、遮罩或 Esc 关闭，再检查原列表位置。用游客点击互动栏，在认证后继续评论或收藏。切换到「我的」筛选动态并确认删除，刷新后检查列表、收藏和计数。

**室外地图几何**

园区提取脚本以 240 DPI 原图像素为坐标系，保留 PDF 中的楼栋、水系和曲线，并将嵌入位图中的路网、步道和绿地转成矢量。太仓提取脚本按原 PNG 的颜色、位置和轮廓分离场地，以 Douglas–Peucker 简化和三次贝塞尔曲线重建教学环楼的内外边缘、道路和水系。原图标记遮挡的短段按可见边界补齐，建筑高度为白模估算值。

地图共用同一份矢量几何渲染 2D 和 3D，默认 49° 白模视角。双指可缩放和旋转，键盘可用方向键、`+`、`-`、`[`、`]` 和 `0` 控制视图。彩色参考图和完整图例可在「查看原图」弹窗打开。室内布局、办公室点位和教师资料仍为演示数据，现场详情可从 [西浦校方校园地图](https://www.xjtlu.edu.cn/zh/campus-life/our-campus) 核对。

应用构建直接读取 `src/phase-one/map/geometry/` 中已生成的 JSON。需要更新素材时，在 Python 环境运行以下命令。

```sh
python -m pip install pymupdf opencv-python numpy
python scripts/extract-sip-vectors.py
python scripts/extract-taicang-vectors.py
```

校园照片来自 [SCJiang / Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Central_Building_of_XJTLU.jpg)，按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 使用。
