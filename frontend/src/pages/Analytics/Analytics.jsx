import React, { useState, useEffect } from 'react';
import { 
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid 
} from 'recharts';
import { getSkillGap, getRecommendations, getPerformanceSummary, getSnapshot } from '../../services/analyticsService';
import Loader from '../../components/common/Loader';
import Button from '../../components/common/Button';

export default function Analytics() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [summary, setSummary] = useState(null);
  const [skillGap, setSkillGap] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [error, setError] = useState('');

  const fetchAnalyticsData = async (forceRefresh = false) => {
    try {
      if (forceRefresh) setRefreshing(true);
      else setLoading(true);
      setError('');

      const [summaryRes, skillGapRes, recsRes, snapRes] = await Promise.all([
        getPerformanceSummary(),
        getSkillGap(forceRefresh),
        getRecommendations(),
        getSnapshot(forceRefresh),
      ]);

      setSummary(summaryRes.data);
      setSkillGap(skillGapRes.data);
      setRecommendations(recsRes.data.recommendations || []);
      setSnapshot(snapRes.data);
    } catch (err) {
      console.error('Failed to load analytics data:', err);
      setError('Unable to fetch analytics data. Please ensure backend is running.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAnalyticsData();
  }, []);

  if (loading) {
    return (
      <div className="page-wrapper" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <Loader size="lg" text="Analyzing performance & compiling skill gaps..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-wrapper animate-fade-in">
        <div className="card" style={{ textAlign: 'center', padding: '3rem', borderLeft: '4px solid var(--color-error)' }}>
          <h3 style={{ color: 'var(--color-error)', marginBottom: '1rem' }}>Analytics Error</h3>
          <p style={{ color: 'var(--color-text-secondary)', marginBottom: '1.5rem' }}>{error}</p>
          <Button variant="primary" onClick={() => fetchAnalyticsData(true)}>Retry Connection</Button>
        </div>
      </div>
    );
  }

  const radarData = summary?.skill_radar || [
    { category: 'Technical', score: 75 },
    { category: 'Behavioral', score: 82 },
    { category: 'Communication', score: 70 },
    { category: 'System Design', score: 65 },
  ];

  const trendData = summary?.recent_trend || [];

  return (
    <div className="page-wrapper animate-fade-in" style={{ paddingBottom: '3rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem' }}>
        <div>
          <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.85rem', marginBottom: '6px' }}>
            Skill Gap & Analytics Dashboard
          </h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.95rem' }}>
            AI-driven insights, skill gap analysis, and tailored learning recommendations based on your mock evaluations.
          </p>
        </div>
        <Button 
          variant="secondary" 
          onClick={() => fetchAnalyticsData(true)} 
          disabled={refreshing}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          {refreshing ? 'Refreshing AI...' : '⚡ Re-run AI Diagnostics'}
        </Button>
      </div>

      {/* Overview Metric Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: '1.25rem',
        marginBottom: '2rem'
      }}>
        <div className="card" style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #FFFFFF 100%)', border: '1px solid var(--color-primary-light)' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Overall Performance Score
          </span>
          <div style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--color-primary-dark)', margin: '8px 0 4px 0', fontFamily: 'Outfit' }}>
            {summary?.overall_avg_score || 0}%
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
            Across {summary?.total_answers || 0} evaluated questions
          </p>
        </div>

        <div className="card">
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Mock Sessions
          </span>
          <div style={{ fontSize: '2.5rem', fontWeight: 800, color: 'var(--color-text-primary)', margin: '8px 0 4px 0', fontFamily: 'Outfit' }}>
            {summary?.total_interviews || 0}
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
            Completed interview sessions
          </p>
        </div>

        <div className="card">
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Risk Assessment
          </span>
          <div style={{ margin: '12px 0 8px 0' }}>
            {skillGap?.at_risk ? (
              <span className="badge badge-error" style={{ fontSize: '0.9rem', padding: '6px 14px' }}>
                ⚠️ Needs Focus
              </span>
            ) : (
              <span className="badge badge-success" style={{ fontSize: '0.9rem', padding: '6px 14px' }}>
                ✅ On Track
              </span>
            )}
          </div>
          <p style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
            Logistic Regression Confidence: {Math.round((skillGap?.risk_confidence || 0.85) * 100)}%
          </p>
        </div>

        <div className="card">
          <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Category Peak & Depth
          </span>
          <div style={{ marginTop: '8px', fontSize: '0.9rem', color: 'var(--color-text-primary)' }}>
            <div>💪 <strong>Strongest:</strong> {summary?.strongest_category || 'N/A'}</div>
            <div style={{ marginTop: '4px' }}>🎯 <strong>Focus Area:</strong> {summary?.weakest_category || 'N/A'}</div>
          </div>
        </div>
      </div>

      {/* Analytics Charts Section */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        {/* Skill Radar */}
        <div className="card">
          <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', fontWeight: 600 }}>Skill Competency Radar</h3>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <RadarChart data={radarData}>
                <PolarGrid stroke="var(--color-border)" />
                <PolarAngleAxis dataKey="category" tick={{ fill: 'var(--color-text-secondary)', fontSize: 12 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} />
                <Radar name="Score" dataKey="score" stroke="var(--color-primary)" fill="var(--color-primary)" fillOpacity={0.4} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Score Trend */}
        <div className="card">
          <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', fontWeight: 600 }}>Recent Score Progression</h3>
          {trendData.length > 0 ? (
            <div style={{ width: '100%', height: 280 }}>
              <ResponsiveContainer>
                <BarChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val) => [`${val}%`, 'Score']} labelStyle={{ color: 'var(--color-text-primary)' }} />
                  <Bar dataKey="score" fill="var(--color-accent)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div style={{ display: 'flex', height: 250, alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
              Complete more mock sessions to see your score trend!
            </div>
          )}
        </div>
      </div>

      {/* Skill Gap Analysis Section */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem' }}>
          <span style={{ fontSize: '1.5rem' }}>🎯</span>
          <div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>AI Skill Gap Analysis</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
              KNN performance classification & Gemini semantic tag extraction.
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
          {/* Weak Skills */}
          <div style={{ backgroundColor: '#FEF2F2', padding: '1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid #FCA5A5' }}>
            <h4 style={{ color: '#991B1B', fontSize: '0.95rem', fontWeight: 700, marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              ⚠️ Deficient Skills / Priority Gap
            </h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '1rem' }}>
              {(skillGap?.gemini_weak_tags || ['System Design', 'Algorithms', 'Distributed Caching']).map((tag) => (
                <span key={tag} className="skill-tag-missing">
                  ❌ {tag}
                </span>
              ))}
            </div>

            <h5 style={{ fontSize: '0.8rem', fontWeight: 600, color: '#7F1D1D', marginBottom: '6px', textTransform: 'uppercase' }}>
              Recommended Focus Areas:
            </h5>
            <ul style={{ paddingLeft: '1.2rem', fontSize: '0.85rem', color: '#7F1D1D' }}>
              {(skillGap?.gemini_focus_areas || ['Review OS memory & IPC concepts', 'Practice System Design partitioning', 'Improve response depth']).map((item, idx) => (
                <li key={idx} style={{ marginBottom: '4px' }}>{item}</li>
              ))}
            </ul>
          </div>

          {/* Strong Skills */}
          <div style={{ backgroundColor: '#ECFDF5', padding: '1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid #A7F3D0' }}>
            <h4 style={{ color: '#065F46', fontSize: '0.95rem', fontWeight: 700, marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              🌟 Demonstrated Strengths
            </h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '1rem' }}>
              {(skillGap?.gemini_strong_tags || ['Python Syntax', 'Problem Solving', 'Linguistic Clarity', 'React Hooks']).map((tag) => (
                <span key={tag} className="skill-tag">
                  ✅ {tag}
                </span>
              ))}
            </div>

            <p style={{ fontSize: '0.85rem', color: '#047857', lineHeight: 1.5 }}>
              Great job! You exhibit solid mastery over core concepts. Keep reinforcing these foundations while focusing on your targeted skill gaps.
            </p>
          </div>
        </div>
      </div>

      {/* Coding Sandbox Performance Section */}
      <div className="card" style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '1.25rem' }}>
          <span style={{ fontSize: '1.5rem' }}>💻</span>
          <div>
            <h3 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Coding Sandbox Benchmark</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
              Docker sandboxed test case pass rate & code submission analytics.
            </p>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
          <div style={{ background: 'var(--color-surface-alt)', padding: '1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Total Submissions</span>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--color-text-primary)', margin: '4px 0', fontFamily: 'Outfit' }}>
              {snapshot?.coding_stats?.total_submissions || 0}
            </div>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Executions logged</span>
          </div>

          <div style={{ background: 'var(--color-surface-alt)', padding: '1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Overall Pass Rate</span>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#059669', margin: '4px 0', fontFamily: 'Outfit' }}>
              {snapshot?.coding_stats?.pass_rate || 0}%
            </div>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Automated test cases</span>
          </div>

          <div style={{ background: 'var(--color-surface-alt)', padding: '1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)' }}>
            <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Passed vs Total Cases</span>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--color-primary)', margin: '4px 0', fontFamily: 'Outfit' }}>
              {snapshot?.coding_stats?.total_passed || 0} / {snapshot?.coding_stats?.total_cases || 0}
            </div>
            <span style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>Test assertions</span>
          </div>
        </div>
      </div>


      {/* Learning Resource Recommendations */}
      <div>
        <div style={{ marginBottom: '1.25rem' }}>
          <h3 style={{ fontSize: '1.3rem', fontWeight: 700 }}>Curated Learning Resources</h3>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
            Recommended tutorials, documentation, and practice platforms mapped specifically to your flagged weak skills.
          </p>
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
          gap: '1.25rem'
        }}>
          {recommendations.map((item) => (
            <div key={item.id || item.title} className="card" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span className="badge badge-primary" style={{ textTransform: 'capitalize' }}>
                  {item.platform || item.resource_type}
                </span>
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'capitalize' }}>
                  {item.difficulty}
                </span>
              </div>

              <h4 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '6px', color: 'var(--color-text-primary)' }}>
                {item.title}
              </h4>
              <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginBottom: '1rem', flex: 1, lineHeight: 1.4 }}>
                {item.description}
              </p>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '1rem' }}>
                {(item.skill_tags || []).slice(0, 3).map((tag) => (
                  <span key={tag} style={{ fontSize: '0.7rem', padding: '2px 6px', backgroundColor: 'var(--color-surface-alt)', borderRadius: '4px', color: 'var(--color-text-secondary)' }}>
                    #{tag}
                  </span>
                ))}
              </div>

              <a 
                href={item.url} 
                target="_blank" 
                rel="noopener noreferrer"
                style={{
                  marginTop: 'auto',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  color: 'var(--color-primary)'
                }}
              >
                Open Resource ↗
              </a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
