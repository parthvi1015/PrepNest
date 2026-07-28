import React, { useState, useEffect } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { getAdminClusters } from '../../services/analyticsService';
import Loader from '../../components/common/Loader';
import Button from '../../components/common/Button';

const CLUSTER_COLORS = ['#4F46E5', '#06B6D4', '#F59E0B', '#EF4444'];

export default function AdminPanel() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [expandedCluster, setExpandedCluster] = useState(null);

  const fetchClusters = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await getAdminClusters();
      setData(res.data);
    } catch (err) {
      console.error('Failed to load admin cluster data:', err);
      setError('Failed to load cohort clustering data. Admin privileges required.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClusters();
  }, []);

  if (loading) {
    return (
      <div className="page-wrapper" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <Loader size="lg" text="Running K-Means cohort clustering algorithm..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-wrapper animate-fade-in">
        <div className="card" style={{ textAlign: 'center', padding: '3rem', borderLeft: '4px solid var(--color-error)' }}>
          <h3 style={{ color: 'var(--color-error)', marginBottom: '1rem' }}>Admin Access Error</h3>
          <p style={{ color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>{error}</p>
          <Button variant="primary" onClick={fetchClusters}>Retry Request</Button>
        </div>
      </div>
    );
  }

  const clusters = data?.clusters || [];
  const totalStudents = data?.total_students || 0;

  const pieData = clusters.map((c, idx) => ({
    name: c.cluster_label,
    value: c.student_count,
    color: CLUSTER_COLORS[idx % CLUSTER_COLORS.length]
  }));

  return (
    <div className="page-wrapper animate-fade-in" style={{ paddingBottom: '3rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
        <div>
          <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.85rem', marginBottom: '6px' }}>
            Admin Portal — Student Cohort Clustering
          </h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.95rem' }}>
            Unsupervised K-Means clustering (K=4) classifying student performance profiles across technical and soft skill vectors.
          </p>
        </div>
        <Button variant="secondary" onClick={fetchClusters}>
          🔄 Recalculate Cohorts
        </Button>
      </div>

      {/* Metric Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '1.25rem',
        marginBottom: '2rem'
      }}>
        <div className="card" style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #FFFFFF 100%)', border: '1px solid var(--color-primary-light)' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-primary)', textTransform: 'uppercase' }}>
            Total Registered Candidates
          </span>
          <div style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--color-primary-dark)', margin: '6px 0', fontFamily: 'Outfit' }}>
            {totalStudents}
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Active student profiles</span>
        </div>

        {clusters.map((c, idx) => (
          <div key={c.cluster_id} className="card" style={{ borderLeft: `4px solid ${CLUSTER_COLORS[idx % CLUSTER_COLORS.length]}` }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase' }}>
              Cohort {c.cluster_id + 1}
            </span>
            <div style={{ fontSize: '1.8rem', fontWeight: 700, margin: '4px 0', fontFamily: 'Outfit', color: 'var(--color-text-primary)' }}>
              {c.student_count} <span style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)', fontWeight: 400 }}>students</span>
            </div>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
              Avg Score: {c.avg_score}%
            </span>
          </div>
        ))}
      </div>

      {/* Cluster Distribution Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        {/* Pie Chart */}
        <div className="card">
          <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', fontWeight: 600 }}>Cohort Breakdown</h3>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={95}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => [`${value} students`, 'Count']} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cluster Explanations */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', fontWeight: 600 }}>K-Means Cohort Categories</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {clusters.map((c, idx) => (
              <div key={c.cluster_id} style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '8px 12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--color-surface-alt)' }}>
                <div style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: CLUSTER_COLORS[idx % CLUSTER_COLORS.length], flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-text-primary)' }}>{c.cluster_label}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>{c.student_count} candidates • Avg {c.avg_score}%</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Cohorts & Candidate Drilldown */}
      <div className="card">
        <h3 style={{ fontSize: '1.2rem', marginBottom: '1.25rem', fontWeight: 700 }}>Student Roster by Cohort</h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {clusters.map((c, idx) => {
            const isExpanded = expandedCluster === c.cluster_id;
            return (
              <div key={c.cluster_id} style={{ border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
                <div 
                  onClick={() => setExpandedCluster(isExpanded ? null : c.cluster_id)}
                  style={{
                    padding: '1rem 1.25rem',
                    backgroundColor: 'var(--color-surface-alt)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: CLUSTER_COLORS[idx % CLUSTER_COLORS.length] }} />
                    <span style={{ fontWeight: 700, fontSize: '1rem' }}>{c.cluster_label}</span>
                    <span className="badge badge-primary">{c.student_count} Students</span>
                  </div>
                  <span style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>
                    {isExpanded ? 'Hide Roster ▲' : 'View Roster ▼'}
                  </span>
                </div>

                {isExpanded && (
                  <div style={{ padding: '1rem', overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                      <thead>
                        <tr style={{ borderBottom: '2px solid var(--color-border)', textAlign: 'left', color: 'var(--color-text-muted)' }}>
                          <th style={{ padding: '8px' }}>Candidate Name</th>
                          <th style={{ padding: '8px' }}>Email</th>
                          <th style={{ padding: '8px' }}>Target Job</th>
                          <th style={{ padding: '8px' }}>Avg Score</th>
                          <th style={{ padding: '8px' }}>Interviews</th>
                          <th style={{ padding: '8px' }}>Risk Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {c.students.map((student) => (
                          <tr key={student.id} style={{ borderBottom: '1px solid var(--color-border)' }}>
                            <td style={{ padding: '10px 8px', fontWeight: 600 }}>{student.full_name}</td>
                            <td style={{ padding: '10px 8px', color: 'var(--color-text-secondary)' }}>{student.email}</td>
                            <td style={{ padding: '10px 8px' }}>{student.target_job}</td>
                            <td style={{ padding: '10px 8px', fontWeight: 700, color: 'var(--color-primary)' }}>{student.overall_avg}%</td>
                            <td style={{ padding: '10px 8px' }}>{student.interview_count}</td>
                            <td style={{ padding: '10px 8px' }}>
                              {student.at_risk ? (
                                <span className="badge badge-error">At Risk</span>
                              ) : (
                                <span className="badge badge-success">Good</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
