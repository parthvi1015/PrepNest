import api from './api';

/**
 * Submit a single answer for AI evaluation and ML scoring.
 * @param {Object} data - { interview_id, question_index, user_response, response_duration_seconds }
 */
export const submitAnswer = (data) => {
  return api.post('/evaluation/submit/', data);
};

/**
 * Submit multiple answers for AI evaluation and ML scoring in batch.
 * @param {Object} data - { interview_id, answers: [{ question_index, user_response, response_duration_seconds }] }
 */
export const batchSubmitAnswers = (data) => {
  return api.post('/evaluation/batch-submit/', data);
};

/**
 * Submit a voice recording blob for Gemini multimodal evaluation.
 * @param {FormData} formData - Contains interview_id, question_index, audio_file, response_duration_seconds
 */
export const submitVoiceAnswer = (formData) => {
  return api.post('/evaluation/voice-submit/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

/**
 * Fetch all scored answers and aggregate stats for an interview.
 * @param {string} interviewId - The MongoDB ObjectID of the interview
 */
export const getInterviewResults = (interviewId) => {
  return api.get(`/evaluation/interview/${interviewId}/results/`);
};

/**
 * Fetch detailed information for a single scored answer.
 * @param {string} answerId - The MongoDB ObjectID of the answer
 */
export const getAnswerDetail = (answerId) => {
  return api.get(`/evaluation/answer/${answerId}/`);
};
