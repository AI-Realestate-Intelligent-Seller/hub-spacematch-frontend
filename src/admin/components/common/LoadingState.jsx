import { LoaderCircle } from 'lucide-react';

export function Spinner() {
  return <LoaderCircle className="spinner" size={16} aria-hidden="true" />;
}

export default function LoadingState({ label, variant }) {
  return (
    <div role="status" className={variant ? 'loading loading-' + variant : 'loading request-state'}>
      {!variant ? <span className="loading-label"><Spinner />{label}</span> : (
        <>
          <span className="sr-only">{label}</span>
          {Array.from({ length: variant === 'table' ? 5 : 3 }, (_, index) => (
            <div className={'skeleton-row' + (variant === 'cards' ? ' panel' : '')} aria-hidden="true" key={index}>
              <span className="skeleton skeleton-icon" />
              <div className="skeleton-lines"><span className="skeleton" /><span className="skeleton" /></div>
              {variant === 'table' && <><span className="skeleton skeleton-cell" /><span className="skeleton skeleton-cell" /></>}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
