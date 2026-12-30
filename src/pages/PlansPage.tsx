import React, { useEffect, useState, useCallback } from 'react';
import { api } from '../api';
import type { Province, VolunteerPlanSummary, VolunteerPlanItem } from '../types';
import { UniTierBadges, TierBadge } from '../components/Badges';
import { Plus, Download, Trash2, ArrowUp, ArrowDown } from 'lucide-react';

export function PlansPage({
  provinces,
  activePlanId,
  onSelectPlanId,
  onToast,
}: {
  provinces: Province[];
  activePlanId: number | null;
  onSelectPlanId: (id: number | null) => void;
  onToast: (msg: string) => void;
}) {
  const [plans, setPlans] = useState<VolunteerPlanSummary[]>([]);
  const [detail, setDetail] = useState<{ plan: VolunteerPlanSummary; items: VolunteerPlanItem[] } | null>(null);
  const [showNew, setShowNew] = useState(false);

  const [newName, setNewName] = useState('');
  const [newProv, setNewProv] = useState('32');
  const [newTrack, setNewTrack] = useState('物理类');
  const [newScore, setNewScore] = useState('');

  const loadPlans = useCallback(() => {
    api.getPlans().then((list) => {
      setPlans(list);
      if (list.length > 0 && (activePlanId === null || !list.some((p: any) => p.id === activePlanId))) {
        onSelectPlanId(list[0].id);
      } else if (list.length === 0) {
        onSelectPlanId(null);
        setDetail(null);
      }
    });
  }, [activePlanId, onSelectPlanId]);

  useEffect(() => {
    loadPlans();
  }, [loadPlans]);

  const loadDetail = useCallback(() => {
    if (!activePlanId) return;
    api.getPlanDetail(activePlanId).then(setDetail).catch(() => {});
  }, [activePlanId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleCreate = async () => {
    if (!newName.trim()) {
      onToast('请输入志愿表名称');
      return;
    }
    const created = await api.createPlan({
      name: newName.trim(),
      provinceCode: newProv,
      track: newTrack,
      score: newScore ? Number(newScore) : null,
      year: 2026,
    });
    setShowNew(false);
    setNewName('');
    setNewScore('');
    onSelectPlanId(created.id);
    loadPlans();
    onToast('已创建新志愿表');
  };

  const handleDeletePlan = async (id: number) => {
    await api.deletePlan(id);
    onToast('已删除志愿表');
    loadPlans();
  };

  const handleTierChange = async (item: VolunteerPlanItem, tier: '冲' | '稳' | '保' | '垫') => {
    await api.updatePlanItem(item.planId, item.id, { tier });
    loadDetail();
    loadPlans();
  };

  const handleDeleteItem = async (item: VolunteerPlanItem) => {
    await api.deletePlanItem(item.planId, item.id);
    loadDetail();
    loadPlans();
  };

  const handleMove = async (idx: number, dir: -1 | 1) => {
    if (!detail) return;
    const arr = [...detail.items];
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return;
    [arr[idx], arr[target]] = [arr[target], arr[idx]];
    await api.reorderPlanItems(detail.plan.id, arr.map((x) => x.id));
    loadDetail();
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">志愿表草稿管理</h1>
          <p className="page-desc">
            管理多套报考方案、调整冲稳保梯度与志愿顺序，一键导出带颜色标注的 Excel (.xlsx) 或 CSV 表格
          </p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => setShowNew(!showNew)}>
            <Plus size={15} /> 新建志愿表
          </button>
        </div>
      </div>

      {showNew && (
        <div className="card card-pad" style={{ marginBottom: 14 }}>
          <div className="form-grid" style={{ alignItems: 'end', marginBottom: 0 }}>
            <div className="field">
              <label>志愿表名称</label>
              <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="如：2026 江苏物化方案A" />
            </div>
            <div className="field">
              <label>生源省份</label>
              <select className="select" value={newProv} onChange={(e) => setNewProv(e.target.value)}>
                {provinces.map((p) => (
                  <option key={p.code} value={p.code}>{p.shortName}（{p.examMode}）</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>科类</label>
              <select className="select" value={newTrack} onChange={(e) => setNewTrack(e.target.value)}>
                <option value="物理类">物理类</option>
                <option value="历史类">历史类</option>
                <option value="综合">综合</option>
                <option value="理科">理科</option>
                <option value="文科">文科</option>
              </select>
            </div>
            <div className="field">
              <label>目标分数（可选）</label>
              <input className="input tabular" type="number" value={newScore} onChange={(e) => setNewScore(e.target.value)} placeholder="如 630" />
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-primary" onClick={handleCreate}>保存</button>
              <button className="btn" onClick={() => setShowNew(false)}>取消</button>
            </div>
          </div>
        </div>
      )}

      <div className="majors-layout">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">我的方案 ({plans.length})</h2>
          </div>
          <div className="plans-list">
            {plans.length === 0 && <div className="empty-state" style={{ padding: 20 }}>暂无志愿表</div>}
            {plans.map((p) => (
              <div
                key={p.id}
                onClick={() => onSelectPlanId(p.id)}
                className={`plan-list-item ${p.id === activePlanId ? 'active' : ''}`}
              >
                <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--text-primary)' }}>{p.name}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                  {p.provinceShort} · {p.track} · {p.itemCount} 项
                  {p.score ? ` · ${p.score}分` : ''}
                </div>
                <div style={{ display: 'flex', gap: 5, marginTop: 5, flexWrap: 'wrap' }}>
                  <span className="badge badge-tier-冲">冲 {p.chongCount}</span>
                  <span className="badge badge-tier-稳">稳 {p.wenCount}</span>
                  <span className="badge badge-tier-保">保 {p.baoCount}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          {!detail ? (
            <div className="empty-state">请选择或新建一份志愿表</div>
          ) : (
            <>
              <div className="card-header" style={{ flexWrap: 'wrap' }}>
                <div>
                  <h2 className="card-title" style={{ fontSize: 16 }}>{detail.plan.name}</h2>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                    {detail.plan.provinceName} · {detail.plan.track} · {detail.plan.year}
                    {detail.plan.score ? ` · 参考 ${detail.plan.score}分` : ''}
                    {detail.plan.rank ? ` / 位次 ${detail.plan.rank.toLocaleString()}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <a
                    className="btn btn-primary btn-sm"
                    href={`/api/plans/${detail.plan.id}/export?format=xlsx`}
                    style={{ textDecoration: 'none' }}
                  >
                    <Download size={13} /> 导出 Excel
                  </a>
                  <a
                    className="btn btn-sm"
                    href={`/api/plans/${detail.plan.id}/export?format=csv`}
                    style={{ textDecoration: 'none' }}
                  >
                    <Download size={13} /> 导出 CSV
                  </a>
                  <button className="btn btn-danger btn-sm" onClick={() => handleDeletePlan(detail.plan.id)}>
                    <Trash2 size={13} /> 删除
                  </button>
                </div>
              </div>

              <div className="table-wrap desktop-only">
                <table className="table">
                  <thead>
                    <tr>
                      <th style={{ width: 64 }}>序号</th>
                      <th style={{ width: 92 }}>梯度</th>
                      <th>院校</th>
                      <th>专业（组）</th>
                      <th>选科要求</th>
                      <th>参考分 / 位次</th>
                      <th style={{ textAlign: 'right' }}>排序 / 移除</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.items.length === 0 && (
                      <tr>
                        <td colSpan={7} className="empty-state">
                          志愿表为空，可在“冲稳保推荐”或“全国高校库”中点击“加入志愿表”。
                        </td>
                      </tr>
                    )}
                    {detail.items.map((item, idx) => (
                      <tr key={item.id}>
                        <td className="tabular" style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>
                          {item.sortOrder}
                        </td>
                        <td>
                          <select
                            className="select"
                            style={{ height: 28, fontSize: 12, padding: '0 6px' }}
                            value={item.tier}
                            onChange={(e) => handleTierChange(item, e.target.value as '冲' | '稳' | '保' | '垫')}
                          >
                            <option value="冲">冲</option>
                            <option value="稳">稳</option>
                            <option value="保">保</option>
                            <option value="垫">垫</option>
                          </select>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{item.universityName}</div>
                          <div style={{ marginTop: 2, display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{item.uniProvince}{item.city ? `·${item.city}` : ''}</span>
                            <UniTierBadges is985={item.is985} is211={item.is211} isDoubleFirstClass={item.isDoubleFirstClass} />
                          </div>
                        </td>
                        <td>
                          <span style={{ fontWeight: 500 }}>{item.majorName ?? '院校/专业组'}</span>
                          {item.majorGroupCode && (
                            <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 5 }}>
                              ({item.majorGroupCode}组)
                            </span>
                          )}
                        </td>
                        <td style={{ fontSize: 12.5 }}>{item.subjectReqText ?? '-'}</td>
                        <td className="tabular" style={{ fontSize: 12.5 }}>
                          {item.targetScoreRef ?? '-'}
                          {item.targetRankRef ? ` / ${item.targetRankRef.toLocaleString()}` : ''}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: 4 }}>
                            <button className="btn btn-icon btn-sm" disabled={idx === 0} onClick={() => handleMove(idx, -1)} title="上移">
                              <ArrowUp size={13} />
                            </button>
                            <button className="btn btn-icon btn-sm" disabled={idx === detail.items.length - 1} onClick={() => handleMove(idx, 1)} title="下移">
                              <ArrowDown size={13} />
                            </button>
                            <button className="btn btn-icon btn-sm btn-danger" onClick={() => handleDeleteItem(item)} title="移除">
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mobile-only mobile-card-list">
                {detail.items.length === 0 && (
                  <div className="empty-state" style={{ padding: 28 }}>
                    志愿表为空，可在“冲稳保推荐”或“全国高校库”中点击“加入志愿表”。
                  </div>
                )}
                {detail.items.map((item, idx) => (
                  <div key={item.id} className="mobile-card-item">
                    <div className="mobile-card-top">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span
                            className="tabular"
                            style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-muted)' }}
                          >
                            #{item.sortOrder}
                          </span>
                          <TierBadge tier={item.tier} />
                          <strong style={{ fontSize: 15 }}>{item.universityName}</strong>
                        </div>
                        <div style={{ marginTop: 4, display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {item.uniProvince}{item.city ? `·${item.city}` : ''}
                          </span>
                          <UniTierBadges
                            is985={item.is985}
                            is211={item.is211}
                            isDoubleFirstClass={item.isDoubleFirstClass}
                          />
                        </div>
                      </div>
                      <select
                        className="select"
                        style={{ minHeight: 34, fontSize: 13, padding: '0 8px', width: 64, flexShrink: 0 }}
                        value={item.tier}
                        onChange={(e) => handleTierChange(item, e.target.value as '冲' | '稳' | '保' | '垫')}
                      >
                        <option value="冲">冲</option>
                        <option value="稳">稳</option>
                        <option value="保">保</option>
                        <option value="垫">垫</option>
                      </select>
                    </div>
                    <div style={{ marginTop: 6, fontSize: 13.5, fontWeight: 500 }}>
                      {item.majorName ?? '院校/专业组'}
                      {item.majorGroupCode && (
                        <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 5 }}>
                          ({item.majorGroupCode}组)
                        </span>
                      )}
                    </div>
                    <div className="mobile-card-meta">
                      <span>选科：{item.subjectReqText ?? '-'}</span>
                      <span className="tabular">
                        参考：{item.targetScoreRef ?? '-'}
                        {item.targetRankRef ? ` / ${item.targetRankRef.toLocaleString()}名` : ''}
                      </span>
                    </div>
                    <div className="mobile-card-actions">
                      <button
                        className="btn btn-sm"
                        style={{ flex: 1 }}
                        disabled={idx === 0}
                        onClick={() => handleMove(idx, -1)}
                      >
                        <ArrowUp size={13} /> 上移
                      </button>
                      <button
                        className="btn btn-sm"
                        style={{ flex: 1 }}
                        disabled={idx === detail.items.length - 1}
                        onClick={() => handleMove(idx, 1)}
                      >
                        <ArrowDown size={13} /> 下移
                      </button>
                      <button
                        className="btn btn-sm btn-danger"
                        onClick={() => handleDeleteItem(item)}
                      >
                        <Trash2 size={13} /> 移除
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
