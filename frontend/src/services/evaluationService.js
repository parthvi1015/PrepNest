import api from './api';

/**
 * Submit a single answer for AI evaluation and ML scoring.
 * @param {Object} data - { interview_id, question_index, user_response, response_duration_seconds }
 */
export const submitAnswer = (data) => {
  return api.post('/evaluation/submit/', data);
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
