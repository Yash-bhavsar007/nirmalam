import { useRef, useEffect } from 'react';

export const useTilt = (options = {}) => {
  const ref = useRef(null);
  
  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    // Use a matchMedia query to disable tilt on touch devices
    const isTouchDevice = window.matchMedia("(pointer: coarse)").matches;
    if (isTouchDevice) return;

    const { max = 10, scale = 1.02, speed = 400 } = options;

    const handleMouseMove = (e) => {
      const rect = node.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;
      
      const rotateX = ((y - centerY) / centerY) * -max;
      const rotateY = ((x - centerX) / centerX) * max;

      node.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(${scale}, ${scale}, ${scale})`;
      node.style.transition = 'transform 0.1s ease-out';
    };

    const handleMouseLeave = () => {
      node.style.transform = `perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)`;
      node.style.transition = `transform ${speed}ms ease-out`;
    };

    node.addEventListener('mousemove', handleMouseMove);
    node.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      node.removeEventListener('mousemove', handleMouseMove);
      node.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [options.max, options.scale, options.speed]);

  return ref;
};
