/** A lead's history. "Edited details" entries list each field with its old and new value (entries from before
 *  this was logged only say that something was edited). */
export default function LeadHistory({ history, showTime }) {
  return (
    <details><summary>History</summary><ul>
      {[...history].reverse().map((entry, index) => (
        <li key={index}>
          {showTime(entry.at)} · {entry.by} · {entry.text}
          {entry.changes?.length > 0 && <ul className="history-changes">
            {entry.changes.map(({ field, from, to }) => (
              <li key={field}><strong>{field}:</strong> {from ? <del>{from}</del> : <span className="muted">blank</span>} <span aria-label="changed to">→</span> {to || <span className="muted">blank</span>}</li>
            ))}
          </ul>}
        </li>
      ))}
    </ul></details>
  );
}
