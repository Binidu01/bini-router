import * as React from 'react';

export function Spinner(): React.ReactElement | null {
  const [show, setShow] = React.useState(false);
  React.useEffect(() => {
    const t = setTimeout(() => setShow(true), 200);
    return () => clearTimeout(t);
  }, []);
  if (!show) return null;
  return (
    <div className="bini-spinner-root">
      <div className="bini-spinner-container">
        <div className="bini-spinner-wrapper">
          <div className="bini-spinner-outer" />
          <div className="bini-spinner-inner" />
        </div>
      </div>
      <style>{`
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { margin: 0; padding: 0; }
        .bini-spinner-root { min-height: 100vh; width: 100%; }
        .bini-spinner-container {
          min-height: 100vh; width: 100%; display: flex;
          align-items: center; justify-content: center;
          background-color: #ffffff;
        }
        .bini-spinner-wrapper { position: relative; width: 3rem; height: 3rem; }
        .bini-spinner-outer {
          position: absolute; inset: 0; border-radius: 9999px;
          border: 4px solid #e5e5e5;
        }
        .bini-spinner-inner {
          position: absolute; inset: 0; border-radius: 9999px;
          border: 4px solid; border-top-color: transparent;
          border-right-color: transparent; border-bottom-color: transparent;
          border-left-color: #06b6d4; animation: bini-spin 0.8s linear infinite;
        }
        @keyframes bini-spin {
          from { transform: rotate(0deg); } to { transform: rotate(360deg); }
        }
        @media (prefers-color-scheme: dark) {
          .bini-spinner-container { background-color: #000000; }
          .bini-spinner-outer { border-color: #262626; }
        }
      `}</style>
    </div>
  );
}