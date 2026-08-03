import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useToast } from '../../components/common/Toast';
import Button from '../../components/common/Button';
import Loader from '../../components/common/Loader';
import { getInterviewDetail, completeInterview } from '../../services/interviewService';
import { submitCode } from '../../services/sandboxService';
import './interview.css';
import './coding.css';

export default function CodingSession() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [interview, setInterview] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  const [codeMap, setCodeMap] = useState({});
  const [submissionResults, setSubmissionResults] = useState({});

  useEffect(() => {
    getInterviewDetail(id)
      .then((res) => {
        setInterview(res.data);

        // Pre-fill initial starter python code for each question
        const initialCode = {};
        res.data.questions.forEach((q, idx) => {
          initialCode[idx] = `import sys\n\n# Problem: ${q.question_text}\n\ndef solution():\n    raw_input = sys.stdin.read().strip()\n    if not raw_input:\n        return\n    # Write your solution logic here\n    # e.g., val = int(raw_input); print(val * 2)\n\nif __name__ == '__main__':\n    solution()\n`;
        });
        setCodeMap(initialCode);

        if (res.data.status === 'completed') {
          navigate(`/interview/${id}/results`, { replace: true });
        }
      })
      .catch((err) => {
        console.error(err);
        toast('Failed to load coding interview details.', 'error');
        navigate('/interview');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [id, navigate, toast]);

  const handleCodeChange = (val) => {
    setCodeMap((prev) => ({ ...prev, [currentIndex]: val }));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.target;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const val = target.value;
      const newVal = val.substring(0, start) + "    " + val.substring(end);
      handleCodeChange(newVal);
      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      }, 0);
    }
  };

  const handleSubmitCode = async () => {
    const currentCode = codeMap[currentIndex] || '';
    if (!currentCode.trim()) {
      toast('Please write code before submitting.', 'warning');
      return false;
    }

    setSubmitting(true);
    try {
      const res = await submitCode({
        interview_id: id,
        question_index: currentIndex,
        code_payload: currentCode,
        language: 'python',
      });

      setSubmissionResults((prev) => ({
        ...prev,
        [currentIndex]: res.data,
      }));

      const passed = res.data.total_passed;
      const total = res.data.total_cases;
      toast(`Executed: ${passed}/${total} test cases passed!`, passed === total ? 'success' : 'warning');
      return true;
    } catch (err) {
      console.error(err);
      const errMsg = err.response?.data?.error || err.response?.data?.detail || 'Execution failed.';
      toast(errMsg, 'error');
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = async () => {
    setCurrentIndex((prev) => Math.min(interview.questions.length - 1, prev + 1));
  };

  const handleFinish = async () => {
    setCompleting(true);
    try {
      // Auto-submit any unsubmitted questions that have code in codeMap
      if (interview && interview.questions) {
        for (let idx = 0; idx < interview.questions.length; idx++) {
          if (!submissionResults[idx] && codeMap[idx] && codeMap[idx].trim()) {
            try {
              await submitCode({
                interview_id: id,
                question_index: idx,
                code_payload: codeMap[idx],
                language: 'python',
              });
            } catch (submitErr) {
              console.error(`Auto-submit failed for question ${idx}:`, submitErr);
            }
          }
        }
      }

      await completeInterview(id);
      toast('Coding interview session completed!', 'success');
      navigate(`/interview/${id}/results`);
    } catch (err) {
      console.error(err);
      toast('Failed to complete interview.', 'error');
    } finally {
      setCompleting(false);
    }
  };

  if (loading) {
    return (
      <div className="page-wrapper" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <Loader text="Initializing isolated sandbox workspace..." />
      </div>
    );
  }

  if (!interview || !interview.questions || interview.questions.length === 0) {
    return (
      <div className="page-wrapper">
        <div className="card" style={{ maxWidth: '600px', margin: '4rem auto', textAlign: 'center', padding: '3rem 2rem' }}>
          <h3 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.5rem', marginBottom: '8px' }}>Empty Session</h3>
          <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}>No coding questions found.</p>
          <Button onClick={() => navigate('/interview')} variant="primary">Return to Setup</Button>
        </div>
      </div>
    );
  }

  const { questions, company_target, role_target, difficulty } = interview;
  const currentQuestion = questions[currentIndex];
  const progressPercent = ((currentIndex + 1) / questions.length) * 100;
  const currentResult = submissionResults[currentIndex];

  return (
    <div className="page-wrapper animate-fade-in">
      <div className="coding-container">
        {/* Header Metadata */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.6rem', marginBottom: '4px' }}>
              💻 {role_target} Coding Assessment
            </h2>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.88rem' }}>
              Target: <strong>{company_target}</strong> • Difficulty: <span style={{ textTransform: 'capitalize' }}>{difficulty}</span>
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <span className="badge badge-primary" style={{ padding: '6px 12px', fontSize: '0.85rem' }}>
              🐍 Python Sandbox Active
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="progress-bar-container">
          <div className="progress-bar-fill" style={{ width: `${progressPercent}%` }}></div>
        </div>

        {/* Split-pane Workspace */}
        <div className="coding-workspace">
          {/* Left: Problem Statement & Test Matrix */}
          <div className="problem-panel">
            <div className="question-meta-row">
              <span className="badge badge-primary">{currentQuestion.category ? currentQuestion.category.toUpperCase() : 'CODING'}</span>
              <span className="badge badge-success" style={{ marginLeft: 'auto' }}>
                Question {currentIndex + 1} of {questions.length}
              </span>
            </div>

            <h3 style={{ fontSize: '1.2rem', fontWeight: 700, margin: '8px 0', fontFamily: 'Outfit, sans-serif' }}>
              Problem {currentIndex + 1}
            </h3>

            <div style={{ fontSize: '0.95rem', lineHeight: 1.6, color: 'var(--color-text-primary)', whiteSpace: 'pre-wrap' }}>
              {currentQuestion.question_text}
            </div>

            {currentQuestion.expected_topics && (
              <div className="topics-hint-container" style={{ marginTop: '1rem' }}>
                <div className="topics-hint-title">Target Concepts & Algorithms:</div>
                <div className="topics-list">
                  {currentQuestion.expected_topics.map((t, idx) => (
                    <span key={idx} className="topic-chip">{t}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Test Case Results Matrix */}
            {currentResult && (
              <div className="test-cases-container animate-fade-in">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h4 style={{ fontSize: '1rem', fontWeight: 700 }}>Test Case Execution Matrix</h4>
                  <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                    Time: {currentResult.execution_time_ms} ms
                  </span>
                </div>

                {currentResult.test_case_results.map((tc, idx) => (
                  <div key={idx} className={`test-case-card ${tc.passed ? 'passed' : 'failed'}`}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                      <span>Case {idx + 1}</span>
                      <span>{tc.passed ? '✅ Passed' : '❌ Failed'}</span>
                    </div>
                    <div style={{ marginTop: '6px' }}>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Input:</div>
                      <div className="code-block-mini">{tc.input || '(None)'}</div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '6px' }}>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Expected Output:</div>
                        <div className="code-block-mini">{tc.expected_output}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Actual Output:</div>
                        <div className="code-block-mini" style={{ color: tc.passed ? '#a6e3a1' : '#f38ba8' }}>{tc.actual_output}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Gemini AI Code Review Card */}
            {currentResult && currentResult.ai_code_review && (
              <div className="ai-review-card animate-fade-in">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                  <h4 style={{ fontSize: '1rem', fontWeight: 700, color: '#5b21b6' }}>
                    🤖 Gemini AI Code Review
                  </h4>
                  <div className="complexity-pill">
                    ⏱️ Time: {currentResult.ai_code_review.time_complexity} | 💾 Space: {currentResult.ai_code_review.space_complexity}
                  </div>
                </div>

                <div style={{ fontSize: '0.88rem', color: '#4c1d95', marginBottom: '8px', lineHeight: 1.5 }}>
                  <strong>Assessment:</strong> {currentResult.ai_code_review.correctness_assessment}
                </div>

                <div style={{ fontSize: '0.85rem', color: '#5b21b6', marginBottom: '8px' }}>
                  💡 {currentResult.ai_code_review.qualitative_feedback}
                </div>

                {currentResult.ai_code_review.improvement_suggestions && (
                  <div>
                    <strong style={{ fontSize: '0.8rem', color: '#4c1d95', textTransform: 'uppercase' }}>Suggestions:</strong>
                    <ul style={{ paddingLeft: '1.2rem', margin: '4px 0 0 0', fontSize: '0.82rem', color: '#4c1d95' }}>
                      {currentResult.ai_code_review.improvement_suggestions.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Code Editor */}
          <div className="editor-panel">
            <div className="editor-header">
              <span className="language-badge">python 3.12</span>
              <Button
                onClick={handleSubmitCode}
                disabled={submitting || completing}
                variant="primary"
                style={{ background: '#a6e3a1', color: '#11111b', fontWeight: 700, border: 'none', padding: '6px 16px' }}
              >
                {submitting ? '⚡ Executing Code...' : '▶️ Run & Submit'}
              </Button>
            </div>

            <textarea
              className="code-textarea"
              value={codeMap[currentIndex] || ''}
              onChange={(e) => handleCodeChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="# Write your Python solution here..."
              spellCheck="false"
            />

            <div style={{ fontSize: '0.78rem', color: '#a6adc8', display: 'flex', justifyContent: 'space-between' }}>
              <span>Press Tab for 4-space indentation</span>
              <span>Ephemeral Docker Sandbox</span>
            </div>
          </div>
        </div>

        {/* Footer Navigation */}
        <div className="interview-nav-row" style={{ marginTop: '1.5rem' }}>
          <Button
            onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
            disabled={currentIndex === 0 || submitting || completing}
            variant="secondary"
          >
            ⬅️ Previous Question
          </Button>

          <div style={{ display: 'flex', gap: '10px' }}>
            {currentIndex < questions.length - 1 ? (
              <Button
                onClick={handleNext}
                disabled={submitting || completing}
                variant="primary"
              >
                Next Question ➡️
              </Button>
            ) : (
              <Button
                onClick={handleFinish}
                disabled={submitting || completing}
                variant="success"
                style={{ backgroundColor: 'var(--color-success)', color: 'white', border: 'none', fontWeight: 700 }}
              >
                {completing ? 'Finishing...' : '🏁 Finish Coding Assessment'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
