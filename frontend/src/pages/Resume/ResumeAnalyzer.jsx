import React, { useState, useEffect } from 'react';
import { useToast } from '../../components/common/Toast';
import { uploadResume, getLatestResume } from '../../services/resumeService';
import FileUploader from '../../components/resume/FileUploader';
import ATSScoreCircle from '../../components/resume/ATSScoreCircle';

export default function ResumeAnalyzer() {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [fetchingInitial, setFetchingInitial] = useState(true);
  const [currentStep, setCurrentStep] = useState(0);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [jobDescription, setJobDescription] = useState('');
  const [analysisResult, setAnalysisResult] = useState(null);

  // Load existing analysis on mount
  useEffect(() => {
    getLatestResume()
      .then((res) => {
        setAnalysisResult(res.data);
      })
      .catch((err) => {
        // 404 is normal if no resume has been uploaded yet
        if (err.response?.status !== 404) {
          toast('Failed to load previous resume analysis.', 'error');
        }
      })
      .finally(() => {
        setFetchingInitial(false);
      });
  }, [toast]);

  // Steps for loading/processing animation
  const steps = [
    "Extracting resume text content...",
    "Analyzing skills matching with Gemini AI...",
    "Running local ATS Decision Tree model...",
    "Finalizing scorecard results..."
  ];

  // Helper to progress through steps during loading
  useEffect(() => {
    let interval;
    if (loading) {
      setCurrentStep(0);
      interval = setInterval(() => {
        setCurrentStep((prev) => {
          if (prev < steps.length - 1) return prev + 1;
          return prev;
        });
      }, 2500); // Progress step every 2.5 seconds
    } else {
      setCurrentStep(0);
    }
    return () => clearInterval(interval);
  }, [loading]);

  const handleFileSelect = (file, errorMsg) => {
    setSelectedFile(file);
    setFileError(errorMsg);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setFileError("Please select a file first.");
      return;
    }
    if (!jobDescription.trim() || jobDescription.trim().length < 20) {
      toast("Please enter a job description (minimum 20 characters).", "warning");
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('job_description', jobDescription);

    try {
      const res = await uploadResume(formData);
      setAnalysisResult(res.data);
      toast("Resume analysis completed successfully!", "success");
    } catch (err) {
      console.error(err);
      const errMsg = err.response?.data?.error || err.response?.data?.detail || "An error occurred while analyzing the resume.";
      toast(errMsg, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setAnalysisResult(null);
    setSelectedFile(null);
    setFileError(null);
    setJobDescription('');
  };

  if (fetchingInitial) {
    return (
      <div className="page-wrapper" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <div className="processing-loader"></div>
      </div>
    );
  }

  // 1. Loading/Processing State
  if (loading) {
    return (
      <div className="page-wrapper">
        <div className="card" style={{ maxWidth: '600px', margin: '4rem auto', padding: '3rem 2rem' }}>
          <div className="processing-container">
            <div className="processing-loader"></div>
            <h3 style={{ fontSize: '1.5rem', marginBottom: '8px', fontFamily: 'Outfit, sans-serif' }}>
              Analyzing Your Profile
            </h3>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', marginBottom: '2rem' }}>
              Please wait while our models parse your details. This takes about 10-15 seconds.
            </p>

            <div className="processing-steps">
              {steps.map((step, index) => {
                let statusClass = "";
                let icon = "⚪";
                if (index < currentStep) {
                  statusClass = "completed";
                  icon = "✅";
                } else if (index === currentStep) {
                  statusClass = "active";
                  icon = "⚡";
                }

                return (
                  <div key={index} className={`processing-step ${statusClass}`}>
                    <span>{icon}</span>
                    <span>{step}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. Results Dashboard State
  if (analysisResult) {
    const { parsed_data, ats_score, ats_category, job_description, uploaded_at, file_name } = analysisResult;

    return (
      <div className="page-wrapper">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.75rem', marginBottom: '4px' }}>
              Analysis Report
            </h2>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
              Analyzed file: <strong>{file_name}</strong> • {new Date(uploaded_at).toLocaleDateString()}
            </p>
          </div>
          <button
            onClick={handleReset}
            style={{
              padding: '10px 20px',
              backgroundColor: 'var(--color-primary-pale)',
              color: 'var(--color-primary)',
              border: 'none',
              borderRadius: 'var(--radius-md)',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'background var(--transition)'
            }}
            onMouseOver={(e) => e.target.style.backgroundColor = 'var(--color-sidebar-active)'}
            onMouseOut={(e) => e.target.style.backgroundColor = 'var(--color-primary-pale)'}
          >
            🔄 Analyze New Resume
          </button>
        </div>

        <div className="resume-grid">
          {/* Sidebar scores */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '2rem 1.5rem' }}>
              <ATSScoreCircle score={ats_score} category={ats_category} />
            </div>

            <div className="card">
              <h4 style={{ fontSize: '0.95rem', marginBottom: '12px', color: 'var(--color-text-secondary)' }}>
                Linguistic Check
              </h4>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>Grammar Rating</span>
                <strong style={{ fontSize: '1.1rem', color: 'var(--color-primary)' }}>
                  {parsed_data.grammar_score_out_of_10 || analysisResult.grammar_score}/10
                </strong>
              </div>
              <div style={{ width: '100%', height: '6px', backgroundColor: 'var(--color-border)', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{
                  width: `${(parsed_data.grammar_score_out_of_10 || analysisResult.grammar_score) * 10}%`,
                  height: '100%',
                  backgroundColor: 'var(--color-primary)',
                  borderRadius: '3px'
                }}></div>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '8px', lineHeight: '1.4' }}>
                Rating of grammatical flow, professional format alignment, and styling consistency.
              </p>
            </div>
          </div>

          {/* Detailed results */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {/* Summary */}
            <div className="card">
              <h3 style={{ fontSize: '1.2rem', marginBottom: '10px', fontFamily: 'Outfit, sans-serif' }}>
                Candidate Summary
              </h3>
              <p style={{ fontSize: '0.95rem', color: 'var(--color-text-secondary)', lineHeight: '1.6' }}>
                {parsed_data.summary}
              </p>

              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: '1rem',
                marginTop: '1.5rem',
                paddingTop: '1.25rem',
                borderTop: '1px solid var(--color-border)'
              }}>
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'block' }}>FULL NAME</span>
                  <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>{parsed_data.name}</span>
                </div>
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'block' }}>EMAIL</span>
                  <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>{parsed_data.email}</span>
                </div>
                {parsed_data.phone && (
                  <div>
                    <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'block' }}>PHONE</span>
                    <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>{parsed_data.phone}</span>
                  </div>
                )}
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'block' }}>EXPERIENCE</span>
                  <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>{parsed_data.experience_years} Years</span>
                </div>
              </div>
            </div>

            {/* Target Job Description */}
            <div className="card">
              <h3 style={{ fontSize: '1.2rem', marginBottom: '10px', fontFamily: 'Outfit, sans-serif' }}>
                Analyzed Against Job Description
              </h3>
              <div className="job-desc-box">
                {job_description}
              </div>
            </div>

            {/* Skills Comparison */}
            <div className="card">
              <h3 style={{ fontSize: '1.2rem', marginBottom: '16px', fontFamily: 'Outfit, sans-serif' }}>
                Skills Assessment
              </h3>

              {(() => {
                const matchedSkills = parsed_data.matching_skills_for_target || [];
                const missingSkills = parsed_data.missing_skills_for_target || [];
                const otherSkills = (parsed_data.skills || []).filter(
                  (s) => !matchedSkills.some((m) => m.toLowerCase() === s.toLowerCase())
                );

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem', minWidth: '0' }}>
                      {/* Matched Target Skills */}
                      <div style={{ backgroundColor: 'var(--color-bg-subtle, rgba(34, 197, 94, 0.05))', padding: '1rem', borderRadius: 'var(--radius-md, 8px)', border: '1px solid rgba(34, 197, 94, 0.2)' }}>
                        <h4 style={{ fontSize: '0.9rem', color: 'var(--color-success, #16a34a)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          🟢 Matched Target Skills ({matchedSkills.length})
                        </h4>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {matchedSkills.map((skill, index) => (
                            <span key={index} className="skill-tag" style={{ backgroundColor: 'rgba(34, 197, 94, 0.15)', color: 'var(--color-success, #16a34a)', border: '1px solid rgba(34, 197, 94, 0.3)' }}>
                              {skill}
                            </span>

                          ))}
                          {matchedSkills.length === 0 && (
                            <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', fontStyle: 'italic' }}>
                              No matching skills found for job description
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Missing Target Skills */}
                      <div style={{ backgroundColor: 'var(--color-bg-subtle, rgba(239, 68, 68, 0.05))', padding: '1rem', borderRadius: 'var(--radius-md, 8px)', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                        <h4 style={{ fontSize: '0.9rem', color: 'var(--color-error, #dc2626)', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          🔴 Missing Target Skills ({missingSkills.length})
                        </h4>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {missingSkills.map((skill, index) => (
                            <span key={index} className="skill-tag-missing">{skill}</span>
                          ))}
                          {missingSkills.length === 0 && (
                            <span style={{ fontSize: '0.85rem', color: 'var(--color-success)', fontStyle: 'italic', fontWeight: 500 }}>
                              No missing skills identified! Perfect alignment.
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Other Resume Skills */}
                    {otherSkills.length > 0 && (
                      <div style={{ paddingTop: '1rem', borderTop: '1px dashed var(--color-border)' }}>
                        <h4 style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', marginBottom: '8px' }}>
                          ⚪ Other Identified Resume Skills ({otherSkills.length})
                        </h4>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {otherSkills.map((skill, index) => (
                            <span key={index} className="skill-tag" style={{ opacity: 0.85 }}>{skill}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Education & Certifications */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
              <div className="card">
                <h3 style={{ fontSize: '1.1rem', marginBottom: '10px', fontFamily: 'Outfit, sans-serif' }}>
                  🎓 Education History
                </h3>
                <ul style={{ paddingLeft: '1.2rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
                  {parsed_data.education?.map((edu, index) => (
                    <li key={index} style={{ marginBottom: '6px' }}>{edu}</li>
                  ))}
                  {(!parsed_data.education || parsed_data.education.length === 0) && (
                    <li style={{ listStyle: 'none', color: 'var(--color-text-muted)', fontStyle: 'italic', marginLeft: '-1.2rem' }}>None extracted</li>
                  )}
                </ul>
              </div>

              <div className="card">
                <h3 style={{ fontSize: '1.1rem', marginBottom: '10px', fontFamily: 'Outfit, sans-serif' }}>
                  🏆 Certifications & Training
                </h3>
                <ul style={{ paddingLeft: '1.2rem', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
                  {parsed_data.certifications?.map((cert, index) => (
                    <li key={index} style={{ marginBottom: '6px' }}>{cert}</li>
                  ))}
                  {(!parsed_data.certifications || parsed_data.certifications.length === 0) && (
                    <li style={{ listStyle: 'none', color: 'var(--color-text-muted)', fontStyle: 'italic', marginLeft: '-1.2rem' }}>None extracted</li>
                  )}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 3. Form / Upload State
  return (
    <div className="page-wrapper animate-fade-in">
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontFamily: 'Outfit, sans-serif', fontSize: '1.75rem', marginBottom: '6px' }}>
          Resume Analyzer
        </h2>
        <p style={{ color: 'var(--color-text-muted)' }}>
          Evaluate your resume against any job description to discover skill gaps and receive an ATS match score.
        </p>
      </div>

      <div className="card" style={{ maxWidth: '750px', margin: '0 auto' }}>
        <form onSubmit={handleUploadSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="form-group">
            <label>1. UPLOAD RESUME FILE</label>
            <FileUploader
              onFileSelect={handleFileSelect}
              selectedFile={selectedFile}
              error={fileError}
              clearError={() => setFileError(null)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="job-description-input">2. PASTE TARGET JOB DESCRIPTION</label>
            <textarea
              id="job-description-input"
              className="form-textarea"
              rows="6"
              placeholder="Paste the full job requirements or job description text here..."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
            ></textarea>
            <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', display: 'block', marginTop: '4px' }}>
              Minimum 20 characters. Let Gemini evaluate your skills and formatting against these requirements.
            </span>
          </div>

          <button
            type="submit"
            disabled={!selectedFile || !jobDescription.trim() || jobDescription.trim().length < 20}
            style={{
              padding: '12px 24px',
              backgroundColor: 'var(--color-primary)',
              color: 'var(--color-text-inverse)',
              border: 'none',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.95rem',
              fontWeight: 600,
              cursor: (!selectedFile || !jobDescription.trim() || jobDescription.trim().length < 20) ? 'not-allowed' : 'pointer',
              opacity: (!selectedFile || !jobDescription.trim() || jobDescription.trim().length < 20) ? 0.6 : 1,
              transition: 'opacity var(--transition)',
              boxShadow: 'var(--shadow-sm)'
            }}
          >
            ⚡ Analyze Profile Match
          </button>
        </form>
      </div>
    </div>
  );
}
