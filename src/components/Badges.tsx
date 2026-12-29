import React from 'react';

export function UniTierBadges({
  is985,
  is211,
  isDoubleFirstClass,
  schoolType,
}: {
  is985?: boolean;
  is211?: boolean;
  isDoubleFirstClass?: boolean;
  schoolType?: string;
}) {
  return (
    <span style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
      {is985 && <span className="badge badge-985">985</span>}
      {is211 && <span className="badge badge-211">211</span>}
      {isDoubleFirstClass && <span className="badge badge-dfc">双一流</span>}
      {schoolType === '军队院校' && <span className="badge badge-neutral">军校</span>}
      {schoolType === '成人高校' && <span className="badge badge-neutral">成人</span>}
    </span>
  );
}

export function DataQualityBadge({ quality }: { quality?: string | null }) {
  if (!quality) return null;
  if (quality === 'official') return <span className="badge badge-official">官方核验</span>;
  if (quality === 'demo') return <span className="badge badge-demo">演示样本</span>;
  return <span className="badge badge-neutral">导入数据</span>;
}

export function EvalGradeBadge({ grade }: { grade: string }) {
  const cls = grade.startsWith('A')
    ? 'badge-grade-a'
    : grade.startsWith('B')
      ? 'badge-grade-b'
      : 'badge-grade-c';
  return <span className={`badge ${cls} tabular`}>{grade}</span>;
}

export function TierBadge({ tier }: { tier: '冲' | '稳' | '保' | '垫' }) {
  return <span className={`badge badge-tier-${tier}`}>{tier}</span>;
}
