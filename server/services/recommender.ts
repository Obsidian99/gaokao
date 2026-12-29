import { sqlite } from '../db/index.js';

export interface RecommendQuery {
  provinceCode: string;
  track: string;
  year?: number;
  batch?: string;
  score?: number;
  rank?: number;
  selectedSubjects?: string[];
  targetProvinceCodes?: string[];
  only985?: boolean;
  only211?: boolean;
  onlyDoubleFirstClass?: boolean;
  keyword?: string;
  includeDemo?: boolean;
  limit?: number;
}

export interface RecommendItem {
  admissionId: number;
  universityId: number;
  universityName: string;
  moeCode: string | null;
  provinceName: string;
  provinceShort: string;
  city: string | null;
  ownership: string;
  category: string;
  is985: boolean;
  is211: boolean;
  isDoubleFirstClass: boolean;
  majorId: number | null;
  majorCode: string | null;
  majorName: string | null;
  majorGroupCode: string | null;
  batch: string;
  track: string;
  year: number;
  minScore: number;
  minRank: number | null;
  planCount: number | null;
  tuitionCny: number | null;
  subjectReqText: string | null;
  subjectCompatible: boolean;
  subjectReason: string;
  tier: '冲' | '稳' | '保' | '垫';
  rankDelta: number | null; // candidateRank - minRank (negative means harder to get in)
  scoreDelta: number | null; // candidateScore - minScore
  dataQuality: string;
  dataSource: string;
  baoyanRate: number | null;
}

/**
 * Evaluate whether a candidate's chosen subjects satisfy a requirement string.
 * Supports 3+1+2 ("物理+化学", "物理", "历史", "不限") and 3+3 ("物理/化学/生物").
 */
export function checkSubjectCompatibility(
  reqText: string | null | undefined,
  selectedSubjects: string[] | undefined,
  track: string
): { compatible: boolean; reason: string } {
  if (!selectedSubjects || selectedSubjects.length === 0) {
    return { compatible: true, reason: '未限定选科' };
  }
  const normalized = (reqText ?? '').trim();
  if (!normalized || normalized.includes('不限') || normalized.includes('不提科目')) {
    return { compatible: true, reason: '不提科目要求' };
  }
  const selSet = new Set(selectedSubjects.map((s) => s.trim()));
  const knownSubjects = ['物理', '历史', '化学', '生物', '思想政治', '政治', '地理', '技术'];

  const normalizeSubj = (s: string) => (s === '政治' ? '思想政治' : s);
  const selNorm = new Set([...selSet].map(normalizeSubj));

  // If "或" (any-of rule)
  if (/或|\//.test(normalized) && !/\+|和|且|与/.test(normalized)) {
    const needed = knownSubjects.filter((s) => normalized.includes(s)).map(normalizeSubj);
    const uniqueNeeded = [...new Set(needed)];
    if (uniqueNeeded.length === 0) return { compatible: true, reason: normalized };
    const matched = uniqueNeeded.some((s) => selNorm.has(s));
    return matched
      ? { compatible: true, reason: `满足（${normalized}）` }
      : { compatible: false, reason: `需选考 ${normalized}` };
  }

  // Otherwise "and/all" rule (e.g. "物理+化学", "物理和化学")
  const needed = knownSubjects.filter((s) => normalized.includes(s)).map(normalizeSubj);
  const uniqueNeeded = [...new Set(needed)];
  if (uniqueNeeded.length === 0) {
    // Fall back to track check
    if (track === '物理类' && selNorm.has('历史') && !selNorm.has('物理')) {
      return { compatible: false, reason: '首选科目需为物理' };
    }
    return { compatible: true, reason: normalized };
  }
  const missing = uniqueNeeded.filter((s) => !selNorm.has(s));
  if (missing.length === 0) {
    return { compatible: true, reason: `符合（${normalized}）` };
  }
  return {
    compatible: false,
    reason: `缺少科目：${missing.join('、')}`,
  };
}

