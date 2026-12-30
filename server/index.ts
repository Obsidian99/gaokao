import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { db, sqlite, PROJECT_ROOT } from './db/index.js';
import { ensureSchema } from './db/init.js';
import {
  provinces,
  universities,
  majorDisciplines,
  majors,
  volunteerPlans,
  volunteerItems,
  importLogs,
} from './db/schema.js';
import { eq, asc, desc } from 'drizzle-orm';
import {
  importBuffer,
  TEMPLATE_SCHEMAS,
  type DataQuality,
  type ImportTargetTable,
} from './services/importer.js';
import { generateTemplateCsv, generateTemplateExcel } from './scripts/generateTemplates.js';
import { runRecommendations } from './services/recommender.js';
import { exportPlanCsv, exportPlanExcel } from './services/exporter.js';
import { runSeed } from './scripts/seed.js';

ensureSchema();

const uniCountRow = sqlite.prepare('SELECT COUNT(*) AS cnt FROM universities').get() as { cnt: number };
if (uniCountRow.cnt === 0) {
  console.log('[gaokao-db] Empty database detected — running initial seed with demo samples...');
  runSeed(true);
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ---------- Health & Overview ----------
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get('/api/stats', (_req, res) => {
  const counts = sqlite
    .prepare(`
      SELECT
        (SELECT COUNT(*) FROM universities) AS universities,
        (SELECT COUNT(*) FROM universities WHERE school_type = '普通高校' AND edu_level = '本科') AS undergradUniversities,
        (SELECT COUNT(*) FROM universities WHERE school_type = '普通高校' AND edu_level = '专科') AS vocationalUniversities,
        (SELECT COUNT(*) FROM universities WHERE school_type = '成人高校') AS adultUniversities,
        (SELECT COUNT(*) FROM universities WHERE school_type = '军队院校') AS militaryUniversities,
        (SELECT COUNT(*) FROM universities WHERE is_985 = 1) AS count985,
        (SELECT COUNT(*) FROM universities WHERE is_211 = 1) AS count211,
        (SELECT COUNT(*) FROM universities WHERE is_double_first_class = 1) AS countDoubleFirstClass,
        (SELECT COUNT(*) FROM major_disciplines WHERE level = '门类') AS disciplines,
        (SELECT COUNT(*) FROM major_disciplines WHERE level = '专业类') AS majorCategories,
        (SELECT COUNT(*) FROM majors) AS majors,
        (SELECT COUNT(*) FROM discipline_evaluations) AS disciplineEvals,
        (SELECT COUNT(*) FROM admission_scores) AS admissionScores,
        (SELECT COUNT(*) FROM admission_scores WHERE data_quality = 'demo') AS demoAdmissionScores,
        (SELECT COUNT(*) FROM score_rank_tables) AS scoreRankRows,
        (SELECT COUNT(*) FROM score_rank_tables WHERE data_quality = 'demo') AS demoScoreRankRows,
        (SELECT COUNT(*) FROM subject_requirements) AS subjectReqs,
        (SELECT COUNT(*) FROM graduate_outcomes) AS graduateOutcomes,
        (SELECT COUNT(*) FROM graduate_outcomes WHERE data_quality = 'demo') AS demoGraduateOutcomes,
        (SELECT COUNT(*) FROM volunteer_plans) AS volunteerPlans
    `)
    .get();

  const provinceDistribution = sqlite
    .prepare(`
      SELECT p.code, p.name, p.short_name AS shortName, p.region, p.exam_mode AS examMode,
             COUNT(u.id) AS total,
             SUM(CASE WHEN u.is_985 = 1 THEN 1 ELSE 0 END) AS c985,
             SUM(CASE WHEN u.is_211 = 1 THEN 1 ELSE 0 END) AS c211,
             SUM(CASE WHEN u.is_double_first_class = 1 THEN 1 ELSE 0 END) AS dfc
      FROM provinces p
      LEFT JOIN universities u ON u.province_code = p.code
      GROUP BY p.code
      ORDER BY total DESC
    `)
    .all();

  const categoryDistribution = sqlite
    .prepare(`
      SELECT category, COUNT(*) AS count
      FROM universities
      WHERE school_type = '普通高校'
      GROUP BY category
      ORDER BY count DESC
    `)
    .all();

  res.json({ counts, provinceDistribution, categoryDistribution });
});

app.get('/api/provinces', (_req, res) => {
  const rows = sqlite
    .prepare(`
      SELECT p.*,
             (SELECT COUNT(*) FROM universities u WHERE u.province_code = p.code) AS universityCount,
             (SELECT COUNT(*) FROM admission_scores a WHERE a.province_code = p.code) AS admissionCount,
             (SELECT COUNT(*) FROM score_rank_tables s WHERE s.province_code = p.code) AS scoreRankCount
      FROM provinces p
      ORDER BY p.code ASC
    `)
    .all() as Array<Record<string, unknown>>;

  res.json(
    rows.map((r) => ({
      code: r.code,
      name: r.name,
      shortName: r.short_name,
      region: r.region,
      examMode: r.exam_mode,
      reformYear: r.reform_year,
      defaultBatches: safeJson<string[]>(r.default_batches_json as string, []),
      universityCount: Number(r.universityCount),
      admissionCount: Number(r.admissionCount),
      scoreRankCount: Number(r.scoreRankCount),
    }))
  );
});

// ---------- Universities ----------
app.get('/api/universities', (req, res) => {
  const q = String(req.query.q ?? '').trim();
  const province = String(req.query.province ?? '').trim();
  const eduLevel = String(req.query.eduLevel ?? '').trim();
  const ownership = String(req.query.ownership ?? '').trim();
  const schoolType = String(req.query.schoolType ?? '').trim();
  const category = String(req.query.category ?? '').trim();
  const is985 = req.query.is985 === 'true';
  const is211 = req.query.is211 === 'true';
  const isDfc = req.query.isDoubleFirstClass === 'true';
  const disciplineKeyword = String(req.query.discipline ?? '').trim();
  const sort = String(req.query.sort ?? 'tier');
  const page = Math.max(1, Number(req.query.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize ?? 24)));

  const conds: string[] = ['1=1'];
  const params: unknown[] = [];

  if (q) {
    const like = `%${q}%`;
    conds.push('(u.name LIKE ? OR u.moe_code LIKE ? OR u.city LIKE ? OR u.authority LIKE ?)');
    params.push(like, like, like, like);
  }
  if (province) {
    conds.push('(u.province_code = ? OR p.name = ? OR p.short_name = ?)');
    params.push(province, province, province);
  }
  if (eduLevel) {
    conds.push('u.edu_level = ?');
    params.push(eduLevel);
  }
  if (ownership) {
    conds.push('u.ownership = ?');
    params.push(ownership);
  }
  if (schoolType) {
    conds.push('u.school_type = ?');
    params.push(schoolType);
  }
  if (category) {
    conds.push('u.category = ?');
    params.push(category);
  }
  if (is985) conds.push('u.is_985 = 1');
  if (is211) conds.push('u.is_211 = 1');
  if (isDfc) conds.push('u.is_double_first_class = 1');
  if (disciplineKeyword) {
    conds.push(
      `EXISTS (
        SELECT 1 FROM discipline_evaluations de
        WHERE de.university_id = u.id AND de.discipline_name LIKE ? AND de.grade_rank <= 6
      )`
    );
    params.push(`%${disciplineKeyword}%`);
  }

  const orderBy =
    sort === 'name'
      ? 'u.name ASC'
      : sort === 'code'
        ? "COALESCE(u.moe_code, '9999999999') ASC"
        : "u.is_985 DESC, u.is_211 DESC, u.is_double_first_class DESC, (u.edu_level = '本科') DESC, (u.school_type = '普通高校') DESC, a_plus_count DESC, u.moe_code ASC";

  const whereSql = conds.join(' AND ');
  const totalRow = sqlite
    .prepare(`SELECT COUNT(*) AS cnt FROM universities u JOIN provinces p ON p.code = u.province_code WHERE ${whereSql}`)
    .get(...params) as { cnt: number };

  const rows = sqlite
    .prepare(`
      SELECT
        u.*,
        p.name AS province_name,
        p.short_name AS province_short,
        (SELECT COUNT(*) FROM discipline_evaluations de WHERE de.university_id = u.id AND de.grade = 'A+') AS a_plus_count,
        (SELECT COUNT(*) FROM discipline_evaluations de WHERE de.university_id = u.id AND de.grade_rank <= 3) AS a_tier_count,
        (SELECT COUNT(*) FROM discipline_evaluations de WHERE de.university_id = u.id) AS eval_count,
        (SELECT g.baoyan_rate FROM graduate_outcomes g WHERE g.university_id = u.id ORDER BY g.year DESC LIMIT 1) AS baoyan_rate,
        (SELECT g.data_quality FROM graduate_outcomes g WHERE g.university_id = u.id ORDER BY g.year DESC LIMIT 1) AS baoyan_quality
      FROM universities u
      JOIN provinces p ON p.code = u.province_code
      WHERE ${whereSql}
      ORDER BY ${orderBy}
      LIMIT ? OFFSET ?
    `)
    .all(...params, pageSize, (page - 1) * pageSize) as Array<Record<string, unknown>>;

  res.json({
    total: totalRow.cnt,
    page,
    pageSize,
    items: rows.map((r) => ({
      id: r.id,
      moeCode: r.moe_code,
      name: r.name,
      provinceCode: r.province_code,
      provinceName: r.province_name,
      provinceShort: r.province_short,
      city: r.city,
      authority: r.authority,
      eduLevel: r.edu_level,
      ownership: r.ownership,
      schoolType: r.school_type,
      category: r.category,
      is985: Boolean(r.is_985),
      is211: Boolean(r.is_211),
      isDoubleFirstClass: Boolean(r.is_double_first_class),
      doubleFirstClassSubjects: safeJson<string[]>(r.double_first_class_subjects_json as string, []),
      aPlusCount: Number(r.a_plus_count),
      aTierCount: Number(r.a_tier_count),
      evalCount: Number(r.eval_count),
      baoyanRate: r.baoyan_rate !== null ? Number(r.baoyan_rate) : null,
      baoyanQuality: (r.baoyan_quality as string) ?? null,
      remark: r.remark,
      dataSource: r.data_source,
      dataQuality: r.data_quality,
    })),
  });
});

