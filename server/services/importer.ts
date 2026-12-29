import { parse } from 'csv-parse/sync';
import ExcelJS from 'exceljs';
import { db, sqlite } from '../db/index.js';
import {
  provinces,
  universities,
  majors,
  admissionScores,
  scoreRankTables,
  subjectRequirements,
  graduateOutcomes,
  disciplineEvaluations,
  importLogs,
} from '../db/schema.js';

export type ImportTargetTable =
  | 'admission_scores'
  | 'score_rank_tables'
  | 'subject_requirements'
  | 'graduate_outcomes'
  | 'discipline_evaluations';

export type DataQuality = 'official' | 'imported' | 'demo';

export interface ImportResult {
  targetTable: ImportTargetTable;
  fileName: string;
  dataQuality: DataQuality;
  totalRows: number;
  insertedRows: number;
  updatedRows: number;
  skippedRows: number;
  errors: string[];
}

export interface TemplateColumn {
  key: string;
  header: string;
  required: boolean;
  example: string;
  description: string;
}

export const TEMPLATE_SCHEMAS: Record<ImportTargetTable, { label: string; description: string; columns: TemplateColumn[] }> = {
  admission_scores: {
    label: '历年录取分数线与位次',
    description: '支持院校投档线、专业组投档线及分专业录取数据。省份支持全称或简称（如“江苏”/“江苏省”），院校按名称或教育部标识码匹配。',
    columns: [
      { key: 'year', header: '年份', required: true, example: '2025', description: '录取年份，如 2025' },
      { key: 'province', header: '生源省份', required: true, example: '江苏省', description: '省全称/简称/2位码' },
      { key: 'university_name', header: '院校名称', required: true, example: '南京大学', description: '教育部规范全称' },
      { key: 'moe_code', header: '院校标识码', required: false, example: '4132010284', description: '可选，10位标识码优先匹配' },
      { key: 'batch', header: '批次', required: true, example: '本科批', description: '本科批/本科一批/提前批/专科批' },
      { key: 'track', header: '科类', required: true, example: '物理类', description: '物理类/历史类/综合/理科/文科' },
      { key: 'major_group_code', header: '专业组代码', required: false, example: '01', description: '新高考院校专业组模式可填' },
      { key: 'major_code', header: '专业代码', required: false, example: '080901', description: '可选，匹配官方专业目录' },
      { key: 'major_name', header: '专业名称', required: false, example: '计算机科学与技术', description: '留空表示院校/专业组线' },
      { key: 'subject_req', header: '选科要求', required: false, example: '物理+化学', description: '如 物理+化学 / 不限' },
      { key: 'min_score', header: '最低分', required: true, example: '664', description: '整数分数' },
      { key: 'min_rank', header: '最低位次', required: false, example: '1650', description: '强烈建议填写，冲稳保核心依据' },
      { key: 'avg_score', header: '平均分', required: false, example: '667.5', description: '可选' },
      { key: 'max_score', header: '最高分', required: false, example: '672', description: '可选' },
      { key: 'control_line', header: '省控线', required: false, example: '462', description: '当年同批次同科类省控线' },
      { key: 'plan_count', header: '计划人数', required: false, example: '22', description: '可选' },
      { key: 'actual_count', header: '实录人数', required: false, example: '22', description: '可选' },
      { key: 'tuition_cny', header: '学费', required: false, example: '6500', description: '元/年，可选' },
      { key: 'study_years', header: '学制', required: false, example: '4', description: '年，可选' },
      { key: 'notes', header: '备注', required: false, example: '', description: '校区、中外合作、实验班等' },
      { key: 'data_source', header: '数据来源', required: false, example: '省教育考试院官网', description: '溯源备注' },
    ],
  },
  score_rank_tables: {
    label: '一分一段表（分数↔位次）',
    description: '导入各省教育考试院公布的历年一分一段表，用于分数与位次的精准双向换算。按“年份+省份+科类+分数”自动去重更新。',
    columns: [
      { key: 'year', header: '年份', required: true, example: '2025', description: '高考年份' },
      { key: 'province', header: '省份', required: true, example: '江苏省', description: '省全称/简称/2位码' },
      { key: 'track', header: '科类', required: true, example: '物理类', description: '物理类/历史类/综合/理科/文科' },
      { key: 'score', header: '分数', required: true, example: '650', description: '整数分数' },
      { key: 'count_at_score', header: '本段人数', required: true, example: '125', description: '该分数段考生数' },
      { key: 'cumulative_rank', header: '累计人数', required: true, example: '4520', description: '累计人数（含本段，即位次）' },
      { key: 'data_source', header: '数据来源', required: false, example: '省教育考试院', description: '溯源备注' },
    ],
  },
  subject_requirements: {
    label: '新高考选科要求',
    description: '适配 3+1+2 及 3+3 模式，支持首选科目及再选科目（均须选考 / 选考其中1门 / 不提要求）。',
    columns: [
      { key: 'year', header: '年份', required: true, example: '2026', description: '招生年份' },
      { key: 'province', header: '招生省份', required: true, example: '江苏省', description: '省全称/简称/2位码' },
      { key: 'exam_mode', header: '高考模式', required: false, example: '3+1+2', description: '留空则按省份默认模式' },
      { key: 'university_name', header: '院校名称', required: true, example: '清华大学', description: '教育部规范全称' },
      { key: 'major_code', header: '专业代码', required: false, example: '080901', description: '可选' },
      { key: 'major_name', header: '专业名称', required: true, example: '计算机科学与技术', description: '必填' },
      { key: 'major_group_code', header: '专业组代码', required: false, example: '01', description: '可选' },
      { key: 'first_subject', header: '首选科目', required: true, example: '物理', description: '物理/历史/物理或历史/不限' },
      { key: 'elective_subjects', header: '再选科目', required: false, example: '化学', description: '多门用逗号分隔，如 化学,生物' },
      { key: 'elective_rule', header: '再选规则', required: false, example: 'all', description: 'all(均须)/any(任选1门)/none(不限)' },
      { key: 'requirement_text', header: '要求原文', required: true, example: '物理+化学', description: '官方表述文本' },
      { key: 'data_source', header: '数据来源', required: false, example: '省考试院选科目录', description: '溯源备注' },
    ],
  },
  graduate_outcomes: {
    label: '毕业去向与深造数据',
    description: '记录各校各年份的保研率、国内升学率、出国深造率、去向落实率及重点就业行业/单位。',
    columns: [
      { key: 'university_name', header: '院校名称', required: true, example: '北京航空航天大学', description: '教育部规范全称' },
      { key: 'major_code', header: '专业代码', required: false, example: '', description: '留空表示全校口径' },
      { key: 'year', header: '届别年份', required: true, example: '2025', description: '毕业年份' },
      { key: 'baoyan_rate', header: '保研率', required: false, example: '37.2', description: '百分比数值（不含%）' },
      { key: 'domestic_grad_rate', header: '国内升学率', required: false, example: '55.4', description: '百分比数值' },
      { key: 'abroad_rate', header: '出国深造率', required: false, example: '9.1', description: '百分比数值' },
      { key: 'employment_rate', header: '去向落实率', required: false, example: '97.6', description: '百分比数值' },
      { key: 'top_industries', header: '主要行业', required: false, example: '航空航天,IT与AI,国防科研', description: '逗号分隔' },
      { key: 'top_employers', header: '典型雇主', required: false, example: '航空工业,华为,航天科技', description: '逗号分隔' },
      { key: 'avg_starting_salary', header: '平均起薪', required: false, example: '', description: '月薪（元），可选' },
      { key: 'source_url', header: '来源链接', required: false, example: '', description: '就业质量报告URL' },
      { key: 'data_source', header: '数据来源', required: false, example: '高校就业质量报告', description: '溯源备注' },
    ],
  },
  discipline_evaluations: {
    label: '学科评估结果（第四/五轮）',
    description: '支持补充导入高校一级学科评估等级（A+ ~ C-），按“院校+学科代码+轮次”去重更新。',
    columns: [
      { key: 'university_name', header: '院校名称', required: true, example: '清华大学', description: '教育部规范全称' },
      { key: 'discipline_code', header: '一级学科代码', required: true, example: '0812', description: '4位代码' },
      { key: 'discipline_name', header: '一级学科名称', required: true, example: '计算机科学与技术', description: '必填' },
      { key: 'round', header: '评估轮次', required: true, example: '5', description: '4 或 5' },
      { key: 'grade', header: '评估等级', required: true, example: 'A+', description: 'A+/A/A-/B+/B/B-/C+/C/C-' },
      { key: 'data_source', header: '数据来源', required: false, example: '高校官方公布', description: '溯源备注' },
    ],
  },
};

