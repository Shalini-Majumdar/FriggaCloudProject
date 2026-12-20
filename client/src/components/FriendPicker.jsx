import { useEffect, useState } from 'react';
import apiClient from '../api/client.js';
import styles from './FriendPicker.module.css';

const SEARCH_DELAY_MS = 250;

export default function FriendPicker({ selected, onChange }) {
  const [searchTerm, setSearchTerm] = useState('');
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const search = searchTerm.trim();
    setResults(null);
    setError(null);
    if (!search) return undefined;

    let cancelled = false;
    const timeout = setTimeout(() => {
      apiClient
        .get('/users', { params: { search } })
        .then((data) => {
          if (!cancelled) setResults(data.users);
        })
        .catch((err) => {
          if (!cancelled) setError(err);
        });
    }, SEARCH_DELAY_MS);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [searchTerm]);

  const isSelected = (friend) => selected.some((f) => f._id === friend._id);

  function toggle(friend) {
    onChange(
      isSelected(friend) ? selected.filter((f) => f._id !== friend._id) : [...selected, friend]
    );
  }

  return (
    <div>
      <label htmlFor="friend-search">Add Friends</label>
      <div className={styles.search}>
        <span aria-hidden="true">🔍</span>
        <input
          id="friend-search"
          autoComplete="off"
          placeholder="Search by name or full email..."
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          onKeyDown={(event) => {
            // Enter here means "search", not "save the cart".
            if (event.key === 'Enter') event.preventDefault();
          }}
        />
      </div>

      {searchTerm.trim() && (
        <div className={styles.results}>
          {error && <p role="alert">{error.message}</p>}
          {!error && results === null && <p>Searching…</p>}
          {results?.length === 0 && <p>No users found</p>}
          {results?.map((friend) => (
            <button
              key={friend._id}
              type="button"
              aria-pressed={isSelected(friend)}
              onClick={() => toggle(friend)}
            >
              <strong>{friend.name}</strong>
              <span>{friend.maskedEmail}</span>
            </button>
          ))}
        </div>
      )}

      {selected.length > 0 && (
        <ul className={styles.pills} aria-label="Selected friends">
          {selected.map((friend) => (
            <li key={friend._id} title={friend.maskedEmail}>
              {friend.name}
              <button
                type="button"
                aria-label={`Remove ${friend.name}`}
                onClick={() => toggle(friend)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