app.get('/api/universities/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: '无效的院校 ID' });

  const u = sqlite
    .prepare(`
      SELECT u.*, p.name AS province_name, p.short_name AS province_short, p.region, p.exam_mode
      FROM universities u
      JOIN provinces p ON p.code = u.province_code
      WHERE u.id = ?
    `)
    .get(id) as Record<string, unknown> | undefined;

  if (!u) return res.status(404).json({ error: '院校不存在' });

  const evaluations = sqlite
    .prepare(`
      SELECT id, discipline_code AS disciplineCode, discipline_name AS disciplineName,
             round, grade, grade_rank AS gradeRank, data_source AS dataSource, data_quality AS dataQuality
      FROM discipline_evaluations
      WHERE university_id = ?
      ORDER BY round DESC, grade_rank ASC, discipline_code ASC
    `)
    .all(id);

  const scores = sqlite
    .prepare(`
      SELECT a.*, p.short_name AS province_short, m.code AS major_code
      FROM admission_scores a
      JOIN provinces p ON p.code = a.province_code
      LEFT JOIN majors m ON m.id = a.major_id
      WHERE a.university_id = ?
      ORDER BY a.year DESC, a.province_code ASC, a.min_score DESC
      LIMIT 120
    `)
    .all(id) as Array<Record<string, unknown>>;

  const reqs = sqlite
    .prepare(`
      SELECT sr.*, p.short_name AS province_short
      FROM subject_requirements sr
      JOIN provinces p ON p.code = sr.province_code
      WHERE sr.university_id = ?
      ORDER BY sr.year DESC, sr.major_name_raw ASC
      LIMIT 100
    `)
    .all(id) as Array<Record<string, unknown>>;

  const outcomes = sqlite
    .prepare(`
      SELECT * FROM graduate_outcomes WHERE university_id = ? ORDER BY year DESC
    `)
    .all(id) as Array<Record<string, unknown>>;

  res.json({
    university: {
      id: u.id,
      moeCode: u.moe_code,
      name: u.name,
      provinceCode: u.province_code,
      provinceName: u.province_name,
      provinceShort: u.province_short,
      region: u.region,
      city: u.city,
      authority: u.authority,
      eduLevel: u.edu_level,
      ownership: u.ownership,
      schoolType: u.school_type,
      category: u.category,
      is985: Boolean(u.is_985),
      is211: Boolean(u.is_211),
      isDoubleFirstClass: Boolean(u.is_double_first_class),
      doubleFirstClassSubjects: safeJson<string[]>(u.double_first_class_subjects_json as string, []),
      remark: u.remark,
      dataSource: u.data_source,
      dataQuality: u.data_quality,
    },
    evaluations,
    admissionScores: scores.map((s) => ({
      id: s.id,
      year: s.year,
      provinceCode: s.province_code,
      provinceShort: s.province_short,
      batch: s.batch,
      track: s.track,
      majorGroupCode: s.major_group_code,
      majorCode: s.major_code,
      majorName: s.major_name_raw,
      subjectReqText: s.subject_req_text,
      minScore: s.min_score,
      minRank: s.min_rank,
      avgScore: s.avg_score,
      maxScore: s.max_score,
      controlLine: s.control_line,
      planCount: s.plan_count,
      tuitionCny: s.tuition_cny,
      dataQuality: s.data_quality,
      dataSource: s.data_source,
    })),
    subjectRequirements: reqs.map((r) => ({
      id: r.id,
      year: r.year,
      provinceShort: r.province_short,
      examMode: r.exam_mode,
      majorName: r.major_name_raw,
      majorGroupCode: r.major_group_code,
      firstSubject: r.first_subject,
      electiveSubjects: safeJson<string[]>(r.elective_subjects_json as string, []),
      electiveRule: r.elective_rule,
      requirementText: r.requirement_text,
      dataQuality: r.data_quality,
    })),
    graduateOutcomes: outcomes.map((g) => ({
      id: g.id,
      year: g.year,
      baoyanRate: g.baoyan_rate,
      domesticGradRate: g.domestic_grad_rate,
      abroadRate: g.abroad_rate,
      employmentRate: g.employment_rate,
      topIndustries: safeJson<string[]>(g.top_industries_json as string, []),
      topEmployers: safeJson<string[]>(g.top_employers_json as string, []),
      avgStartingSalary: g.avg_starting_salary,
      sourceUrl: g.source_url,
      dataSource: g.data_source,
      dataQuality: g.data_quality,
    })),
  });
});

