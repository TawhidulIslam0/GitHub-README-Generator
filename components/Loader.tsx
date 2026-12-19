import React from 'react';

interface LoaderProps {
  text?: string;
  subtext?: string;
  onCancel?: () => void;
  className?: string;
}

const Loader: React.FC<LoaderProps> = ({
  text = 'Generating...',
  subtext,
  onCancel,
  className = '',
}) => (
  <div
    role="status"
    aria-live="polite"
    className={`w-full max-w-xl mx-auto p-8 rounded-2xl border border-border-color bg-surface/60 flex flex-col items-center justify-center space-y-3 text-center ${className}`}
  >
    <svg
      className="animate-spin h-8 w-8 text-primary"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
    <p className="text-sm font-medium text-text-primary">{text}</p>
    {subtext && <p className="text-xs text-text-secondary">{subtext}</p>}
    {onCancel && (
      <button
        type="button"
        onClick={onCancel}
        className="mt-2 px-4 py-1.5 rounded-lg border border-border-color text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-secondary transition-colors"
      >
        Cancel
      </button>
    )}
  </div>
);

export default Loader;