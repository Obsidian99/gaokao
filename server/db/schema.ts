import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

// 1. 省级行政区与高考改革模式
export const provinces = sqliteTable('provinces', {
  code: text('code').primaryKey(), // 2位省级区划码，如 "11"
  name: text('name').notNull().unique(), // 如 "北京市"
  shortName: text('short_name').notNull(), // 如 "北京"
  region: text('region').notNull(), // 华北/华东/华南/华中/西南/西北/东北
  examMode: text('exam_mode').notNull(), // "3+1+2" | "3+3" | "traditional"
  defaultBatchesJson: text('default_batches_json').notNull().default('[]'),
  reformYear: integer('reform_year'),
});

// 2. 高校基础信息（教育部《全国高等学校名单》截至 2026-06-17 + 军校 + 985/211/双一流）
export const universities = sqliteTable(
  'universities',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    moeCode: text('moe_code').unique(), // 10位教育部学校标识码（军校为 null）
    name: text('name').notNull().unique(),
    provinceCode: text('province_code')
      .notNull()
      .references(() => provinces.code),
    city: text('city'), // 所在地
    authority: text('authority'), // 主管部门/隶属
    eduLevel: text('edu_level'), // 本科 / 专科 / null(部分成人/军校)
    ownership: text('ownership').notNull(), // 公办 / 民办 / 中外合作
    schoolType: text('school_type').notNull().default('普通高校'), // 普通高校 / 成人高校 / 军队院校
    category: text('category').notNull().default('其他'), // 综合/理工/师范/医药/财经/农林/政法/语言/民族/艺术/体育/军事/其他
    is985: integer('is_985', { mode: 'boolean' }).notNull().default(false),
    is211: integer('is_211', { mode: 'boolean' }).notNull().default(false),
    isDoubleFirstClass: integer('is_double_first_class', { mode: 'boolean' }).notNull().default(false),
    doubleFirstClassSubjectsJson: text('double_first_class_subjects_json').notNull().default('[]'),
    website: text('website'),
    admissionUrl: text('admission_url'),
    remark: text('remark'),
    dataSource: text('data_source').notNull(),
    dataQuality: text('data_quality').notNull().default('official'), // official | imported | demo
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('idx_uni_province').on(t.provinceCode),
    index('idx_uni_level_owner').on(t.eduLevel, t.ownership),
    index('idx_uni_tier').on(t.is985, t.is211, t.isDoubleFirstClass),
    index('idx_uni_type').on(t.schoolType),
  ]
);

// 3. 学科门类与专业类（树形，按教育部《普通高等学校本科专业目录（2025年）》）
export const majorDisciplines = sqliteTable('major_disciplines', {
  code: text('code').primaryKey(), // 门类2位(08)或专业类4位(0809)
  name: text('name').notNull(),
  level: text('level').notNull(), // 门类 | 专业类
  parentCode: text('parent_code'),
  eduLevel: text('edu_level').notNull().default('本科'),
});

// 4. 专业目录（845种官方本科专业 + 可扩展专科专业）
export const majors = sqliteTable(
  'majors',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    code: text('code').notNull().unique(), // 如 "080901" / "0502104TK"
    name: text('name').notNull(),
    eduLevel: text('edu_level').notNull().default('本科'),
    disciplineCode: text('discipline_code')
      .notNull()
      .references(() => majorDisciplines.code),
    categoryCode: text('category_code')
      .notNull()
      .references(() => majorDisciplines.code),
    degree: text('degree'), // 工学/理学/经济学等
    durationYears: integer('duration_years').notNull().default(4),
    isSpecial: integer('is_special', { mode: 'boolean' }).notNull().default(false), // 代码含 T
    isNationalControl: integer('is_national_control', { mode: 'boolean' }).notNull().default(false), // 代码含 K
    note: text('note'),
    overview: text('overview'),
    coreCoursesJson: text('core_courses_json').notNull().default('[]'),
    postgradDirectionsJson: text('postgrad_directions_json').notNull().default('[]'),
    careerIndustriesJson: text('career_industries_json').notNull().default('[]'),
    typicalJobsJson: text('typical_jobs_json').notNull().default('[]'),
    recommendedSubjects: text('recommended_subjects'), // 典型选科参考，非官方强制
    dataSource: text('data_source').notNull(),
    dataQuality: text('data_quality').notNull().default('official'),
  },
  (t) => [
    index('idx_majors_discipline').on(t.disciplineCode),
    index('idx_majors_category').on(t.categoryCode),
    index('idx_majors_name').on(t.name),
  ]
);

