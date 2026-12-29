async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { error?: string }).error || `请求失败 (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getStats: () => req<any>('/api/stats'),
  getProvinces: () => req<any[]>('/api/provinces'),
  getUniversities: (params: Record<string, string | number | boolean | undefined>) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== false) sp.set(k, String(v));
    });
    return req<any>(`/api/universities?${sp.toString()}`);
  },
  getUniversityDetail: (id: number) => req<any>(`/api/universities/${id}`),
  getDisciplines: () => req<any[]>('/api/disciplines'),
  getMajors: (params: Record<string, string | number | boolean | undefined>) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== false) sp.set(k, String(v));
    });
    return req<any>(`/api/majors?${sp.toString()}`);
  },
  getMajorDetail: (id: number) => req<any>(`/api/majors/${id}`),
  getRecommendations: (params: Record<string, string | number | boolean | undefined>) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') sp.set(k, String(v));
    });
    return req<any>(`/api/recommend?${sp.toString()}`);
  },
  getScoreRankOptions: () => req<any[]>('/api/score-rank/options'),
  convertScoreRank: (params: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') sp.set(k, String(v));
    });
    return req<any>(`/api/score-rank/convert?${sp.toString()}`);
  },
  compareUniversities: (ids: number[]) => req<any>(`/api/compare?ids=${ids.join(',')}`),
  getPlans: () => req<any[]>('/api/plans'),
  createPlan: (payload: any) =>
    req<any>('/api/plans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  getPlanDetail: (id: number) => req<any>(`/api/plans/${id}`),
  updatePlan: (id: number, payload: any) =>
    req<any>(`/api/plans/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  deletePlan: (id: number) => req<any>(`/api/plans/${id}`, { method: 'DELETE' }),
  addPlanItem: (planId: number, payload: any) =>
    req<any>(`/api/plans/${planId}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  updatePlanItem: (planId: number, itemId: number, payload: any) =>
    req<any>(`/api/plans/${planId}/items/${itemId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  deletePlanItem: (planId: number, itemId: number) =>
    req<any>(`/api/plans/${planId}/items/${itemId}`, { method: 'DELETE' }),
  reorderPlanItems: (planId: number, itemIds: number[]) =>
    req<any>(`/api/plans/${planId}/reorder`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemIds }),
    }),
  getTemplates: () => req<any[]>('/api/data/templates'),
  importFile: (file: File, targetTable: string, dataQuality: string) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('targetTable', targetTable);
    fd.append('dataQuality', dataQuality);
    return req<any>('/api/data/import', { method: 'POST', body: fd });
  },
  getImportLogs: () => req<any[]>('/api/data/logs'),
  clearDemoData: () => req<any>('/api/data/demo', { method: 'DELETE' }),
};
