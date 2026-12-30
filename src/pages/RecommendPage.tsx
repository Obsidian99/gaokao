import React, { useEffect, useState, useCallback } from 'react';
import { api } from '../api';
import type { Province, RecommendItem } from '../types';
import { UniTierBadges, TierBadge, DataQualityBadge } from '../components/Badges';
import { BookmarkPlus, AlertTriangle, CheckCircle2, XCircle, Sparkles } from 'lucide-react';

const ALL_ELECTIVES = ['化学', '生物', '思想政治', '地理', '技术'];

export function RecommendPage({
  provinces,
  onAddToPlan,
  onToast,
}: {
  provinces: Province[];
  onAddToPlan: (payload: {
    universityId: number;
    universityName: string;
    majorId?: number | null;
    majorNameRaw?: string | null;
    majorGroupCode?: string | null;
    targetScoreRef?: number | null;
    targetRankRef?: number | null;
    refYear?: number | null;
    subjectReqText?: string | null;
    tier: '冲' | '稳' | '保' | '垫';
  }) => void;
  onToast: (msg: string) => void;
}) {
  const [provinceCode, setProvinceCode] = useState('32');
  const [track, setTrack] = useState('物理类');
  const [mode, setMode] = useState<'score' | 'rank'>('score');
  const [score, setScore] = useState('630');
  const [rank, setRank] = useState('');
  const [firstSubject, setFirstSubject] = useState('物理');
  const [electives, setElectives] = useState<string[]>(['化学', '生物']);
  const [keyword, setKeyword] = useState('');
  const [only985, setOnly985] = useState(false);
  const [only211, setOnly211] = useState(false);
  const [onlyDfc, setOnlyDfc] = useState(false);
  const [includeDemo, setIncludeDemo] = useState(true);
  const [onlyCompatible, setOnlyCompatible] = useState(true);
  const [tierFilter, setTierFilter] = useState<string>('');

  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const selectedProv = provinces.find((p) => p.code === provinceCode);
  const is33 = selectedProv?.examMode === '3+3';

  useEffect(() => {
    if (is33) {
      setTrack('综合');
    } else if (track === '综合') {
      setTrack(firstSubject === '历史' ? '历史类' : '物理类');
    }
  }, [is33, firstSubject, track]);

  const toggleElective = (subj: string) => {
    setElectives((prev) => {
      if (prev.includes(subj)) return prev.filter((s) => s !== subj);
      const maxCount = is33 ? 3 : 2;
      if (prev.length >= maxCount) return [...prev.slice(1), subj];
      return [...prev, subj];
    });
  };

  const runSearch = useCallback(() => {
    setLoading(true);
    const chosenSubjects = is33
      ? electives
      : [firstSubject, ...electives];

    api
      .getRecommendations({
        provinceCode,
        track,
        score: mode === 'score' ? score : undefined,
        rank: mode === 'rank' ? rank : undefined,
        subjects: chosenSubjects.join(','),
        keyword,
        only985,
        only211,
        onlyDoubleFirstClass: onlyDfc,
        includeDemo,
      })
      .then(setResult)
      .catch((e) => onToast(e.message))
      .finally(() => setLoading(false));
  }, [provinceCode, track, mode, score, rank, is33, firstSubject, electives, keyword, only985, only211, onlyDfc, includeDemo, onToast]);

  useEffect(() => {
    runSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visibleItems: RecommendItem[] = (result?.items ?? []).filter((item: RecommendItem) => {
    if (onlyCompatible && !item.subjectCompatible) return false;
    if (tierFilter && item.tier !== tierFilter) return false;
    return true;
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">冲稳保智能筛选</h1>
          <p className="page-desc">
            根据考生成绩/位次与新高考选科（3+1+2 / 3+3）自动计算位次差、匹配选科限制，并分层推荐“冲 / 稳 / 保 / 垫”
          </p>
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 14 }}>
        <div className="form-grid">
          <div className="field">
            <label>生源省份</label>
            <select
              className="select"
              value={provinceCode}
              onChange={(e) => setProvinceCode(e.target.value)}
            >
              {provinces.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.shortName}（{p.examMode}）{p.admissionCount > 0 ? ` · ${p.admissionCount}条` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>科类 / 首选</label>
            <select className="select" value={track} onChange={(e) => setTrack(e.target.value)}>
              {is33 ? (
                <option value="综合">综合（3+3）</option>
              ) : (
                <>
                  <option value="物理类">物理类</option>
                  <option value="历史类">历史类</option>
                  <option value="理科">理科</option>
                  <option value="文科">文科</option>
                </>
              )}
            </select>
          </div>

          <div className="field">
            <label>匹配依据</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <select
                className="select"
                style={{ width: 78 }}
                value={mode}
                onChange={(e) => setMode(e.target.value as 'score' | 'rank')}
              >
                <option value="score">分数</option>
                <option value="rank">位次</option>
              </select>
              {mode === 'score' ? (
                <input
                  id="rec-score-input"
                  className="input tabular"
                  style={{ flex: 1, minWidth: 80 }}
                  type="number"
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                  placeholder="如 630"
                />
              ) : (
                <input
                  className="input tabular"
                  style={{ flex: 1, minWidth: 80 }}
                  type="number"
                  value={rank}
                  onChange={(e) => setRank(e.target.value)}
                  placeholder="如 12000"
                />
              )}
            </div>
          </div>

          <div className="field">
            <label>院校 / 专业关键词</label>
            <input
              className="input"
              placeholder="如 计算机、南京、电子…"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-secondary)' }}>选科：</span>
            {!is33 && (
              <div className="chip-group">
                {['物理', '历史'].map((s) => (
                  <button
                    key={s}
                    className={`chip ${firstSubject === s ? 'active' : ''}`}
                    onClick={() => setFirstSubject(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div className="chip-group">
              {(is33 ? ['物理', '历史', ...ALL_ELECTIVES] : ALL_ELECTIVES).map((s) => (
                <button
                  key={s}
                  className={`chip ${electives.includes(s) ? 'active' : ''}`}
                  onClick={() => toggleElective(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <button className="btn btn-primary" onClick={runSearch} disabled={loading}>
            <Sparkles size={15} />
            {loading ? '分析中…' : '生成推荐梯队'}
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12, alignItems: 'center', paddingTop: 10, borderTop: '1px solid var(--border)' }}>
          <div className="chip-group">
            <button className={`chip ${only985 ? 'active' : ''}`} onClick={() => setOnly985(!only985)}>仅985</button>
            <button className={`chip ${only211 ? 'active' : ''}`} onClick={() => setOnly211(!only211)}>仅211</button>
            <button className={`chip ${onlyDfc ? 'active' : ''}`} onClick={() => setOnlyDfc(!onlyDfc)}>仅双一流</button>
          </div>
          <label style={{ fontSize: 12.5, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
            <input type="checkbox" checked={onlyCompatible} onChange={(e) => setOnlyCompatible(e.target.checked)} />
            仅显示选科符合项
          </label>
          <label style={{ fontSize: 12.5, color: 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: 5, cursor: 'pointer' }}>
            <input type="checkbox" checked={includeDemo} onChange={(e) => setIncludeDemo(e.target.checked)} />
            包含演示样本
          </label>
          {result?.query?.convertedFromTable && (
            <span style={{ fontSize: 12.5, color: 'var(--brand)', fontWeight: 500 }}>
              一分一段换算：{result.query.candidateScore} 分 ≈ 位次 {result.query.candidateRank?.toLocaleString()}
            </span>
          )}
        </div>
      </div>

      {result?.summary?.demoCount > 0 && (
        <div className="notice notice-demo">
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
          <div>
            当前结果中包含 <strong>{result.summary.demoCount}</strong> 条合成演示样本，仅用于展示冲稳保分层与位次算法。正式填报前请前往“数据中心”导入各省教育考试院官方录取线与一分一段表。
          </div>
        </div>
      )}

      {result && (
        <div className="tier-cards">
          {[
            { key: '冲', label: '冲刺院校', count: result.summary.chong, color: 'var(--chong)', bg: 'var(--chong-bg)', desc: '位次略高于当前（约5%~35%）' },
            { key: '稳', label: '稳妥院校', count: result.summary.wen, color: 'var(--wen)', bg: 'var(--wen-bg)', desc: '位次与当前高度匹配' },
            { key: '保', label: '保底院校', count: result.summary.bao, color: 'var(--bao)', bg: 'var(--bao-bg)', desc: '录取把握较大（余量25%~65%）' },
            { key: '垫', label: '垫底安全', count: result.summary.dian, color: 'var(--dian)', bg: 'var(--dian-bg)', desc: '大幅高于往年位次线' },
          ].map((t) => (
            <div
              key={t.key}
              className={`tier-card ${tierFilter === t.key ? 'active' : ''}`}
              style={{ borderTop: `3px solid ${t.color}` }}
              onClick={() => setTierFilter((prev) => (prev === t.key ? '' : t.key))}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 600, color: t.color }}>{t.label}</span>
                <span className="tabular" style={{ fontSize: 22, fontWeight: 700, color: t.color }}>
                  {t.count}
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{t.desc}</div>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <div className="table-wrap desktop-only">
          <table className="table">
            <thead>
              <tr>
                <th>梯队</th>
                <th>院校 / 地区</th>
                <th>专业（组）</th>
                <th>参考年份/分</th>
                <th>参考位次</th>
                <th>分差</th>
                <th>选科匹配</th>
                <th>数据口径</th>
                <th style={{ textAlign: 'right' }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.length === 0 && (
                <tr>
                  <td colSpan={9} className="empty-state">
                    {loading
                      ? '正在计算推荐结果…'
                      : '该省份/分数区间暂无匹配记录。可尝试调整分数/省份、勾选“包含演示样本”，或在“数据中心”导入该省真实数据。'}
                  </td>
                </tr>
              )}
              {visibleItems.map((item) => (
                <tr key={item.admissionId}>
                  <td><TierBadge tier={item.tier} /></td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{item.universityName}</div>
                    <div style={{ marginTop: 2, display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {item.provinceShort}{item.city ? `·${item.city}` : ''}
                      </span>
                      <UniTierBadges
                        is985={item.is985}
                        is211={item.is211}
                        isDoubleFirstClass={item.isDoubleFirstClass}
                      />
                    </div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 500 }}>{item.majorName ?? '院校/专业组'}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {item.majorGroupCode ? `${item.majorGroupCode}组 · ` : ''}
                      {item.planCount ? `计划${item.planCount}人` : ''}
                      {item.baoyanRate ? ` · 保研${item.baoyanRate}%` : ''}
                    </div>
                  </td>
                  <td className="tabular">
                    <strong>{item.minScore}</strong>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}> ({item.year})</span>
                  </td>
                  <td className="tabular">{item.minRank ? item.minRank.toLocaleString() : '-'}</td>
                  <td
                    className="tabular"
                    style={{
                      fontWeight: 600,
                      color:
                        item.scoreDelta === null
                          ? 'var(--text-muted)'
                          : item.scoreDelta >= 0
                            ? '#047857'
                            : '#b91c1c',
                    }}
                  >
                    {item.scoreDelta !== null ? `${item.scoreDelta > 0 ? '+' : ''}${item.scoreDelta}` : '-'}
                  </td>
                  <td>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: 12.5,
                        whiteSpace: 'nowrap',
                        color: item.subjectCompatible ? '#047857' : '#b91c1c',
                      }}
                    >
                      {item.subjectCompatible ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                      {item.subjectReqText || '不限'}
                    </span>
                  </td>
                  <td><DataQualityBadge quality={item.dataQuality} /></td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      className="btn btn-sm"
                      onClick={() =>
                        onAddToPlan({
                          universityId: item.universityId,
                          universityName: item.universityName,
                          majorId: item.majorId,
                          majorNameRaw: item.majorName,
                          majorGroupCode: item.majorGroupCode,
                          targetScoreRef: item.minScore,
                          targetRankRef: item.minRank,
                          refYear: item.year,
                          subjectReqText: item.subjectReqText,
                          tier: item.tier,
                        })
                      }
                    >
                      <BookmarkPlus size={13} />
                      加入志愿表
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mobile-only mobile-card-list">
          {visibleItems.length === 0 && (
            <div className="empty-state" style={{ padding: 28 }}>
              {loading
                ? '正在计算推荐结果…'
                : '该省份/分数区间暂无匹配记录。可尝试调整分数/省份、勾选“包含演示样本”，或在“数据中心”导入该省真实数据。'}
            </div>
          )}
          {visibleItems.map((item) => (
            <div key={item.admissionId} className="mobile-card-item">
              <div className="mobile-card-top">
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <TierBadge tier={item.tier} />
                    <strong style={{ fontSize: 15 }}>{item.universityName}</strong>
                  </div>
                  <div style={{ marginTop: 4, display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {item.provinceShort}{item.city ? `·${item.city}` : ''}
                    </span>
                    <UniTierBadges
                      is985={item.is985}
                      is211={item.is211}
                      isDoubleFirstClass={item.isDoubleFirstClass}
                    />
                  </div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div className="tabular" style={{ fontSize: 16, fontWeight: 700, color: 'var(--brand)' }}>
                    {item.minScore}分
                  </div>
                  <div
                    className="tabular"
                    style={{
                      fontSize: 11.5,
                      fontWeight: 600,
                      color:
                        item.scoreDelta === null
                          ? 'var(--text-muted)'
                          : item.scoreDelta >= 0
                            ? '#047857'
                            : '#b91c1c',
                    }}
                  >
                    {item.scoreDelta !== null ? `分差 ${item.scoreDelta > 0 ? '+' : ''}${item.scoreDelta}` : `${item.year}年`}
                  </div>
                </div>
              </div>
              <div style={{ marginTop: 7, fontSize: 13.5, fontWeight: 500, color: 'var(--text-primary)' }}>
                {item.majorName ?? '院校/专业组'}
                {item.majorGroupCode && (
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 5 }}>
                    ({item.majorGroupCode}组)
                  </span>
                )}
              </div>
              <div className="mobile-card-meta">
                <span className="tabular">
                  {item.year}年 · 位次 {item.minRank ? item.minRank.toLocaleString() : '-'}
                </span>
                {item.planCount && <span>计划{item.planCount}人</span>}
                {item.baoyanRate && <span>保研{item.baoyanRate}%</span>}
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    color: item.subjectCompatible ? '#047857' : '#b91c1c',
                  }}
                >
                  {item.subjectCompatible ? <CheckCircle2 size={13} /> : <XCircle size={13} />}
                  {item.subjectReqText || '不限'}
                </span>
                <DataQualityBadge quality={item.dataQuality} />
              </div>
              <div className="mobile-card-actions">
                <button
                  className="btn btn-sm btn-primary"
                  style={{ width: '100%' }}
                  onClick={() =>
                    onAddToPlan({
                      universityId: item.universityId,
                      universityName: item.universityName,
                      majorId: item.majorId,
                      majorNameRaw: item.majorName,
                      majorGroupCode: item.majorGroupCode,
                      targetScoreRef: item.minScore,
                      targetRankRef: item.minRank,
                      refYear: item.year,
                      subjectReqText: item.subjectReqText,
                      tier: item.tier,
                    })
                  }
                >
                  <BookmarkPlus size={14} />
                  加入志愿表
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
