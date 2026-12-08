import { Link } from 'react-router';
import { routes } from '../routes';

export default function NotFoundPage() {
  return (
    <section className="panel request-state">
      <h1>Page not found</h1>
      <Link className="button primary" to={routes.overview}>Return to overview</Link>
    </section>
  );
}
