import React, { useEffect, useState, useCallback } from 'react';
import { api } from './api';
import type { PageKey, Province } from './types';
import { OverviewPage } from './pages/OverviewPage';
import { UniversitiesPage } from './pages/UniversitiesPage';
import { MajorsPage } from './pages/MajorsPage';
import { RecommendPage } from './pages/RecommendPage';
import { ScoreRankPage } from './pages/ScoreRankPage';
import { ComparePage } from './pages/ComparePage';
import { PlansPage } from './pages/PlansPage';
import { DataCenterPage } from './pages/DataCenterPage';
import {
  LayoutDashboard,
  Building2,
  BookOpen,
  Sparkles,
  ArrowLeftRight,
  GitCompareArrows,
  ClipboardList,
  Database,
  GraduationCap,
  Menu,
  X,
} from 'lucide-react';

const PAGE_LABELS: Record<PageKey, string> = {
  overview: '数据库总览',
  universities: '全国高校库',
  majors: '本科专业目录',
  recommend: '冲稳保推荐',
  'score-rank': '一分一段换算',
  compare: '横向对比',
  plans: '志愿表管理',
  'data-center': '模板与导入',
};

export default function App() {
  const [page, setPage] = useState<PageKey>('overview');
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [activePlanId, setActivePlanId] = useState<number | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toasts, setToasts] = useState<Array<{ id: number; msg: string }>>([]);

  const toast = useCallback((msg: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, msg }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  useEffect(() => {
    api.getProvinces().then(setProvinces).catch(() => {});
    api.getPlans().then((plans) => {
      if (plans.length > 0) setActivePlanId(plans[0].id);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const handleToggleCompare = useCallback(
    (id: number, name: string) => {
      setCompareIds((prev) => {
        if (prev.includes(id)) {
          toast(`已从对比移出：${name}`);
          return prev.filter((x) => x !== id);
        }
        if (prev.length >= 5) {
          toast('最多同时对比 5 所高校');
          return prev;
        }
        toast(`已加入对比：${name}`);
        return [...prev, id];
      });
    },
    [toast]
  );

  const handleAddToPlan = useCallback(
    async (payload: {
      universityId: number;
      universityName: string;
      majorId?: number | null;
      majorNameRaw?: string | null;
      majorGroupCode?: string | null;
      targetScoreRef?: number | null;
      targetRankRef?: number | null;
      refYear?: number | null;
      subjectReqText?: string | null;
      tier?: '冲' | '稳' | '保' | '垫';
    }) => {
      try {
        let planId = activePlanId;
        if (!planId) {
          const created = await api.createPlan({
            name: '我的 2026 志愿草稿',
            provinceCode: '32',
            track: '物理类',
            year: 2026,
          });
          planId = created.id;
          setActivePlanId(planId);
        }
        await api.addPlanItem(planId!, payload);
        toast(`已加入志愿表：${payload.universityName}${payload.majorNameRaw ? ' · ' + payload.majorNameRaw : ''}`);
      } catch (e: any) {
        toast(e.message || '加入志愿表失败');
      }
    },
    [activePlanId, toast]
  );

  const navigate = (p: PageKey) => {
    setPage(p);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="app-shell">
      <div className="mobile-header">
        <div className="mobile-header-brand">
          <div className="brand-mark" style={{ width: 30, height: 30 }}>
            <GraduationCap size={17} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="mobile-header-title">{PAGE_LABELS[page]}</div>
            <div className="mobile-header-sub">中国高校专业库</div>
          </div>
        </div>
        <button
          className="btn btn-icon"
          aria-label={mobileOpen ? '关闭导航菜单' : '打开导航菜单'}
          onClick={() => setMobileOpen(!mobileOpen)}
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="brand-mark">
              <GraduationCap size={19} />
            </div>
            <div>
              <div className="brand-title">中国高校专业库</div>
              <div className="brand-subtitle">志愿填报辅助分析</div>
            </div>
          </div>
          <button
            className="btn btn-icon sidebar-close-btn"
            aria-label="关闭导航菜单"
            onClick={() => setMobileOpen(false)}
          >
            <X size={17} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <div className="nav-section-label">基础数据</div>
          <button className={`nav-item ${page === 'overview' ? 'active' : ''}`} onClick={() => navigate('overview')}>
            <LayoutDashboard size={16} />
            数据库总览
          </button>
          <button className={`nav-item ${page === 'universities' ? 'active' : ''}`} onClick={() => navigate('universities')}>
            <Building2 size={16} />
            全国高校库
          </button>
          <button className={`nav-item ${page === 'majors' ? 'active' : ''}`} onClick={() => navigate('majors')}>
            <BookOpen size={16} />
            本科专业目录
          </button>

          <div className="nav-section-label">辅助分析</div>
          <button className={`nav-item ${page === 'recommend' ? 'active' : ''}`} onClick={() => navigate('recommend')}>
            <Sparkles size={16} />
            冲稳保推荐
          </button>
          <button className={`nav-item ${page === 'score-rank' ? 'active' : ''}`} onClick={() => navigate('score-rank')}>
            <ArrowLeftRight size={16} />
            一分一段换算
          </button>
          <button className={`nav-item ${page === 'compare' ? 'active' : ''}`} onClick={() => navigate('compare')}>
            <GitCompareArrows size={16} />
            横向对比
            {compareIds.length > 0 && <span className="nav-badge">{compareIds.length}</span>}
          </button>
          <button className={`nav-item ${page === 'plans' ? 'active' : ''}`} onClick={() => navigate('plans')}>
            <ClipboardList size={16} />
            志愿表管理
          </button>

          <div className="nav-section-label">数据运维</div>
          <button className={`nav-item ${page === 'data-center' ? 'active' : ''}`} onClick={() => navigate('data-center')}>
            <Database size={16} />
            模板与导入
          </button>
        </nav>

        <div className="sidebar-footer">
          <div>引擎：Node.js + Drizzle + SQLite</div>
          <div>高校名录截止：2026-06-17</div>
          <div>专业目录：教育部 2025 年版</div>
        </div>
      </aside>

      <main className="main-content">
        {page === 'overview' && <OverviewPage onNavigate={navigate} />}
        {page === 'universities' && (
          <UniversitiesPage
            provinces={provinces}
            compareIds={compareIds}
            onToggleCompare={handleToggleCompare}
            onAddToPlan={handleAddToPlan}
            onToast={toast}
          />
        )}
        {page === 'majors' && <MajorsPage onToast={toast} />}
        {page === 'recommend' && (
          <RecommendPage provinces={provinces} onAddToPlan={handleAddToPlan} onToast={toast} />
        )}
        {page === 'score-rank' && <ScoreRankPage onToast={toast} />}
        {page === 'compare' && (
          <ComparePage compareIds={compareIds} onSetCompareIds={setCompareIds} onToast={toast} />
        )}
        {page === 'plans' && (
          <PlansPage
            provinces={provinces}
            activePlanId={activePlanId}
            onSelectPlanId={setActivePlanId}
            onToast={toast}
          />
        )}
        {page === 'data-center' && <DataCenterPage onToast={toast} />}
      </main>

      {toasts.length > 0 && (
        <div className="toast-container">
          {toasts.map((t) => (
            <div key={t.id} className="toast">
              {t.msg}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
