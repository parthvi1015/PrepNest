import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useToast } from '../../components/common/Toast';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import { getInterviewResults } from '../../services/evaluationService';
import './interview.css';

export default function InterviewResults() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [results, setResults] = useState(null);
  const [expandedAnswer, setExpandedAnswer] = useState(null);
  const [showResponseText, setShowResponseText] = useState({});

  useEffect(() => {
    getInterviewResults(id)
      .then((res) => {
        setResults(res.data);
      })
      .catch((err) => {
        console.error(err);
        toast('Failed to load evaluation results.', 'error');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id, toast]);

  const getScoreColor = (score) => {
    if (score >= 80) return 'var(--color-success)';
    if (score >= 60) return 'var(--color-warning)';
    return 'var(--color-error)';
  };

  const toggleShowResponse = (index) => {
    setShowResponseText((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  if (loading) {
    return (
      <div className="page-wrapper" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <Loader />
      </div>
    );
  }

  if (!results) {
    return (
      <div className="page-wrapper">
        <div className="card" style={{ maxWidth: '600px', margin: '4rem auto', textAlign: 'center', padding: '3rem 2rem' }}>
          <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.5rem', marginBottom: '8px' }}>Results Not Found</h3>
          <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}>Unable to locate evaluation data for this session.</p>
          <Button onClick={() => navigate('/interview')} variant="primary">Return to Interviews</Button>
        </div>
      </div>
    );
  }

  const {
    company_target,
    role_target,
    difficulty,
    total_questions,
    total_answered,
    average_score,
    answers = []
  } = results;

  // Calculate highest & lowest scoring question
  let highestScoring = null;
  let lowestScoring = null;
  if (answers.length > 0) {
    const sorted = [...answers].sort((a, b) => b.ml_final_score - a.ml_final_score);
    highestScoring = sorted[0];
    lowestScoring = sorted[sorted.length - 1];
  }

  return (
    <div className="page-wrapper animate-fade-in">
      <div className="active-session-container" style={{ maxWidth: '900px' }}>

        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.75rem', marginBottom: '4px' }}>
              Interview Results & Analysis
            </h2>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
              {role_target} Target • <strong>{company_target}</strong> • <span style={{ textTransform: 'capitalize' }}>{difficulty}</span>
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button onClick={() => navigate('/interview')} variant="secondary">
              ← Back to Setup
            </Button>
            <Button onClick={() => navigate('/analytics')} variant="primary">
              View Analytics 📈
            </Button>
          </div>
        </div>

        {/* Aggregate Score Card */}
        <div className="card results-summary-card" style={{ marginBottom: '2rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '2.5rem', flexWrap: 'wrap' }}>
            
            {/* Donut Score Chart */}
            <div className="score-circle-container">
              <svg viewBox="0 0 120 120" width="130" height="130">
                <circle cx="60" cy="60" r="52" fill="none" stroke="var(--color-border)" strokeWidth="8" />
                <circle
                  cx="60" cy="60" r="52" fill="none"
                  stroke={getScoreColor(average_score)}
                  strokeWidth="8"
                  strokeDasharray={`${(average_score / 100) * 327} 327`}
                  strokeLinecap="round"
                  transform="rotate(-90 60 60)"
                  style={{ transition: 'stroke-dasharray 0.8s ease' }}
                />
                <text x="60" y="54" textAnchor="middle" fontSize="28" fontWeight="700" fill="var(--color-text-primary)" fontFamily="Outfit, sans-serif">
                  {average_score}
                </text>
                <text x="60" y="74" textAnchor="middle" fontSize="11" fill="var(--color-text-muted)">
                  out of 100
                </text>
              </svg>
            </div>

            {/* Performance Overview stats */}
            <div style={{ flex: 1, minWidth: '240px' }}>
              <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.25rem', marginBottom: '12px' }}>Overall Performance Summary</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '14px' }}>
                <div className="stat-pill">
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Answered</div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--color-text-primary)', fontFamily: 'Outfit, sans-serif' }}>
                    {total_answered} / {total_questions}
                  </div>
                </div>
                <div className="stat-pill">
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Avg Model Score</div>
                  <div style={{ fontSize: '1.2rem', fontWeight: 700, color: getScoreColor(average_score), fontFamily: 'Outfit, sans-serif' }}>
                    {average_score} / 100
                  </div>
                </div>
                {highestScoring && (
                  <div className="stat-pill">
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Highest Question</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--color-success)', fontFamily: 'Outfit, sans-serif' }}>
                      {highestScoring.ml_final_score} <span style={{ fontSize: '0.75rem' }}>(Q{highestScoring.question_index + 1})</span>
                    </div>
                  </div>
                )}
                {lowestScoring && (
                  <div className="stat-pill">
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', fontWeight: 600 }}>Lowest Question</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 700, color: getScoreColor(lowestScoring.ml_final_score), fontFamily: 'Outfit, sans-serif' }}>
                      {lowestScoring.ml_final_score} <span style={{ fontSize: '0.75rem' }}>(Q{lowestScoring.question_index + 1})</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>

        {/* Answers List */}
        <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.25rem', marginBottom: '1rem' }}>
          Detailed Answer Breakdown ({answers.length})
        </h3>

        {answers.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
            <span style={{ fontSize: '3rem' }}>📝</span>
            <h4 style={{ fontFamily: 'Outfit, sans-serif', marginTop: '1rem' }}>No Evaluated Answers</h4>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', marginTop: '4px' }}>
              No answers were submitted during this session.
            </p>
          </div>
        ) : (
          answers.map((ans, idx) => (
            <div key={ans.id || idx} className="card result-answer-card" style={{ marginBottom: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px', gap: '1rem' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', gap: '6px', marginBottom: '6px', flexWrap: 'wrap' }}>
                    <span className="badge badge-primary">Q{ans.question_index + 1}</span>
                  </div>
                  <p style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--color-text-primary)', lineHeight: 1.4 }}>
                    {ans.question_text}
                  </p>
                </div>
                <div style={{ textAlign: 'right', minWidth: '80px' }}>
                  <div style={{ fontSize: '1.75rem', fontWeight: 700, color: getScoreColor(ans.ml_final_score), fontFamily: 'Outfit, sans-serif', lineHeight: 1 }}>
                    {ans.ml_final_score}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>out of 100</div>
                </div>
              </div>

              {/* Score bar */}
              <div className="score-bar-track" style={{ marginBottom: '12px' }}>
                <div
                  className="score-bar-fill"
                  style={{ width: `${ans.ml_final_score}%`, backgroundColor: getScoreColor(ans.ml_final_score) }}
                />
              </div>

              {/* Feedback box */}
              <div style={{ background: 'var(--color-surface-alt)', padding: '10px 14px', borderRadius: 'var(--radius-sm)', borderLeft: `3px solid ${getScoreColor(ans.ml_final_score)}`, marginBottom: '10px' }}>
                <p style={{ fontSize: '0.88rem', color: 'var(--color-text-secondary)', margin: 0, lineHeight: 1.5 }}>
                  💡 <strong>AI Feedback:</strong> {ans.feedback}
                </p>
              </div>

              {/* Audio Playback Player if audio_file_path exists */}
              {ans.audio_file_path && (
                <div style={{ marginTop: '10px', marginBottom: '8px' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '4px' }}>
                    🎙️ Voice Recording Playback:
                  </div>
                  <audio
                    src={ans.audio_file_path.startsWith('/') ? ans.audio_file_path : `/media/${ans.audio_file_path}`}
                    controls
                    style={{ width: '100%', maxWidth: '400px' }}
                  />
                </div>
              )}

              {/* User answer / Spoken transcript view toggle */}
              {ans.user_response && (() => {
                const isCode = ans.user_response.includes('def ') || ans.user_response.includes('import ') || ans.user_response.includes('# Problem:') || ans.user_response.includes('return');
                const btnLabel = showResponseText[idx]
                  ? (ans.audio_file_path ? '▲ Hide Spoken Transcript' : (isCode ? '▲ Hide Submitted Code' : '▲ Hide Your Submitted Answer'))
                  : (ans.audio_file_path ? '▼ View Spoken Transcript' : (isCode ? '▼ View Submitted Code' : '▼ View Your Submitted Answer'));

                return (
                  <div style={{ marginTop: '8px' }}>
                    <button
                      className="expand-detail-btn"
                      onClick={() => toggleShowResponse(idx)}
                      style={{ borderTop: 'none', padding: '4px 0', fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}
                    >
                      {btnLabel}
                    </button>
                    {showResponseText[idx] && (
                      <div
                        style={{
                          background: isCode ? '#11111b' : 'var(--color-bg)',
                          color: isCode ? '#a6e3a1' : 'var(--color-text-primary)',
                          fontFamily: isCode ? 'Fira Code, monospace' : 'inherit',
                          padding: '12px',
                          borderRadius: 'var(--radius-sm)',
                          border: '1px solid var(--color-border)',
                          marginTop: '6px',
                          fontSize: '0.85rem',
                          whiteSpace: 'pre-wrap',
                          overflowX: 'auto'
                        }}
                      >
                        {ans.user_response}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Feature Breakdown Accordion */}
              <button
                className="expand-detail-btn"
                onClick={() => setExpandedAnswer(expandedAnswer === idx ? null : idx)}
              >
                {expandedAnswer === idx ? '▲ Hide Feature Metrics' : '▼ View Feature Metrics Breakdown'}
              </button>

              {expandedAnswer === idx && ans.gemini_qualitative_scores && (
                <div className="feature-grid animate-fade-in">
                  {Object.entries(ans.gemini_qualitative_scores).map(([key, value]) => (
                    <div key={key} className="feature-item">
                      <span className="feature-label">{key.replace(/_/g, ' ')}</span>
                      <span className="feature-value" style={{ color: typeof value === 'number' && value >= 7 ? 'var(--color-success)' : 'var(--color-text-primary)' }}>
                        {typeof value === 'number' ? value.toFixed(1) : value}
                      </span>
                    </div>
                  ))}
                  {ans.response_duration_seconds !== undefined && (
                    <div className="feature-item">
                      <span className="feature-label">response duration</span>
                      <span className="feature-value">{ans.response_duration_seconds}s</span>
                    </div>
                  )}
                </div>
              )}

            </div>
          ))
        )}

      </div>
    </div>
  );
}
