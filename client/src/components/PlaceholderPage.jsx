import React from 'react';
import { Link } from 'react-router-dom';

function PlaceholderPage({ title, children, action }) {
  return (
    <section className="page-card">
      <h1>{title}</h1>
      <p>{children}</p>
      {action && <Link className="page-action" to={action.to}>{action.label}</Link>}
    </section>
  );
}

export default PlaceholderPage;
