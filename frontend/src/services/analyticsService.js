import api from './api';

export const getSnapshot = (refresh = false) => 
  api.get(`/analytics/snapshot/${refresh ? '?refresh=true' : ''}`);

export const getSkillGap = (refresh = false) => 
  api.get(`/analytics/skill-gap/${refresh ? '?refresh=true' : ''}`);

export const getRecommendations = () => 
  api.get('/analytics/recommendations/');

export const getPerformanceSummary = () => 
  api.get('/analytics/performance-summary/');

export const getAdminClusters = () => 
  api.get('/analytics/admin/clusters/');

export const getAdminStudents = () => 
  api.get('/analytics/admin/students/');
