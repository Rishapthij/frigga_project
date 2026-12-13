import React from 'react';

function StatCard({ label, value = '—' }) {
  return (
    <dl className="stat-card">
      <dt>{label}</dt>
      <dd>{value ?? '—'}</dd>
    </dl>
  );
}

export default StatCard;
