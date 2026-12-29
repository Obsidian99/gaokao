import ExcelJS from 'exceljs';
import { stringify } from 'csv-stringify/sync';
import { sqlite } from '../db/index.js';

export interface PlanExportData {
  plan: {
    id: number;
    name: string;
    province_name: string;
    year: number;
    track: string;
    score: number | null;
    rank: number | null;
    selected_subjects_json: string;
    notes: string | null;
  };
  items: Array<{
    sort_order: number;
    tier: string;
    university_name: string;
    moe_code: string | null;
    uni_province: string;
    city: string | null;
    is_985: number;
    is_211: number;
    is_double_first_class: number;
    major_group_code: string | null;
    major_name: string | null;
    subject_req_text: string | null;
    target_score_ref: number | null;
    target_rank_ref: number | null;
    ref_year: number | null;
    notes: string | null;
  }>;
}

export function loadPlanForExport(planId: number): PlanExportData | null {
  const plan = sqlite
    .prepare(
      `SELECT vp.*, p.name AS province_name
       FROM volunteer_plans vp
       JOIN provinces p ON p.code = vp.province_code
       WHERE vp.id = ?`
    )
    .get(planId) as PlanExportData['plan'] | undefined;

  if (!plan) return null;

  const items = sqlite
    .prepare(
      `SELECT
        vi.sort_order, vi.tier, vi.major_group_code, vi.target_score_ref, vi.target_rank_ref, vi.ref_year, vi.subject_req_text, vi.notes,
        COALESCE(vi.major_name_raw, m.name) AS major_name,
        u.name AS university_name, u.moe_code, u.city, u.is_985, u.is_211, u.is_double_first_class,
        p.short_name AS uni_province
       FROM volunteer_items vi
       JOIN universities u ON u.id = vi.university_id
       JOIN provinces p ON p.code = u.province_code
       LEFT JOIN majors m ON m.id = vi.major_id
       WHERE vi.plan_id = ?
       ORDER BY vi.sort_order ASC, vi.id ASC`
    )
    .all(planId) as PlanExportData['items'];

  return { plan, items };
}

export async function exportPlanExcel(planId: number): Promise<{ buffer: Buffer; fileName: string } | null> {
  const data = loadPlanForExport(planId);
  if (!data) return null;

  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet('志愿填报草稿表');

  // Metadata banner
  sheet.mergeCells('A1:L1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = `${data.plan.name}（${data.plan.province_name} · ${data.plan.track} · ${data.plan.year}）`;
  titleCell.font = { bold: true, size: 14, color: { argb: 'FF1E3A5F' } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  sheet.getRow(1).height = 28;

  const subjects = JSON.parse(data.plan.selected_subjects_json || '[]') as string[];
  sheet.mergeCells('A2:L2');
  const metaCell = sheet.getCell('A2');
  metaCell.value = `参考分数：${data.plan.score ?? '-'}    参考位次：${data.plan.rank ?? '-'}    选科组合：${subjects.join('+') || '-'}    备注：${data.plan.notes ?? '-'}`;
  metaCell.font = { size: 10, color: { argb: 'FF4B5563' } };
  sheet.getRow(2).height = 20;

  sheet.addRow([]);

  const headers = [
    '志愿序号',
    '冲稳保',
    '院校名称',
    '院校标识码',
    '省份/城市',
    '办学层次标签',
    '专业组',
    '专业名称',
    '选科要求',
    '参考分数',
    '参考位次',
    '备注',
  ];
  const headerRow = sheet.addRow(headers);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1E3A5F' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
  headerRow.height = 24;

  const tierColors: Record<string, string> = {
    冲: 'FFFEE2E2',
    稳: 'FFDBEAFE',
    保: 'FFDCFCE7',
    垫: 'FFF3F4F6',
  };

  for (const item of data.items) {
    const tags = [
      item.is_985 ? '985' : '',
      item.is_211 ? '211' : '',
      item.is_double_first_class ? '双一流' : '',
    ]
      .filter(Boolean)
      .join('/');

    const row = sheet.addRow([
      item.sort_order,
      item.tier,
      item.university_name,
      item.moe_code ?? '',
      `${item.uni_province}${item.city ? '·' + item.city : ''}`,
      tags || '普通高校',
      item.major_group_code ?? '',
      item.major_name ?? '院校/专业组',
      item.subject_req_text ?? '',
      item.target_score_ref ?? '',
      item.target_rank_ref ?? '',
      item.notes ?? '',
    ]);
    const tierCell = row.getCell(2);
    tierCell.alignment = { horizontal: 'center' };
    tierCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: tierColors[item.tier] ?? 'FFFFFFFF' },
    };
  }

  sheet.columns = [
    { width: 10 },
    { width: 9 },
    { width: 22 },
    { width: 14 },
    { width: 16 },
    { width: 16 },
    { width: 10 },
    { width: 24 },
    { width: 14 },
    { width: 10 },
    { width: 12 },
    { width: 24 },
  ];

  const ab = await wb.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(ab),
    fileName: `${data.plan.name.replace(/[\\/:*?"<>|]/g, '_')}.xlsx`,
  };
}

export function exportPlanCsv(planId: number): { buffer: Buffer; fileName: string } | null {
  const data = loadPlanForExport(planId);
  if (!data) return null;

  const rows: Array<Array<string | number>> = [
    ['志愿序号', '冲稳保', '院校名称', '院校标识码', '省份', '城市', '985', '211', '双一流', '专业组', '专业名称', '选科要求', '参考分数', '参考位次', '参考年份', '备注'],
    ...data.items.map((item) => [
      item.sort_order,
      item.tier,
      item.university_name,
      item.moe_code ?? '',
      item.uni_province,
      item.city ?? '',
      item.is_985 ? '是' : '否',
      item.is_211 ? '是' : '否',
      item.is_double_first_class ? '是' : '否',
      item.major_group_code ?? '',
      item.major_name ?? '',
      item.subject_req_text ?? '',
      item.target_score_ref ?? '',
      item.target_rank_ref ?? '',
      item.ref_year ?? '',
      item.notes ?? '',
    ]),
  ];

  return {
    buffer: Buffer.from('\uFEFF' + stringify(rows), 'utf-8'),
    fileName: `${data.plan.name.replace(/[\\/:*?"<>|]/g, '_')}.csv`,
  };
}
