import React from 'react';
import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge.jsx';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function equipmentLabel(reference, equipmentById) {
  const id = typeof reference === 'string' ? reference : reference?._id;
  const record = typeof id === 'string' ? equipmentById?.get(id.toLowerCase()) : undefined;
  const names = [reference?.name, record?.name];
  const codes = [reference?.equipmentId, record?.equipmentId];
  const name = names.find((value) => typeof value === 'string' && value.trim());
  const code = codes.find((value) => typeof value === 'string' && value.trim());
  if (name && code) return `${name} (${code})`;
  return name || code || (typeof id === 'string' && id.trim()) || '—';
}

function reportedDate(value) {
  const date = typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isNaN(date) ? '—' : <time dateTime={value}>{dateFormat.format(date)}</time>;
}

function IssueTable({ issues = [], equipmentById, emptyMessage = 'No issues to display.', showPriority = true }) {
  if (issues.length === 0) {
    return <p className="table-empty" role="status">{emptyMessage}</p>;
  }

  return (
    <div className="table-scroll" role="region" aria-label="Reported issues" tabIndex={0}>
      <table className="issue-table issue-list-table">
        <thead>
          <tr>
            <th scope="col">Ticket ID</th>
            <th scope="col">Equipment</th>
            <th scope="col">Category</th>
            {showPriority && <th scope="col">Priority</th>}
            <th scope="col">Status</th>
            <th scope="col">Reported date</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr key={issue._id}>
              <th scope="row">{issue.ticketId ?? '—'}</th>
              <td>{equipmentLabel(issue.equipment, equipmentById)}</td>
              <td>{issue.category ?? '—'}</td>
              {showPriority && <td>{issue.priority ?? '—'}</td>}
              <td><StatusBadge status={issue.status} /></td>
              <td>{reportedDate(issue.createdAt)}</td>
              <td><Link to={`/issues/${issue._id}`} aria-label={`View issue ${issue.ticketId}`}>View</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default IssueTable;
