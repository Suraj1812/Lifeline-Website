import { useState } from "react";
import { Star } from "lucide-react";

interface RatingFieldProps {
  value: number;
  onChange: (value: number) => void;
  scale?: number;
  labels?: { low?: string; high?: string };
  disabled?: boolean;
}

export default function RatingField({ value = 0, onChange, scale = 5, labels, disabled }: RatingFieldProps) {
  const [hovered, setHovered] = useState(0);

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1">
        {Array.from({ length: scale }, (_, i) => {
          const starValue = i + 1;
          const isFilled = starValue <= (hovered || value);
          return (
            <button
              key={i}
              type="button"
              disabled={disabled}
              onClick={() => onChange(starValue === value ? 0 : starValue)}
              onMouseEnter={() => !disabled && setHovered(starValue)}
              onMouseLeave={() => setHovered(0)}
              className={`p-0.5 transition-colors ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
            >
              <Star
                className={`w-6 h-6 transition-colors ${isFilled
                  ? 'text-yellow-400 fill-yellow-400'
                  : 'text-gray-300 dark:text-gray-600'}`}
              />
            </button>
          );
        })}
      </div>
      {labels && (labels.low || labels.high) && (
        <div className="flex justify-between text-xs text-gray-400">
          <span>{labels.low}</span>
          <span>{labels.high}</span>
        </div>
      )}
    </div>
  );
}
