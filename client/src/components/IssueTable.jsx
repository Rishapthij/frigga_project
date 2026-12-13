import React from 'react';
import StatusBadge from './StatusBadge.jsx';

function IssueTable({ issues = [], emptyMessage = 'No issues to display.' }) {
  if (issues.length === 0) {
    return <p className="table-empty">{emptyMessage}</p>;
  }

  return (
    <div className="table-scroll" role="region" aria-label="Reported issues" tabIndex={0}>
      <table className="issue-table">
        <thead>
          <tr>
            <th scope="col">Ticket</th>
            <th scope="col">Category</th>
            <th scope="col">Priority</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {issues.map((issue) => (
            <tr key={issue.id ?? issue._id ?? issue.ticketId}>
              <th scope="row">{issue.ticketId ?? '—'}</th>
              <td>{issue.category ?? '—'}</td>
              <td>{issue.priority ?? '—'}</td>
              <td><StatusBadge status={issue.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default IssueTable;
