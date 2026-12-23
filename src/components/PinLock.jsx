import { useState } from 'react';
import { Delete } from 'lucide-react';

export function PinLock({ expectedPin, onUnlock }) {
  const [entry, setEntry] = useState('');
  const [error, setError] = useState(false);

  function press(digit) {
    if (entry.length >= 4) return;
    const next = entry + digit;
    setError(false);
    setEntry(next);

    if (next.length === 4) {
      if (next === expectedPin) {
        setTimeout(onUnlock, 100);
      } else {
        setError(true);
        setTimeout(() => {
          setEntry('');
          setError(false);
        }, 420);
      }
    }
  }

  function backspace() {
    setError(false);
    setEntry((prev) => prev.slice(0, -1));
  }

  return (
    <div className="pin-screen">
      <img
        src="./icon.svg"
        alt="Real Balance"
        width="56"
        height="56"
        style={{ borderRadius: 14, marginBottom: 14 }}
      />
      <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>Real Balance</h1>
      <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 6 }}>
        {error ? 'Incorrect PIN. Try again.' : 'Enter your 4-digit PIN'}
      </p>

      <div className="pin-dots" aria-label={`${entry.length} of 4 digits entered`}>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`pin-dot ${entry.length > i ? 'filled' : ''} ${
              error ? 'error' : ''
            }`}
          />
        ))}
      </div>

      <div className="pin-pad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button
            key={d}
            type="button"
            className="pin-key tabular"
            onClick={() => press(d)}
          >
            {d}
          </button>
        ))}
        <span className="pin-key ghost" aria-hidden="true" />
        <button
          type="button"
          className="pin-key tabular"
          onClick={() => press('0')}
        >
          0
        </button>
        <button
          type="button"
          className="pin-key ghost"
          onClick={backspace}
          aria-label="Backspace"
        >
          <Delete size={22} />
        </button>
      </div>
    </div>
  );
}
