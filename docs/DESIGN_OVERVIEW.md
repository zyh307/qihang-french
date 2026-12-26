# 启航法语 AI 开发索引

## 开始任务

- 读取 [AGENTS.md](../AGENTS.md) 和本文件。检查当前分支、工作区差异、目标入口和实际构建命令。维护者本机路径只适用于对应工作区，其他开发者使用自己的仓库根目录。
- 根据用户描述定位平台、入口、状态与期望结果。保留用户已有编辑，优先复用现有规则和组件。用源码和运行结果确认当前行为。 [交接记录](AI_PROJECT_CONTEXT.md)

## 代码入口

错题重排与同词多词形见 [learning.js](../src/domain/learning.js)，缩写全称入口见 [related-word-senses.js](../src/domain/related-word-senses.js)，变位拼写变体见 [speech-text.js](../src/conjugation/speech-text.js)。

近义辨析同时核对 [双向关联](../src/domain/related-word-senses.js) 和 [双方释义](../src/lexicon/meaning-nuances.json)。发音分别检查教材、公共词库和变位目录，详见接手说明。

| 任务 | 入口 |
| --- | --- |
| 模式、路由、共用状态 | [index.vue](../src/pages/index/index.vue)、[页面组件](../src/components/) |
| 复习提醒 | [移动端判断](../src/platform/notifications.js)、[安卓排程](../src/platform/native.js)、[Windows 旧任务清理](../native/windows/ReviewReminders.java)。电脑保留跨日刷新，不显示提醒或注册计划任务。 |
| 词汇练习与复习 | [PracticePanel.vue](../src/components/PracticePanel.vue)、[领域规则](../src/domain/)、[复习计划](../src/domain/review-plan.js) |
| 背诵与数理基础法语小标题 | [RecitationPanel.vue](../src/components/RecitationPanel.vue)、[各课原书词序](../src/domain/recitation-sections.js)、[保留课内例句](../src/domain/vocabulary-merge.js) |
| 异写关联与干扰项互斥 | [按词性和义项关联](../src/lexicon/spelling-variants.json)、[双向查询](../src/domain/related-word-senses.js)、[排除同词变体](../src/domain/choice-similarity.js) |
| 同形异词性、搜索与拼写提示 | [分词性词条](../src/lexicon/pos-readings.json)、[词形规则](../src/domain/word-readings.js)、[导入与全部本](../src/domain/quick-import.js)、[简短用法](../src/lexicon/meaning-nuances.json)、[填空提示索引生成](../scripts/build-spelling-hints.mjs) |
| 近义词、易混词、关联词、所含词 | [related-word-senses.js](../src/domain/related-word-senses.js)、[word-families.json](../src/lexicon/word-families.json)、[phrase-meanings.json](../src/lexicon/phrase-meanings.json)、[变位反查](../src/conjugation/search.js) |
| 词汇与变位做题页布局 | [exercise-layout.css](../src/exercise-layout.css)、[视口与输入](../src/platform/accessibility.js) |
| 选择题判题配色 | [选项悬停和正误状态](../src/mobile.css)、[主题生成脚本](../scripts/build-ui-palette.mjs)。答对后可点选项查看释义，悬停规则须排除已判定的选项。 |
| 变位、语法 | [变位逻辑](../src/conjugation/)、[语法入口](../src/components/GrammarMode.vue)、[语法数据和进度](../src/grammar/) |
| 口语、音频、识别 | [OralMode.vue](../src/components/OralMode.vue)、[口语前端](../src/oral/)、[本机运行时](../native/)、[独立口语服务](../oral-assistant/) |
| 复习本和已会本导出 | [词本列表与导出入口](../src/pages/index/index.vue)、[Word 排版](../src/domain/notebook-document.js)、[本地保存](../src/platform/files.js) |
| 记录与迁移 | [词汇存储](../src/platform/repository.js)、[答题进度后台写入](../src/platform/progress-worker.js)、[备份与恢复](../src/platform/records-backup.js) |
| 教材资源、构建与校验 | [生成脚本](../scripts/)、[资源来源](../SOURCES.md)、[开发命令](../package.json)、[原生构建](../native/BUILD.md)、[打包校验](../scripts/package-release.py) |

Vue 3 和 uni-app 承载通用界面。学习规则放在现有领域模块，文件、音频和系统能力从平台层调用。先修改生成物的源码来源，再通过仓库脚本刷新生成资源。

## 必须保留的行为

- **学习状态。** 保留词条和词形 ID、学习日期、主释义偏好及冻结的题目、选项和位置。教材、导入本和复习本共用同一词条的进度。独立词义、词性及变位时态继续按已有标识维护。
- **复习与出题。** 正常到期与额外加练分别计算，延期保留学习日期锚点。续练保留组内顺序。单轮错误次数与同题立即重答分别处理。干扰项优先形近异义词、含义可明确区分的相邻概念或同课词，排除同词变形、派生词和难以区分的释义。
- **内容。** 修改词形、主释义或例句时，核对中文、音标、录音及既有引用。导入优先精确匹配，有歧义时再要求选择。
- **交互。** 采用简洁的中法双语布局。主要操作清晰，反馈时按钮位置稳定。保持返回路径、续练入口和主题下的字重字号。失败后支持重新尝试。
- **口语。** DELF 依赖本机转写和联网考官。朗读、日常练习和小镇按所检出分支核对入口、模型和配套资源。凭证、原始录音、学习历史、签名私钥及私有教材遵循现有隐私和授权边界。

## 验证与回报

2.8.2.15 已完成 Windows 和安卓打包、安装包内容校验及安卓签名核对。模型权重单独导入。详见 [交接记录](AI_PROJECT_CONTEXT.md)，真机和小智联调尚未验证。

按受影响入口验证。规则改动核对新练习、续练和已有记录。界面改动核对尺寸、输入、布局和返回。口语改动分别验证页面、模型、麦克风、转写、回听和所需的联网服务。最后记录改动、实际通过的验证和仍待验收的环境。区分源码检查、构建、真机与真实服务。
