import React from 'react';

const tones = {
  Pending: 'amber',
  'In Progress': 'blue',
  Resolved: 'green',
  Available: 'green',
  'Under Maintenance': 'amber',
  'Not Working': 'red',
};

function StatusBadge({ status }) {
  const tone = Object.hasOwn(tones, status) ? tones[status] : 'neutral';
  return <span className={`status-badge status-badge--${tone}`}>{status || 'Unknown'}</span>;
}

export default StatusBadge;