export function runRecommendations(q: RecommendQuery) {
  const limit = Math.min(Math.max(q.limit ?? 120, 10), 400);
  const includeDemo = q.includeDemo ?? true;

  // Determine target year: if not specified, pick latest available year in admission_scores for that province/track
  let year = q.year;
  if (!year) {
    const latest = sqlite
      .prepare(
        `SELECT MAX(year) AS max_year FROM admission_scores WHERE province_code = ? AND track = ? ${
          includeDemo ? '' : "AND data_quality != 'demo'"
        }`
      )
      .get(q.provinceCode, q.track) as { max_year: number | null };
    year = latest?.max_year ?? 2025;
  }

  // Resolve score <-> rank via score_rank_tables if only one is supplied
  let candidateScore = q.score ?? null;
  let candidateRank = q.rank ?? null;
  let convertedFromTable = false;

  if (candidateScore !== null && candidateRank === null) {
    const sr = sqlite
      .prepare(
        `SELECT cumulative_rank FROM score_rank_tables
         WHERE province_code = ? AND track = ? AND score <= ?
         ORDER BY year DESC, score DESC LIMIT 1`
      )
      .get(q.provinceCode, q.track, candidateScore) as { cumulative_rank: number } | undefined;
    if (sr) {
      candidateRank = sr.cumulative_rank;
      convertedFromTable = true;
    }
  } else if (candidateRank !== null && candidateScore === null) {
    const sr = sqlite
      .prepare(
        `SELECT score FROM score_rank_tables
         WHERE province_code = ? AND track = ? AND cumulative_rank >= ?
         ORDER BY year DESC, cumulative_rank ASC LIMIT 1`
      )
      .get(q.provinceCode, q.track, candidateRank) as { score: number } | undefined;
    if (sr) {
      candidateScore = sr.score;
      convertedFromTable = true;
    }
  }

  const conditions: string[] = ['a.province_code = ?', 'a.track = ?', 'a.year = ?'];
  const params: unknown[] = [q.provinceCode, q.track, year];

  if (q.batch) {
    conditions.push('a.batch = ?');
    params.push(q.batch);
  }
  if (!includeDemo) {
    conditions.push("a.data_quality != 'demo'");
  }
  if (q.only985) conditions.push('u.is_985 = 1');
  if (q.only211) conditions.push('u.is_211 = 1');
  if (q.onlyDoubleFirstClass) conditions.push('u.is_double_first_class = 1');
  if (q.targetProvinceCodes && q.targetProvinceCodes.length > 0) {
    const placeholders = q.targetProvinceCodes.map(() => '?').join(',');
    conditions.push(`u.province_code IN (${placeholders})`);
    params.push(...q.targetProvinceCodes);
  }
  if (q.keyword && q.keyword.trim()) {
    const kw = `%${q.keyword.trim()}%`;
    conditions.push('(u.name LIKE ? OR a.major_name_raw LIKE ? OR m.name LIKE ?)');
    params.push(kw, kw, kw);
  }

  const sql = `
    SELECT
      a.id AS admission_id,
      a.university_id,
      u.name AS university_name,
      u.moe_code,
      p.name AS province_name,
      p.short_name AS province_short,
      u.city,
      u.ownership,
      u.category,
      u.is_985,
      u.is_211,
      u.is_double_first_class,
      a.major_id,
      m.code AS major_code,
      COALESCE(a.major_name_raw, m.name) AS major_name,
      a.major_group_code,
      a.batch,
      a.track,
      a.year,
      a.min_score,
      a.min_rank,
      a.plan_count,
      a.tuition_cny,
      a.subject_req_text,
      a.data_quality,
      a.data_source,
      (SELECT g.baoyan_rate FROM graduate_outcomes g WHERE g.university_id = u.id ORDER BY g.year DESC LIMIT 1) AS baoyan_rate
    FROM admission_scores a
    JOIN universities u ON u.id = a.university_id
    JOIN provinces p ON p.code = u.province_code
    LEFT JOIN majors m ON m.id = a.major_id
    WHERE ${conditions.join(' AND ')}
    ORDER BY COALESCE(a.min_rank, 9999999) ASC, a.min_score DESC
    LIMIT 1000
  `;

  const rows = sqlite.prepare(sql).all(...params) as Array<Record<string, unknown>>;

  const scored: RecommendItem[] = [];
  for (const row of rows) {
    const minScore = Number(row.min_score);
    const minRank = row.min_rank !== null ? Number(row.min_rank) : null;
    const reqCheck = checkSubjectCompatibility(
      row.subject_req_text as string | null,
      q.selectedSubjects,
      q.track
    );

    let tier: '冲' | '稳' | '保' | '垫' = '稳';
    let rankDelta: number | null = null;
    let scoreDelta: number | null = candidateScore !== null ? candidateScore - minScore : null;

    if (candidateRank !== null && minRank !== null && minRank > 0) {
      rankDelta = candidateRank - minRank;
      const ratio = (candidateRank - minRank) / minRank; // positive => candidate rank is larger (worse) => reach
      // Wait: rank 1000 is BETTER than rank 2000.
      // If candidateRank=1500, minRank=1200 -> ratio = +0.25 (candidate is lower rank than last year's cutoff -> 冲!)
      // If candidateRank=1500, minRank=1800 -> ratio = -0.17 (candidate is better rank -> 稳!)
      if (ratio > 0.35) continue; // too hard, out of reach window
      if (ratio < -2.2 && candidateRank > 500) continue; // too far below
      if (ratio > 0.05) tier = '冲';
      else if (ratio >= -0.25) tier = '稳';
      else if (ratio >= -0.65) tier = '保';
      else tier = '垫';
    } else if (candidateScore !== null) {
      const diff = candidateScore - minScore; // positive => candidate higher than cutoff
      if (diff < -22 || diff > 55) continue;
      if (diff < -2) tier = '冲';
      else if (diff <= 10) tier = '稳';
      else if (diff <= 26) tier = '保';
      else tier = '垫';
    }

    scored.push({
      admissionId: Number(row.admission_id),
      universityId: Number(row.university_id),
      universityName: String(row.university_name),
      moeCode: (row.moe_code as string) ?? null,
      provinceName: String(row.province_name),
      provinceShort: String(row.province_short),
      city: (row.city as string) ?? null,
      ownership: String(row.ownership),
      category: String(row.category),
      is985: Boolean(row.is_985),
      is211: Boolean(row.is_211),
      isDoubleFirstClass: Boolean(row.is_double_first_class),
      majorId: row.major_id !== null ? Number(row.major_id) : null,
      majorCode: (row.major_code as string) ?? null,
      majorName: (row.major_name as string) ?? null,
      majorGroupCode: (row.major_group_code as string) ?? null,
      batch: String(row.batch),
      track: String(row.track),
      year: Number(row.year),
      minScore,
      minRank,
      planCount: row.plan_count !== null ? Number(row.plan_count) : null,
      tuitionCny: row.tuition_cny !== null ? Number(row.tuition_cny) : null,
      subjectReqText: (row.subject_req_text as string) ?? null,
      subjectCompatible: reqCheck.compatible,
      subjectReason: reqCheck.reason,
      tier,
      rankDelta,
      scoreDelta,
      dataQuality: String(row.data_quality),
      dataSource: String(row.data_source),
      baoyanRate: row.baoyan_rate !== null ? Number(row.baoyan_rate) : null,
    });
  }

  // Sort: compatible first, then closest to candidate's cutoff within each tier
  const tierOrder = { 冲: 0, 稳: 1, 保: 2, 垫: 3 };
  scored.sort((a, b) => {
    if (a.subjectCompatible !== b.subjectCompatible) return a.subjectCompatible ? -1 : 1;
    if (tierOrder[a.tier] !== tierOrder[b.tier]) return tierOrder[a.tier] - tierOrder[b.tier];
    return b.minScore - a.minScore;
  });

  const limited = scored.slice(0, limit);
  const summary = {
    total: limited.length,
    compatibleCount: limited.filter((x) => x.subjectCompatible).length,
    chong: limited.filter((x) => x.tier === '冲' && x.subjectCompatible).length,
    wen: limited.filter((x) => x.tier === '稳' && x.subjectCompatible).length,
    bao: limited.filter((x) => x.tier === '保' && x.subjectCompatible).length,
    dian: limited.filter((x) => x.tier === '垫' && x.subjectCompatible).length,
    demoCount: limited.filter((x) => x.dataQuality === 'demo').length,
  };

  return {
    query: {
      provinceCode: q.provinceCode,
      track: q.track,
      year,
      candidateScore,
      candidateRank,
      convertedFromTable,
      selectedSubjects: q.selectedSubjects ?? [],
    },
    summary,
    items: limited,
  };
}
