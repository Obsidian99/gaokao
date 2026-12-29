import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { UniTierBadges, DataQualityBadge } from '../components/Badges';
import { Search, X, Plus } from 'lucide-react';

export function ComparePage({
  compareIds,
  onSetCompareIds,
  onToast,
}: {
  compareIds: number[];
  onSetCompareIds: (ids: number[]) => void;
  onToast: (msg: string) => void;
}) {
  const [data, setData] = useState<any[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [searchRes, setSearchRes] = useState<any[]>([]);

  useEffect(() => {
    if (compareIds.length === 0) {
      setData([]);
      return;
    }
    api
      .compareUniversities(compareIds)
      .then((res) => setData(res.items))
      .catch((e) => onToast(e.message));
  }, [compareIds, onToast]);

  const handleSearch = async () => {
    if (!searchQ.trim()) return;
    const res = await api.getUniversities({ q: searchQ.trim(), eduLevel: '本科', pageSize: 8 });
    setSearchRes(res.items);
  };

  const addUni = (id: number) => {
    if (compareIds.includes(id)) return;
    if (compareIds.length >= 5) {
      onToast('最多同时对比 5 所高校');
      return;
    }
    onSetCompareIds([...compareIds, id]);
    setSearchRes([]);
    setSearchQ('');
  };

  const removeUni = (id: number) => {
    onSetCompareIds(compareIds.filter((x) => x !== id));
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">院校横向对比</h1>
          <p className="page-desc">
            支持最多 5 所高校并排对比办学属性、双一流建设学科、第四轮学科评估、深造率与库内参考分数
          </p>
        </div>
        {compareIds.length > 0 && (
          <button className="btn btn-sm" onClick={() => onSetCompareIds([])}>
            清空列表
          </button>
        )}
      </div>

      <div className="filter-bar" style={{ position: 'relative' }}>
        <div style={{ display: 'flex', gap: 8, width: '100%', maxWidth: 480 }}>
          <div style={{ position: 'relative', flex: 1 }}>
            <Search size={15} color="#768399" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
            <input
              className="input"
              style={{ width: '100%', paddingLeft: 32 }}
              placeholder="搜索并添加对比高校（如 南京大学、华中科技大学）"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
          </div>
          <button className="btn btn-primary" onClick={handleSearch}>
            <Plus size={14} /> 添加
          </button>
        </div>

        {searchRes.length > 0 && (
          <div
            className="card"
            style={{
              position: 'absolute',
              top: 56,
              left: 16,
              width: 380,
              maxWidth: '90vw',
              zIndex: 20,
              boxShadow: 'var(--shadow-lg)',
              maxHeight: 280,
              overflowY: 'auto',
            }}
          >
            {searchRes.map((u) => (
              <button
                key={u.id}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '9px 14px',
                  border: 'none',
                  borderBottom: '1px solid var(--border)',
                  background: '#fff',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  fontFamily: 'inherit',
                }}
                onClick={() => addUni(u.id)}
              >
                <span>
                  <strong>{u.name}</strong>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 8 }}>{u.provinceShort}</span>
                </span>
                <UniTierBadges is985={u.is985} is211={u.is211} />
              </button>
            ))}
          </div>
        )}
      </div>

      {data.length === 0 ? (
        <div className="card card-pad empty-state">
          尚未选择对比高校。可在上方搜索添加，或在“全国高校库”中点击“对比”按钮加入（支持最多 5 所）。
        </div>
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: 150 }}>对比维度</th>
                  {data.map((u) => (
                    <th key={u.id} style={{ minWidth: 200 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                        <div>
                          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>{u.name}</div>
                          <div style={{ marginTop: 4 }}>
                            <UniTierBadges
                              is985={u.is985}
                              is211={u.is211}
                              isDoubleFirstClass={u.isDoubleFirstClass}
                            />
                          </div>
                        </div>
                        <button className="btn btn-icon btn-sm" onClick={() => removeUni(u.id)}>
                          <X size={13} />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>地区 / 区域</td>
                  {data.map((u) => (
                    <td key={u.id}>{u.provinceShort}{u.city ? ` · ${u.city}` : ''}（{u.region}）</td>
                  ))}
                </tr>
                <tr>
                  <td style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>主管部门</td>
                  {data.map((u) => <td key={u.id}>{u.authority ?? '-'}</td>)}
                </tr>
                <tr>
                  <td style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>性质 / 类型</td>
                  {data.map((u) => <td key={u.id}>{u.ownership} · {u.category}</td>)}
                </tr>
                <tr>
                  <td style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>教育部标识码</td>
                  {data.map((u) => <td key={u.id} className="tabular">{u.moeCode ?? '-'}</td>)}
                </tr>
                <tr>
                  <td style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>A+ / A类 / B+及以上</td>
                  {data.map((u) => (
                    <td key={u.id} className="tabular">
                      <strong style={{ color: '#991b1b' }}>{u.aPlusCount}</strong> / <strong>{u.aTierCount}</strong> / {u.bPlusOrAbove}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>第四轮 A 类学科</td>
                  {data.map((u) => (
                    <td key={u.id}>
                      {u.topDisciplines.length === 0 ? (
                        <span style={{ color: 'var(--text-muted)' }}>-</span>
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {u.topDisciplines.map((d: any) => (
                            <span key={d.name} className="badge badge-neutral" style={{ fontSize: 11 }}>
                              {d.name} {d.grade}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>双一流建设学科</td>
                  {data.map((u) => (
                    <td key={u.id} style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                      {u.doubleFirstClassSubjects.length > 0
                        ? u.doubleFirstClassSubjects.slice(0, 8).join('、') +
                          (u.doubleFirstClassSubjects.length > 8 ? ` 等${u.doubleFirstClassSubjects.length}个` : '')
                        : '-'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>保研率 / 深造率</td>
                  {data.map((u) => (
                    <td key={u.id} className="tabular">
                      {u.outcome ? (
                        <div>
                          <div>
                            保研 <strong>{u.outcome.baoyanRate ?? '-'}%</strong> · 国内升学 {u.outcome.domesticGradRate ?? '-'}%
                          </div>
                          <div style={{ marginTop: 3 }}>
                            <DataQualityBadge quality={u.outcome.dataQuality} />
                          </div>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>待导入</span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>库内参考分数</td>
                  {data.map((u) => (
                    <td key={u.id} style={{ fontSize: 12.5 }}>
                      {u.latestScores.length === 0 ? (
                        <span style={{ color: 'var(--text-muted)' }}>待导入</span>
                      ) : (
                        u.latestScores.slice(0, 3).map((s: any, idx: number) => (
                          <div key={idx} className="tabular" style={{ marginBottom: 4 }}>
                            {s.year} {s.provinceShort} · <strong>{s.minScore}</strong>
                            {s.minRank ? `（${s.minRank.toLocaleString()}名）` : ''}{' '}
                            {s.dataQuality === 'demo' && <span className="badge badge-demo">演示</span>}
                          </div>
                        ))
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
