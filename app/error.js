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
      background: '#f8fafc',
      fontFamily: 'Arial'
    }}>
      <div style={{
        background: 'white',
        padding: 24,
        borderRadius: 16,
        maxWidth: 600,
        width: '100%'
      }}>
        <h1>Quick Store Error</h1>
        <p>असली गलती का मैसेज:</p>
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