// ---------- Disciplines & Majors ----------
app.get('/api/disciplines', (_req, res) => {
  const all = sqlite
    .prepare(`
      SELECT md.*,
             CASE WHEN md.level = '门类'
               THEN (SELECT COUNT(*) FROM majors m WHERE m.discipline_code = md.code)
               ELSE (SELECT COUNT(*) FROM majors m WHERE m.category_code = md.code)
             END AS majorCount
      FROM major_disciplines md
      ORDER BY md.code ASC
    `)
    .all() as Array<{ code: string; name: string; level: string; parent_code: string | null; majorCount: number }>;

  const roots = all
    .filter((d) => d.level === '门类')
    .map((d) => ({
      code: d.code,
      name: d.name,
      majorCount: Number(d.majorCount),
      categories: all
        .filter((c) => c.level === '专业类' && c.parent_code === d.code)
        .map((c) => ({ code: c.code, name: c.name, majorCount: Number(c.majorCount) })),
    }));
  res.json(roots);
});

app.get('/api/majors', (req, res) => {
  const q = String(req.query.q ?? '').trim();
  const disciplineCode = String(req.query.disciplineCode ?? '').trim();
  const categoryCode = String(req.query.categoryCode ?? '').trim();
  const isSpecial = req.query.isSpecial === 'true';
  const isNationalControl = req.query.isNationalControl === 'true';
  const page = Math.max(1, Number(req.query.page ?? 1));
  const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize ?? 30)));

  const conds: string[] = ['1=1'];
  const params: unknown[] = [];

  if (q) {
    const like = `%${q}%`;
    conds.push('(m.name LIKE ? OR m.code LIKE ? OR m.overview LIKE ?)');
    params.push(like, like, like);
  }
  if (disciplineCode) {
    conds.push('m.discipline_code = ?');
    params.push(disciplineCode);
  }
  if (categoryCode) {
    conds.push('m.category_code = ?');
    params.push(categoryCode);
  }
  if (isSpecial) conds.push('m.is_special = 1');
  if (isNationalControl) conds.push('m.is_national_control = 1');

  const whereSql = conds.join(' AND ');
  const totalRow = sqlite.prepare(`SELECT COUNT(*) AS cnt FROM majors m WHERE ${whereSql}`).get(...params) as { cnt: number };

  const rows = sqlite
    .prepare(`
      SELECT m.*,
             d.name AS discipline_name,
             c.name AS category_name,
             (SELECT COUNT(*) FROM university_majors um WHERE um.major_id = m.id AND um.is_double_first_class_subject = 1) AS dfc_uni_count
      FROM majors m
      JOIN major_disciplines d ON d.code = m.discipline_code
      JOIN major_disciplines c ON c.code = m.category_code
      WHERE ${whereSql}
      ORDER BY (m.overview IS NOT NULL) DESC, m.code ASC
      LIMIT ? OFFSET ?
    `)
    .all(...params, pageSize, (page - 1) * pageSize) as Array<Record<string, unknown>>;

  res.json({
    total: totalRow.cnt,
    page,
    pageSize,
    items: rows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      eduLevel: r.edu_level,
      disciplineCode: r.discipline_code,
      disciplineName: r.discipline_name,
      categoryCode: r.category_code,
      categoryName: r.category_name,
      degree: r.degree,
      durationYears: r.duration_years,
      isSpecial: Boolean(r.is_special),
      isNationalControl: Boolean(r.is_national_control),
      note: r.note,
      overview: r.overview,
      recommendedSubjects: r.recommended_subjects,
      dfcUniCount: Number(r.dfc_uni_count),
      hasProfile: Boolean(r.overview),
    })),
  });
});

