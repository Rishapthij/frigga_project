import React, { useEffect, useRef, useState } from 'react';
import IssueTable from '../components/IssueTable.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api, { getApiErrorMessage } from '../services/api.js';

const statuses = ['Pending', 'In Progress', 'Resolved'];
const maximumOffset = 10000;

function isObjectId(value) {
  return typeof value === 'string' && value.length === 24 && !/[^0-9a-fA-F]/.test(value);
}

function isIssueList(data, requestedPage) {
  const { page, limit, total, totalPages } = data?.pagination ?? {};
  if (page !== requestedPage || !Number.isSafeInteger(page) || page < 1 ||
    !Number.isSafeInteger(limit) || limit < 1 || limit > 100 ||
    !Number.isSafeInteger(total) || total < 0 || (page - 1) * limit > maximumOffset) {
    return false;
  }

  const reachablePages = Math.floor(maximumOffset / limit) + 1;
  return Array.isArray(data?.issues) && data.issues.every((issue) =>
    isObjectId(issue?._id) && ['ticketId', 'category', 'priority', 'status'].every(
      (field) => typeof issue[field] === 'string' && issue[field].trim(),
    )) && totalPages === Math.min(Math.ceil(total / limit), reachablePages);
}

export default function Issues() {
  const { user } = useAuth();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [equipmentById, setEquipmentById] = useState(() => new Map());
  const [paginationFocused, setPaginationFocused] = useState(false);
  const resultsRef = useRef(null);
  const isStudent = user?.role === 'student';

  useEffect(() => {
    const controller = new AbortController();

    async function loadEquipmentNames() {
      try {
        const { data } = await api.get('/equipment', { signal: controller.signal });
        if (!controller.signal.aborted && Array.isArray(data?.equipment)) {
          setEquipmentById(new Map(data.equipment
            .filter((item) => isObjectId(item?._id))
            .map((item) => [item._id.toLowerCase(), item])));
        }
      } catch {
        // Issue rows can still show their equipment references.
      }
    }

    loadEquipmentNames();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    async function loadIssues() {
      try {
        const params = status ? { page, status } : { page };
        const { data } = await api.get('/issues', { params, signal: controller.signal });
        if (controller.signal.aborted) return;
        if (!isIssueList(data, page)) {
          setError('The server returned an invalid issue list. Try loading it again.');
          return;
        }
        setResult(data);
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(requestError, 'Unable to load issues. Try again.'));
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadIssues();
    return () => controller.abort();
  }, [page, status, attempt]);

  function changeStatus(event) {
    setStatus(event.target.value);
    setPage(1);
  }

  const pagination = result?.pagination;
  const showPagination = pagination && (pagination.totalPages > 1 || page > 1 || paginationFocused);
  const canGoBack = !loading && page > 1;
  const canGoNext = !loading && !error && pagination?.page === page &&
    page < pagination.totalPages && page * pagination.limit <= maximumOffset;
  const emptyMessage = pagination?.total ? 'No issues on this page.' :
    status ? 'No issues match this status.' : 'No issues have been reported yet.';

  return (
    <section className="equipment-page" aria-labelledby="issues-heading">
      <div className="equipment-heading">
        <h1 id="issues-heading">{isStudent ? 'My issues' : 'Reported issues'}</h1>
      </div>
      <div className="equipment-panel">
        <label className="equipment-field issue-status-filter">
          Status
          <select value={status} onChange={changeStatus}>
            <option value="">All statuses</option>
            {statuses.map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>

        <div className="equipment-results" ref={resultsRef} tabIndex={-1} role="region" aria-label="Issue results">
          {loading ? (
            <p className="table-empty" role="status">Loading issues…</p>
          ) : error ? (
            <>
              <p className="auth-error equipment-feedback" role="alert">{error}</p>
              <button className="logout-button" type="button" onClick={() => {
                resultsRef.current?.focus();
                setAttempt((value) => value + 1);
              }}>
                Try again
              </button>
            </>
          ) : result && (
            <>
              <p className="equipment-count" role="status">
                {pagination.total} {pagination.total === 1 ? 'issue' : 'issues'}
              </p>
              <IssueTable
                issues={result.issues}
                equipmentById={equipmentById}
                emptyMessage={emptyMessage}
              />
            </>
          )}
          {showPagination && (
            <nav
              className="issue-pagination"
              aria-label="Issue pages"
              onFocus={() => setPaginationFocused(true)}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setPaginationFocused(false);
              }}
            >
              <button className="logout-button" type="button" aria-disabled={!canGoBack}
                onClick={() => { if (canGoBack) setPage(page - 1); }}>
                Previous
              </button>
              <span>
                Page {page}{page <= pagination.totalPages && ` of ${pagination.totalPages}`}
              </span>
              <button className="logout-button" type="button" aria-disabled={!canGoNext}
                onClick={() => { if (canGoNext) setPage(page + 1); }}>
                Next
              </button>
            </nav>
          )}
        </div>
      </div>
    </section>
  );
}