const GRADE_RANK: Record<string, number> = {
  'A+': 1, A: 2, 'A-': 3, 'B+': 4, B: 5, 'B-': 6, 'C+': 7, C: 8, 'C-': 9,
};

function normName(s: string): string {
  return String(s ?? '').trim().replace(/\(/g, '（').replace(/\)/g, '）');
}

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const cleaned = String(v).trim().replace(/,/g, '').replace(/%$/, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function toInt(v: unknown): number | null {
  const n = toNum(v);
  return n === null ? null : Math.round(n);
}

function splitList(v: unknown): string[] {
  if (!v) return [];
  return String(v)
    .split(/[,，、;；|]/)
    .map((x) => x.trim())
    .filter(Boolean);
}

async function parseFileToRows(buffer: Buffer, fileName: string): Promise<Array<Record<string, string>>> {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    const text = buffer.toString('utf-8').replace(/^\uFEFF/, '');
    return parse(text, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    }) as Array<Record<string, string>>;
  }
  if (lower.endsWith('.xlsx')) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    const sheet = wb.worksheets[0];
    if (!sheet) return [];
    const headers: string[] = [];
    const out: Array<Record<string, string>> = [];
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) {
        row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
          headers[colNumber] = String(cell.text ?? '').trim();
        });
        return;
      }
      const obj: Record<string, string> = {};
      let hasAny = false;
      row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const key = headers[colNumber];
        if (!key) return;
        const val = String(cell.text ?? '').trim();
        if (val !== '') hasAny = true;
        obj[key] = val;
      });
      if (hasAny) out.push(obj);
    });
    return out;
  }
  throw new Error('仅支持 .csv 或 .xlsx 格式文件');
}