app.get('/api/majors/:id', (req, res) => {
  const id = Number(req.params.id);
  const m = sqlite
    .prepare(`
      SELECT m.*, d.name AS discipline_name, c.name AS category_name
      FROM majors m
      JOIN major_disciplines d ON d.code = m.discipline_code
      JOIN major_disciplines c ON c.code = m.category_code
      WHERE m.id = ?
    `)
    .get(id) as Record<string, unknown> | undefined;

  if (!m) return res.status(404).json({ error: '专业不存在' });

  // Match Round 4 discipline evaluations by exact name or parent category name
  const catName = String(m.category_name ?? '').replace(/类$/, '');
  const evalRankings = sqlite
    .prepare(`
      SELECT de.university_id AS universityId,
             COALESCE(u.name, de.university_name_raw) AS universityName,
             p.short_name AS provinceShort,
             u.is_985 AS is985, u.is_211 AS is211, u.is_double_first_class AS isDoubleFirstClass,
             de.discipline_code AS disciplineCode, de.discipline_name AS disciplineName,
             de.grade, de.round
      FROM discipline_evaluations de
      LEFT JOIN universities u ON u.id = de.university_id
      LEFT JOIN provinces p ON p.code = u.province_code
      WHERE de.discipline_name = ? OR de.discipline_name = ? OR de.discipline_name LIKE ?
      ORDER BY (de.discipline_name = ?) DESC, de.grade_rank ASC, u.is_985 DESC
      LIMIT 60
    `)
    .all(m.name, catName, `%${catName}%`, m.name);

  const dfcUniversities = sqlite
    .prepare(`
      SELECT u.id, u.name, p.short_name AS provinceShort, u.city, u.is_985 AS is985, u.is_211 AS is211
      FROM university_majors um
      JOIN universities u ON u.id = um.university_id
      JOIN provinces p ON p.code = u.province_code
      WHERE um.major_id = ? AND um.is_double_first_class_subject = 1
      ORDER BY u.is_985 DESC, u.is_211 DESC, u.name ASC
    `)
    .all(id);

  const scores = sqlite
    .prepare(`
      SELECT a.*, u.name AS university_name, u.is_985, u.is_211, p.short_name AS province_short
      FROM admission_scores a
      JOIN universities u ON u.id = a.university_id
      JOIN provinces p ON p.code = a.province_code
      WHERE a.major_id = ?
      ORDER BY a.year DESC, a.min_score DESC
      LIMIT 40
    `)
    .all(id) as Array<Record<string, unknown>>;

  res.json({
    major: {
      id: m.id,
      code: m.code,
      name: m.name,
      eduLevel: m.edu_level,
      disciplineCode: m.discipline_code,
      disciplineName: m.discipline_name,
      categoryCode: m.category_code,
      categoryName: m.category_name,
      degree: m.degree,
      durationYears: m.duration_years,
      isSpecial: Boolean(m.is_special),
      isNationalControl: Boolean(m.is_national_control),
      note: m.note,
      overview: m.overview,
      coreCourses: safeJson<string[]>(m.core_courses_json as string, []),
      postgradDirections: safeJson<string[]>(m.postgrad_directions_json as string, []),
      careerIndustries: safeJson<string[]>(m.career_industries_json as string, []),
      typicalJobs: safeJson<string[]>(m.typical_jobs_json as string, []),
      recommendedSubjects: m.recommended_subjects,
      dataSource: m.data_source,
      dataQuality: m.data_quality,
    },
    evalRankings,
    dfcUniversities,
    admissionScores: scores.map((s) => ({
      id: s.id,
      year: s.year,
      provinceShort: s.province_short,
      universityId: s.university_id,
      universityName: s.university_name,
      is985: Boolean(s.is_985),
      is211: Boolean(s.is_211),
      track: s.track,
      minScore: s.min_score,
      minRank: s.min_rank,
      subjectReqText: s.subject_req_text,
      dataQuality: s.data_quality,
    })),
  });
});

