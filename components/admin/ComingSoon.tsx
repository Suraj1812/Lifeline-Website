import React from 'react';
import { Clock, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface ComingSoonProps {
  title?: string;
  message?: string;
  showBackButton?: boolean;
}

const ComingSoon: React.FC<ComingSoonProps> = ({
  title = 'Coming Soon',
  message = 'This feature is under development and will be available soon.',
  showBackButton = true,
}) => {
  const navigate = useNavigate();

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] px-4">
      <div className="w-20 h-20 bg-brand-primary/10 dark:bg-brand-primary/20 rounded-full flex items-center justify-center mb-6">
        <Clock className="w-10 h-10 text-brand-primary" />
      </div>
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3 text-center">
        {title}
      </h1>
      <p className="text-gray-500 dark:text-gray-400 text-center max-w-md mb-8">
        {message}
      </p>
      {showBackButton && (
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 px-4 py-2 text-brand-primary hover:bg-brand-primary/10 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Go Back
        </button>
      )}
    </div>
  );
};

export default ComingSoon;
