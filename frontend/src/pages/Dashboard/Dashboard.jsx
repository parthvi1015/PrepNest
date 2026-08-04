import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { getSnapshot } from '../../services/analyticsService';
import { getInterviewList } from '../../services/interviewService';
import Loader from '../../components/common/Loader';

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [snapshot, setSnapshot] = useState(null);
  const [recentInterviews, setRecentInterviews] = useState([]);

  useEffect(() => {
    Promise.all([
      getSnapshot(),
      getInterviewList()
    ])
      .then(([snapRes, intvRes]) => {
        setSnapshot(snapRes.data);
        setRecentInterviews((intvRes.data || []).slice(0, 4));
      })
      .catch((err) => {
        console.error('Failed to load dashboard metrics:', err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const radarData = snapshot?.skill_breakdown ? snapshot.skill_breakdown.map(s => ({
    category: s.skill,
    score: s.score
  })) : [
    { category: 'Technical', score: 0 },
    { category: 'Behavioral', score: 0 },
    { category: 'Communication', score: 0 },
    { category: 'System Design', score: 0 },
  ];

  return (
    <div className="page-wrapper animate-fade-in" style={{ paddingBottom: '3rem' }}>
      {/* Welcome Banner */}
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.85rem', marginBottom: '6px' }}>
          Welcome back, {user?.full_name?.split(' ')[0] || 'there'} 👋
        </h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.95rem' }}>
          Overview of your preparation progress, skill benchmarks, and recent interview activity.
        </p>
      </div>

      {loading ? (
        <div style={{ padding: '3rem 0', display: 'flex', justifyContent: 'center' }}>
          <Loader text="Loading your preparation analytics..." />
        </div>
      ) : (
        <>
          {/* Quick-Stat Cards Row */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '1.25rem',
            marginBottom: '2rem'
          }}>
            <div className="card" style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #FFFFFF 100%)', border: '1px solid var(--color-primary-light)' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Overall Benchmark Score
              </span>
              <div style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--color-primary-dark)', margin: '6px 0 2px 0', fontFamily: 'Outfit' }}>
                {snapshot?.average_score || 0}%
              </div>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                Across all evaluated sessions
              </span>
            </div>

            <div className="card">
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Total Mock Sessions
              </span>
              <div style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--color-text-primary)', margin: '6px 0 2px 0', fontFamily: 'Outfit' }}>
                {snapshot?.interview_count || 0}
              </div>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                Completed & active interviews
              </span>
            </div>

            <div className="card">
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Coding Sandbox Pass Rate
              </span>
              <div style={{
                fontSize: '2.5rem',
                fontWeight: 800,
                color: (snapshot?.coding_stats?.total_submissions || 0) === 0
                  ? 'var(--color-text-primary)'
                  : (snapshot?.coding_stats?.pass_rate || 0) >= 70
                    ? '#059669'
                    : (snapshot?.coding_stats?.pass_rate || 0) >= 40
                      ? '#d97706'
                      : '#dc2626',
                margin: '6px 0 2px 0',
                fontFamily: 'Outfit'
              }}>
                {snapshot?.coding_stats?.pass_rate || 0}%
              </div>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                {snapshot?.coding_stats?.total_submissions || 0} coding submissions
              </span>
            </div>

            <div className="card">
              <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Skill Benchmark Status
              </span>
              <div style={{ margin: '12px 0 8px 0' }}>
                <span className={`badge ${
                  (snapshot?.cluster_label || 'New Candidate') === 'Target Candidate'
                    ? 'badge-success'
                    : (snapshot?.cluster_label || 'New Candidate') === 'Developing'
                      ? 'badge-primary'
                      : (snapshot?.cluster_label || 'New Candidate') === 'Needs Focus'
                        ? 'badge-error'
                        : 'badge-warning'
                }`} style={{ fontSize: '0.85rem', padding: '6px 12px' }}>
                  🎯 {snapshot?.cluster_label || 'New Candidate'}
                </span>
              </div>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                K-Means Cohort Classification
              </span>
            </div>
          </div>

          {/* Visual Analytics & Recent Activity Row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem', marginBottom: '2.5rem' }}>
            {/* Mini Radar Chart */}
            <div className="card">
              <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', fontWeight: 600 }}>
                Skill Competency Overview
              </h3>
              <div style={{ width: '100%', height: 250 }}>
                <ResponsiveContainer>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="var(--color-border)" />
                    <PolarAngleAxis dataKey="category" tick={{ fill: 'var(--color-text-secondary)', fontSize: 11 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} />
                    <Radar name="Score" dataKey="score" stroke="var(--color-primary)" fill="var(--color-primary)" fillOpacity={0.4} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Recent Session Timeline */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>Recent Interview Sessions</h3>
                <Link to="/interview" style={{ fontSize: '0.82rem', color: 'var(--color-primary)', fontWeight: 600, textDecoration: 'none' }}>
                  View All →
                </Link>
              </div>

              {recentInterviews.length === 0 ? (
                <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
                  No recent sessions. Click "Launch Session" to begin!
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {recentInterviews.map((intv) => (
                    <div
                      key={intv.id}
                      onClick={() => navigate(intv.interview_type === 'coding' ? `/interview/${intv.id}/code` : `/interview/${intv.id}`)}
                      style={{
                        display: 'flex',
                        justify: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--color-surface-alt)',
                        cursor: 'pointer',
                        transition: 'background var(--transition)'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#EEF2FF'}
                      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'var(--color-surface-alt)'}
                    >
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-text-primary)' }}>
                          {intv.role_target}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
                          at {intv.company_target} • {new Date(intv.started_at).toLocaleDateString()}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className="badge badge-primary" style={{ fontSize: '0.75rem' }}>
                          {intv.interview_type === 'coding' ? '💻 Code' : intv.interview_type === 'voice' ? '🎙️ Voice' : '💬 Text'}
                        </span>
                        <span className={`badge ${intv.status === 'completed' ? 'badge-success' : 'badge-warning'}`} style={{ fontSize: '0.75rem' }}>
                          {intv.status === 'completed' ? 'Completed' : 'Active'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Feature Portal Cards Grid */}
      <h3 style={{ fontSize: '1.25rem', marginBottom: '1.25rem', fontWeight: 700, fontFamily: 'Outfit, sans-serif' }}>
        Core Preparation Modules
      </h3>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
        gap: '1.5rem',
      }}>
        {/* Module 1: Resume Analyzer */}
        <Link to="/resume" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="card" style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            position: 'relative',
            border: '1px solid var(--color-primary-light)',
            boxShadow: 'var(--shadow-md)',
            cursor: 'pointer',
            transition: 'transform var(--transition), box-shadow var(--transition)',
          }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-4px)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}
          >
            <div style={{ fontSize: '2rem', marginBottom: '10px' }}>📄</div>
            <h3 style={{ fontSize: '1.05rem', marginBottom: '6px', fontWeight: 600 }}>Resume Analyzer</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
              Scan resume against target job descriptions to discover missing skills and ATS match grade.
            </p>
            <span style={{ marginTop: 'auto', fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-primary)' }}>
              Open Analyzer →
            </span>
          </div>
        </Link>

        {/* Module 2: Interview Engine */}
        <Link to="/interview" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="card" style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            position: 'relative',
            border: '1px solid var(--color-primary-light)',
            boxShadow: 'var(--shadow-md)',
            cursor: 'pointer',
            transition: 'transform var(--transition), box-shadow var(--transition)',
          }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-4px)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}
          >
            <div style={{ fontSize: '2rem', marginBottom: '10px' }}>🎙️</div>
            <h3 style={{ fontSize: '1.05rem', marginBottom: '6px', fontWeight: 600 }}>Interview Engine</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
              Adaptive Text & Voice mock interviews with real-time ML score calculation.
            </p>
            <span style={{ marginTop: 'auto', fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-primary)' }}>
              Start Interview →
            </span>
          </div>
        </Link>

        {/* Module 3: Coding Sandbox */}
        <Link to="/interview" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="card" style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            position: 'relative',
            border: '1px solid var(--color-primary-light)',
            boxShadow: 'var(--shadow-md)',
            cursor: 'pointer',
            transition: 'transform var(--transition), box-shadow var(--transition)',
          }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-4px)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}
          >
            <div style={{ fontSize: '2rem', marginBottom: '10px' }}>💻</div>
            <h3 style={{ fontSize: '1.05rem', marginBottom: '6px', fontWeight: 600 }}>Coding Sandbox</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
              Docker-isolated code execution with automated test case evaluation and Gemini AI code review.
            </p>
            <span style={{ marginTop: 'auto', fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-primary)' }}>
              Launch Sandbox →
            </span>
          </div>
        </Link>

        {/* Module 4: Analytics */}
        <Link to="/analytics" style={{ textDecoration: 'none', color: 'inherit' }}>
          <div className="card" style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            position: 'relative',
            border: '1px solid var(--color-primary-light)',
            boxShadow: 'var(--shadow-md)',
            cursor: 'pointer',
            transition: 'transform var(--transition), box-shadow var(--transition)',
          }}
            onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-4px)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.transform = 'translateY(0)'; }}
          >
            <div style={{ fontSize: '2rem', marginBottom: '10px' }}>📊</div>
            <h3 style={{ fontSize: '1.05rem', marginBottom: '6px', fontWeight: 600 }}>Skill Gap Analytics</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: '1.25rem', lineHeight: 1.5 }}>
              KNN deficiency analysis, risk prediction, and curated learning resource recommendations.
            </p>
            <span style={{ marginTop: 'auto', fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-primary)' }}>
              View Analytics →
            </span>
          </div>
        </Link>
      </div>
    </div>
  );
}