// ---------- Recommendations (冲稳保) ----------
app.get('/api/recommend', (req, res) => {
  const provinceCode = String(req.query.provinceCode ?? '32');
  const track = String(req.query.track ?? '物理类');
  const year = req.query.year ? Number(req.query.year) : undefined;
  const batch = req.query.batch ? String(req.query.batch) : undefined;
  const score = req.query.score ? Number(req.query.score) : undefined;
  const rank = req.query.rank ? Number(req.query.rank) : undefined;
  const selectedSubjects = req.query.subjects
    ? String(req.query.subjects)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const targetProvinceCodes = req.query.targetProvinces
    ? String(req.query.targetProvinces)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const result = runRecommendations({
    provinceCode,
    track,
    year,
    batch,
    score: score && Number.isFinite(score) ? score : undefined,
    rank: rank && Number.isFinite(rank) ? rank : undefined,
    selectedSubjects,
    targetProvinceCodes,
    only985: req.query.only985 === 'true',
    only211: req.query.only211 === 'true',
    onlyDoubleFirstClass: req.query.onlyDoubleFirstClass === 'true',
    keyword: req.query.keyword ? String(req.query.keyword) : undefined,
    includeDemo: req.query.includeDemo !== 'false',
    limit: req.query.limit ? Number(req.query.limit) : 150,
  });

  res.json(result);
});

// ---------- Score-Rank Lookup (一分一段) ----------
app.get('/api/score-rank/options', (_req, res) => {
  const rows = sqlite
    .prepare(`
      SELECT s.province_code AS provinceCode, p.name AS provinceName, p.short_name AS provinceShort,
             s.year, s.track, COUNT(*) AS rowsCount,
             MIN(s.score) AS minScore, MAX(s.score) AS maxScore,
             MAX(s.cumulative_rank) AS maxRank,
             GROUP_CONCAT(DISTINCT s.data_quality) AS qualities
      FROM score_rank_tables s
      JOIN provinces p ON p.code = s.province_code
      GROUP BY s.province_code, s.year, s.track
      ORDER BY s.year DESC, s.province_code ASC, s.track ASC
    `)
    .all();
  res.json(rows);
});

app.get('/api/score-rank/convert', (req, res) => {
  const provinceCode = String(req.query.provinceCode ?? '32');
  const year = Number(req.query.year ?? 2025);
  const track = String(req.query.track ?? '物理类');
  const score = req.query.score !== undefined && req.query.score !== '' ? Number(req.query.score) : null;
  const rank = req.query.rank !== undefined && req.query.rank !== '' ? Number(req.query.rank) : null;

  const series = sqlite
    .prepare(`
      SELECT score, count_at_score AS countAtScore, cumulative_rank AS cumulativeRank, data_quality AS dataQuality, data_source AS dataSource
      FROM score_rank_tables
      WHERE province_code = ? AND year = ? AND track = ?
      ORDER BY score DESC
    `)
    .all(provinceCode, year, track) as Array<{
    score: number;
    countAtScore: number;
    cumulativeRank: number;
    dataQuality: string;
    dataSource: string;
  }>;

  let match: (typeof series)[number] | null = null;
  if (score !== null && Number.isFinite(score)) {
    match = series.find((r) => r.score <= score) ?? series[series.length - 1] ?? null;
  } else if (rank !== null && Number.isFinite(rank)) {
    match = [...series].reverse().find((r) => r.cumulativeRank <= rank) ?? series[0] ?? null;
    // Better: find highest score whose cumulative_rank >= rank
    const byRank = [...series].filter((r) => r.cumulativeRank >= rank);
    if (byRank.length > 0) match = byRank[byRank.length - 1];
  }

  // Also grab nearby rows for context table
  let nearby: typeof series = [];
  if (match) {
    const idx = series.findIndex((r) => r.score === match!.score);
    nearby = series.slice(Math.max(0, idx - 6), idx + 7);
  } else {
    nearby = series.slice(0, 20);
  }

  res.json({
    provinceCode,
    year,
    track,
    match,
    nearby,
    series,
    dataQuality: series[0]?.dataQuality ?? null,
    dataSource: series[0]?.dataSource ?? null,
  });
});

