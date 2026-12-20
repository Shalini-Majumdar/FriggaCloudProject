import { useEffect, useId } from 'react';
import styles from './Dialog.module.css';

export default function Dialog({ title, submitLabel, submitDisabled, onClose, onSubmit, children }) {
  const titleId = useId();

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div className={styles.overlay}>
      <form
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onSubmit={onSubmit}
      >
        <header className={styles.header}>
          <h2 id={titleId}>{title}</h2>
          <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        <div className={styles.content}>{children}</div>
        <footer className={styles.footer}>
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" disabled={submitDisabled}>
            {submitLabel}
          </button>
        </footer>
      </form>
    </div>
  );
}
