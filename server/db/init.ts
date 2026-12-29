import { sqlite } from './index.js';

/**
 * Idempotent DDL initializer matching server/db/schema.ts.
 * Ensures the SQLite database works cleanly on first boot without manual migrations.
 */
export function ensureSchema() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS provinces (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      short_name TEXT NOT NULL,
      region TEXT NOT NULL,
      exam_mode TEXT NOT NULL,
      default_batches_json TEXT NOT NULL DEFAULT '[]',
      reform_year INTEGER
    );

    CREATE TABLE IF NOT EXISTS universities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      moe_code TEXT UNIQUE,
      name TEXT NOT NULL UNIQUE,
      province_code TEXT NOT NULL REFERENCES provinces(code),
      city TEXT,
      authority TEXT,
      edu_level TEXT,
      ownership TEXT NOT NULL,
      school_type TEXT NOT NULL DEFAULT '普通高校',
      category TEXT NOT NULL DEFAULT '其他',
      is_985 INTEGER NOT NULL DEFAULT 0,
      is_211 INTEGER NOT NULL DEFAULT 0,
      is_double_first_class INTEGER NOT NULL DEFAULT 0,
      double_first_class_subjects_json TEXT NOT NULL DEFAULT '[]',
      website TEXT,
      admission_url TEXT,
      remark TEXT,
      data_source TEXT NOT NULL,
      data_quality TEXT NOT NULL DEFAULT 'official',
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_uni_province ON universities(province_code);
    CREATE INDEX IF NOT EXISTS idx_uni_level_owner ON universities(edu_level, ownership);
    CREATE INDEX IF NOT EXISTS idx_uni_tier ON universities(is_985, is_211, is_double_first_class);
    CREATE INDEX IF NOT EXISTS idx_uni_type ON universities(school_type);

    CREATE TABLE IF NOT EXISTS major_disciplines (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      level TEXT NOT NULL,
      parent_code TEXT,
      edu_level TEXT NOT NULL DEFAULT '本科'
    );

    CREATE TABLE IF NOT EXISTS majors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      edu_level TEXT NOT NULL DEFAULT '本科',
      discipline_code TEXT NOT NULL REFERENCES major_disciplines(code),
      category_code TEXT NOT NULL REFERENCES major_disciplines(code),
      degree TEXT,
      duration_years INTEGER NOT NULL DEFAULT 4,
      is_special INTEGER NOT NULL DEFAULT 0,
      is_national_control INTEGER NOT NULL DEFAULT 0,
      note TEXT,
      overview TEXT,
      core_courses_json TEXT NOT NULL DEFAULT '[]',
      postgrad_directions_json TEXT NOT NULL DEFAULT '[]',
      career_industries_json TEXT NOT NULL DEFAULT '[]',
      typical_jobs_json TEXT NOT NULL DEFAULT '[]',
      recommended_subjects TEXT,
      data_source TEXT NOT NULL,
      data_quality TEXT NOT NULL DEFAULT 'official'
    );
    CREATE INDEX IF NOT EXISTS idx_majors_discipline ON majors(discipline_code);
    CREATE INDEX IF NOT EXISTS idx_majors_category ON majors(category_code);
    CREATE INDEX IF NOT EXISTS idx_majors_name ON majors(name);

    CREATE TABLE IF NOT EXISTS discipline_evaluations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      university_id INTEGER REFERENCES universities(id) ON DELETE CASCADE,
      university_name_raw TEXT NOT NULL,
      discipline_code TEXT NOT NULL,
      discipline_name TEXT NOT NULL,
      round INTEGER NOT NULL DEFAULT 4,
      grade TEXT NOT NULL,
      grade_rank INTEGER NOT NULL,
      data_source TEXT NOT NULL,
      data_quality TEXT NOT NULL DEFAULT 'official'
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_disc_eval ON discipline_evaluations(university_name_raw, discipline_code, round);
    CREATE INDEX IF NOT EXISTS idx_disc_eval_uni ON discipline_evaluations(university_id);
    CREATE INDEX IF NOT EXISTS idx_disc_eval_disc ON discipline_evaluations(discipline_code);
    CREATE INDEX IF NOT EXISTS idx_disc_eval_grade ON discipline_evaluations(grade_rank);

    CREATE TABLE IF NOT EXISTS university_majors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      university_id INTEGER NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
      major_id INTEGER NOT NULL REFERENCES majors(id) ON DELETE CASCADE,
      is_double_first_class_subject INTEGER NOT NULL DEFAULT 0,
      is_national_first_class INTEGER NOT NULL DEFAULT 0,
      is_provincial_first_class INTEGER NOT NULL DEFAULT 0,
      tuition_cny INTEGER,
      notes TEXT,
      data_source TEXT NOT NULL,
      data_quality TEXT NOT NULL DEFAULT 'imported'
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_uni_major ON university_majors(university_id, major_id);
    CREATE INDEX IF NOT EXISTS idx_um_major ON university_majors(major_id);

    CREATE TABLE IF NOT EXISTS subject_requirements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      year INTEGER NOT NULL,
      province_code TEXT NOT NULL REFERENCES provinces(code),
      exam_mode TEXT NOT NULL,
      university_id INTEGER NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
      major_id INTEGER REFERENCES majors(id) ON DELETE SET NULL,
      major_name_raw TEXT NOT NULL,
      major_group_code TEXT,
      first_subject TEXT NOT NULL,
      elective_subjects_json TEXT NOT NULL DEFAULT '[]',
      elective_rule TEXT NOT NULL DEFAULT 'none',
      requirement_text TEXT NOT NULL,
      data_source TEXT NOT NULL,
      data_quality TEXT NOT NULL DEFAULT 'imported'
    );
    CREATE INDEX IF NOT EXISTS idx_subj_req_lookup ON subject_requirements(province_code, year, university_id);
    CREATE INDEX IF NOT EXISTS idx_subj_req_major ON subject_requirements(major_id);

    CREATE TABLE IF NOT EXISTS admission_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      year INTEGER NOT NULL,
      province_code TEXT NOT NULL REFERENCES provinces(code),
      university_id INTEGER NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
      major_id INTEGER REFERENCES majors(id) ON DELETE SET NULL,
      major_group_code TEXT,
      major_name_raw TEXT,
      batch TEXT NOT NULL,
      track TEXT NOT NULL,
      subject_req_text TEXT,
      min_score INTEGER NOT NULL,
      min_rank INTEGER,
      avg_score REAL,
      max_score INTEGER,
      control_line INTEGER,
      plan_count INTEGER,
      actual_count INTEGER,
      tuition_cny INTEGER,
      study_years INTEGER,
      notes TEXT,
      data_source TEXT NOT NULL,
      data_quality TEXT NOT NULL DEFAULT 'imported'
    );
    CREATE INDEX IF NOT EXISTS idx_adm_filter ON admission_scores(province_code, year, track, batch);
    CREATE INDEX IF NOT EXISTS idx_adm_rank ON admission_scores(province_code, track, min_rank);
    CREATE INDEX IF NOT EXISTS idx_adm_score ON admission_scores(province_code, track, min_score);
    CREATE INDEX IF NOT EXISTS idx_adm_uni ON admission_scores(university_id, year);

    CREATE TABLE IF NOT EXISTS score_rank_tables (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      year INTEGER NOT NULL,
      province_code TEXT NOT NULL REFERENCES provinces(code),
      track TEXT NOT NULL,
      score INTEGER NOT NULL,
      count_at_score INTEGER NOT NULL,
      cumulative_rank INTEGER NOT NULL,
      data_source TEXT NOT NULL,
      data_quality TEXT NOT NULL DEFAULT 'imported'
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_score_rank ON score_rank_tables(year, province_code, track, score);
    CREATE INDEX IF NOT EXISTS idx_sr_rank ON score_rank_tables(year, province_code, track, cumulative_rank);

    CREATE TABLE IF NOT EXISTS graduate_outcomes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      university_id INTEGER NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
      major_id INTEGER REFERENCES majors(id) ON DELETE SET NULL,
      year INTEGER NOT NULL,
      baoyan_rate REAL,
      domestic_grad_rate REAL,
      abroad_rate REAL,
      employment_rate REAL,
      top_industries_json TEXT NOT NULL DEFAULT '[]',
      top_employers_json TEXT NOT NULL DEFAULT '[]',
      avg_starting_salary INTEGER,
      source_url TEXT,
      data_source TEXT NOT NULL,
      data_quality TEXT NOT NULL DEFAULT 'imported'
    );
    CREATE INDEX IF NOT EXISTS idx_grad_uni ON graduate_outcomes(university_id, year);

    CREATE TABLE IF NOT EXISTS volunteer_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      province_code TEXT NOT NULL REFERENCES provinces(code),
      year INTEGER NOT NULL DEFAULT 2026,
      track TEXT NOT NULL,
      score INTEGER,
      rank INTEGER,
      selected_subjects_json TEXT NOT NULL DEFAULT '[]',
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS volunteer_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plan_id INTEGER NOT NULL REFERENCES volunteer_plans(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL DEFAULT 1,
      tier TEXT NOT NULL DEFAULT '稳',
      university_id INTEGER NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
      major_id INTEGER REFERENCES majors(id) ON DELETE SET NULL,
      major_name_raw TEXT,
      major_group_code TEXT,
      target_score_ref INTEGER,
      target_rank_ref INTEGER,
      ref_year INTEGER,
      subject_req_text TEXT,
      notes TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_vi_plan ON volunteer_items(plan_id, sort_order);

    CREATE TABLE IF NOT EXISTS import_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target_table TEXT NOT NULL,
      file_name TEXT NOT NULL,
      data_quality TEXT NOT NULL,
      total_rows INTEGER NOT NULL,
      inserted_rows INTEGER NOT NULL,
      updated_rows INTEGER NOT NULL,
      skipped_rows INTEGER NOT NULL,
      errors_json TEXT NOT NULL DEFAULT '[]',
      imported_at TEXT NOT NULL
    );
  `);
}
