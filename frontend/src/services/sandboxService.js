import api from './api';

/**
 * Submit code solution for sandbox execution and AI review.
 * @param {Object} data - { interview_id, question_index, code_payload, language }
 */
export const submitCode = (data) => {
  return api.post('/sandbox/submit/', data);
};

/**
 * Fetch all coding submission results for an interview session.
 * @param {string} interviewId
 */
export const getCodeResults = (interviewId) => {
  return api.get(`/sandbox/interview/${interviewId}/results/`);
};
