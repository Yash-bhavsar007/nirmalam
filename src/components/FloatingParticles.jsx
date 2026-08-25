import React, { useEffect, useState } from 'react';

const FloatingParticles = ({ count = 15 }) => {
  const [particles, setParticles] = useState([]);

  useEffect(() => {
    // Generate random particles
    const newParticles = Array.from({ length: count }).map((_, i) => ({
      id: i,
      size: Math.random() * 80 + 20, // 20px to 100px
      left: Math.random() * 100, // 0% to 100%
      top: Math.random() * 100, // 0% to 100%
      animationDuration: Math.random() * 20 + 15, // 15s to 35s
      animationDelay: Math.random() * -20, // Negative delay to start immediately at different points
      opacity: Math.random() * 0.15 + 0.05 // 0.05 to 0.2
    }));
    
    setParticles(newParticles);
  }, [count]);

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-[-1]">
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute rounded-full bg-gradient-to-br from-emerald-200 to-sky-200 mix-blend-multiply blur-xl"
          style={{
            width: `${p.size}px`,
            height: `${p.size}px`,
            left: `${p.left}%`,
            top: `${p.top}%`,
            opacity: p.opacity,
            animation: `float-particle ${p.animationDuration}s infinite ease-in-out alternate`,
            animationDelay: `${p.animationDelay}s`,
          }}
        />
      ))}
      <style>{`
        @keyframes float-particle {
          0% { transform: translate(0, 0) rotate(0deg); }
          33% { transform: translate(30px, -50px) rotate(120deg); }
          66% { transform: translate(-20px, 20px) rotate(240deg); }
          100% { transform: translate(0, 0) rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

export default FloatingParticles;
