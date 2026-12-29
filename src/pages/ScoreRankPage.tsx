import React, { useEffect, useState, useCallback } from 'react';
import { api } from '../api';
import { ScoreRankChart } from '../components/ScoreRankChart';
import { DataQualityBadge } from '../components/Badges';
import { ArrowLeftRight, AlertTriangle } from 'lucide-react';

export function ScoreRankPage({ onToast }: { onToast: (msg: string) => void }) {
  const [options, setOptions] = useState<any[]>([]);
  const [selectedKey, setSelectedKey] = useState('');
  const [scoreInput, setScoreInput] = useState('630');
  const [rankInput, setRankInput] = useState('');
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    api
      .getScoreRankOptions()
      .then((rows) => {
        setOptions(rows);
        if (rows.length > 0) {
          const first = rows[0];
          setSelectedKey(`${first.provinceCode}|${first.year}|${first.track}`);
        }
      })
      .catch((e) => onToast(e.message));
  }, [onToast]);

  const queryConvert = useCallback(
    (mode: 'score' | 'rank') => {
      if (!selectedKey) return;
      const [provinceCode, year, track] = selectedKey.split('|');
      api
        .convertScoreRank({
          provinceCode,
          year,
          track,
          score: mode === 'score' ? scoreInput : undefined,
          rank: mode === 'rank' ? rankInput : undefined,
        })
        .then((res) => {
          setData(res);
          if (mode === 'score' && res.match) setRankInput(String(res.match.cumulativeRank));
          if (mode === 'rank' && res.match) setScoreInput(String(res.match.score));
        })
        .catch((e) => onToast(e.message));
    },
    [selectedKey, scoreInput, rankInput, onToast]
  );

  useEffect(() => {
    if (selectedKey) queryConvert('score');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedKey]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">一分一段表（分数↔位次换算）</h1>
          <p className="page-desc">
            支持按分数查位次或按位次反查对应分数，并展示全段考生密度分布曲线与邻近分数段人数
          </p>
        </div>
      </div>

      {options.length === 0 ? (
        <div className="card card-pad empty-state">
          当前数据库暂无一分一段表数据，请前往“数据中心”下载模板并导入各省教育考试院一分一段表。
        </div>
      ) : (
        <>
          <div className="card card-pad" style={{ marginBottom: 14 }}>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: 14,
                alignItems: 'end',
              }}
            >
              <div className="field">
                <label>选择省份 / 年份 / 科类</label>
                <select
                  className="select"
                  value={selectedKey}
                  onChange={(e) => setSelectedKey(e.target.value)}
                >
                  {options.map((o) => (
                    <option key={`${o.provinceCode}|${o.year}|${o.track}`} value={`${o.provinceCode}|${o.year}|${o.track}`}>
                      {o.provinceShort} · {o.year} · {o.track}（{o.minScore}~{o.maxScore}分）
                    </option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label>按分数查位次</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="input tabular"
                    style={{ flex: 1 }}
                    type="number"
                    value={scoreInput}
                    onChange={(e) => setScoreInput(e.target.value)}
                    placeholder="输入高考分数"
                  />
                  <button className="btn btn-primary" onClick={() => queryConvert('score')}>
                    查位次
                  </button>
                </div>
              </div>

              <div className="field">
                <label>按位次查分数</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="input tabular"
                    style={{ flex: 1 }}
                    type="number"
                    value={rankInput}
                    onChange={(e) => setRankInput(e.target.value)}
                    placeholder="输入省内位次"
                  />
                  <button className="btn" onClick={() => queryConvert('rank')}>
                    <ArrowLeftRight size={14} /> 查分数
                  </button>
                </div>
              </div>
            </div>
          </div>

          {data?.dataQuality === 'demo' && (
            <div className="notice notice-demo">
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
              <div>
                当前显示为一分一段<strong>演示样本</strong>（合成正态分布），仅供参考体验。请在“数据中心”导入教育考试院官方发布的一分一段表以获得精确位次。
              </div>
            </div>
          )}

          {data?.match && (
            <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
              <div className="kpi-card">
                <div className="kpi-label">匹配分数</div>
                <div className="kpi-value">{data.match.score} 分</div>
                <div className="kpi-sub"><DataQualityBadge quality={data.dataQuality} /></div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">累计位次（含本段）</div>
                <div className="kpi-value" style={{ color: 'var(--brand)' }}>
                  {data.match.cumulativeRank.toLocaleString()}
                </div>
                <div className="kpi-sub">约等于全省前 {((data.match.cumulativeRank / (data.series[data.series.length - 1]?.cumulativeRank || 1)) * 100).toFixed(2)}%</div>
              </div>
              <div className="kpi-card">
                <div className="kpi-label">同分人数</div>
                <div className="kpi-value">{data.match.countAtScore.toLocaleString()} 人</div>
                <div className="kpi-sub">该分数段密集程度参考</div>
              </div>
            </div>
          )}

          {data?.series?.length > 0 && (
            <div className="card" style={{ marginBottom: 16 }}>
              <div className="card-header">
                <h2 className="card-title">分数段人数分布曲线</h2>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  横轴：分数 · 纵轴：同分人数
                </span>
              </div>
              <div className="card-pad">
                <ScoreRankChart series={data.series} highlightScore={data.match?.score ?? null} />
              </div>
            </div>
          )}

          {data?.nearby?.length > 0 && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">邻近分数段明细</h2>
              </div>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>分数</th>
                      <th>本段人数</th>
                      <th>累计人数（位次）</th>
                      <th>数据口径</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.nearby.map((row: any) => {
                      const isHit = data.match && row.score === data.match.score;
                      return (
                        <tr key={row.score} style={isHit ? { background: 'var(--brand-soft)', fontWeight: 600 } : undefined}>
                          <td className="tabular">{row.score} {isHit && <span className="badge badge-dfc" style={{ marginLeft: 6 }}>当前</span>}</td>
                          <td className="tabular">{row.countAtScore.toLocaleString()}</td>
                          <td className="tabular">{row.cumulativeRank.toLocaleString()}</td>
                          <td><DataQualityBadge quality={row.dataQuality} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
