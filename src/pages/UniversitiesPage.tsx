import React, { useEffect, useState, useCallback } from 'react';
import { api } from '../api';
import type { Province, UniversityItem } from '../types';
import { UniTierBadges, DataQualityBadge, EvalGradeBadge } from '../components/Badges';
import { Search, X, GitCompareArrows, BookmarkPlus, ChevronLeft, ChevronRight } from 'lucide-react';

export function UniversitiesPage({
  provinces,
  compareIds,
  onToggleCompare,
  onAddToPlan,
  onToast,
}: {
  provinces: Province[];
  compareIds: number[];
  onToggleCompare: (id: number, name: string) => void;
  onAddToPlan: (payload: {
    universityId: number;
    universityName: string;
    majorNameRaw?: string | null;
    targetScoreRef?: number | null;
    targetRankRef?: number | null;
    refYear?: number | null;
    subjectReqText?: string | null;
    tier?: '冲' | '稳' | '保' | '垫';
  }) => void;
  onToast: (msg: string) => void;
}) {
  const [items, setItems] = useState<UniversityItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const [q, setQ] = useState('');
  const [province, setProvince] = useState('');
  const [eduLevel, setEduLevel] = useState('本科');
  const [ownership, setOwnership] = useState('');
  const [schoolType, setSchoolType] = useState('普通高校');
  const [category, setCategory] = useState('');
  const [discipline, setDiscipline] = useState('');
  const [is985, setIs985] = useState(false);
  const [is211, setIs211] = useState(false);
  const [isDfc, setIsDfc] = useState(false);

  const [detailId, setDetailId] = useState<number | null>(null);
  const [detail, setDetail] = useState<any>(null);
  const [detailTab, setDetailTab] = useState<'eval' | 'scores' | 'reqs' | 'outcomes'>('eval');

  const fetchList = useCallback(() => {
    setLoading(true);
    api
      .getUniversities({
        q,
        province,
        eduLevel,
        ownership,
        schoolType,
        category,
        discipline,
        is985,
        is211,
        isDoubleFirstClass: isDfc,
        page,
        pageSize: 20,
      })
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
      })
      .catch((e) => onToast(e.message))
      .finally(() => setLoading(false));
  }, [q, province, eduLevel, ownership, schoolType, category, discipline, is985, is211, isDfc, page, onToast]);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  useEffect(() => {
    if (detailId === null) return;
    setDetail(null);
    api.getUniversityDetail(detailId).then(setDetail).catch((e) => onToast(e.message));
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [detailId, onToast]);

  const totalPages = Math.max(1, Math.ceil(total / 20));
  const resetFilters = () => {
    setQ('');
    setProvince('');
    setEduLevel('');
    setOwnership('');
    setSchoolType('');
    setCategory('');
    setDiscipline('');
    setIs985(false);
    setIs211(false);
    setIsDfc(false);
    setPage(1);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">全国高校库</h1>
          <p className="page-desc">
            共收录教育部普通高校、成人高校及军事院校 · 支持按地区、层次、办学性质、985/211/双一流及优势学科检索
          </p>
        </div>
        <div className="page-actions">
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            当前筛选命中 <strong className="tabular">{total.toLocaleString()}</strong> 所
          </span>
          <button className="btn btn-sm" onClick={resetFilters}>
            重置筛选
          </button>
        </div>
      </div>

      <div className="filter-bar">
        <div className="filter-search-box">
          <Search
            size={15}
            color="#768399"
            style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
          />
          <input
            id="uni-search-input"
            className="input"
            style={{ width: '100%', paddingLeft: 32 }}
            placeholder="搜索院校名称、标识码、城市或主管部门…"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <input
          className="input filter-discipline-input"
          placeholder="优势学科 (如 计算机)"
          value={discipline}
          onChange={(e) => {
            setDiscipline(e.target.value);
            setPage(1);
          }}
        />

        <select
          className="select"
          value={province}
          onChange={(e) => {
            setProvince(e.target.value);
            setPage(1);
          }}
        >
          <option value="">全部省市</option>
          {provinces.map((p) => (
            <option key={p.code} value={p.code}>
              {p.shortName}（{p.universityCount}）
            </option>
          ))}
        </select>

        <select
          className="select"
          value={schoolType}
          onChange={(e) => {
            setSchoolType(e.target.value);
            setPage(1);
          }}
        >
          <option value="">全部类型</option>
          <option value="普通高校">普通高校</option>
          <option value="军队院校">军队院校</option>
          <option value="成人高校">成人高校</option>
        </select>

        <select
          className="select"
          value={eduLevel}
          onChange={(e) => {
            setEduLevel(e.target.value);
            setPage(1);
          }}
        >
          <option value="">全部层次</option>
          <option value="本科">本科</option>
          <option value="专科">专科</option>
        </select>

        <select
          className="select"
          value={ownership}
          onChange={(e) => {
            setOwnership(e.target.value);
            setPage(1);
          }}
        >
          <option value="">全部性质</option>
          <option value="公办">公办</option>
          <option value="民办">民办</option>
          <option value="中外合作">中外合作</option>
        </select>

        <select
          className="select"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
        >
          <option value="">全部科类</option>
          {['综合', '理工', '师范', '医药', '财经', '农林', '政法', '语言', '民族', '艺术', '体育', '军事'].map(
            (cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            )
          )}
        </select>

        <div className="chip-group">
          <button
            className={`chip ${is985 ? 'active' : ''}`}
            onClick={() => {
              setIs985(!is985);
              setPage(1);
            }}
          >
            985
          </button>
          <button
            className={`chip ${is211 ? 'active' : ''}`}
            onClick={() => {
              setIs211(!is211);
              setPage(1);
            }}
          >
            211
          </button>
          <button
            className={`chip ${isDfc ? 'active' : ''}`}
            onClick={() => {
              setIsDfc(!isDfc);
              setPage(1);
            }}
          >
            双一流
          </button>
        </div>
      </div>

      <div className="card">
        <div className="table-wrap desktop-only">
          <table className="table">
            <thead>
              <tr>
                <th>院校名称</th>
                <th>省市 / 城市</th>
                <th>标识码</th>
                <th>层次 / 性质 / 类别</th>
                <th>主管部门</th>
                <th>A类学科 (R4)</th>
                <th>保研率参考</th>
                <th style={{ textAlign: 'right' }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 36, color: 'var(--text-muted)' }}>
                    加载中…
                  </td>
                </tr>
              )}
              {!loading && items.length === 0 && (
                <tr>
                  <td colSpan={8} className="empty-state">
                    没有找到符合条件的院校，请放宽筛选条件。
                  </td>
                </tr>
              )}
              {!loading &&
                items.map((u) => {
                  const inCompare = compareIds.includes(u.id);
                  return (
                    <tr key={u.id} className="table-row-click" onClick={() => setDetailId(u.id)}>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{u.name}</div>
                        <div style={{ marginTop: 3 }}>
                          <UniTierBadges
                            is985={u.is985}
                            is211={u.is211}
                            isDoubleFirstClass={u.isDoubleFirstClass}
                            schoolType={u.schoolType}
                          />
                        </div>
                      </td>
                      <td>
                        <span>{u.provinceShort}</span>
                        {u.city && <span style={{ color: 'var(--text-muted)' }}> · {u.city}</span>}
                      </td>
                      <td className="tabular" style={{ color: 'var(--text-secondary)', fontSize: 12.5 }}>
                        {u.moeCode ?? '-'}
                      </td>
                      <td style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        {u.eduLevel ?? '-'} · {u.ownership} · {u.category}
                      </td>
                      <td style={{ fontSize: 12.5, color: 'var(--text-secondary)', maxWidth: 160 }}>
                        {u.authority ?? '-'}
                      </td>
                      <td className="tabular">
                        {u.aTierCount > 0 ? (
                          <span style={{ fontWeight: 600, color: '#991b1b' }}>
                            {u.aTierCount} 个
                            {u.aPlusCount > 0 && (
                              <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: 12 }}>
                                （A+ {u.aPlusCount}）
                              </span>
                            )}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>-</span>
                        )}
                      </td>
                      <td className="tabular">
                        {u.baoyanRate !== null ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <span>{u.baoyanRate.toFixed(1)}%</span>
                            {u.baoyanQuality === 'demo' && <span className="badge badge-demo">演示</span>}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)' }}>-</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'inline-flex', gap: 6 }}>
                          <button
                            className={`btn btn-sm ${inCompare ? 'btn-primary' : ''}`}
                            onClick={() => onToggleCompare(u.id, u.name)}
                            title="加入横向对比"
                          >
                            <GitCompareArrows size={13} />
                            {inCompare ? '已选' : '对比'}
                          </button>
                          <button
                            className="btn btn-sm"
                            onClick={() =>
                              onAddToPlan({
                                universityId: u.id,
                                universityName: u.name,
                                tier: '稳',
                              })
                            }
                            title="加入当前志愿表"
                          >
                            <BookmarkPlus size={13} />
                            加入
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
        <div className="mobile-only mobile-card-list">
          {loading && (
            <div className="empty-state" style={{ padding: 28 }}>加载中…</div>
          )}
          {!loading && items.length === 0 && (
            <div className="empty-state" style={{ padding: 28 }}>
              没有找到符合条件的院校，请放宽筛选条件。
            </div>
          )}
          {!loading &&
            items.map((u) => {
              const inCompare = compareIds.includes(u.id);
              return (
                <div key={u.id} className="mobile-card-item" onClick={() => setDetailId(u.id)}>
                  <div className="mobile-card-top">
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-primary)' }}>
                        {u.name}
                      </div>
                      <div style={{ marginTop: 4 }}>
                        <UniTierBadges
                          is985={u.is985}
                          is211={u.is211}
                          isDoubleFirstClass={u.isDoubleFirstClass}
                          schoolType={u.schoolType}
                        />
                      </div>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {u.provinceShort}{u.city ? `·${u.city}` : ''}
                    </span>
                  </div>
                  <div className="mobile-card-meta">
                    <span>{u.eduLevel ?? '-'} · {u.ownership} · {u.category}</span>
                    {u.aTierCount > 0 && (
                      <span className="tabular" style={{ color: '#991b1b', fontWeight: 600 }}>
                        A类 {u.aTierCount}{u.aPlusCount > 0 ? ` (A+ ${u.aPlusCount})` : ''}
                      </span>
                    )}
                    {u.baoyanRate !== null && (
                      <span className="tabular">
                        保研 {u.baoyanRate.toFixed(1)}%
                        {u.baoyanQuality === 'demo' && <span className="badge badge-demo" style={{ marginLeft: 4 }}>演示</span>}
                      </span>
                    )}
                  </div>
                  <div className="mobile-card-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      className={`btn btn-sm ${inCompare ? 'btn-primary' : ''}`}
                      style={{ flex: 1 }}
                      onClick={() => onToggleCompare(u.id, u.name)}
                    >
                      <GitCompareArrows size={13} />
                      {inCompare ? '已选对比' : '加入对比'}
                    </button>
                    <button
                      className="btn btn-sm"
                      style={{ flex: 1 }}
                      onClick={() =>
                        onAddToPlan({
                          universityId: u.id,
                          universityName: u.name,
                          tier: '稳',
                        })
                      }
                    >
                      <BookmarkPlus size={13} />
                      加入志愿表
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
        <div className="pagination">
          <span>
            第 <strong className="tabular">{page}</strong> / <strong className="tabular">{totalPages}</strong> 页（共 {total.toLocaleString()} 所）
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

      {/* University Detail Slide-Over Drawer */}
      {detailId !== null && (
        <div className="drawer-backdrop" onClick={() => setDetailId(null)}>
          <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div>
                <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
                  {detail?.university?.name ?? '加载中…'}
                </h2>
                {detail?.university && (
                  <div style={{ marginTop: 6, display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <UniTierBadges
                      is985={detail.university.is985}
                      is211={detail.university.is211}
                      isDoubleFirstClass={detail.university.isDoubleFirstClass}
                      schoolType={detail.university.schoolType}
                    />
                    <DataQualityBadge quality={detail.university.dataQuality} />
                    <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      {detail.university.provinceName} · {detail.university.city} · 标识码 {detail.university.moeCode ?? '-'}
                    </span>
                  </div>
                )}
              </div>
              <button className="btn btn-icon" onClick={() => setDetailId(null)}>
                <X size={16} />
              </button>
            </div>

            {detail?.university && (
              <div className="drawer-body">
                <div className="drawer-meta-grid">
                  <div>
                    <div style={{ color: 'var(--text-muted)', fontSize: 11.5 }}>主管部门</div>
                    <div style={{ fontWeight: 600 }}>{detail.university.authority ?? '-'}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)', fontSize: 11.5 }}>层次 / 性质</div>
                    <div style={{ fontWeight: 600 }}>
                      {detail.university.eduLevel ?? '-'} · {detail.university.ownership}
                    </div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted)', fontSize: 11.5 }}>院校类型</div>
                    <div style={{ fontWeight: 600 }}>{detail.university.category}</div>
                  </div>
                </div>

                {detail.university.doubleFirstClassSubjects?.length > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                      第二轮“双一流”建设学科（教育部官方名单）
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {detail.university.doubleFirstClassSubjects.map((s: string) => (
                        <span key={s} className="badge badge-dfc">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="tabs">
                  <button className={`tab-btn ${detailTab === 'eval' ? 'active' : ''}`} onClick={() => setDetailTab('eval')}>
                    学科评估 ({detail.evaluations.length})
                  </button>
                  <button className={`tab-btn ${detailTab === 'scores' ? 'active' : ''}`} onClick={() => setDetailTab('scores')}>
                    历年分数 ({detail.admissionScores.length})
                  </button>
                  <button className={`tab-btn ${detailTab === 'reqs' ? 'active' : ''}`} onClick={() => setDetailTab('reqs')}>
                    选科要求 ({detail.subjectRequirements.length})
                  </button>
                  <button className={`tab-btn ${detailTab === 'outcomes' ? 'active' : ''}`} onClick={() => setDetailTab('outcomes')}>
                    深造就业 ({detail.graduateOutcomes.length})
                  </button>
                </div>

                {detailTab === 'eval' && (
                  <div>
                    {detail.evaluations.length === 0 ? (
                      <div className="empty-state">暂无该校学科评估记录</div>
                    ) : (
                      <div className="table-wrap">
                        <table className="table">
                          <thead>
                            <tr>
                              <th>轮次</th>
                              <th>一级学科</th>
                              <th>代码</th>
                              <th>等级</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.evaluations.map((ev: any) => (
                              <tr key={ev.id}>
                                <td>第{ev.round}轮</td>
                                <td style={{ fontWeight: 500 }}>{ev.disciplineName}</td>
                                <td className="tabular" style={{ color: 'var(--text-muted)' }}>{ev.disciplineCode}</td>
                                <td><EvalGradeBadge grade={ev.grade} /></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {detailTab === 'scores' && (
                  <div>
                    {detail.admissionScores.length === 0 ? (
                      <div className="empty-state">暂无录取分数线记录，请在“数据中心”导入 CSV/Excel</div>
                    ) : (
                      <div className="table-wrap">
                        <table className="table">
                          <thead>
                            <tr>
                              <th>年份/省/科类</th>
                              <th>专业</th>
                              <th>最低分</th>
                              <th>最低位次</th>
                              <th>来源</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.admissionScores.map((s: any) => (
                              <tr key={s.id}>
                                <td style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>{s.year} · {s.provinceShort} · {s.track}</td>
                                <td>{s.majorName ?? '院校/专业组'}</td>
                                <td className="tabular" style={{ fontWeight: 600 }}>{s.minScore}</td>
                                <td className="tabular">{s.minRank ? s.minRank.toLocaleString() : '-'}</td>
                                <td><DataQualityBadge quality={s.dataQuality} /></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {detailTab === 'reqs' && (
                  <div>
                    {detail.subjectRequirements.length === 0 ? (
                      <div className="empty-state">暂无选科要求记录，可在“数据中心”导入官方选科目录</div>
                    ) : (
                      <div className="table-wrap">
                        <table className="table">
                          <thead>
                            <tr>
                              <th>年份/省份</th>
                              <th>专业名称</th>
                              <th>选科要求</th>
                              <th>来源</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.subjectRequirements.map((r: any) => (
                              <tr key={r.id}>
                                <td style={{ fontSize: 12.5, whiteSpace: 'nowrap' }}>{r.year} · {r.provinceShort} ({r.examMode})</td>
                                <td>{r.majorName}</td>
                                <td><span className="badge badge-neutral">{r.requirementText}</span></td>
                                <td><DataQualityBadge quality={r.dataQuality} /></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}

                {detailTab === 'outcomes' && (
                  <div>
                    {detail.graduateOutcomes.length === 0 ? (
                      <div className="empty-state">暂无毕业去向数据，请在“数据中心”导入就业质量报告</div>
                    ) : (
                      detail.graduateOutcomes.map((g: any) => (
                        <div key={g.id} className="card card-pad" style={{ marginBottom: 12 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                            <strong>{g.year} 届毕业去向与深造</strong>
                            <DataQualityBadge quality={g.dataQuality} />
                          </div>
                          <div className="outcome-grid">
                            <div>
                              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>保研率</div>
                              <div className="tabular" style={{ fontSize: 17, fontWeight: 700, color: 'var(--brand)' }}>
                                {g.baoyanRate !== null ? `${g.baoyanRate}%` : '-'}
                              </div>
                            </div>
                            <div>
                              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>国内升学</div>
                              <div className="tabular" style={{ fontSize: 17, fontWeight: 700 }}>
                                {g.domesticGradRate !== null ? `${g.domesticGradRate}%` : '-'}
                              </div>
                            </div>
                            <div>
                              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>出国深造</div>
                              <div className="tabular" style={{ fontSize: 17, fontWeight: 700 }}>
                                {g.abroadRate !== null ? `${g.abroadRate}%` : '-'}
                              </div>
                            </div>
                            <div>
                              <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>去向落实率</div>
                              <div className="tabular" style={{ fontSize: 17, fontWeight: 700, color: '#047857' }}>
                                {g.employmentRate !== null ? `${g.employmentRate}%` : '-'}
                              </div>
                            </div>
                          </div>
                          {g.topIndustries?.length > 0 && (
                            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginBottom: 4 }}>
                              主要行业：{g.topIndustries.join('、')}
                            </div>
                          )}
                          {g.topEmployers?.length > 0 && (
                            <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                              典型雇主：{g.topEmployers.join('、')}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                <div style={{ marginTop: 18, fontSize: 12, color: 'var(--text-muted)' }}>
                  基础数据来源：{detail.university.dataSource}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