// 5. 高校一级学科评估与双一流建设学科（教育部第四轮评估 5,112 条官方记录 + 第五轮扩展字段）
export const disciplineEvaluations = sqliteTable(
  'discipline_evaluations',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    universityId: integer('university_id').references(() => universities.id, { onDelete: 'cascade' }),
    universityNameRaw: text('university_name_raw').notNull(),
    disciplineCode: text('discipline_code').notNull(), // 一级学科代码，如 0812
    disciplineName: text('discipline_name').notNull(), // 一级学科名称，如 计算机科学与技术
    round: integer('round').notNull().default(4), // 4 = 第四轮(2017)，5 = 第五轮(用户导入)
    grade: text('grade').notNull(), // A+ / A / A- / B+ / B / B- / C+ / C / C-
    gradeRank: integer('grade_rank').notNull(), // 1=A+ ... 9=C-（便于排序）
    dataSource: text('data_source').notNull(),
    dataQuality: text('data_quality').notNull().default('official'),
  },
  (t) => [
    uniqueIndex('uq_disc_eval').on(t.universityNameRaw, t.disciplineCode, t.round),
    index('idx_disc_eval_uni').on(t.universityId),
    index('idx_disc_eval_disc').on(t.disciplineCode),
    index('idx_disc_eval_grade').on(t.gradeRank),
  ]
);

// 6. 院校开设专业（关联表：建设点、校区备注、学费）
export const universityMajors = sqliteTable(
  'university_majors',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    universityId: integer('university_id')
      .notNull()
      .references(() => universities.id, { onDelete: 'cascade' }),
    majorId: integer('major_id')
      .notNull()
      .references(() => majors.id, { onDelete: 'cascade' }),
    isDoubleFirstClassSubject: integer('is_double_first_class_subject', { mode: 'boolean' })
      .notNull()
      .default(false),
    isNationalFirstClass: integer('is_national_first_class', { mode: 'boolean' })
      .notNull()
      .default(false),
    isProvincialFirstClass: integer('is_provincial_first_class', { mode: 'boolean' })
      .notNull()
      .default(false),
    tuitionCny: integer('tuition_cny'),
    notes: text('notes'),
    dataSource: text('data_source').notNull(),
    dataQuality: text('data_quality').notNull().default('imported'),
  },
  (t) => [
    uniqueIndex('uq_uni_major').on(t.universityId, t.majorId),
    index('idx_um_major').on(t.majorId),
  ]
);

// 7. 新高考选科要求（3+1+2 / 3+3）
export const subjectRequirements = sqliteTable(
  'subject_requirements',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    year: integer('year').notNull(),
    provinceCode: text('province_code')
      .notNull()
      .references(() => provinces.code),
    examMode: text('exam_mode').notNull(), // "3+1+2" | "3+3"
    universityId: integer('university_id')
      .notNull()
      .references(() => universities.id, { onDelete: 'cascade' }),
    majorId: integer('major_id').references(() => majors.id, { onDelete: 'set null' }),
    majorNameRaw: text('major_name_raw').notNull(),
    majorGroupCode: text('major_group_code'),
    firstSubject: text('first_subject').notNull(), // 物理 | 历史 | 物理或历史 | 不限
    electiveSubjectsJson: text('elective_subjects_json').notNull().default('[]'), // ["化学"] | ["化学","生物"]
    electiveRule: text('elective_rule').notNull().default('none'), // all | any | none
    requirementText: text('requirement_text').notNull(), // 原始文本：如 "物理和化学"
    dataSource: text('data_source').notNull(),
    dataQuality: text('data_quality').notNull().default('imported'), // official | imported | demo
  },
  (t) => [
    index('idx_subj_req_lookup').on(t.provinceCode, t.year, t.universityId),
    index('idx_subj_req_major').on(t.majorId),
  ]
);

// 8. 历年录取分数与位次
export const admissionScores = sqliteTable(
  'admission_scores',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    year: integer('year').notNull(),
    provinceCode: text('province_code')
      .notNull()
      .references(() => provinces.code),
    universityId: integer('university_id')
      .notNull()
      .references(() => universities.id, { onDelete: 'cascade' }),
    majorId: integer('major_id').references(() => majors.id, { onDelete: 'set null' }),
    majorGroupCode: text('major_group_code'),
    majorNameRaw: text('major_name_raw'), // null 表示院校/专业组投档线
    batch: text('batch').notNull(), // 本科批 / 本科一批 / 本科二批 / 提前批 / 专科批
    track: text('track').notNull(), // 物理类 / 历史类 / 综合 / 理科 / 文科
    subjectReqText: text('subject_req_text'), // 冗余快照，如 "物理+化学" / "不限"
    minScore: integer('min_score').notNull(),
    minRank: integer('min_rank'),
    avgScore: real('avg_score'),
    maxScore: integer('max_score'),
    controlLine: integer('control_line'),
    planCount: integer('plan_count'),
    actualCount: integer('actual_count'),
    tuitionCny: integer('tuition_cny'),
    studyYears: integer('study_years'),
    notes: text('notes'),
    dataSource: text('data_source').notNull(),
    dataQuality: text('data_quality').notNull().default('imported'), // official | imported | demo
  },
  (t) => [
    index('idx_adm_filter').on(t.provinceCode, t.year, t.track, t.batch),
    index('idx_adm_rank').on(t.provinceCode, t.track, t.minRank),
    index('idx_adm_score').on(t.provinceCode, t.track, t.minScore),
    index('idx_adm_uni').on(t.universityId, t.year),
  ]
);

