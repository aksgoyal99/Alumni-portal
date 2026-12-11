import { Link } from 'react-router-dom'
export default function NotFound() {
  return (
    <div className="panel narrow">
      <h1>Page not found</h1>
      <p>We couldn't find that page. <Link to="/">Go to the home page</Link> to pick your school.</p>
    </div>
  )
}
