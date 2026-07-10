import React, { useEffect, useState } from 'react';

export default function ATSScoreCircle({ score, category }) {
  const [animatedScore, setAnimatedScore] = useState(0);
  
  // Radius and circumference for the circle
  const radius = 50;
  const strokeWidth = 10;
  const circumference = 2 * Math.PI * radius;
  
  useEffect(() => {
    // Animate the score counting up
    let start = 0;
    const end = Math.round(score);
    if (end === 0) return;
    
    const duration = 1000; // 1s animation
    const incrementTime = Math.abs(Math.floor(duration / end));
    
    const timer = setInterval(() => {
      start += 1;
      setAnimatedScore(start);
      if (start >= end) {
        clearInterval(timer);
      }
    }, incrementTime);
    
    return () => clearInterval(timer);
  }, [score]);

  // Determine color theme based on score
  const getColorTheme = (val) => {
    if (val < 50) return {
      stroke: 'var(--color-error, #EF4444)',
      bg: '#FEE2E2',
      badgeClass: 'badge-error',
      text: '#EF4444'
    };
    if (val < 75) return {
      stroke: 'var(--color-warning, #F59E0B)',
      bg: '#FEF3C7',
      badgeClass: 'badge-warning',
      text: '#F59E0B'
    };
    return {
      stroke: 'var(--color-success, #10B981)',
      bg: '#D1FAE5',
      badgeClass: 'badge-success',
      text: '#10B981'
    };
  };

  const theme = getColorTheme(score);
  const strokeDashoffset = circumference - (animatedScore / 100) * circumference;

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '12px'
    }}>
      <div style={{ position: 'relative', width: '130px', height: '130px' }}>
        <svg style={{ transform: 'rotate(-90deg)', width: '130px', height: '130px' }}>
          {/* Background circle */}
          <circle
            cx="65"
            cy="65"
            r={radius}
            fill="transparent"
            stroke="var(--color-border)"
            strokeWidth={strokeWidth}
          />
          {/* Foreground animated progress circle */}
          <circle
            cx="65"
            cy="65"
            r={radius}
            fill="transparent"
            stroke={theme.stroke}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            style={{
              transition: 'stroke-dashoffset 0.1s ease-out'
            }}
          />
        </svg>
        
        {/* Score text absolute overlay */}
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'Outfit, sans-serif'
        }}>
          <span style={{
            fontSize: '2rem',
            fontWeight: 800,
            color: 'var(--color-text-primary)',
            lineHeight: 1
          }}>
            {animatedScore}
          </span>
          <span style={{
            fontSize: '0.75rem',
            color: 'var(--color-text-muted)',
            fontWeight: 500,
            marginTop: '2px'
          }}>
            ATS SCORE
          </span>
        </div>
      </div>

      <div className={`badge ${theme.badgeClass}`} style={{
        padding: '6px 14px',
        fontSize: '0.85rem',
        boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
      }}>
        {category}
      </div>
    </div>
  );
}
