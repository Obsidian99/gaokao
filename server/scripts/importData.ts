import fs from 'node:fs';
import path from 'node:path';
import { ensureSchema } from '../db/init.js';
import {
  importBuffer,
  TEMPLATE_SCHEMAS,
  type DataQuality,
  type ImportTargetTable,
} from '../services/importer.js';

function getArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 ? process.argv[idx + 1] : undefined;
}

async function main() {
  const table = getArg('--table') as ImportTargetTable | undefined;
  const filePath = getArg('--file');
  const quality = (getArg('--quality') as DataQuality | undefined) ?? 'official';

  if (!table || !filePath || !(table in TEMPLATE_SCHEMAS)) {
    console.error(
      '用法: npm run import -- --table <表名> --file <文件路径(.csv/.xlsx)> [--quality official|imported|demo]'
    );
    console.error('可选表名:', Object.keys(TEMPLATE_SCHEMAS).join(', '));
    process.exit(1);
  }

  ensureSchema();
  const absPath = path.resolve(filePath);
  const buffer = fs.readFileSync(absPath);
  const result = await importBuffer({
    buffer,
    fileName: path.basename(absPath),
    targetTable: table,
    dataQuality: quality,
  });

  console.log('=== 导入完成 ===');
  console.log(JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error('导入失败:', err);
  process.exit(1);
});
