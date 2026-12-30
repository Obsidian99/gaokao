import React, { useEffect, useState, useRef } from 'react';
import { api } from '../api';
import type { TemplateSchema } from '../types';
import { DataQualityBadge } from '../components/Badges';
import { Download, Upload, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';

export function DataCenterPage({ onToast }: { onToast: (msg: string) => void }) {
  const [templates, setTemplates] = useState<TemplateSchema[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [targetTable, setTargetTable] = useState('admission_scores');
  const [dataQuality, setDataQuality] = useState('official');
  const [uploading, setUploading] = useState(false);
  const [lastResult, setLastResult] = useState<any>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = () => {
    api.getTemplates().then(setTemplates).catch(() => {});
    api.getImportLogs().then(setLogs).catch(() => {});
  };

  useEffect(() => {
    refresh();
  }, []);

  const handleFile = async (file: File) => {
    setUploading(true);
    setLastResult(null);
    try {
      const res = await api.importFile(file, targetTable, dataQuality);
      setLastResult(res);
      onToast(`导入完成：新增 ${res.insertedRows} 行，更新 ${res.updatedRows} 行，跳过 ${res.skippedRows} 行`);
      refresh();
    } catch (e: any) {
      onToast(e.message || '导入失败');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleClearDemo = async () => {
    try {
      const res = await api.clearDemoData();
      onToast(res.message);
      refresh();
    } catch (e: any) {
      onToast(e.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">数据中心 · 模板与批量导入</h1>
          <p className="page-desc">
            下载标准 Excel/CSV 导入模板，批量导入各省官方历年录取线、一分一段表、选科要求、就业报告及第五轮学科评估
          </p>
        </div>
        <div className="page-actions">
          <button className="btn btn-danger" onClick={handleClearDemo}>
            <Trash2 size={14} /> 一键清空演示样本
          </button>
        </div>
      </div>

      {/* Upload importer */}
      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <h2 className="card-title" style={{ marginBottom: 12 }}>批量导入数据（.xlsx / .csv）</h2>
        <div className="form-grid-wide" style={{ marginBottom: 12 }}>
          <div className="field">
            <label>目标数据表</label>
            <select className="select" value={targetTable} onChange={(e) => setTargetTable(e.target.value)}>
              {templates.map((t) => (
                <option key={t.table} value={t.table}>
                  {t.label}（{t.table}）
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>数据口径标签</label>
            <select className="select" value={dataQuality} onChange={(e) => setDataQuality(e.target.value)}>
              <option value="official">官方核验（official）</option>
              <option value="imported">用户导入（imported）</option>
              <option value="demo">演示样本（demo）</option>
            </select>
          </div>
        </div>

        <div
          className={`dropzone ${dragOver ? 'dragover' : ''}`}
          onClick={() => fileRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            const f = e.dataTransfer.files[0];
            if (f) handleFile(f);
          }}
        >
          <Upload size={26} color="#1a365d" style={{ marginBottom: 8 }} />
          <div style={{ fontWeight: 600, fontSize: 14 }}>
            {uploading ? '正在校验并写入 SQLite…' : '点击选择或拖拽 .xlsx / .csv 文件到此处'}
          </div>
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
            支持中文列名或英文键名，自动匹配教育部院校标识码/规范校名并记录审计日志
          </div>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx,.txt"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
            }}
          />
        </div>

        {lastResult && (
          <div
            className="notice"
            style={{
              marginTop: 12,
              marginBottom: 0,
              background: lastResult.skippedRows > 0 ? '#fffbeb' : '#ecfdf5',
              border: `1px solid ${lastResult.skippedRows > 0 ? '#fde68a' : '#a7f3d0'}`,
              color: lastResult.skippedRows > 0 ? '#92400e' : '#065f46',
            }}
          >
            {lastResult.skippedRows > 0 ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
            <div>
              <strong>导入报告（{lastResult.fileName}）：</strong>
              共 {lastResult.totalRows} 行 · 新增 {lastResult.insertedRows} · 更新 {lastResult.updatedRows} · 跳过 {lastResult.skippedRows}
              {lastResult.errors?.length > 0 && (
                <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12.5 }}>
                  {lastResult.errors.slice(0, 5).map((err: string, i: number) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Templates grid */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-header">
          <h2 className="card-title">标准批量导入模板（含字段说明页）</h2>
        </div>
        <div className="table-wrap desktop-only">
          <table className="table">
            <thead>
              <tr>
                <th>模板名称</th>
                <th>表名</th>
                <th>说明与关键字段</th>
                <th style={{ textAlign: 'right' }}>下载</th>
              </tr>
            </thead>
            <tbody>
              {templates.map((t) => (
                <tr key={t.table}>
                  <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{t.label}</td>
                  <td className="tabular" style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{t.table}</td>
                  <td style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    <div>{t.description}</div>
                    <div style={{ marginTop: 4, color: 'var(--text-muted)' }}>
                      必填：{t.columns.filter((c) => c.required).map((c) => c.header).join('、')}
                    </div>
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'inline-flex', gap: 6 }}>
                      <a
                        className="btn btn-sm btn-primary"
                        href={`/api/data/templates/${t.table}?format=xlsx`}
                        style={{ textDecoration: 'none' }}
                      >
                        <Download size={12} /> Excel
                      </a>
                      <a
                        className="btn btn-sm"
                        href={`/api/data/templates/${t.table}?format=csv`}
                        style={{ textDecoration: 'none' }}
                      >
                        <Download size={12} /> CSV
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mobile-only mobile-card-list">
          {templates.map((t) => (
            <div key={t.table} className="mobile-card-item">
              <div className="mobile-card-top">
                <strong style={{ fontSize: 14.5 }}>{t.label}</strong>
                <span className="tabular" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                  {t.table}
                </span>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 5 }}>
                {t.description}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                必填：{t.columns.filter((c) => c.required).map((c) => c.header).join('、')}
              </div>
              <div className="mobile-card-actions">
                <a
                  className="btn btn-sm btn-primary"
                  href={`/api/data/templates/${t.table}?format=xlsx`}
                  style={{ textDecoration: 'none', flex: 1 }}
                >
                  <Download size={13} /> 下载 Excel
                </a>
                <a
                  className="btn btn-sm"
                  href={`/api/data/templates/${t.table}?format=csv`}
                  style={{ textDecoration: 'none', flex: 1 }}
                >
                  <Download size={13} /> 下载 CSV
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Audit logs */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">导入审计日志</h2>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>时间</th>
                <th>目标表</th>
                <th>文件名</th>
                <th>口径</th>
                <th>总行 / 新增 / 更新 / 跳过</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 && (
                <tr>
                  <td colSpan={5} className="empty-state">暂无导入记录。也可通过命令行导入：<code>npm run import -- --table admission_scores --file ./your.xlsx</code></td>
                </tr>
              )}
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="tabular" style={{ fontSize: 12.5 }}>{new Date(l.importedAt).toLocaleString('zh-CN')}</td>
                  <td style={{ fontSize: 12.5 }}>{l.targetTable}</td>
                  <td style={{ fontWeight: 500 }}>{l.fileName}</td>
                  <td><DataQualityBadge quality={l.dataQuality} /></td>
                  <td className="tabular" style={{ fontSize: 12.5 }}>
                    {l.totalRows} / <span style={{ color: '#047857' }}>{l.insertedRows}</span> / {l.updatedRows} /{' '}
                    <span style={{ color: l.skippedRows > 0 ? '#b91c1c' : 'inherit' }}>{l.skippedRows}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
