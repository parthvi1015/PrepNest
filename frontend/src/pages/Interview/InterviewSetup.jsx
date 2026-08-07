import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../components/common/Toast';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';
import Loader from '../../components/common/Loader';
import { createInterview, getInterviewList } from '../../services/interviewService';
import './interview.css';

export default function InterviewSetup() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [companyTarget, setCompanyTarget] = useState(user?.target_company || '');
  const [roleTarget, setRoleTarget] = useState(user?.target_job || '');
  const [difficulty, setDifficulty] = useState('medium');
  const [interviewType, setInterviewType] = useState('text');
  const [questionCount, setQuestionCount] = useState(5);

  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [pastInterviews, setPastInterviews] = useState([]);
  const [generatingStep, setGeneratingStep] = useState(0);

  const abortControllerRef = useRef(null);

  // Process animation steps for generation
  const steps = [
    "Analyzing target company and role requirements...",
    "Querying past evaluations for adaptive weak-skill optimization...",
    "Structuring adaptive prompting instructions for Gemini AI...",
    "Generating customized high-fidelity questions...",
    "Finalizing interview database session..."
  ];

  useEffect(() => {
    let interval;
    if (loading) {
      setGeneratingStep(0);
      interval = setInterval(() => {
        setGeneratingStep((prev) => {
          if (prev < steps.length - 1) return prev + 1;
          return prev;
        });
      }, 2000);
    } else {
      setGeneratingStep(0);
    }
    return () => clearInterval(interval);
  }, [loading]);

  useEffect(() => {
    getInterviewList()
      .then((res) => {
        setPastInterviews(res.data);
      })
      .catch((err) => {
        console.error(err);
        toast('Failed to load past interview history.', 'error');
      })
      .finally(() => {
        setHistoryLoading(false);
      });
  }, [toast]);

  const handleCancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setLoading(false);
    toast('Interview setup cancelled.', 'info');
  };

  const handleCreateInterview = async (e) => {
    e.preventDefault();

    if (!roleTarget.trim()) {
      toast('Please enter a target role.', 'warning');
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setLoading(true);

    try {
      const res = await createInterview(
        {
          company_target: companyTarget.trim() || 'General Tech',
          role_target: roleTarget,
          difficulty,
          interview_type: interviewType,
          question_count: questionCount
        },
        { signal: controller.signal }
      );
      toast('Interview questions generated successfully!', 'success');
      // Redirect to the appropriate active session view
      if (interviewType === 'coding') {
        navigate(`/interview/${res.data.id}/code`);
      } else {
        navigate(`/interview/${res.data.id}`);
      }
    } catch (err) {
      if (axios.isCancel(err) || err.name === 'CanceledError' || err.name === 'AbortError') {
        // Explicitly cancelled by user
        return;
      }
      console.error(err);
      if (err.response?.status === 429) {
        toast('AI rate limit reached. Please try again later.', 'warning');
      } else {
        const errMsg = err.response?.data?.error || err.response?.data?.detail || 'Failed to generate interview. Please try again.';
        toast(errMsg, 'error');
      }
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
    }
  };

  const getDifficultyClass = (level) => {
    if (difficulty === level) {
      return `active-${level}`;
    }
    return '';
  };

  if (loading) {
    return (
      <div className="page-wrapper">
        <div className="card" style={{ maxWidth: '600px', margin: '4rem auto', padding: '3rem 2rem' }}>
          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div className="processing-loader" style={{ marginBottom: '1.5rem' }}></div>
            <h3 style={{ fontSize: '1.5rem', marginBottom: '8px', fontFamily: 'Outfit, sans-serif' }}>
              Setting Up Your Interview
            </h3>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginBottom: '2.5rem' }}>
              Gemini is tailoring an adaptive questionnaire for your target. This takes about 8-10 seconds.
            </p>

            <div className="processing-steps" style={{ width: '100%', textAlign: 'left' }}>
              {steps.map((step, index) => {
                let statusClass = "";
                let icon = "⚪";
                if (index < generatingStep) {
                  statusClass = "completed";
                  icon = "✅";
                } else if (index === generatingStep) {
                  statusClass = "active";
                  icon = "⚡";
                }

                return (
                  <div key={index} className={`processing-step ${statusClass}`} style={{ display: 'flex', gap: '10px', marginBottom: '12px', fontSize: '0.85rem' }}>
                    <span>{icon}</span>
                    <span style={{ color: statusClass === 'active' ? 'var(--color-primary)' : statusClass === 'completed' ? 'var(--color-text-primary)' : 'var(--color-text-muted)' }}>
                      {step}
                    </span>
                  </div>
                );
              })}
            </div>

            <div style={{ marginTop: '2rem' }}>
              <Button
                type="button"
                variant="secondary"
                onClick={handleCancel}
                style={{ padding: '10px 28px', fontSize: '0.9rem' }}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrapper animate-fade-in">
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.75rem', marginBottom: '4px' }}>Mock Interview Engine</h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
          Configure details to launch a tailor-made, adaptive AI interview session.
        </p>
      </div>

      <div className="interview-setup-grid">
        {/* Configuration Column */}
        <div className="card">
          <h3 style={{ fontSize: '1.15rem', marginBottom: '1.5rem', fontFamily: 'Outfit, sans-serif' }}>Session Configuration</h3>
          <form onSubmit={handleCreateInterview}>
            <div className="setup-form-group">
              <label htmlFor="company-target">
                Target Company <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', fontWeight: 400 }}>(Optional)</span>
              </label>
              <Input
                id="company-target"
                placeholder="e.g. Google, Microsoft, Stripe (Optional)"
                value={companyTarget}
                onChange={(e) => setCompanyTarget(e.target.value)}
              />
            </div>

            <div className="setup-form-group">
              <label htmlFor="role-target">Target Role / Profile</label>
              <Input
                id="role-target"
                placeholder="e.g. Software Engineer, Product Manager"
                value={roleTarget}
                onChange={(e) => setRoleTarget(e.target.value)}
              />
            </div>

            <div className="setup-form-group">
              <label>Difficulty level</label>
              <div className="segmented-control">
                <button
                  type="button"
                  className={getDifficultyClass('easy')}
                  onClick={() => setDifficulty('easy')}
                >
                  Easy
                </button>
                <button
                  type="button"
                  className={getDifficultyClass('medium')}
                  onClick={() => setDifficulty('medium')}
                >
                  Medium
                </button>
                <button
                  type="button"
                  className={getDifficultyClass('hard')}
                  onClick={() => setDifficulty('hard')}
                >
                  Hard
                </button>
              </div>
            </div>

            <div className="setup-form-group">
              <label>Interview Format</label>
              <div className="type-card-grid">
                <div
                  className={`type-select-card ${interviewType === 'text' ? 'active' : ''}`}
                  onClick={() => setInterviewType('text')}
                >
                  <span className="icon">💬</span>
                  <span className="title">Text Chat</span>
                  <span className="desc">Q&A via typing</span>
                </div>
                <div
                  className={`type-select-card ${interviewType === 'voice' ? 'active' : ''}`}
                  onClick={() => setInterviewType('voice')}
                >
                  <span className="icon">🎙️</span>
                  <span className="title">Voice</span>
                  <span className="desc">Speak your answers</span>
                </div>
                <div
                  className={`type-select-card ${interviewType === 'coding' ? 'active' : ''}`}
                  onClick={() => setInterviewType('coding')}
                >
                  <span className="icon">💻</span>
                  <span className="title">Coding</span>
                  <span className="desc">Interactive code sandbox</span>
                </div>
              </div>
            </div>

            <div className="setup-form-group">
              <label htmlFor="question-slider">Number of Questions</label>
              <div className="slider-container">
                <input
                  id="question-slider"
                  type="range"
                  min="3"
                  max="15"
                  value={questionCount}
                  onChange={(e) => setQuestionCount(parseInt(e.target.value))}
                />
                <span className="slider-value">{questionCount}</span>
              </div>
            </div>

            <div style={{ marginTop: '2rem' }}>
              <Button type="submit" variant="primary" style={{ width: '100%', padding: '12px' }}>
                🚀 Launch Session
              </Button>
            </div>
          </form>
        </div>

        {/* History Column */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', height: 'fit-content' }}>
          <h3 style={{ fontSize: '1.15rem', marginBottom: '1.25rem', fontFamily: 'Outfit, sans-serif' }}>Recent Sessions</h3>
          
          {historyLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem 0' }}>
              <Loader />
            </div>
          ) : pastInterviews.length === 0 ? (
            <div className="empty-state">
              <span className="icon">📂</span>
              <h5 style={{ fontFamily: 'Outfit, sans-serif', fontWeight: 600 }}>No past sessions</h5>
              <p>Your completed and active interview records will appear here.</p>
            </div>
          ) : (
            <div className="history-list">
              {pastInterviews.map((intv) => (
                <div
                  key={intv.id}
                  className="history-item"
                  onClick={() => navigate(`/interview/${intv.id}`)}
                >
                  <div className="header">
                    <span className="role">{intv.role_target}</span>
                    <span className={`badge ${intv.status === 'completed' ? 'badge-success' : intv.status === 'in_progress' ? 'badge-warning' : 'badge-error'}`}>
                      {intv.status === 'in_progress' ? 'In Progress' : intv.status === 'completed' ? 'Completed' : 'Abandoned'}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', marginBottom: '8px' }}>
                    at <strong>{intv.company_target}</strong>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <span className="badge badge-primary">{intv.difficulty.toUpperCase()}</span>
                    <span className="badge badge-primary" style={{ background: 'var(--color-surface-alt)', color: 'var(--color-text-secondary)' }}>
                      {intv.interview_type === 'text' ? '💬 Text' : intv.interview_type === 'voice' ? '🎙️ Voice' : '💻 Code'}
                    </span>
                  </div>
                  <div className="footer">
                    <span>{intv.question_count} Questions</span>
                    <span>{new Date(intv.started_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
