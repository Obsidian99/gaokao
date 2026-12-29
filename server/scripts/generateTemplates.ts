import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { stringify } from 'csv-stringify/sync';
import { PROJECT_ROOT } from '../db/index.js';
import { TEMPLATE_SCHEMAS, type ImportTargetTable } from '../services/importer.js';

export const TEMPLATES_DIR = path.join(PROJECT_ROOT, 'data', 'templates');

export async function generateTemplateExcel(table: ImportTargetTable): Promise<Buffer> {
  const schema = TEMPLATE_SCHEMAS[table];
  const wb = new ExcelJS.Workbook();
  wb.creator = 'gaokao-db';
  wb.created = new Date();

  const safeSheetName = schema.label.replace(/[*?:\\/\[\]]/g, '-').slice(0, 30);
  const sheet = wb.addWorksheet(safeSheetName);
  sheet.columns = schema.columns.map((c) => ({
    header: c.header,
    key: c.key,
    width: Math.max(14, c.header.length * 2.2, c.example.length * 1.4),
  }));

  // Style header row
  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1E3A5F' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
  headerRow.height = 26;

  // Example row
  const exampleObj: Record<string, string> = {};
  for (const c of schema.columns) {
    exampleObj[c.key] = c.example;
  }
  sheet.addRow(exampleObj);

  // Add second sheet with field guide
  const guide = wb.addWorksheet('字段说明');
  guide.columns = [
    { header: '中文列名', key: 'header', width: 18 },
    { header: '英文键名', key: 'key', width: 22 },
    { header: '是否必填', key: 'required', width: 12 },
    { header: '示例值', key: 'example', width: 26 },
    { header: '填写说明', key: 'description', width: 42 },
  ];
  guide.getRow(1).font = { bold: true };
  guide.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE8EEF5' },
  };
  for (const c of schema.columns) {
    guide.addRow({
      header: c.header,
      key: c.key,
      required: c.required ? '必填' : '选填',
      example: c.example,
      description: c.description,
    });
  }

  const ab = await wb.xlsx.writeBuffer();
  return Buffer.from(ab);
}

export function generateTemplateCsv(table: ImportTargetTable): Buffer {
  const schema = TEMPLATE_SCHEMAS[table];
  const headers = schema.columns.map((c) => c.header);
  const example = schema.columns.map((c) => c.example);
  const csv = '\uFEFF' + stringify([headers, example]);
  return Buffer.from(csv, 'utf-8');
}

async function main() {
  fs.mkdirSync(TEMPLATES_DIR, { recursive: true });
  const tables = Object.keys(TEMPLATE_SCHEMAS) as ImportTargetTable[];
  for (const t of tables) {
    const xlsxBuf = await generateTemplateExcel(t);
    fs.writeFileSync(path.join(TEMPLATES_DIR, `${t}.xlsx`), xlsxBuf);
    const csvBuf = generateTemplateCsv(t);
    fs.writeFileSync(path.join(TEMPLATES_DIR, `${t}.csv`), csvBuf);
    console.log(`Generated templates: data/templates/${t}.{xlsx,csv}`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