// 9. 一分一段表（分数↔位次换算）
export const scoreRankTables = sqliteTable(
  'score_rank_tables',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    year: integer('year').notNull(),
    provinceCode: text('province_code')
      .notNull()
      .references(() => provinces.code),
    track: text('track').notNull(), // 物理类 / 历史类 / 综合 / 理科 / 文科
    score: integer('score').notNull(),
    countAtScore: integer('count_at_score').notNull(),
    cumulativeRank: integer('cumulative_rank').notNull(),
    dataSource: text('data_source').notNull(),
    dataQuality: text('data_quality').notNull().default('imported'), // official | imported | demo
  },
  (t) => [
    uniqueIndex('uq_score_rank').on(t.year, t.provinceCode, t.track, t.score),
    index('idx_sr_rank').on(t.year, t.provinceCode, t.track, t.cumulativeRank),
  ]
);

// 10. 毕业去向与深造数据
export const graduateOutcomes = sqliteTable(
  'graduate_outcomes',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    universityId: integer('university_id')
      .notNull()
      .references(() => universities.id, { onDelete: 'cascade' }),
    majorId: integer('major_id').references(() => majors.id, { onDelete: 'set null' }),
    year: integer('year').notNull(),
    baoyanRate: real('baoyan_rate'), // 保研率 %
    domesticGradRate: real('domestic_grad_rate'), // 国内升学率 %
    abroadRate: real('abroad_rate'), // 出国出境深造率 %
    employmentRate: real('employment_rate'), // 毕业去向落实率 %
    topIndustriesJson: text('top_industries_json').notNull().default('[]'),
    topEmployersJson: text('top_employers_json').notNull().default('[]'),
    avgStartingSalary: integer('avg_starting_salary'), // 月薪参考（元）
    sourceUrl: text('source_url'),
    dataSource: text('data_source').notNull(),
    dataQuality: text('data_quality').notNull().default('imported'), // official | imported | demo
  },
  (t) => [index('idx_grad_uni').on(t.universityId, t.year)]
);

// 11. 志愿表草稿
export const volunteerPlans = sqliteTable('volunteer_plans', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  provinceCode: text('province_code')
    .notNull()
    .references(() => provinces.code),
  year: integer('year').notNull().default(2026),
  track: text('track').notNull(),
  score: integer('score'),
  rank: integer('rank'),
  selectedSubjectsJson: text('selected_subjects_json').notNull().default('[]'),
  notes: text('notes'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// 12. 志愿表明细项
export const volunteerItems = sqliteTable(
  'volunteer_items',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    planId: integer('plan_id')
      .notNull()
      .references(() => volunteerPlans.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull().default(1),
    tier: text('tier').notNull().default('稳'), // 冲 | 稳 | 保 | 垫
    universityId: integer('university_id')
      .notNull()
      .references(() => universities.id, { onDelete: 'cascade' }),
    majorId: integer('major_id').references(() => majors.id, { onDelete: 'set null' }),
    majorNameRaw: text('major_name_raw'),
    majorGroupCode: text('major_group_code'),
    targetScoreRef: integer('target_score_ref'),
    targetRankRef: integer('target_rank_ref'),
    refYear: integer('ref_year'),
    subjectReqText: text('subject_req_text'),
    notes: text('notes'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_vi_plan').on(t.planId, t.sortOrder)]
);

// 13. 导入审计日志
export const importLogs = sqliteTable('import_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  targetTable: text('target_table').notNull(),
  fileName: text('file_name').notNull(),
  dataQuality: text('data_quality').notNull(),
  totalRows: integer('total_rows').notNull(),
  insertedRows: integer('inserted_rows').notNull(),
  updatedRows: integer('updated_rows').notNull(),
  skippedRows: integer('skipped_rows').notNull(),
  errorsJson: text('errors_json').notNull().default('[]'),
  importedAt: text('imported_at').notNull(),
});