function getField(row: Record<string, string>, col: TemplateColumn): string {
  return String(row[col.header] ?? row[col.key] ?? '').trim();
}

function mapRowBySchema(row: Record<string, string>, table: ImportTargetTable): Record<string, string> {
  const mapped: Record<string, string> = {};
  for (const col of TEMPLATE_SCHEMAS[table].columns) {
    mapped[col.key] = getField(row, col);
  }
  return mapped;
}

export async function importBuffer(params: {
  buffer: Buffer;
  fileName: string;
  targetTable: ImportTargetTable;
  dataQuality?: DataQuality;
}): Promise<ImportResult> {
  const { buffer, fileName, targetTable, dataQuality = 'imported' } = params;
  const rawRows = await parseFileToRows(buffer, fileName);

  // Build lookups once
  const provList = db.select().from(provinces).all();
  const provByAny = new Map<string, { code: string; examMode: string }>();
  for (const p of provList) {
    provByAny.set(p.code, { code: p.code, examMode: p.examMode });
    provByAny.set(p.name, { code: p.code, examMode: p.examMode });
    provByAny.set(p.shortName, { code: p.code, examMode: p.examMode });
  }

  const uniList = db.select({ id: universities.id, name: universities.name, moeCode: universities.moeCode }).from(universities).all();
  const uniByName = new Map<string, number>();
  const uniByCode = new Map<string, number>();
  for (const u of uniList) {
    uniByName.set(u.name, u.id);
    uniByName.set(normName(u.name), u.id);
    if (u.moeCode) uniByCode.set(u.moeCode, u.id);
  }

  const majList = db.select({ id: majors.id, code: majors.code, name: majors.name }).from(majors).all();
  const majByCode = new Map(majList.map((m) => [m.code, m.id]));
  const majByName = new Map(majList.map((m) => [m.name, m.id]));

  let insertedRows = 0;
  let updatedRows = 0;
  let skippedRows = 0;
  const errors: string[] = [];

  sqlite.transaction(() => {
    rawRows.forEach((rawRow, idx) => {
      const lineNo = idx + 2;
      const r = mapRowBySchema(rawRow, targetTable);
      // Skip template hint row if user kept it
      if (r.year?.startsWith('必填') || r.province?.startsWith('说明')) {
        skippedRows++;
        return;
      }

      if (targetTable === 'score_rank_tables') {
        const year = toInt(r.year);
        const prov = provByAny.get(r.province);
        const score = toInt(r.score);
        const count = toInt(r.count_at_score);
        const cum = toInt(r.cumulative_rank);
        if (!year || !prov || !r.track || score === null || count === null || cum === null) {
          skippedRows++;
          if (errors.length < 50) errors.push(`第 ${lineNo} 行字段缺失或格式无效（需要年份/省份/科类/分数/本段人数/累计人数）`);
          return;
        }
        const existing = sqlite
          .prepare('SELECT id FROM score_rank_tables WHERE year=? AND province_code=? AND track=? AND score=?')
          .get(year, prov.code, r.track, score);
        db.insert(scoreRankTables)
          .values({
            year,
            provinceCode: prov.code,
            track: r.track,
            score,
            countAtScore: count,
            cumulativeRank: cum,
            dataSource: r.data_source || fileName,
            dataQuality,
          })
          .onConflictDoUpdate({
            target: [scoreRankTables.year, scoreRankTables.provinceCode, scoreRankTables.track, scoreRankTables.score],
            set: {
              countAtScore: count,
              cumulativeRank: cum,
              dataSource: r.data_source || fileName,
              dataQuality,
            },
          })
          .run();
        if (existing) updatedRows++;
        else insertedRows++;
        return;
      }

      if (targetTable === 'admission_scores') {
        const year = toInt(r.year);
        const prov = provByAny.get(r.province);
        const uniId = (r.moe_code ? uniByCode.get(r.moe_code) : undefined) ?? uniByName.get(normName(r.university_name));
        const minScore = toInt(r.min_score);
        if (!year || !prov || !uniId || !r.batch || !r.track || minScore === null) {
          skippedRows++;
          if (errors.length < 50) {
            errors.push(
              `第 ${lineNo} 行无法导入：${!prov ? `省份"${r.province}"未识别` : !uniId ? `院校"${r.university_name}"未匹配` : '必填字段缺失'}`
            );
          }
          return;
        }
        const majId = (r.major_code ? majByCode.get(r.major_code) : undefined) ?? (r.major_name ? majByName.get(r.major_name) : undefined) ?? null;
        db.insert(admissionScores)
          .values({
            year,
            provinceCode: prov.code,
            universityId: uniId,
            majorId: majId,
            majorGroupCode: r.major_group_code || null,
            majorNameRaw: r.major_name || null,
            batch: r.batch,
            track: r.track,
            subjectReqText: r.subject_req || null,
            minScore,
            minRank: toInt(r.min_rank),
            avgScore: toNum(r.avg_score),
            maxScore: toInt(r.max_score),
            controlLine: toInt(r.control_line),
            planCount: toInt(r.plan_count),
            actualCount: toInt(r.actual_count),
            tuitionCny: toInt(r.tuition_cny),
            studyYears: toInt(r.study_years),
            notes: r.notes || null,
            dataSource: r.data_source || fileName,
            dataQuality,
          })
          .run();
        insertedRows++;
        return;
      }

      if (targetTable === 'subject_requirements') {
        const year = toInt(r.year);
        const prov = provByAny.get(r.province);
        const uniId = uniByName.get(normName(r.university_name));
        if (!year || !prov || !uniId || !r.major_name || !r.first_subject || !r.requirement_text) {
          skippedRows++;
          if (errors.length < 50) errors.push(`第 ${lineNo} 行必填字段缺失或院校/省份未匹配`);
          return;
        }
        const majId = (r.major_code ? majByCode.get(r.major_code) : undefined) ?? majByName.get(r.major_name) ?? null;
        const electives = splitList(r.elective_subjects);
        const rule = r.elective_rule || (electives.length === 0 ? 'none' : 'all');
        db.insert(subjectRequirements)
          .values({
            year,
            provinceCode: prov.code,
            examMode: r.exam_mode || prov.examMode,
            universityId: uniId,
            majorId: majId,
            majorNameRaw: r.major_name,
            majorGroupCode: r.major_group_code || null,
            firstSubject: r.first_subject,
            electiveSubjectsJson: JSON.stringify(electives),
            electiveRule: rule,
            requirementText: r.requirement_text,
            dataSource: r.data_source || fileName,
            dataQuality,
          })
          .run();
        insertedRows++;
        return;
      }

      if (targetTable === 'graduate_outcomes') {
        const uniId = uniByName.get(normName(r.university_name));
        const year = toInt(r.year);
        if (!uniId || !year) {
          skippedRows++;
          if (errors.length < 50) errors.push(`第 ${lineNo} 行院校"${r.university_name}"未匹配或年份缺失`);
          return;
        }
        const majId = r.major_code ? majByCode.get(r.major_code) ?? null : null;
        db.insert(graduateOutcomes)
          .values({
            universityId: uniId,
            majorId: majId,
            year,
            baoyanRate: toNum(r.baoyan_rate),
            domesticGradRate: toNum(r.domestic_grad_rate),
            abroadRate: toNum(r.abroad_rate),
            employmentRate: toNum(r.employment_rate),
            topIndustriesJson: JSON.stringify(splitList(r.top_industries)),
            topEmployersJson: JSON.stringify(splitList(r.top_employers)),
            avgStartingSalary: toInt(r.avg_starting_salary),
            sourceUrl: r.source_url || null,
            dataSource: r.data_source || fileName,
            dataQuality,
          })
          .run();
        insertedRows++;
        return;
      }

      if (targetTable === 'discipline_evaluations') {
        const round = toInt(r.round);
        const grade = r.grade.toUpperCase();
        if (!r.university_name || !r.discipline_code || !r.discipline_name || !round || !GRADE_RANK[grade]) {
          skippedRows++;
          if (errors.length < 50) errors.push(`第 ${lineNo} 行字段缺失或评估等级无效`);
          return;
        }
        const uniId = uniByName.get(normName(r.university_name)) ?? null;
        const existing = sqlite
          .prepare('SELECT id FROM discipline_evaluations WHERE university_name_raw=? AND discipline_code=? AND round=?')
          .get(r.university_name, r.discipline_code, round);
        db.insert(disciplineEvaluations)
          .values({
            universityId: uniId,
            universityNameRaw: r.university_name,
            disciplineCode: r.discipline_code,
            disciplineName: r.discipline_name,
            round,
            grade,
            gradeRank: GRADE_RANK[grade],
            dataSource: r.data_source || fileName,
            dataQuality,
          })
          .onConflictDoUpdate({
            target: [
              disciplineEvaluations.universityNameRaw,
              disciplineEvaluations.disciplineCode,
              disciplineEvaluations.round,
            ],
            set: {
              universityId: uniId,
              disciplineName: r.discipline_name,
              grade,
              gradeRank: GRADE_RANK[grade],
              dataSource: r.data_source || fileName,
              dataQuality,
            },
          })
          .run();
        if (existing) updatedRows++;
        else insertedRows++;
      }
    });
  })();

  db.insert(importLogs)
    .values({
      targetTable,
      fileName,
      dataQuality,
      totalRows: rawRows.length,
      insertedRows,
      updatedRows,
      skippedRows,
      errorsJson: JSON.stringify(errors),
      importedAt: new Date().toISOString(),
    })
    .run();

  return {
    targetTable,
    fileName,
    dataQuality,
    totalRows: rawRows.length,
    insertedRows,
    updatedRows,
    skippedRows,
    errors,
  };
}
