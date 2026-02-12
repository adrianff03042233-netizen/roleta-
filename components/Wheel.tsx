
import React, { useEffect, useRef, useState } from 'react';
import { RouletteOption } from '../types';
import { playTickSound } from '../utils/audio';

interface WheelProps {
  options: RouletteOption[];
  rotation: number;
  isSpinning: boolean;
  size?: number;
}

const Wheel: React.FC<WheelProps> = ({ options, rotation, isSpinning, size = 450 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [lastSegmentIndex, setLastSegmentIndex] = useState<number>(-1);

  const drawWheel = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle High DPI displays
    const dpr = window.devicePixelRatio || 1;
    const displaySize = size;
    
    if (canvas.width !== displaySize * dpr) {
        canvas.width = displaySize * dpr;
        canvas.height = displaySize * dpr;
        ctx.scale(dpr, dpr);
    }

    const centerX = displaySize / 2;
    const centerY = displaySize / 2;
    const radius = (displaySize / 2) - 25;

    ctx.clearRect(0, 0, displaySize, displaySize);
    
    const totalWeight = options.reduce((sum, opt) => sum + opt.weight, 0);
    if (totalWeight === 0) return;

    let currentAngle = (rotation * Math.PI) / 180;

    // Outer Ring
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius + 10, 0, 2 * Math.PI);
    ctx.fillStyle = '#1e293b';
    ctx.fill();

    options.forEach((option) => {
      const sliceAngle = (option.weight / totalWeight) * 2 * Math.PI;
      
      // Slice
      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, currentAngle, currentAngle + sliceAngle);
      ctx.closePath();
      ctx.fillStyle = option.color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Text
      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(currentAngle + sliceAngle / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.max(12, radius / 8)}px Inter`;
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 4;
      ctx.fillText(option.label, radius - 25, 6);
      ctx.restore();

      currentAngle += sliceAngle;
    });

    // Center Hub
    ctx.beginPath();
    ctx.arc(centerX, centerY, 20, 0, 2 * Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 5;
    ctx.stroke();
  };

  useEffect(() => {
    drawWheel();

    if (isSpinning) {
      const totalWeight = options.reduce((sum, opt) => sum + opt.weight, 0);
      const pointerAngleAtRest = 270; // Top
      const currentRotationMod = rotation % 360;
      
      // Find which segment is under the pointer
      const relativePointerAngle = (pointerAngleAtRest - currentRotationMod + 360) % 360;
      let cumulativeAngle = 0;
      let foundIndex = -1;

      for (let i = 0; i < options.length; i++) {
        const sliceAngle = (options[i].weight / totalWeight) * 360;
        if (relativePointerAngle >= cumulativeAngle && relativePointerAngle < cumulativeAngle + sliceAngle) {
          foundIndex = i;
          break;
        }
        cumulativeAngle += sliceAngle;
      }

      if (foundIndex !== lastSegmentIndex && foundIndex !== -1) {
        setLastSegmentIndex(foundIndex);
        playTickSound();
      }
    }
  }, [rotation, options, isSpinning]);

  return (
    <div className="relative flex items-center justify-center select-none">
      {/* Visual Pointer */}
      <div className="absolute top-[-15px] left-1/2 -translate-x-1/2 z-30">
        <div className="w-10 h-12 bg-red-600 shadow-xl" style={{ clipPath: 'polygon(0% 0%, 100% 0%, 50% 100%)' }}></div>
      </div>
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className="rounded-full shadow-2xl"
      />
    </div>
  );
};

export default Wheel;
