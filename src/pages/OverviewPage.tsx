import React, { useEffect, useState } from 'react';
import { api } from '../api';
import type { PageKey } from '../types';
import {
  Building2,
  BookOpen,
  Award,
  TrendingUp,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  Database,
} from 'lucide-react';

export function OverviewPage({ onNavigate }: { onNavigate: (p: PageKey) => void }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getStats()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) {
    return (
      <div className="card card-pad">
        <div className="empty-state">正在加载数据库概览统计…</div>
      </div>
    );
  }

  const c = data.counts;
  const topProvinces = data.provinceDistribution.slice(0, 12);
  const maxProv = Math.max(...topProvinces.map((p: any) => p.total), 1);
  const hasDemo = c.demoAdmissionScores > 0 || c.demoScoreRankRows > 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">数据库总览</h1>
          <p className="page-desc">
            单文件 SQLite 关系型数据库 · 已预装教育部官方权威院校、专业目录及学科评估基础数据
          </p>
        </div>
        <div className="page-actions">
          <button className="btn" onClick={() => onNavigate('data-center')}>
            <Database size={15} />
            导入真实分数线 / 模板
          </button>
          <button className="btn btn-primary" onClick={() => onNavigate('recommend')}>
            开始冲稳保分析
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      {hasDemo && (
        <div className="notice notice-demo">
          <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            <strong>数据口径提示：</strong>
            院校名录（{c.universities}所）、2025本科专业目录（{c.majors}种）、第二轮“双一流”（{c.countDoubleFirstClass}所）与第四轮学科评估（{c.disciplineEvals}条）均为<strong>官方权威公开数据</strong>。
            当前库内含少量合成的<strong>演示样本</strong>（录取线 {c.demoAdmissionScores} 条、一分一段 {c.demoScoreRankRows} 条、毕业去向 {c.demoGraduateOutcomes} 条）仅供体验功能；您可在
            <button
              style={{ border: 'none', background: 'none', color: '#92400e', textDecoration: 'underline', cursor: 'pointer', fontWeight: 600, padding: '0 4px', fontFamily: 'inherit' }}
              onClick={() => onNavigate('data-center')}
            >
              数据中心
            </button>
            一键清空并批量导入各省官方真实数据。
          </div>
        </div>
      )}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">
            全国高等学校
            <Building2 size={16} color="#1a365d" />
          </div>
          <div className="kpi-value">{c.universities.toLocaleString()}</div>
          <div className="kpi-sub">
            普通本科 {c.undergradUniversities} · 专科 {c.vocationalUniversities} · 军校 {c.militaryUniversities}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            重点建设高校
            <Award size={16} color="#991b1b" />
          </div>
          <div className="kpi-value">{c.countDoubleFirstClass}</div>
          <div className="kpi-sub">
            985 工程 {c.count985} 所 · 211 工程 {c.count211} 所 · 双一流 {c.countDoubleFirstClass} 所
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            2025 本科专业目录
            <BookOpen size={16} color="#1d4ed8" />
          </div>
          <div className="kpi-value">{c.majors.toLocaleString()}</div>
          <div className="kpi-sub">
            {c.disciplines} 大学科门类 · {c.majorCategories} 个专业类
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            学科评估 & 录取数据
            <TrendingUp size={16} color="#047857" />
          </div>
          <div className="kpi-value">{c.disciplineEvals.toLocaleString()}</div>
          <div className="kpi-sub">
            第四轮学科评估 · 分数线 {c.admissionScores} 条 · 一分一段 {c.scoreRankRows} 条
          </div>
        </div>
      </div>

      <div className="two-col" style={{ marginBottom: 16 }}>
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">各省市高校数量 Top 12</h2>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>含本科、专科、成人及军校</span>
          </div>
          <div className="card-pad">
            {topProvinces.map((p: any) => (
              <div className="bar-row" key={p.code}>
                <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{p.shortName}</span>
                <div className="bar-track">
                  <div className="bar-fill" style={{ width: `${(p.total / maxProv) * 100}%` }} />
                </div>
                <span className="tabular" style={{ textAlign: 'right', color: 'var(--text-secondary)', fontWeight: 600 }}>
                  {p.total}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">数据模块与权威来源清单</h2>
            <span className="badge badge-official">SQLite WAL</span>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>核心模块</th>
                  <th>数据规模</th>
                  <th>来源与口径</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ fontWeight: 500 }}>院校基础信息</td>
                  <td className="tabular">{c.universities} 所</td>
                  <td>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12.5 }}>
                      <CheckCircle2 size={13} color="#047857" /> 教育部名单（2026-06-17）+ 军校
                    </span>
                  </td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 500 }}>985 / 211 / 双一流</td>
                  <td className="tabular">39 / 115 / 147</td>
                  <td style={{ fontSize: 12.5 }}>教研函〔2022〕1号第二轮官方名单</td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 500 }}>本科专业目录</td>
                  <td className="tabular">{c.majors} 种</td>
                  <td style={{ fontSize: 12.5 }}>教育部《本科专业目录（2025年）》</td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 500 }}>一级学科评估</td>
                  <td className="tabular">{c.disciplineEvals} 条</td>
                  <td style={{ fontSize: 12.5 }}>第四轮官方结果（支持导入第五轮）</td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 500 }}>历年录取分数线</td>
                  <td className="tabular">{c.admissionScores} 条</td>
                  <td>
                    <span className="badge badge-demo">模板已就绪 / 含演示样本</span>
                  </td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 500 }}>一分一段表</td>
                  <td className="tabular">{c.scoreRankRows} 条</td>
                  <td>
                    <span className="badge badge-demo">模板已就绪 / 含演示样本</span>
                  </td>
                </tr>
                <tr>
                  <td style={{ fontWeight: 500 }}>志愿表草稿</td>
                  <td className="tabular">{c.volunteerPlans} 份</td>
                  <td style={{ fontSize: 12.5 }}>支持排序、分层与 Excel/CSV 导出</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card card-pad">
        <h2 className="card-title" style={{ marginBottom: 12 }}>普通高校类型分布</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {data.categoryDistribution.map((item: any) => (
            <div
              key={item.category}
              style={{
                padding: '8px 14px',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-hover)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{item.category}</span>
              <span className="tabular" style={{ fontSize: 13, fontWeight: 700, color: 'var(--brand)' }}>
                {item.count}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
