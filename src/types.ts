export type PageKey =
  | 'overview'
  | 'universities'
  | 'majors'
  | 'recommend'
  | 'score-rank'
  | 'compare'
  | 'plans'
  | 'data-center';

export interface Province {
  code: string;
  name: string;
  shortName: string;
  region: string;
  examMode: string;
  reformYear: number | null;
  defaultBatches: string[];
  universityCount: number;
  admissionCount: number;
  scoreRankCount: number;
}

export interface UniversityItem {
  id: number;
  moeCode: string | null;
  name: string;
  provinceCode: string;
  provinceName: string;
  provinceShort: string;
  city: string | null;
  authority: string | null;
  eduLevel: string | null;
  ownership: string;
  schoolType: string;
  category: string;
  is985: boolean;
  is211: boolean;
  isDoubleFirstClass: boolean;
  doubleFirstClassSubjects: string[];
  aPlusCount: number;
  aTierCount: number;
  evalCount: number;
  baoyanRate: number | null;
  baoyanQuality: string | null;
  remark: string | null;
  dataSource: string;
  dataQuality: string;
}

export interface DisciplineNode {
  code: string;
  name: string;
  majorCount: number;
  categories: Array<{ code: string; name: string; majorCount: number }>;
}

export interface MajorItem {
  id: number;
  code: string;
  name: string;
  eduLevel: string;
  disciplineCode: string;
  disciplineName: string;
  categoryCode: string;
  categoryName: string;
  degree: string | null;
  durationYears: number;
  isSpecial: boolean;
  isNationalControl: boolean;
  note: string | null;
  overview: string | null;
  recommendedSubjects: string | null;
  dfcUniCount: number;
  hasProfile: boolean;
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
  rankDelta: number | null;
  scoreDelta: number | null;
  dataQuality: string;
  dataSource: string;
  baoyanRate: number | null;
}

export interface VolunteerPlanSummary {
  id: number;
  name: string;
  provinceCode: string;
  provinceName: string;
  provinceShort: string;
  year: number;
  track: string;
  score: number | null;
  rank: number | null;
  selectedSubjects: string[];
  notes: string | null;
  itemCount: number;
  chongCount: number;
  wenCount: number;
  baoCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface VolunteerPlanItem {
  id: number;
  planId: number;
  sortOrder: number;
  tier: '冲' | '稳' | '保' | '垫';
  universityId: number;
  universityName: string;
  moeCode: string | null;
  uniProvince: string;
  city: string | null;
  ownership: string;
  is985: boolean;
  is211: boolean;
  isDoubleFirstClass: boolean;
  majorId: number | null;
  majorCode: string | null;
  majorName: string | null;
  majorGroupCode: string | null;
  targetScoreRef: number | null;
  targetRankRef: number | null;
  refYear: number | null;
  subjectReqText: string | null;
  notes: string | null;
}

export interface TemplateSchema {
  table: string;
  label: string;
  description: string;
  columns: Array<{
    key: string;
    header: string;
    required: boolean;
    example: string;
    description: string;
  }>;
}
