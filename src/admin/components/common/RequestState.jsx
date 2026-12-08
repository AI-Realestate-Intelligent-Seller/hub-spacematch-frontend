import { CircleAlert } from 'lucide-react';

export default function RequestState({ error, onRetry }) {
  return (
    <div className="request-state request-error" role="alert">
      <span className="icon-tile" aria-hidden="true"><CircleAlert size={21} /></span>
      <p>{error.message}</p>
      {onRetry && <button type="button" onClick={onRetry}>Try again</button>}
    </div>
  );
}
