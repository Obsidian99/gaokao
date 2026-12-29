# 中国高校与专业基础数据库 · 志愿填报辅助分析系统

基于 **Node.js / TypeScript + Drizzle ORM + SQLite (`better-sqlite3`) + Express + React / Vite** 构建的单文件关系型数据库与可视化辅助分析系统。

## 已预装的权威公开基础数据

| 模块 | 规模 | 来源与口径 |
|---|---|---|
| 全国高等学校名单 | **3,240 所**（普通本科 1,412 / 专科 1,540 / 成人 244 / 军校 44） | 教育部《全国高等学校名单》（截至 2026-06-17），含 10 位学校标识码、主管部门、省市、办学层次与性质；另附公开整理军校 44 所 |
| 985 / 211 / 双一流 | **39 / 115 / 147 所** | 教育部“985 工程”“211 工程”名单及教研函〔2022〕1 号第二轮“双一流”建设高校及建设学科官方名单 |
| 本科专业目录（2025） | **12 门类 · 93 专业类 · 845 种专业** | 教育部《普通高等学校本科专业目录（2025 年）》（教高函〔2025〕3 号附件 2），含特设（T）、国控（K）标记与学位注释 |
| 第四轮学科评估 | **5,112 条**（99 个一级学科，463 所高校，已关联 5,019 条到院校表） | 教育部学位与研究生教育发展中心（2017 年 12 月公布 A+ ~ C-） |
| 省市高考改革模式 | **31 个省级行政区** | 标注 3+1+2 / 3+3 / 传统文理及默认录取批次 |

> **演示样本说明**：为避免硬编码未核实的真实分数线，系统将**历年录取分数线、一分一段表、选科要求、毕业去向**的数据口径严格区分为 `official`（官方核验）、`imported`（用户导入）和 `demo`（演示样本）。执行 `npm run db:seed:demo` 会写入少量合成的演示样本以便立即体验冲稳保分层与位次换算；正式使用前可在 Web 端「模板与导入」页点击 **一键清空演示样本**，再批量导入各省教育考试院官方数据。

## 数据库表结构（13 张规范化表）

定义见 [server/db/schema.ts](server/db/schema.ts)：

1. `provinces` — 省市与高考改革模式（3+1+2 / 3+3 / traditional）
2. `universities` — 高校基础信息、985/211/双一流标志与建设学科清单
3. `major_disciplines` — 学科门类与专业类树（12 门类 + 93 专业类）
4. `majors` — 专业目录（845 本科专业，含典型选科参考与简介/课程/就业）
5. `discipline_evaluations` — 一级学科评估（预装第四轮，支持导入第五轮）
6. `university_majors` — 院校开设专业关联表（含双一流学科同名映射 233 条）
7. `subject_requirements` — 新高考选科要求（3+1+2 与 3+3）
8. `admission_scores` — 历年录取分数与位次（分省/年/科类/批次/专业组/专业）
9. `score_rank_tables` — 一分一段表（分数↔位次双向换算）
10. `graduate_outcomes` — 毕业去向与深造数据（保研率、升学率、雇主）
11. `volunteer_plans` — 志愿表草稿
12. `volunteer_items` — 志愿表明细（冲/稳/保/垫梯度与排序）
13. `import_logs` — CSV/Excel 批量导入审计日志

## 快速启动

```bash
cd gaokao-db
npm install

# 仅导入教育部权威基础数据
npm run db:seed

# 或同时写入带 [演示样本] 标记的体验数据
npm run db:seed:demo

# 生成 5 套 Excel (.xlsx) / CSV 导入模板到 data/templates/
npm run templates:gen

# 构建并启动生产服务（API + 前端统一监听 http://localhost:3001）
npm run build
npm start

# 开发模式（后端 3001 + 前端 Vite 5173）
npm run dev
```

## 批量导入真实数据（Web 或命令行）

在 `data/templates/` 已生成 5 张表的标准模板（同时含 `.xlsx` 与 `.csv`，Excel 模板含「字段说明」工作表）：

- `admission_scores` — 历年录取分数线与位次
- `score_rank_tables` — 一分一段表
- `subject_requirements` — 新高考选科要求
- `graduate_outcomes` — 毕业去向与深造数据
- `discipline_evaluations` — 学科评估结果（第四/五轮）

命令行导入示例：

```bash
npm run import -- --table admission_scores --file ./data/2025_jiangsu_scores.xlsx --quality official
npm run import -- --table score_rank_tables --file ./data/2025_jiangsu_rank.csv --quality official
```

## 核心 API 列表

- `GET /api/stats` — 数据库规模、省市分布、高校类型分布
- `GET /api/universities` / `GET /api/universities/:id` — 多维检索与院校详情
- `GET /api/disciplines` / `GET /api/majors` / `GET /api/majors/:id` — 学科树与专业详情
- `GET /api/recommend` — 冲稳保智能筛选（支持分数/位次/选科兼容性判断）
- `GET /api/score-rank/options` / `GET /api/score-rank/convert` — 一分一段双向换算
- `GET /api/compare?ids=1,2,3` — 院校横向对比（最多 5 所）
- `GET/POST/PATCH/DELETE /api/plans` 及 `/items`、`/reorder` — 志愿表管理
- `GET /api/plans/:id/export?format=xlsx|csv` — 导出志愿表
- `GET /api/data/templates/:table?format=xlsx|csv` — 下载导入模板
- `POST /api/data/import` — Multipart 上传批量导入
- `DELETE /api/data/demo` — 一键清除所有演示样本
