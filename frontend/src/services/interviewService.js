import api from './api';

/**
 * Create a new mock interview session with generated questions.
 * @param {Object} config - { company_target, role_target, difficulty, interview_type, question_count }
 */
export const createInterview = (config, options = {}) => {
  return api.post('/interview/create/', config, options);
};

/**
 * Fetch all past interview sessions for the authenticated user.
 */
export const getInterviewList = () => {
  return api.get('/interview/list/');
};

/**
 * Fetch detailed information for a specific interview session.
 * @param {string} id - The MongoDB ObjectID of the interview
 */
export const getInterviewDetail = (id) => {
  return api.get(`/interview/${id}/`);
};

/**
 * Re-generate questions for an in-progress interview session.
 * @param {string} id - The MongoDB ObjectID of the interview
 */
export const regenerateQuestions = (id) => {
  return api.post(`/interview/${id}/regenerate/`);
};

/**
 * Mark an active interview session as completed.
 * @param {string} id - The MongoDB ObjectID of the interview
 */
export const completeInterview = (id) => {
  return api.post(`/interview/${id}/complete/`);
};