// ---------- Horizontal Comparison ----------
app.get('/api/compare', (req, res) => {
  const ids = String(req.query.ids ?? '')
    .split(',')
    .map((x) => Number(x.trim()))
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 5);

  if (ids.length === 0) return res.json({ items: [] });

  const items = ids
    .map((id) => {
      const u = sqlite
        .prepare(`
          SELECT u.*, p.name AS province_name, p.short_name AS province_short, p.region
          FROM universities u
          JOIN provinces p ON p.code = u.province_code
          WHERE u.id = ?
        `)
        .get(id) as Record<string, unknown> | undefined;
      if (!u) return null;

      const gradeCounts = sqlite
        .prepare(`
          SELECT grade, COUNT(*) AS cnt
          FROM discipline_evaluations
          WHERE university_id = ? AND round = 4
          GROUP BY grade
        `)
        .all(id) as Array<{ grade: string; cnt: number }>;
      const gradeMap: Record<string, number> = {};
      for (const g of gradeCounts) gradeMap[g.grade] = g.cnt;

      const topDisciplines = sqlite
        .prepare(`
          SELECT discipline_name AS name, grade
          FROM discipline_evaluations
          WHERE university_id = ? AND round = 4 AND grade_rank <= 3
          ORDER BY grade_rank ASC, discipline_code ASC
          LIMIT 12
        `)
        .all(id);

      const outcome = sqlite
        .prepare(`SELECT * FROM graduate_outcomes WHERE university_id = ? ORDER BY year DESC LIMIT 1`)
        .get(id) as Record<string, unknown> | undefined;

      const latestScore = sqlite
        .prepare(`
          SELECT a.year, p.short_name AS provinceShort, a.track, a.major_name_raw AS majorName,
                 a.min_score AS minScore, a.min_rank AS minRank, a.data_quality AS dataQuality
          FROM admission_scores a
          JOIN provinces p ON p.code = a.province_code
          WHERE a.university_id = ?
          ORDER BY a.year DESC, a.province_code ASC, a.min_score DESC
          LIMIT 5
        `)
        .all(id);

      return {
        id: u.id,
        name: u.name,
        moeCode: u.moe_code,
        provinceName: u.province_name,
        provinceShort: u.province_short,
        city: u.city,
        region: u.region,
        authority: u.authority,
        ownership: u.ownership,
        eduLevel: u.edu_level,
        category: u.category,
        is985: Boolean(u.is_985),
        is211: Boolean(u.is_211),
        isDoubleFirstClass: Boolean(u.is_double_first_class),
        doubleFirstClassSubjects: safeJson<string[]>(u.double_first_class_subjects_json as string, []),
        gradeMap,
        aPlusCount: gradeMap['A+'] ?? 0,
        aTierCount: (gradeMap['A+'] ?? 0) + (gradeMap['A'] ?? 0) + (gradeMap['A-'] ?? 0),
        bPlusOrAbove:
          (gradeMap['A+'] ?? 0) +
          (gradeMap['A'] ?? 0) +
          (gradeMap['A-'] ?? 0) +
          (gradeMap['B+'] ?? 0),
        topDisciplines,
        outcome: outcome
          ? {
              year: outcome.year,
              baoyanRate: outcome.baoyan_rate,
              domesticGradRate: outcome.domestic_grad_rate,
              abroadRate: outcome.abroad_rate,
              employmentRate: outcome.employment_rate,
              topIndustries: safeJson<string[]>(outcome.top_industries_json as string, []),
              dataQuality: outcome.data_quality,
            }
          : null,
        latestScores: latestScore,
      };
    })
    .filter(Boolean);

  res.json({ items });
});

// ---------- Volunteer Plans CRUD & Export ----------
app.get('/api/plans', (_req, res) => {
  const rows = sqlite
    .prepare(`
      SELECT vp.*, p.name AS province_name, p.short_name AS province_short,
             (SELECT COUNT(*) FROM volunteer_items vi WHERE vi.plan_id = vp.id) AS itemCount,
             (SELECT COUNT(*) FROM volunteer_items vi WHERE vi.plan_id = vp.id AND vi.tier = '冲') AS chongCount,
             (SELECT COUNT(*) FROM volunteer_items vi WHERE vi.plan_id = vp.id AND vi.tier = '稳') AS wenCount,
             (SELECT COUNT(*) FROM volunteer_items vi WHERE vi.plan_id = vp.id AND vi.tier = '保') AS baoCount
      FROM volunteer_plans vp
      JOIN provinces p ON p.code = vp.province_code
      ORDER BY vp.updated_at DESC, vp.id DESC
    `)
    .all() as Array<Record<string, unknown>>;

  res.json(
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      provinceCode: r.province_code,
      provinceName: r.province_name,
      provinceShort: r.province_short,
      year: r.year,
      track: r.track,
      score: r.score,
      rank: r.rank,
      selectedSubjects: safeJson<string[]>(r.selected_subjects_json as string, []),
      notes: r.notes,
      itemCount: Number(r.itemCount),
      chongCount: Number(r.chongCount),
      wenCount: Number(r.wenCount),
      baoCount: Number(r.baoCount),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }))
  );
});

app.post('/api/plans', (req, res) => {
  const { name, provinceCode = '32', year = 2026, track = '物理类', score = null, rank = null, selectedSubjects = [], notes = null } = req.body ?? {};
  if (!name || typeof name !== 'string') return res.status(400).json({ error: '请输入志愿表名称' });
  const now = new Date().toISOString();
  const inserted = db
    .insert(volunteerPlans)
    .values({
      name: name.trim(),
      provinceCode,
      year: Number(year),
      track,
      score: score !== null && score !== '' ? Number(score) : null,
      rank: rank !== null && rank !== '' ? Number(rank) : null,
      selectedSubjectsJson: JSON.stringify(Array.isArray(selectedSubjects) ? selectedSubjects : []),
      notes,
      createdAt: now,
      updatedAt: now,
    })
    .returning()
    .get();
  res.status(201).json(inserted);
});

