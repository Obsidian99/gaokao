import React, { useEffect, useState, useCallback } from 'react';
import { api } from '../api';
import type { DisciplineNode, MajorItem } from '../types';
import { EvalGradeBadge, DataQualityBadge } from '../components/Badges';
import { Search, X, ChevronDown, ChevronRight, ChevronLeft } from 'lucide-react';

export function MajorsPage({ onToast }: { onToast: (msg: string) => void }) {
  const [tree, setTree] = useState<DisciplineNode[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ '08': true });
  const [disciplineCode, setDisciplineCode] = useState('');
  const [categoryCode, setCategoryCode] = useState('');
  const [q, setQ] = useState('');
  const [isSpecial, setIsSpecial] = useState(false);
  const [isNationalControl, setIsNationalControl] = useState(false);

  const [items, setItems] = useState<MajorItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const [detailId, setDetailId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [treeOpen, setTreeOpen] = useState(false);

  useEffect(() => {
    api.getDisciplines().then(setTree).catch((e) => onToast(e.message));
  }, [onToast]);

  const fetchMajors = useCallback(() => {
    setLoading(true);
    api
      .getMajors({
        q,
        disciplineCode,
        categoryCode,
        isSpecial,
        isNationalControl,
        page,
        pageSize: 25,
      })
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
      })
      .catch((e) => onToast(e.message))
      .finally(() => setLoading(false));
  }, [q, disciplineCode, categoryCode, isSpecial, isNationalControl, page, onToast]);

  useEffect(() => {
    fetchMajors();
  }, [fetchMajors]);

  useEffect(() => {
    if (detailId === null) return;
    setDetail(null);
    api.getMajorDetail(detailId).then(setDetail).catch((e) => onToast(e.message));
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [detailId, onToast]);

  const totalPages = Math.max(1, Math.ceil(total / 25));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">本科专业目录（2025年）</h1>
          <p className="page-desc">
            完整收录教育部《普通高等学校本科专业目录（2025年）》12 门类、93 专业类、845 种专业 · 联动第四轮学科评估与双一流名单
          </p>
        </div>
        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          当前命中 <strong className="tabular">{total}</strong> 种专业
        </span>
      </div>

      <div className="majors-layout">
        {/* Left discipline tree */}
        <div className="card">
          <div className="card-header" style={{ padding: '12px 14px' }}>
            <h2 className="card-title">
              学科门类树
              {(disciplineCode || categoryCode) && (
                <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--text-muted)', marginLeft: 6 }}>
                  （已筛选）
                </span>
              )}
            </h2>
            <div style={{ display: 'flex', gap: 6 }}>
              {(disciplineCode || categoryCode) && (
                <button
                  className="btn btn-sm"
                  onClick={() => {
                    setDisciplineCode('');
                    setCategoryCode('');
                    setPage(1);
                  }}
                >
                  全部
                </button>
              )}
              <button
                className="btn btn-sm tree-toggle-btn"
                onClick={() => setTreeOpen((v) => !v)}
              >
                {treeOpen ? '收起' : '展开筛选'}
                <ChevronDown
                  size={14}
                  style={{ transform: treeOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s' }}
                />
              </button>
            </div>
          </div>
          <div className={`tree-list tree-panel-body ${treeOpen ? 'open' : ''}`}>
            {tree.map((node) => {
              const isOpen = Boolean(expanded[node.code]);
              const isActive = disciplineCode === node.code && !categoryCode;
              return (
                <div key={node.code}>
                  <button
                    className={`tree-root-btn ${isActive ? 'active' : ''}`}
                    onClick={() => {
                      setExpanded((prev) => ({ ...prev, [node.code]: !prev[node.code] }));
                      setDisciplineCode(node.code);
                      setCategoryCode('');
                      setPage(1);
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      {node.code} {node.name}
                    </span>
                    <span className="tabular" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      {node.majorCount}
                    </span>
                  </button>
                  {isOpen &&
                    node.categories.map((cat) => (
                      <button
                        key={cat.code}
                        className={`tree-child-btn ${categoryCode === cat.code ? 'active' : ''}`}
                        onClick={() => {
                          setDisciplineCode(node.code);
                          setCategoryCode(cat.code);
                          setPage(1);
                          setTreeOpen(false);
                        }}
                      >
                        <span>{cat.name}</span>
                        <span className="tabular" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {cat.majorCount}
                        </span>
                      </button>
                    ))}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right majors list */}
        <div>
          <div className="filter-bar">
            <div className="filter-search-box">
              <Search
                size={15}
                color="#768399"
                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                className="input"
                style={{ width: '100%', paddingLeft: 32 }}
                placeholder="搜索专业名称、代码（如 080901）或简介关键词…"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div className="chip-group">
              <button
                className={`chip ${isSpecial ? 'active' : ''}`}
                onClick={() => {
                  setIsSpecial(!isSpecial);
                  setPage(1);
                }}
              >
                特设专业 (T)
              </button>
              <button
                className={`chip ${isNationalControl ? 'active' : ''}`}
                onClick={() => {
                  setIsNationalControl(!isNationalControl);
                  setPage(1);
                }}
              >
                国控布点 (K)
              </button>
            </div>
          </div>

          <div className="card">
            <div className="table-wrap desktop-only">
              <table className="table">
                <thead>
                  <tr>
                    <th>专业代码</th>
                    <th>专业名称</th>
                    <th>门类 / 专业类</th>
                    <th>学位 / 学制</th>
                    <th>选科参考</th>
                    <th>双一流布点</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)' }}>
                        加载中…
                      </td>
                    </tr>
                  )}
                  {!loading &&
                    items.map((m) => (
                      <tr key={m.id} className="table-row-click" onClick={() => setDetailId(m.id)}>
                        <td className="tabular" style={{ color: 'var(--text-secondary)', fontSize: 12.5 }}>
                          {m.code}
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <strong style={{ color: 'var(--text-primary)' }}>{m.name}</strong>
                            {m.isSpecial && <span className="badge badge-neutral">T特设</span>}
                            {m.isNationalControl && <span className="badge badge-985">K国控</span>}
                          </div>
                        </td>
                        <td style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                          {m.disciplineName} · {m.categoryName}
                        </td>
                        <td style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                          {m.degree || '-'} / {m.durationYears}年
                        </td>
                        <td style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                          {m.recommendedSubjects ?? '-'}
                        </td>
                        <td className="tabular">
                          {m.dfcUniCount > 0 ? (
                            <span className="badge badge-dfc">{m.dfcUniCount} 所</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <div className="mobile-only mobile-card-list">
              {loading && (
                <div className="empty-state" style={{ padding: 28 }}>加载中…</div>
              )}
              {!loading && items.length === 0 && (
                <div className="empty-state" style={{ padding: 28 }}>没有找到符合条件的专业。</div>
              )}
              {!loading &&
                items.map((m) => (
                  <div key={m.id} className="mobile-card-item" onClick={() => setDetailId(m.id)}>
                    <div className="mobile-card-top">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: 15, color: 'var(--text-primary)' }}>{m.name}</strong>
                        {m.isSpecial && <span className="badge badge-neutral">T特设</span>}
                        {m.isNationalControl && <span className="badge badge-985">K国控</span>}
                      </div>
                      <span className="tabular" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {m.code}
                      </span>
                    </div>
                    <div className="mobile-card-meta">
                      <span>{m.disciplineName} · {m.categoryName}</span>
                      <span>{m.degree || '-'} / {m.durationYears}年</span>
                      {m.dfcUniCount > 0 && <span className="badge badge-dfc">双一流 {m.dfcUniCount}所</span>}
                    </div>
                    {m.recommendedSubjects && (
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 5 }}>
                        选科参考：{m.recommendedSubjects}
                      </div>
                    )}
                  </div>
                ))}
            </div>
            <div className="pagination">
              <span>
                第 <strong className="tabular">{page}</strong> / <strong className="tabular">{totalPages}</strong> 页
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="btn btn-sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft size={14} /> 上一页
                </button>
                <button className="btn btn-sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  下一页 <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Major Detail Drawer */}
      {detailId !== null && (
        <div className="drawer-backdrop" onClick={() => setDetailId(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div>
                <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
                  {detail?.major?.name ?? '加载中…'}
                </h2>
                {detail?.major && (
                  <div style={{ marginTop: 6, fontSize: 12.5, color: 'var(--text-muted)', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span className="tabular">代码 {detail.major.code}</span>
                    <span>{detail.major.disciplineName} / {detail.major.categoryName}</span>
                    <span>授予 {detail.major.degree || '-'} 学士 · {detail.major.durationYears} 年</span>
                  </div>
                )}
              </div>
              <button className="btn btn-icon" onClick={() => setDetailId(null)}>
                <X size={16} />
              </button>
            </div>
            {detail?.major && (
              <div className="drawer-body">
                {detail.major.note && (
                  <div className="notice notice-info">{detail.major.note}</div>
                )}
                {detail.major.overview && (
                  <div style={{ marginBottom: 16 }}>
                    <h3 style={{ fontSize: 13.5, margin: '0 0 6px' }}>专业简介</h3>
                    <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 13.5 }}>
                      {detail.major.overview}
                    </p>
                  </div>
                )}
                {detail.major.recommendedSubjects && (
                  <div style={{ marginBottom: 16 }}>
                    <h3 style={{ fontSize: 13.5, margin: '0 0 6px' }}>典型选科参考（具体以目标省当年招生计划为准）</h3>
                    <span className="badge badge-neutral">{detail.major.recommendedSubjects}</span>
                  </div>
                )}
                {detail.major.coreCourses?.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <h3 style={{ fontSize: 13.5, margin: '0 0 6px' }}>核心课程</h3>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {detail.major.coreCourses.map((c: string) => (
                        <span key={c} className="badge badge-neutral">{c}</span>
                      ))}
                    </div>
                  </div>
                )}
                {(detail.major.postgradDirections?.length > 0 || detail.major.careerIndustries?.length > 0) && (
                  <div className="two-col" style={{ marginBottom: 16 }}>
                    <div className="card card-pad">
                      <h3 style={{ fontSize: 13, margin: '0 0 6px' }}>常见考研/深造方向</h3>
                      <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                        {detail.major.postgradDirections.join('、') || '-'}
                      </div>
                    </div>
                    <div className="card card-pad">
                      <h3 style={{ fontSize: 13, margin: '0 0 6px' }}>主要就业行业与岗位</h3>
                      <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                        {[...detail.major.careerIndustries, ...detail.major.typicalJobs].join('、') || '-'}
                      </div>
                    </div>
                  </div>
                )}

                {detail.evalRankings?.length > 0 && (
                  <div style={{ marginBottom: 18 }}>
                    <h3 style={{ fontSize: 13.5, margin: '0 0 8px' }}>
                      对应一级学科第四轮评估高校（前 {detail.evalRankings.length} 所）
                    </h3>
                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>高校名称</th>
                            <th>评估学科</th>
                            <th>省份</th>
                            <th>等级</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.evalRankings.map((ev: any, idx: number) => (
                            <tr key={idx}>
                              <td style={{ fontWeight: 500 }}>{ev.universityName}</td>
                              <td style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>{ev.disciplineName}</td>
                              <td style={{ fontSize: 12.5 }}>{ev.provinceShort ?? '-'}</td>
                              <td><EvalGradeBadge grade={ev.grade} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {detail.admissionScores?.length > 0 && (
                  <div>
                    <h3 style={{ fontSize: 13.5, margin: '0 0 8px' }}>库内相关录取分数参考</h3>
                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>高校</th>
                            <th>省份/年份</th>
                            <th>最低分</th>
                            <th>位次</th>
                            <th>来源</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.admissionScores.map((s: any) => (
                            <tr key={s.id}>
                              <td style={{ fontWeight: 500 }}>{s.universityName}</td>
                              <td style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>{s.provinceShort} · {s.year}</td>
                              <td className="tabular" style={{ fontWeight: 600 }}>{s.minScore}</td>
                              <td className="tabular">{s.minRank ? s.minRank.toLocaleString() : '-'}</td>
                              <td><DataQualityBadge quality={s.dataQuality} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
