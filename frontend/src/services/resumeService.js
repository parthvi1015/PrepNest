import api from './api';

/**
 * Upload a resume file along with a job description.
 * @param {FormData} formData - Contains 'file' and 'job_description'
 */
export const uploadResume = (formData) => {
  return api.post('/resume/upload/', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
};

/**
 * Fetch the latest resume analysis for the authenticated user.
 */
export const getLatestResume = () => {
  return api.get('/resume/latest/');
};
