import { useState, useEffect } from 'react';
import { Clock } from 'lucide-react';

export function CountdownTimer({ endTime, onComplete }) {
  const [timeLeft, setTimeLeft] = useState({ minutes: 0, seconds: 0 });
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    const calculateTimeLeft = () => {
      const end = new Date(endTime).getTime();
      const now = new Date().getTime();
      const diff = end - now;

      if (diff <= 0) {
        setIsComplete(true);
        if (onComplete) onComplete();
        return { minutes: 0, seconds: 0 };
      }

      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      return { minutes, seconds };
    };

    setTimeLeft(calculateTimeLeft());

    const timer = setInterval(() => {
      const newTimeLeft = calculateTimeLeft();
      setTimeLeft(newTimeLeft);
    }, 1000);

    return () => clearInterval(timer);
  }, [endTime, onComplete]);

  if (isComplete) {
    return (
      <div className="flex items-center gap-2 text-accent font-bold animate-pulse" data-testid="countdown-complete">
        <Clock className="w-5 h-5" />
        <span>¡Sorteando!</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3" data-testid="countdown-timer">
      <Clock className="w-5 h-5 text-accent" />
      <div className="flex items-center gap-1">
        <div className="bg-slate-800 text-white font-mono font-bold text-xl px-3 py-1 rounded-lg">
          {String(timeLeft.minutes).padStart(2, '0')}
        </div>
        <span className="text-slate-600 font-bold">:</span>
        <div className="bg-slate-800 text-white font-mono font-bold text-xl px-3 py-1 rounded-lg">
          {String(timeLeft.seconds).padStart(2, '0')}
        </div>
      </div>
      <span className="text-sm text-slate-500">para el sorteo</span>
    </div>
  );
}