app.get('/api/plans/:id', (req, res) => {
  const id = Number(req.params.id);
  const plan = sqlite
    .prepare(`
      SELECT vp.*, p.name AS province_name, p.short_name AS province_short
      FROM volunteer_plans vp
      JOIN provinces p ON p.code = vp.province_code
      WHERE vp.id = ?
    `)
    .get(id) as Record<string, unknown> | undefined;
  if (!plan) return res.status(404).json({ error: '志愿表不存在' });

  const items = sqlite
    .prepare(`
      SELECT vi.*,
             u.name AS university_name, u.moe_code, u.city, u.is_985, u.is_211, u.is_double_first_class, u.ownership,
             p.short_name AS uni_province,
             COALESCE(vi.major_name_raw, m.name) AS major_name,
             m.code AS major_code
      FROM volunteer_items vi
      JOIN universities u ON u.id = vi.university_id
      JOIN provinces p ON p.code = u.province_code
      LEFT JOIN majors m ON m.id = vi.major_id
      WHERE vi.plan_id = ?
      ORDER BY vi.sort_order ASC, vi.id ASC
    `)
    .all(id) as Array<Record<string, unknown>>;

  res.json({
    plan: {
      id: plan.id,
      name: plan.name,
      provinceCode: plan.province_code,
      provinceName: plan.province_name,
      provinceShort: plan.province_short,
      year: plan.year,
      track: plan.track,
      score: plan.score,
      rank: plan.rank,
      selectedSubjects: safeJson<string[]>(plan.selected_subjects_json as string, []),
      notes: plan.notes,
      createdAt: plan.created_at,
      updatedAt: plan.updated_at,
    },
    items: items.map((i) => ({
      id: i.id,
      planId: i.plan_id,
      sortOrder: i.sort_order,
      tier: i.tier,
      universityId: i.university_id,
      universityName: i.university_name,
      moeCode: i.moe_code,
      uniProvince: i.uni_province,
      city: i.city,
      ownership: i.ownership,
      is985: Boolean(i.is_985),
      is211: Boolean(i.is_211),
      isDoubleFirstClass: Boolean(i.is_double_first_class),
      majorId: i.major_id,
      majorCode: i.major_code,
      majorName: i.major_name,
      majorGroupCode: i.major_group_code,
      targetScoreRef: i.target_score_ref,
      targetRankRef: i.target_rank_ref,
      refYear: i.ref_year,
      subjectReqText: i.subject_req_text,
      notes: i.notes,
    })),
  });
});

app.patch('/api/plans/:id', (req, res) => {
  const id = Number(req.params.id);
  const { name, score, rank, track, notes, selectedSubjects } = req.body ?? {};
  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  if (name !== undefined) updates.name = String(name).trim();
  if (score !== undefined) updates.score = score === null || score === '' ? null : Number(score);
  if (rank !== undefined) updates.rank = rank === null || rank === '' ? null : Number(rank);
  if (track !== undefined) updates.track = String(track);
  if (notes !== undefined) updates.notes = notes;
  if (selectedSubjects !== undefined) updates.selectedSubjectsJson = JSON.stringify(selectedSubjects);
  db.update(volunteerPlans).set(updates).where(eq(volunteerPlans.id, id)).run();
  res.json({ ok: true });
});

app.delete('/api/plans/:id', (req, res) => {
  db.delete(volunteerPlans).where(eq(volunteerPlans.id, Number(req.params.id))).run();
  res.json({ ok: true });
});

app.post('/api/plans/:id/items', (req, res) => {
  const planId = Number(req.params.id);
  const {
    universityId,
    majorId = null,
    majorNameRaw = null,
    majorGroupCode = null,
    tier = '稳',
    targetScoreRef = null,
    targetRankRef = null,
    refYear = null,
    subjectReqText = null,
    notes = null,
  } = req.body ?? {};
  if (!universityId) return res.status(400).json({ error: '缺少 universityId' });

  const maxRow = sqlite
    .prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM volunteer_items WHERE plan_id = ?')
    .get(planId) as { m: number };
  const now = new Date().toISOString();

  const item = db
    .insert(volunteerItems)
    .values({
      planId,
      sortOrder: maxRow.m + 1,
      tier,
      universityId: Number(universityId),
      majorId: majorId ? Number(majorId) : null,
      majorNameRaw,
      majorGroupCode,
      targetScoreRef: targetScoreRef !== null ? Number(targetScoreRef) : null,
      targetRankRef: targetRankRef !== null ? Number(targetRankRef) : null,
      refYear: refYear !== null ? Number(refYear) : null,
      subjectReqText,
      notes,
      createdAt: now,
    })
    .returning()
    .get();

  db.update(volunteerPlans).set({ updatedAt: now }).where(eq(volunteerPlans.id, planId)).run();
  res.status(201).json(item);
});

app.patch('/api/plans/:id/items/:itemId', (req, res) => {
  const planId = Number(req.params.id);
  const itemId = Number(req.params.itemId);
  const { tier, notes, majorNameRaw, sortOrder } = req.body ?? {};
  const updates: Record<string, unknown> = {};
  if (tier !== undefined) updates.tier = tier;
  if (notes !== undefined) updates.notes = notes;
  if (majorNameRaw !== undefined) updates.majorNameRaw = majorNameRaw;
  if (sortOrder !== undefined) updates.sortOrder = Number(sortOrder);
  db.update(volunteerItems).set(updates).where(eq(volunteerItems.id, itemId)).run();
  db.update(volunteerPlans).set({ updatedAt: new Date().toISOString() }).where(eq(volunteerPlans.id, planId)).run();
  res.json({ ok: true });
});

