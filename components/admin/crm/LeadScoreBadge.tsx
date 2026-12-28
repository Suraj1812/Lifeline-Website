/**
 * LeadScoreBadge Component
 * Visual display of lead score with breakdown tooltip
 */
import { useState } from "react";
import { TrendingUp, Info, ChevronUp, ChevronDown } from "lucide-react";
import type { Lead } from "../../../types/lead";
import { getTemperatureConfig } from "../../../types/lead";
import { getScoreBreakdown, getScoreImprovementSuggestions } from "../../../services/leadScoring";

interface LeadScoreBadgeProps {
  lead: Lead;
  showBreakdown?: boolean;
  size?: "sm" | "md" | "lg";
}

export default function LeadScoreBadge({
  lead,
  showBreakdown = false,
  size = "md",
}: LeadScoreBadgeProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const tempConfig = getTemperatureConfig(lead.temperature);

  // Size configurations
  const sizes = {
    sm: {
      container: "w-12 h-12",
      score: "text-sm",
      label: "text-xs",
    },
    md: {
      container: "w-16 h-16",
      score: "text-lg",
      label: "text-xs",
    },
    lg: {
      container: "w-20 h-20",
      score: "text-2xl",
      label: "text-sm",
    },
  };

  const sizeConfig = sizes[size];

  // Calculate progress ring
  const radius = size === "sm" ? 20 : size === "md" ? 26 : 32;
  const circumference = 2 * Math.PI * radius;
  const progress = (lead.score / 100) * circumference;

  // Get color based on score
  const getScoreColor = (score: number) => {
    if (score >= 70) return "text-green-500 stroke-green-500";
    if (score >= 40) return "text-amber-500 stroke-amber-500";
    return "text-red-500 stroke-red-500";
  };

  const scoreColor = getScoreColor(lead.score);

  return (
    <div className="space-y-3">
      {/* Score circle */}
      <div className="flex items-center gap-4">
        <div className={`relative ${sizeConfig.container}`}>
          {/* Background circle */}
          <svg className="w-full h-full -rotate-90">
            <circle
              cx="50%"
              cy="50%"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              className="text-gray-200 dark:text-gray-700"
            />
            {/* Progress circle */}
            <circle
              cx="50%"
              cy="50%"
              r={radius}
              fill="none"
              strokeWidth="4"
              strokeLinecap="round"
              className={scoreColor}
              strokeDasharray={circumference}
              strokeDashoffset={circumference - progress}
              style={{ transition: "stroke-dashoffset 0.5s ease" }}
            />
          </svg>
          {/* Score text */}
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={`font-bold ${sizeConfig.score} ${scoreColor}`}>
              {lead.score}
            </span>
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2">
            <span className={`text-lg ${tempConfig.color}`}>
              {tempConfig.emoji}
            </span>
            <span className="font-medium text-gray-900 dark:text-white">
              {tempConfig.label} Lead
            </span>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Score: {lead.score}/100
          </p>
        </div>
      </div>

      {/* Breakdown toggle */}
      {showBreakdown && (
        <div>
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center gap-1 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white"
          >
            <Info className="w-4 h-4" />
            Score Breakdown
            {isExpanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {isExpanded && (
            <div className="mt-3 space-y-4">
              {/* Score breakdown */}
              <div className="space-y-2">
                {getScoreBreakdown(lead).map((item) => (
                  <div key={item.category} className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600 dark:text-gray-400">
                        {item.category}
                      </span>
                      <span className="text-gray-900 dark:text-white">
                        {item.points}/{item.maxPoints}
                      </span>
                    </div>
                    <div className="h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-brand-primary rounded-full transition-all"
                        style={{ width: `${(item.points / item.maxPoints) * 100}%` }}
                      />
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-500">
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>

              {/* Improvement suggestions */}
              {lead.score < 80 && (
                <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                  <h4 className="text-sm font-medium text-amber-800 dark:text-amber-300 mb-2 flex items-center gap-1">
                    <TrendingUp className="w-4 h-4" />
                    Improve Score
                  </h4>
                  <ul className="text-sm text-amber-700 dark:text-amber-400 space-y-1">
                    {getScoreImprovementSuggestions(lead).slice(0, 3).map((suggestion, i) => (
                      <li key={i}>• {suggestion}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Compact inline version
export function LeadScoreInline({ score }: { score: number }) {
  const getColor = (s: number) => {
    if (s >= 70) return "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400";
    if (s >= 40) return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";
    return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400";
  };

  return (
    <span className={`px-2 py-0.5 rounded text-xs font-medium ${getColor(score)}`}>
      {score} pts
    </span>
  );
}

// Progress bar version for tables
export function LeadScoreBar({ score }: { score: number }) {
  const getColor = (s: number) => {
    if (s >= 70) return "bg-green-500";
    if (s >= 40) return "bg-amber-500";
    return "bg-red-500";
  };

  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${getColor(score)}`}
          style={{ width: `${score}%` }}
        />
      </div>
      <span className="text-xs text-gray-600 dark:text-gray-400 w-8">
        {score}
      </span>
    </div>
  );
}
