import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useToast } from '../../components/common/Toast';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import {
  getInterviewDetail,
  regenerateQuestions,
  completeInterview
} from '../../services/interviewService';
import { submitAnswer, getInterviewResults } from '../../services/evaluationService';
import './interview.css';

export default function ActiveSession() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [interview, setInterview] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Answer state
  const [answers, setAnswers] = useState({});
  const [scoredResults, setScoredResults] = useState({}); // {questionIndex: resultData}
  const questionStartTime = useRef(Date.now());

  // Results dashboard state (for completed interviews)
  const [results, setResults] = useState(null);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [expandedAnswer, setExpandedAnswer] = useState(null);

  useEffect(() => {
    getInterviewDetail(id)
      .then((res) => {
        setInterview(res.data);
        const initialAnswers = {};
        res.data.questions.forEach((_, idx) => {
          initialAnswers[idx] = '';
        });
        setAnswers(initialAnswers);

        // If interview is completed, fetch results
        if (res.data.status === 'completed') {
          fetchResults();
        }
      })
      .catch((err) => {
        console.error(err);
        toast('Failed to load interview details.', 'error');
        navigate('/interview');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id, navigate, toast]);

  // Reset timer when question changes
  useEffect(() => {
    questionStartTime.current = Date.now();
  }, [currentIndex]);

  const fetchResults = () => {
    setResultsLoading(true);
    getInterviewResults(id)
      .then((res) => setResults(res.data))
      .catch((err) => {
        console.error(err);
        toast('Failed to load evaluation results.', 'error');
      })
      .finally(() => setResultsLoading(false));
  };

  const handleSubmitAnswer = async () => {
    const currentAnswer = answers[currentIndex] || '';
    if (currentAnswer.trim().length < 10) {
      toast('Please write at least 10 characters before submitting.', 'warning');
      return false;
    }

    const duration = (Date.now() - questionStartTime.current) / 1000;
    setSubmitting(true);

    try {
      const res = await submitAnswer({
        interview_id: id,
        question_index: currentIndex,
        user_response: currentAnswer,
        response_duration_seconds: Math.round(duration),
      });

      setScoredResults((prev) => ({
        ...prev,
        [currentIndex]: res.data,
      }));

      toast(`Score: ${res.data.ml_final_score}/100`, 'success');
      return true;
    } catch (err) {
      console.error(err);
      const errMsg = err.response?.data?.error || err.response?.data?.detail || 'Failed to evaluate answer.';
      toast(errMsg, 'error');
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = async () => {
    // Submit current answer first if not already scored
    if (!scoredResults[currentIndex] && (answers[currentIndex] || '').trim().length >= 10) {
      const success = await handleSubmitAnswer();
      if (!success) return;
    }
    setCurrentIndex((prev) => Math.min(interview.questions.length - 1, prev + 1));
  };

  const handleFinish = async () => {
    // Submit current answer if not yet scored
    if (!scoredResults[currentIndex] && (answers[currentIndex] || '').trim().length >= 10) {
      const success = await handleSubmitAnswer();
      if (!success) return;
    }

    setCompleting(true);
    try {
      const res = await completeInterview(id);
      setInterview(res.data);
      fetchResults();
      toast('Interview completed and scored!', 'success');
    } catch (err) {
      console.error(err);
      toast('Failed to complete interview.', 'error');
    } finally {
      setCompleting(false);
    }
  };

  const handleRegenerate = async () => {
    setRegenerating(true);
    try {
      const res = await regenerateQuestions(id);
      setInterview(res.data);
      setCurrentIndex(0);
      setScoredResults({});
      const newAnswers = {};
      res.data.questions.forEach((_, idx) => { newAnswers[idx] = ''; });
      setAnswers(newAnswers);
      toast('Questions regenerated!', 'success');
    } catch (err) {
      console.error(err);
      toast('Failed to regenerate questions.', 'error');
    } finally {
      setRegenerating(false);
    }
  };

  const handleTextChange = (e) => {
    setAnswers({ ...answers, [currentIndex]: e.target.value });
  };

  // --- Score color helper ---
  const getScoreColor = (score) => {
    if (score >= 80) return 'var(--color-success)';
    if (score >= 60) return 'var(--color-warning)';
    return 'var(--color-error)';
  };

  // --- LOADING ---
  if (loading) {
    return (
      <div className="page-wrapper" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <Loader />
      </div>
    );
  }

  if (!interview || !interview.questions || interview.questions.length === 0) {
    return (
      <div className="page-wrapper">
        <div className="card" style={{ maxWidth: '600px', margin: '4rem auto', textAlign: 'center', padding: '3rem 2rem' }}>
          <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.5rem', marginBottom: '8px' }}>Empty Interview Session</h3>
          <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}>No questions generated for this session.</p>
          <Button onClick={() => navigate('/interview')} variant="primary">Return to Setup</Button>
        </div>
      </div>
    );
  }

  const { questions, company_target, role_target, difficulty, status, reasoning } = interview;
  const currentQuestion = questions[currentIndex];
  const progressPercent = ((currentIndex + 1) / questions.length) * 100;
  const currentScore = scoredResults[currentIndex];

  // =====================================================
  // COMPLETED INTERVIEW → RESULTS DASHBOARD
  // =====================================================
  if (status === 'completed') {
    if (resultsLoading) {
      return (
        <div className="page-wrapper" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
          <Loader />
        </div>
      );
    }

    return (
      <div className="page-wrapper animate-fade-in">
        <div className="active-session-container" style={{ maxWidth: '900px' }}>
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.75rem', marginBottom: '4px' }}>
                Interview Results
              </h2>
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
                {role_target} at <strong>{company_target}</strong> • <span style={{ textTransform: 'capitalize' }}>{difficulty}</span>
              </p>
            </div>
            <Button onClick={() => navigate('/interview')} variant="secondary">
              ← Back to Interviews
            </Button>
          </div>

          {/* Aggregate Score Card */}
          {results && (
            <div className="card results-summary-card" style={{ marginBottom: '2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', flexWrap: 'wrap' }}>
                {/* Score circle */}
                <div className="score-circle-container">
                  <svg viewBox="0 0 120 120" width="120" height="120">
                    <circle cx="60" cy="60" r="52" fill="none" stroke="var(--color-border)" strokeWidth="8" />
                    <circle
                      cx="60" cy="60" r="52" fill="none"
                      stroke={getScoreColor(results.average_score)}
                      strokeWidth="8"
                      strokeDasharray={`${(results.average_score / 100) * 327} 327`}
                      strokeLinecap="round"
                      transform="rotate(-90 60 60)"
                      style={{ transition: 'stroke-dasharray 0.6s ease' }}
                    />
                    <text x="60" y="55" textAnchor="middle" fontSize="28" fontWeight="700" fill="var(--color-text-primary)" fontFamily="Outfit, sans-serif">
                      {results.average_score}
                    </text>
                    <text x="60" y="75" textAnchor="middle" fontSize="11" fill="var(--color-text-muted)">
                      out of 100
                    </text>
                  </svg>
                </div>
                {/* Stats */}
                <div style={{ flex: 1 }}>
                  <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.25rem', marginBottom: '12px' }}>Overall Performance</h3>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                      Questions Answered: <strong style={{ color: 'var(--color-text-primary)' }}>{results.total_answered}/{results.total_questions}</strong>
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)' }}>
                      Average Score: <strong style={{ color: getScoreColor(results.average_score) }}>{results.average_score}/100</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Per-question answer cards */}
          {results && results.answers && results.answers.map((ans, idx) => (
            <div key={ans.id || idx} className="card result-answer-card" style={{ marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', gap: '6px', marginBottom: '6px', flexWrap: 'wrap' }}>
                    <span className="badge badge-primary">Q{ans.question_index + 1}</span>
                  </div>
                  <p style={{ fontSize: '0.95rem', fontWeight: 500, color: 'var(--color-text-primary)', lineHeight: 1.4 }}>
                    {ans.question_text}
                  </p>
                </div>
                <div style={{ textAlign: 'right', minWidth: '70px' }}>
                  <div style={{ fontSize: '1.5rem', fontWeight: 700, color: getScoreColor(ans.ml_final_score), fontFamily: 'Outfit, sans-serif' }}>
                    {ans.ml_final_score}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>/100</div>
                </div>
              </div>

              {/* Score bar */}
              <div className="score-bar-track">
                <div
                  className="score-bar-fill"
                  style={{ width: `${ans.ml_final_score}%`, backgroundColor: getScoreColor(ans.ml_final_score) }}
                />
              </div>

              {/* Feedback */}
              <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', marginTop: '10px', lineHeight: 1.5 }}>
                💡 {ans.feedback}
              </p>

              {/* Expand/Collapse detail */}
              <button
                className="expand-detail-btn"
                onClick={() => setExpandedAnswer(expandedAnswer === idx ? null : idx)}
              >
                {expandedAnswer === idx ? '▲ Hide Details' : '▼ View Feature Breakdown'}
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
                  <div className="feature-item">
                    <span className="feature-label">response duration</span>
                    <span className="feature-value">{ans.response_duration_seconds}s</span>
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* No results yet */}
          {results && (!results.answers || results.answers.length === 0) && (
            <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
              <span style={{ fontSize: '3rem' }}>📝</span>
              <h4 style={{ fontFamily: 'Outfit, sans-serif', marginTop: '1rem' }}>No Scored Answers</h4>
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem', marginTop: '4px' }}>
                This interview was completed without submitting answers for evaluation.
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // =====================================================
  // IN-PROGRESS INTERVIEW → ACTIVE SESSION
  // =====================================================
  return (
    <div className="page-wrapper animate-fade-in">
      <div className="active-session-container">

        {/* Header Metadata */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.5rem', marginBottom: '4px' }}>
              {role_target} Mock Interview
            </h2>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
              Tailored for <strong>{company_target}</strong> • Difficulty: <span style={{ textTransform: 'capitalize' }}>{difficulty}</span>
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button
              onClick={handleRegenerate}
              variant="secondary"
              disabled={regenerating || completing || submitting}
              style={{ padding: '8px 16px', fontSize: '0.8rem' }}
            >
              {regenerating ? 'Regenerating...' : '🔄 Regenerate Set'}
            </Button>
          </div>
        </div>

        {/* Progress Tracker */}
        <div className="progress-bar-container">
          <div className="progress-bar-fill" style={{ width: `${progressPercent}%` }}></div>
        </div>

        {/* Reasoning box */}
        {reasoning && currentIndex === 0 && (
          <div className="reasoning-card animate-fade-in">
            <div className="reasoning-title">AI Selection Context</div>
            <div className="reasoning-text">{reasoning}</div>
          </div>
        )}

        {/* Question Panel */}
        <div className="card question-card animate-slide-left" key={currentIndex}>
          <div className="question-meta-row">
            <span className="badge badge-primary">{currentQuestion.category.toUpperCase()}</span>
            <span className="badge badge-primary" style={{ background: 'var(--color-surface-alt)', color: 'var(--color-text-secondary)', textTransform: 'capitalize' }}>
              {currentQuestion.difficulty}
            </span>
            <span className="badge badge-success" style={{ marginLeft: 'auto' }}>
              Question {currentIndex + 1} of {questions.length}
            </span>
          </div>

          <div className="question-text">
            {currentQuestion.question_text}
          </div>

          {currentQuestion.expected_topics && currentQuestion.expected_topics.length > 0 && (
            <div className="topics-hint-container">
              <div className="topics-hint-title">Suggested Topics to Cover:</div>
              <div className="topics-list">
                {currentQuestion.expected_topics.map((topic, index) => (
                  <span key={index} className="topic-chip">{topic}</span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Answer text area */}
        <div className="answer-input-container">
          <textarea
            className="answer-textarea"
            placeholder="Type your answer here... Be detailed and structure your thoughts."
            value={answers[currentIndex] || ''}
            onChange={handleTextChange}
            disabled={completing || submitting}
          />
          <div className="answer-meta">
            <span>Minimum suggested: 100 characters</span>
            <span>{(answers[currentIndex] || '').length} characters</span>
          </div>
        </div>

        {/* Inline score feedback (after submission) */}
        {currentScore && (
          <div className="card inline-score-card animate-fade-in" style={{ marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ fontSize: '2rem', fontWeight: 700, color: getScoreColor(currentScore.ml_final_score), fontFamily: 'Outfit, sans-serif' }}>
                {currentScore.ml_final_score}
              </div>
              <div style={{ flex: 1 }}>
                <div className="score-bar-track" style={{ marginBottom: '6px' }}>
                  <div className="score-bar-fill" style={{ width: `${currentScore.ml_final_score}%`, backgroundColor: getScoreColor(currentScore.ml_final_score) }} />
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>
                  💡 {currentScore.feedback}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Navigation buttons */}
        <div className="interview-nav-row">
          <Button
            onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
            disabled={currentIndex === 0 || completing || submitting}
            variant="secondary"
          >
            ⬅️ Previous
          </Button>

          <div style={{ display: 'flex', gap: '8px' }}>
            {/* Submit button (if not yet scored for this question) */}
            {!currentScore && (
              <Button
                onClick={handleSubmitAnswer}
                disabled={submitting || completing || (answers[currentIndex] || '').trim().length < 10}
                variant="primary"
                style={{ backgroundColor: 'var(--color-accent)', border: 'none' }}
              >
                {submitting ? '⏳ Scoring...' : '📊 Score Answer'}
              </Button>
            )}

            {currentIndex < questions.length - 1 ? (
              <Button
                onClick={handleNext}
                disabled={completing || submitting}
                variant="primary"
              >
                Next Question ➡️
              </Button>
            ) : (
              <Button
                onClick={handleFinish}
                disabled={completing || submitting}
                variant="success"
                style={{
                  backgroundColor: 'var(--color-success)',
                  color: 'white',
                  border: 'none',
                  fontWeight: 600,
                  boxShadow: 'var(--shadow-sm)'
                }}
              >
                {completing ? 'Completing...' : '🏁 Finish Interview'}
              </Button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
