import React, { useState, useRef } from 'react';

export default function FileUploader({ onFileSelect, selectedFile, error, clearError }) {
  const [isDragActive, setIsDragActive] = useState(false);
  const fileInputRef = useRef(null);

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndProcessFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      validateAndProcessFile(e.target.files[0]);
    }
  };

  const validateAndProcessFile = (file) => {
    clearError();
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext !== 'pdf' && ext !== 'docx') {
      onFileSelect(null, "Only PDF and DOCX files are supported.");
      return;
    }
    
    const maxSize = 10 * 1024 * 1024; // 10 MB
    if (file.size > maxSize) {
      onFileSelect(null, "File size must not exceed 10 MB.");
      return;
    }
    
    onFileSelect(file, null);
  };

  const onButtonClick = () => {
    fileInputRef.current.click();
  };

  return (
    <div className="file-uploader-container">
      <input
        ref={fileInputRef}
        type="file"
        id="resume-file-input"
        className="hidden-file-input"
        accept=".pdf,.docx"
        onChange={handleChange}
        style={{ display: 'none' }}
      />
      
      <div 
        className={`dropzone ${isDragActive ? 'drag-active' : ''} ${selectedFile ? 'has-file' : ''} ${error ? 'has-error' : ''}`}
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
        onClick={onButtonClick}
        style={{
          border: '2px dashed var(--color-border-dark)',
          borderRadius: 'var(--radius-lg)',
          padding: '2.5rem 1.5rem',
          textAlign: 'center',
          backgroundColor: isDragActive ? 'var(--color-primary-pale)' : 'var(--color-surface)',
          cursor: 'pointer',
          transition: 'all var(--transition)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '12px'
        }}
      >
        <div style={{
          fontSize: '2.5rem',
          color: error ? 'var(--color-error)' : selectedFile ? 'var(--color-success)' : 'var(--color-primary)',
          transition: 'transform var(--transition)',
          transform: isDragActive ? 'scale(1.1)' : 'scale(1)'
        }}>
          {error ? '❌' : selectedFile ? '📄' : '📤'}
        </div>

        {selectedFile ? (
          <div>
            <p style={{ fontWeight: 600, color: 'var(--color-text-primary)', fontSize: '0.95rem' }}>
              {selectedFile.name}
            </p>
            <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '4px' }}>
              {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Click or drag to replace
            </p>
          </div>
        ) : (
          <div>
            <p style={{ fontWeight: 600, color: 'var(--color-text-primary)', fontSize: '0.95rem' }}>
              Drag & drop your resume here, or <span style={{ color: 'var(--color-primary)', textDecoration: 'underline' }}>browse</span>
            </p>
            <p style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '4px' }}>
              Supports PDF and DOCX (Max 10MB)
            </p>
          </div>
        )}
      </div>

      {error && (
        <div style={{
          marginTop: '8px',
          color: 'var(--color-error)',
          fontSize: '0.85rem',
          textAlign: 'left',
          display: 'flex',
          alignItems: 'center',
          gap: '4px'
        }}>
          ⚠️ {error}
        </div>
      )}
    </div>
  );
}
