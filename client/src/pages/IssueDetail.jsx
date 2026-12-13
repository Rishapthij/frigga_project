import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge.jsx';
import api, { getApiErrorMessage } from '../services/api.js';

export default function IssueDetail() {
  const { id } = useParams();
  const { state } = useLocation();
  const [issue, setIssue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    async function loadIssue() {
      try {
        const { data } = await api.get(`/issues/${encodeURIComponent(id)}`, { signal: controller.signal });
        if (controller.signal.aborted) return;

        const item = data?.issue;
        const issueId = item?._id;
        if (!item || typeof item !== 'object' || Array.isArray(item) ||
          typeof issueId !== 'string' || !/^[0-9a-fA-F]{24}$/.test(issueId) ||
        typeof id !== 'string' || !/^[0-9a-fA-F]{24}$/.test(id) ||
        issueId.toLowerCase() !== id.toLowerCase() ||
          !['ticketId', 'status', 'category', 'priority', 'description'].every(
            (field) => typeof item[field] === 'string' && item[field].trim(),
          ) || (item.repairNotes != null && typeof item.repairNotes !== 'string')) {
          setError('The server returned invalid issue details. Try loading the issue again.');
          return;
        }
        setIssue(item);
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError, 'Unable to load this issue. Try again.'));
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadIssue();
    return () => controller.abort();
  }, [id, attempt]);

  return (
    <section className="page-card" aria-labelledby="issue-detail-heading">
      <h1 id="issue-detail-heading">Issue details</h1>
      {state?.reported && <p className="auth-success" role="status">Issue reported successfully.</p>}
      {loading ? (
        <p role="status">Loading issue…</p>
      ) : error ? (
        <>
          <p className="auth-error" role="alert">{error}</p>
          <div className="auth-actions">
            <button className="logout-button" type="button" onClick={() => setAttempt((value) => value + 1)}>
              Try again
            </button>
          </div>
        </>
      ) : issue && (
        <>
          <dl className="issue-facts">
            <div><dt>Ticket</dt><dd>{issue.ticketId}</dd></div>
            <div><dt>Status</dt><dd><StatusBadge status={issue.status} /></dd></div>
            <div><dt>Category</dt><dd>{issue.category}</dd></div>
            <div><dt>Priority</dt><dd>{issue.priority}</dd></div>
          </dl>
          <h2>Description</h2>
          <p className="issue-text">{issue.description}</p>
          {issue.repairNotes && (
            <>
              <h2>Repair notes</h2>
              <p className="issue-text">{issue.repairNotes}</p>
            </>
          )}
        </>
      )}
      <Link className="page-action" to="/">Back to dashboard</Link>
    </section>
  );
}
