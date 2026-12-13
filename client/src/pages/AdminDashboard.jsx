import React, { useEffect, useRef, useState } from 'react';
import IssueTable from '../components/IssueTable.jsx';
import StatCard from '../components/StatCard.jsx';
import api, { getApiErrorMessage } from '../services/api.js';

const metrics = [
  ['totalEquipment', 'Total equipment'],
  ['totalIssues', 'Total reported issues'],
  ['pendingIssues', 'Pending issues'],
  ['inProgressIssues', 'In Progress issues'],
  ['resolvedIssues', 'Resolved issues'],
  ['otherIssues', 'Other / Unknown'],
];

function isCount(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function hasId(record) {
  return typeof record?._id === 'string' && record._id.length === 24 && !/[^0-9a-f]/i.test(record._id);
}

function isEquipment(record) {
  return hasId(record) && typeof record.equipmentId === 'string' && typeof record.name === 'string';
}

function getOtherIssueCount({ totalIssues, pendingIssues, inProgressIssues, resolvedIssues }) {
  return totalIssues - pendingIssues - inProgressIssues - resolvedIssues;
}

function isAnalytics(analytics) {
  return Boolean(analytics) && metrics.every(([key]) => key === 'otherIssues' || isCount(analytics[key])) &&
    isCount(getOtherIssueCount(analytics)) &&
    (!Object.hasOwn(analytics, 'otherIssues') || analytics.otherIssues === getOtherIssueCount(analytics)) &&
    Array.isArray(analytics.topEquipment) && analytics.topEquipment.length <= 5 &&
    analytics.topEquipment.every((item) => isEquipment(item) && isCount(item.issueCount) && item.issueCount > 0) &&
    Array.isArray(analytics.recentIssues) && analytics.recentIssues.length <= 5 &&
    analytics.recentIssues.every((issue) => hasId(issue) &&
      ['ticketId', 'category'].every((key) => typeof issue[key] === 'string') &&
      (issue.status == null || typeof issue.status === 'string') &&
      (issue.equipment === null || isEquipment(issue.equipment)) &&
      (issue.createdAt === null || (typeof issue.createdAt === 'string' && Number.isFinite(Date.parse(issue.createdAt)))));
}

function EquipmentRanking({ equipment }) {
  if (!equipment.length) {
    return <p className="table-empty">No equipment with reported issues yet.</p>;
  }

  const largestCount = Math.max(...equipment.map((item) => item.issueCount));
  return (
    <ol className="analytics-ranking">
      {equipment.map((item) => (
        <li key={item._id}>
          <div className="analytics-rank-label">
            <strong>{item.name} ({item.equipmentId})</strong>
            <span>{item.issueCount} {item.issueCount === 1 ? 'issue' : 'issues'}</span>
          </div>
          <div className="analytics-bar-track" aria-hidden="true">
            <div className="analytics-bar" style={{ width: `${item.issueCount / largestCount * 100}%` }} />
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function AdminDashboard() {
  const [analytics, setAnalytics] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const heading = useRef(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadAnalytics() {
      try {
        const { data } = await api.get('/analytics', { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (data?.success !== true || !isAnalytics(data.analytics)) {
          setError('The server returned invalid analytics data.');
          return;
        }
        setAnalytics({
          ...data.analytics,
          otherIssues: Object.hasOwn(data.analytics, 'otherIssues')
            ? data.analytics.otherIssues
            : getOtherIssueCount(data.analytics),
        });
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError, 'Unable to load analytics. Please try again.'));
        }
      }
    }

    loadAnalytics();
    return () => controller.abort();
  }, [attempt]);

  function retry() {
    heading.current?.focus();
    setError('');
    setAttempt((value) => value + 1);
  }

  return (
    <section className="equipment-page" aria-labelledby="admin-dashboard-heading">
      <div className="equipment-heading">
        <h1 id="admin-dashboard-heading" ref={heading} tabIndex={-1}>Admin dashboard</h1>
      </div>
      {error ? (
        <div className="equipment-panel">
          <p className="auth-error equipment-feedback" role="alert">{error}</p>
          <button className="logout-button" type="button" onClick={retry}>Try again</button>
        </div>
      ) : !analytics ? (
        <p className="equipment-panel" role="status">Loading analytics…</p>
      ) : (
        <>
          <section className="analytics-metrics" aria-label="Equipment and issue totals">
            {metrics.map(([key, label]) => <StatCard key={key} label={label} value={analytics[key]} />)}
          </section>
          <section className="equipment-panel" aria-labelledby="equipment-ranking-heading">
            <h2 id="equipment-ranking-heading">Frequently failing equipment</h2>
            <EquipmentRanking equipment={analytics.topEquipment} />
          </section>
          <section className="equipment-panel" aria-labelledby="recent-issues-heading">
            <h2 id="recent-issues-heading">Recent reported issues</h2>
            <IssueTable issues={analytics.recentIssues} emptyMessage="No issues have been reported yet." showPriority={false} />
          </section>
        </>
      )}
    </section>
  );
}