app.delete('/api/plans/:id/items/:itemId', (req, res) => {
  const planId = Number(req.params.id);
  const itemId = Number(req.params.itemId);
  db.delete(volunteerItems).where(eq(volunteerItems.id, itemId)).run();
  // Renumber sequentially
  const rest = db
    .select({ id: volunteerItems.id })
    .from(volunteerItems)
    .where(eq(volunteerItems.planId, planId))
    .orderBy(asc(volunteerItems.sortOrder), asc(volunteerItems.id))
    .all();
  sqlite.transaction(() => {
    rest.forEach((r, idx) => {
      db.update(volunteerItems).set({ sortOrder: idx + 1 }).where(eq(volunteerItems.id, r.id)).run();
    });
  })();
  db.update(volunteerPlans).set({ updatedAt: new Date().toISOString() }).where(eq(volunteerPlans.id, planId)).run();
  res.json({ ok: true });
});

app.post('/api/plans/:id/reorder', (req, res) => {
  const planId = Number(req.params.id);
  const itemIds: number[] = Array.isArray(req.body?.itemIds) ? req.body.itemIds.map(Number) : [];
  sqlite.transaction(() => {
    itemIds.forEach((itemId, idx) => {
      db.update(volunteerItems).set({ sortOrder: idx + 1 }).where(eq(volunteerItems.id, itemId)).run();
    });
  })();
  db.update(volunteerPlans).set({ updatedAt: new Date().toISOString() }).where(eq(volunteerPlans.id, planId)).run();
  res.json({ ok: true });
});

app.get('/api/plans/:id/export', async (req, res) => {
  const planId = Number(req.params.id);
  const format = String(req.query.format ?? 'xlsx').toLowerCase();
  if (format === 'csv') {
    const out = exportPlanCsv(planId);
    if (!out) return res.status(404).json({ error: '志愿表不存在' });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(out.fileName)}`);
    return res.send(out.buffer);
  }
  const out = await exportPlanExcel(planId);
  if (!out) return res.status(404).json({ error: '志愿表不存在' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(out.fileName)}`);
  res.send(out.buffer);
});

// ---------- Data Center (Templates, Batch Import, Logs, Demo Cleanup) ----------
app.get('/api/data/templates', (_req, res) => {
  const list = (Object.keys(TEMPLATE_SCHEMAS) as ImportTargetTable[]).map((key) => ({
    table: key,
    ...TEMPLATE_SCHEMAS[key],
  }));
  res.json(list);
});

app.get('/api/data/templates/:table', async (req, res) => {
  const table = req.params.table as ImportTargetTable;
  if (!(table in TEMPLATE_SCHEMAS)) return res.status(404).json({ error: '未知模板表名' });
  const format = String(req.query.format ?? 'xlsx').toLowerCase();
  if (format === 'csv') {
    const buf = generateTemplateCsv(table);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${table}_template.csv"`);
    return res.send(buf);
  }
  const buf = await generateTemplateExcel(table);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${table}_template.xlsx"`);
  res.send(buf);
});

app.post('/api/data/import', upload.single('file'), async (req, res) => {
  try {
    const table = String(req.body?.targetTable ?? '') as ImportTargetTable;
    const dataQuality = (String(req.body?.dataQuality ?? 'official') as DataQuality) || 'official';
    if (!(table in TEMPLATE_SCHEMAS)) {
      return res.status(400).json({ error: '无效的目标数据表' });
    }
    if (!req.file) {
      return res.status(400).json({ error: '请上传 .csv 或 .xlsx 文件' });
    }
    const result = await importBuffer({
      buffer: req.file.buffer,
      fileName: Buffer.from(req.file.originalname, 'latin1').toString('utf8'),
      targetTable: table,
      dataQuality,
    });
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : '导入失败' });
  }
});

app.get('/api/data/logs', (_req, res) => {
  const rows = db.select().from(importLogs).orderBy(desc(importLogs.id)).limit(50).all();
  res.json(
    rows.map((r) => ({
      ...r,
      errors: safeJson<string[]>(r.errorsJson, []),
    }))
  );
});

app.delete('/api/data/demo', (_req, res) => {
  sqlite.transaction(() => {
    sqlite.exec(`
      DELETE FROM volunteer_items WHERE plan_id IN (SELECT id FROM volunteer_plans WHERE notes LIKE '%[演示样本]%');
      DELETE FROM volunteer_plans WHERE notes LIKE '%[演示样本]%';
      DELETE FROM admission_scores WHERE data_quality = 'demo';
      DELETE FROM score_rank_tables WHERE data_quality = 'demo';
      DELETE FROM subject_requirements WHERE data_quality = 'demo';
      DELETE FROM graduate_outcomes WHERE data_quality = 'demo';
    `);
  })();
  res.json({ ok: true, message: '已清除全部演示样本，保留全部教育部官方基础数据与您导入的数据。' });
});

const PORT = Number(process.env.PORT ?? 3000);

async function startServer() {
  const distDir = path.join(PROJECT_ROOT, 'dist');
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: PROJECT_ROOT,
      server: {
        middlewareMode: true,
        hmr: false,
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 gaokao-db server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[gaokao-db] Failed to start server:', err);
  process.exit(1);
});
