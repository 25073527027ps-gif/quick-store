'use client';

import { useEffect } from 'react';

export default function Error({ error, reset }) {
  useEffect(() => {
    console.error('Quick Store Error:', error);
  }, [error]);

  return (
    <main style={{
      minHeight: '100vh',
      display: 'grid',
      placeItems: 'center',
      padding: 24,
      fontFamily: 'Arial, sans-serif',
      background: '#f8fafc'
    }}>
      <div style={{
        maxWidth: 600,
        width: '100%',
        padding: 24,
        background: '#fff',
        border: '1px solid #ddd',
        borderRadius: 16
      }}>
        <h1>Quick Store Error</h1>
        <p>Actual error message:</p>

        <pre style={{
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          background: '#f1f5f9',
          padding: 12,
          borderRadius: 8
        }}>
          {error?.message || 'Unknown client error'}
        </pre>

        {error?.digest && <p>Error ID: {error.digest}</p>}

        <button onClick={() => reset()} style={{ padding: 12 }}>
          Try Again
        </button>
      </div>
    </main>
  );
}
