import * as React from 'react';

export interface Default404Props {
  basename?: string;
}

export function Default404({ basename = '/' }: Default404Props): React.ReactElement {
  const homeHref =
    typeof basename === 'string' && basename !== '/' && basename !== '.' ? basename : '/';
  return (
    <div className="bini-404-root">
      <div className="bini-404-container">
        <div className="bini-404-wrapper">
          <div className="bini-404-number">404</div>
          <h1 className="bini-404-title">Page not found</h1>
          <p className="bini-404-message">
            The page you're looking for doesn't exist or has been moved.
          </p>
          <div>
            <a href={homeHref} className="bini-404-button">
              ← Back to home
            </a>
          </div>
        </div>
      </div>
      <style>{`
        .bini-404-root,
        .bini-404-root * { box-sizing: border-box; }
        .bini-404-root { min-height: 100vh; width: 100%; }
        .bini-404-container {
          min-height: 100vh; width: 100%; display: flex;
          flex-direction: column; align-items: center; justify-content: center;
          text-align: center; padding: 2rem; background-color: #ffffff;
          font-family: system-ui, -apple-system, sans-serif;
        }
        .bini-404-wrapper { max-width: 42rem; margin: 0 auto; display: flex; flex-direction: column; gap: 1.5rem; }
        .bini-404-number {
          margin: 0; font-size: 8rem; font-weight: bold; line-height: 1; letter-spacing: -0.025em;
          background: linear-gradient(135deg, #06b6d4, #3b82f6);
          -webkit-background-clip: text; background-clip: text; color: transparent;
        }
        .bini-404-title { margin: 0; font-size: 1.5rem; font-weight: 600; color: #000000; }
        .bini-404-message { color: #737373; max-width: 28rem; margin: 0 auto; }
        .bini-404-button {
          display: inline-block; padding: 0.75rem 2rem; border-radius: 0.5rem;
          background: linear-gradient(135deg, #06b6d4, #3b82f6); color: white;
          text-decoration: none; font-size: 0.875rem; font-weight: 500;
          transition: opacity 0.2s; cursor: pointer; border: none;
        }
        .bini-404-button:hover { opacity: 0.9; }
        @media (prefers-color-scheme: dark) {
          .bini-404-container { background-color: #000000; }
          .bini-404-title { color: #ffffff; }
          .bini-404-message { color: #a3a3a3; }
        }
      `}</style>
    </div>
  );
}