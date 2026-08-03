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
import { submitAnswer, batchSubmitAnswers, submitVoiceAnswer } from '../../services/evaluationService';
import useAudioRecorder from '../../hooks/useAudioRecorder';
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

  // Audio recording hook for voice interviews
  const {
    isRecording,
    isPaused,
    recordingDuration,
    audioBlob,
    audioUrl,
    permissionDenied,
    error: micError,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    resetRecording,
  } = useAudioRecorder();

  useEffect(() => {
    getInterviewDetail(id)
      .then((res) => {
        setInterview(res.data);
        const initialAnswers = {};
        res.data.questions.forEach((_, idx) => {
          initialAnswers[idx] = '';
        });
        setAnswers(initialAnswers);

        // If interview is coding type, redirect to coding session
        if (res.data.interview_type === 'coding') {
          navigate(`/interview/${id}/code`, { replace: true });
          return;
        }

        // If interview is completed, redirect to standalone results page
        if (res.data.status === 'completed') {
          navigate(`/interview/${id}/results`, { replace: true });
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

  // Reset timer and audio recorder when question changes
  useEffect(() => {
    questionStartTime.current = Date.now();
    resetRecording();
  }, [currentIndex, resetRecording]);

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

  const handleVoiceSubmit = async () => {
    if (!audioBlob) {
      toast('Please record your spoken response first.', 'warning');
      return false;
    }

    setSubmitting(true);
    const formData = new FormData();
    formData.append('interview_id', id);
    formData.append('question_index', currentIndex);
    formData.append('audio_file', audioBlob, `q${currentIndex}.webm`);
    formData.append('response_duration_seconds', recordingDuration);

    try {
      const res = await submitVoiceAnswer(formData);
      setScoredResults((prev) => ({
        ...prev,
        [currentIndex]: res.data,
      }));
      toast(`Voice Score: ${res.data.ml_final_score}/100`, 'success');
      return true;
    } catch (err) {
      console.error(err);
      const errMsg = err.response?.data?.error || err.response?.data?.detail || 'Voice evaluation failed.';
      toast(errMsg, 'error');
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = async () => {
    // Submit current answer first if not already scored
    if (!scoredResults[currentIndex]) {
      if (interview.interview_type === 'voice' && audioBlob) {
        const success = await handleVoiceSubmit();
        if (!success) return;
      } else if (interview.interview_type === 'text' && (answers[currentIndex] || '').trim().length >= 10) {
        const success = await handleSubmitAnswer();
        if (!success) return;
      }
    }
    setCurrentIndex((prev) => Math.min(interview.questions.length - 1, prev + 1));
  };

  const handleFinish = async () => {
    if (!scoredResults[currentIndex] && interview.interview_type === 'voice' && audioBlob) {
      await handleVoiceSubmit();
    }

    setCompleting(true);
    try {
      if (interview.interview_type === 'text') {
        // Find any unscored answers with valid responses
        const batchAnswers = [];
        Object.entries(answers).forEach(([idxStr, text]) => {
          const idx = parseInt(idxStr, 10);
          if (!scoredResults[idx] && text && text.trim().length >= 10) {
            batchAnswers.push({
              question_index: idx,
              user_response: text,
              response_duration_seconds: 60.0,
            });
          }
        });

        if (batchAnswers.length > 0) {
          toast(`Scoring ${batchAnswers.length} pending answer(s)...`, 'info');
          await batchSubmitAnswers({
            interview_id: id,
            answers: batchAnswers,
          });
        }
      }

      await completeInterview(id);
      toast('Interview completed!', 'success');
      navigate(`/interview/${id}/results`);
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
      resetRecording();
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
  // IN-PROGRESS INTERVIEW → ACTIVE SESSION
  // =====================================================
  return (
    <div className="page-wrapper animate-fade-in">
      <div className="active-session-container">

        {/* Header Metadata */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.5rem', marginBottom: '4px' }}>
              {role_target} {interview.interview_type === 'voice' ? '🎙️ Voice' : '💬 Text'} Mock Interview
            </h2>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
              Tailored for <strong>{company_target}</strong> • Difficulty: <span style={{ textTransform: 'capitalize' }}>{difficulty}</span>
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <Button
              onClick={handleRegenerate}
              variant="secondary"
              disabled={regenerating || completing || submitting || isRecording}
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

        {/* Answer Input Panel: Voice or Text */}
        {interview.interview_type === 'voice' ? (
          <div className="card voice-panel animate-fade-in" style={{ marginBottom: '1.5rem', textAlign: 'center', padding: '2rem 1.5rem' }}>
            {permissionDenied || micError ? (
              <div className="mic-banner-error">
                <div style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '6px' }}>⚠️ Microphone Access Blocked</div>
                <p style={{ fontSize: '0.88rem', margin: '0 0 12px 0', opacity: 0.9 }}>
                  {micError || 'Microphone access is denied in your browser settings.'}
                </p>
                <div className="mic-banner-instructions">
                  <strong>How to enable your microphone:</strong>
                  <ol style={{ textAlign: 'left', marginTop: '6px', marginBottom: 0, paddingLeft: '1.25rem', fontSize: '0.85rem' }}>
                    <li>Click the lock / tune icon 🔒 in your browser address bar.</li>
                    <li>Toggle <strong>Microphone</strong> permission to <strong>Allow</strong>.</li>
                    <li>Reload the page to start your voice recording.</li>
                  </ol>
                </div>
              </div>
            ) : (
              <div>
                <div style={{ fontSize: '0.95rem', color: 'var(--color-text-primary)', marginBottom: '1rem', fontWeight: 600 }}>
                  {isRecording
                    ? (isPaused ? '⏸️ Recording Paused' : '🔴 Recording Live Audio...')
                    : audioBlob
                    ? '✅ Audio Answer Recorded — Preview below & submit for AI evaluation'
                    : '🎙️ Click the microphone button to record your answer'}
                </div>

                {/* Live Waveform Equalizer */}
                {isRecording && !isPaused && (
                  <div className="waveform-container">
                    <div className="waveform-bar"></div>
                    <div className="waveform-bar"></div>
                    <div className="waveform-bar"></div>
                    <div className="waveform-bar"></div>
                    <div className="waveform-bar"></div>
                  </div>
                )}

                {/* Duration Timer */}
                <div className="recording-timer">
                  {Math.floor(recordingDuration / 60)}:{String(recordingDuration % 60).padStart(2, '0')}
                </div>

                {/* Primary Mic Toggle Action */}
                {!audioBlob && (
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', alignItems: 'center', margin: '1rem 0' }}>
                    {!isRecording ? (
                      <button
                        className="mic-button"
                        onClick={startRecording}
                        disabled={submitting || completing}
                        title="Start Voice Recording"
                      >
                        🎙️
                      </button>
                    ) : (
                      <>
                        <button
                          className="mic-button recording"
                          onClick={stopRecording}
                          title="Stop Recording"
                        >
                          ⏹️
                        </button>
                        <button
                          className="control-btn"
                          onClick={isPaused ? resumeRecording : pauseRecording}
                          style={{ padding: '10px 18px', borderRadius: 'var(--radius-full)', border: '1px solid var(--color-border)', background: 'var(--color-surface)', fontSize: '0.9rem', cursor: 'pointer' }}
                        >
                          {isPaused ? '▶️ Resume' : '⏸️ Pause'}
                        </button>
                      </>
                    )}
                  </div>
                )}

                {/* Audio Preview & Retake Option */}
                {audioUrl && (
                  <div className="audio-preview-box animate-fade-in">
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '8px' }}>
                      🎵 Playback Recording ({recordingDuration}s)
                    </div>
                    <audio src={audioUrl} controls style={{ width: '100%', maxWidth: '420px', marginBottom: '10px' }} />
                    <div>
                      <button
                        onClick={resetRecording}
                        disabled={submitting || completing}
                        style={{ background: 'transparent', border: '1px solid var(--color-border)', color: 'var(--color-text-secondary)', padding: '6px 14px', borderRadius: 'var(--radius-sm)', cursor: 'pointer', fontSize: '0.8rem' }}
                      >
                        🔄 Re-record Answer
                      </button>
                    </div>
                  </div>
                )}

                {/* Voice Submit Button */}
                {audioBlob && !currentScore && (
                  <div style={{ marginTop: '1.25rem' }}>
                    <Button
                      onClick={handleVoiceSubmit}
                      disabled={submitting || completing}
                      variant="primary"
                      style={{ backgroundColor: 'var(--color-accent)', border: 'none', padding: '10px 24px' }}
                    >
                      {submitting ? '⏳ Processing Multimodal AI Voice...' : '🎙️ Submit & Score Voice Answer'}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          /* Standard Text Answer Area */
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
        )}

        {/* Inline Score Feedback (after submission) */}
        {currentScore && (
          <div className="card inline-score-card animate-fade-in" style={{ marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '12px' }}>
              <div style={{ fontSize: '2rem', fontWeight: 700, color: getScoreColor(currentScore.ml_final_score), fontFamily: 'Outfit, sans-serif' }}>
                {currentScore.ml_final_score}
              </div>
              <div style={{ flex: 1 }}>
                <div className="score-bar-track" style={{ marginBottom: '6px' }}>
                  <div className="score-bar-fill" style={{ width: `${currentScore.ml_final_score}%`, backgroundColor: getScoreColor(currentScore.ml_final_score) }} />
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--color-text-secondary)', lineHeight: 1.4, margin: 0 }}>
                  💡 {currentScore.feedback}
                </p>
              </div>
            </div>

            {/* Display AI transcript & voice features for voice responses */}
            {interview.interview_type === 'voice' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                {currentScore.user_response && (
                  <div style={{ background: 'var(--color-bg)', padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', fontSize: '0.85rem', color: 'var(--color-text-primary)' }}>
                    <strong style={{ color: 'var(--color-primary)' }}>🎙️ Verbatim Transcript:</strong> "{currentScore.user_response}"
                  </div>
                )}
                {currentScore.gemini_qualitative_scores && (
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', fontSize: '0.78rem' }}>
                    {Object.entries(currentScore.gemini_qualitative_scores).map(([k, v]) => (
                      <span key={k} style={{ background: 'var(--color-surface-alt)', border: '1px solid var(--color-border)', padding: '4px 8px', borderRadius: 'var(--radius-sm)', color: 'var(--color-text-secondary)' }}>
                        <strong style={{ color: 'var(--color-text-primary)' }}>{k.replace(/_/g, ' ')}:</strong> {typeof v === 'number' ? v.toFixed(1) : v}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Navigation buttons */}
        <div className="interview-nav-row">
          <Button
            onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
            disabled={currentIndex === 0 || completing || submitting || isRecording}
            variant="secondary"
          >
            ⬅️ Previous
          </Button>

          <div style={{ display: 'flex', gap: '8px' }}>
            {/* Submit button for Text interview */}
            {interview.interview_type === 'text' && !currentScore && (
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
                disabled={completing || submitting || isRecording}
                variant="primary"
              >
                Next Question ➡️
              </Button>
            ) : (
              <Button
                onClick={handleFinish}
                disabled={completing || submitting || isRecording}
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
