import * as React from 'react';

export interface DefaultErrorProps {
  error?: Error;
  reset?: () => void;
  basename?: string;
}

export function DefaultError({
  error: _error,
  reset,
  basename = '/',
}: DefaultErrorProps): React.ReactElement | null {
  // In dev the bini-overlay shows the error. Without it, the page stays blank.
  if (import.meta.env.DEV) return null;
  const homeHref =
    typeof basename === 'string' && basename !== '/' && basename !== '.' ? basename : '/';
  return (
    <div className="bini-error-root">
      <div className="bini-error-container">
        <div className="bini-error-wrapper">
          <div className="bini-error-word">OOPS</div>
          <h1 className="bini-error-title">Something went wrong</h1>
          <p className="bini-error-message">
            An unexpected error occurred while loading this page. You can try
            again, or head back to the home page.
          </p>
          <div className="bini-error-button-row">
            <button type="button" onClick={reset} className="bini-error-button">
              Try again
            </button>
            <a href={homeHref} className="bini-error-secondary">
              ← Back to home
            </a>
          </div>
        </div>
      </div>
      <style>{`
        .bini-error-root,
        .bini-error-root * { box-sizing: border-box; }
        .bini-error-root { min-height: 100vh; width: 100%; }
        .bini-error-container {
          min-height: 100vh; width: 100%; display: flex; flex-direction: column;
          align-items: center; justify-content: center; text-align: center;
          padding: 2rem; background-color: #ffffff;
          font-family: system-ui, -apple-system, sans-serif;
        }
        .bini-error-wrapper { max-width: 28rem; margin: 0 auto; display: flex; flex-direction: column; gap: 1.5rem; align-items: center; }
        .bini-error-word {
          margin: 0; font-size: 4.5rem; font-weight: bold; line-height: 1; letter-spacing: -0.025em;
          background: linear-gradient(135deg, #06b6d4, #3b82f6);
          -webkit-background-clip: text; background-clip: text; color: transparent;
        }
        .bini-error-title { margin: 0; font-size: 1.5rem; font-weight: 600; color: #000000; }
        .bini-error-message { margin: 0 auto; color: #737373; max-width: 24rem; }
        .bini-error-button-row { display: flex; align-items: center; justify-content: center; gap: 0.75rem; flex-wrap: wrap; }
        .bini-error-button {
          display: inline-block; padding: 0.75rem 2rem; border-radius: 0.5rem;
          background: linear-gradient(135deg, #06b6d4, #3b82f6); color: white;
          text-decoration: none; font-size: 0.875rem; font-weight: 500;
          transition: opacity 0.2s; cursor: pointer; border: none; font-family: inherit;
        }
        .bini-error-button:hover { opacity: 0.9; }
        .bini-error-secondary {
          display: inline-block; padding: 0.75rem 2rem; border-radius: 0.5rem;
          background: #f5f5f5; color: #000000;
          text-decoration: none; font-size: 0.875rem; font-weight: 500;
          transition: background 0.2s; cursor: pointer; border: none; font-family: inherit;
        }
        @media (prefers-color-scheme: dark) {
          .bini-error-container { background-color: #000000; }
          .bini-error-title { color: #ffffff; }
          .bini-error-message { color: #a3a3a3; }
          .bini-error-secondary { background: #171717; color: #ffffff; }
        }
      `}</style>
    </div>
  );
}