import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import IssueTimeline, { IssueDate } from '../components/IssueTimeline.jsx';
import PlaceholderPage from '../components/PlaceholderPage.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api, { getApiErrorMessage } from '../services/api.js';

const maximumOffset = 10000;

function isObjectId(value) {
  return typeof value === 'string' && value.length === 24 && !/[^0-9a-fA-F]/.test(value);
}

function sameId(value, id) {
  return isObjectId(value) && value.toLowerCase() === id.toLowerCase();
}

function equipmentReference(issue) {
  return typeof issue?.equipment === 'string' ? issue.equipment : issue?.equipment?._id;
}

function isHistoryPage(data, id, requestedPage) {
  const { page, limit, total, totalPages } = data?.pagination ?? {};
  if (page !== requestedPage || !Number.isSafeInteger(page) || page < 1 ||
    !Number.isSafeInteger(limit) || limit < 1 || limit > 100 ||
    !Number.isSafeInteger(total) || total < 0 || (page - 1) * limit > maximumOffset) {
    return false;
  }

  const reachablePages = Math.floor(maximumOffset / limit) + 1;
  return totalPages === Math.min(Math.ceil(total / limit), reachablePages) &&
    Array.isArray(data?.issues) && data.issues.every((issue) => (
      isObjectId(issue?._id) && sameId(equipmentReference(issue), id) &&
      ['ticketId', 'category', 'priority', 'status'].every((field) => typeof issue[field] === 'string')
    ));
}

export default function EquipmentHistory() {
  const { id } = useParams();
  if (!isObjectId(id)) {
    return (
      <PlaceholderPage title="Equipment history" action={{ to: '/equipment', label: 'Back to equipment' }}>
        This equipment link is invalid.
      </PlaceholderPage>
    );
  }
  return <EquipmentHistoryView key={id} id={id} />;
}

function EquipmentHistoryView({ id }) {
  const { user } = useAuth();
  const equipmentHeading = useRef(null);
  const historyHeading = useRef(null);
  const [equipment, setEquipment] = useState(null);
  const [equipmentError, setEquipmentError] = useState('');
  const [equipmentAttempt, setEquipmentAttempt] = useState(0);
  const [page, setPage] = useState(1);
  const [history, setHistory] = useState(null);
  const [historyError, setHistoryError] = useState('');
  const [historyAttempt, setHistoryAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setEquipmentError('');

    async function loadEquipment() {
      try {
        const { data } = await api.get(`/equipment/${id}`, { signal: controller.signal });
        if (controller.signal.aborted) return;
        const item = data?.equipment;
        if (!sameId(item?._id, id) || !['name', 'equipmentId', 'category', 'location', 'status'].every(
          (field) => typeof item[field] === 'string',
        )) {
          setEquipmentError('The server returned invalid equipment details.');
          return;
        }
        setEquipment(item);
      } catch (error) {
        if (!controller.signal.aborted) {
          setEquipmentError(getApiErrorMessage(error, 'Unable to load equipment details.'));
        }
      }
    }

    loadEquipment();
    return () => controller.abort();
  }, [id, equipmentAttempt]);

  useEffect(() => {
    if (!equipment) return;
    const controller = new AbortController();
    setHistoryError('');
    setHistory(null);

    async function loadHistory() {
      try {
        const { data } = await api.get('/issues', {
          params: { equipmentId: id, page },
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (!isHistoryPage(data, id, page)) {
          setHistoryError('The server returned an invalid equipment history.');
          return;
        }
        setHistory(data);
      } catch (error) {
        if (!controller.signal.aborted) {
          setHistoryError(getApiErrorMessage(error, 'Unable to load issue history.'));
        }
      }
    }

    loadHistory();
    return () => controller.abort();
  }, [id, equipment, page, historyAttempt]);

  function changeHistoryPage(nextPage) {
    historyHeading.current?.focus();
    setHistory(null);
    setHistoryError('');
    setPage(nextPage);
  }

  const pagination = history?.pagination;
  const canGoBack = page > 1 && Boolean(history || historyError);
  const canGoNext = pagination?.page === page && page < pagination.totalPages && page * pagination.limit <= maximumOffset;
  return (
    <section className="equipment-page" aria-labelledby="equipment-history-title">
      <div className="equipment-heading">
        <h1 id="equipment-history-title">Equipment history</h1>
        <Link to="/equipment">Back to equipment</Link>
      </div>
      <section className="equipment-panel" aria-labelledby="equipment-details-heading">
        <h2 id="equipment-details-heading" ref={equipmentHeading} tabIndex={-1}>
          {equipment?.name ?? 'Equipment details'}
        </h2>
        {equipmentError ? (
          <HistoryError message={equipmentError} onRetry={() => {
            equipmentHeading.current?.focus();
            setEquipmentAttempt((value) => value + 1);
          }} />
        ) : equipment ? (
          <dl className="issue-facts">
            <div><dt>Equipment ID</dt><dd>{equipment.equipmentId}</dd></div>
            <div><dt>Category</dt><dd>{equipment.category}</dd></div>
            <div><dt>Location</dt><dd>{equipment.location}</dd></div>
            <div><dt>Status</dt><dd><StatusBadge status={equipment.status} /></dd></div>
            {typeof equipment.equipmentNumber === 'string' && equipment.equipmentNumber && (
              <div><dt>Equipment number</dt><dd>{equipment.equipmentNumber}</dd></div>
            )}
          </dl>
        ) : <p role="status">Loading equipment details…</p>}
      </section>

      {equipment && (
        <section className="equipment-panel" aria-labelledby="equipment-issues-heading">
          <h2 id="equipment-issues-heading" ref={historyHeading} tabIndex={-1}>
            {user?.role === 'student' ? 'Your reported issues' : 'Reported issues'}
          </h2>
          {historyError ? (
            <HistoryError message={historyError} onRetry={() => {
              historyHeading.current?.focus();
              setHistoryAttempt((value) => value + 1);
            }} />
          ) : !history ? (
            <p role="status">Loading issue history…</p>
          ) : (
            <>
              <p className="equipment-count" role="status">
                {pagination.total} {pagination.total === 1 ? 'reported issue' : 'reported issues'}
              </p>
              {history.issues.length === 0 ? (
                <p className="table-empty" role="status">
                  {page > 1 ? 'No issues on this page.' : 'No visible issues have been reported for this equipment.'}
                </p>
              ) : (
                <ul className="equipment-history-list">
                  {history.issues.map((issue) => <HistoryIssue key={issue._id} issue={issue} equipmentId={id} user={user} />)}
                </ul>
              )}
            </>
          )}
          {(page > 1 || pagination?.totalPages > 1) && (
            <nav className="issue-pagination" aria-label="Equipment history pages">
              <button className="logout-button" type="button" disabled={!canGoBack}
                onClick={() => changeHistoryPage(page - 1)}>Previous</button>
              <span>Page {page}{page <= pagination?.totalPages && ` of ${pagination.totalPages}`}</span>
              <button className="logout-button" type="button" disabled={!canGoNext}
                onClick={() => changeHistoryPage(page + 1)}>Next</button>
            </nav>
          )}
        </section>
      )}
    </section>
  );
}

function HistoryError({ message, onRetry }) {
  return (
    <div>
      <p className="auth-error equipment-feedback" role="alert">{message}</p>
      <button className="logout-button" type="button" onClick={onRetry}>Try again</button>
    </div>
  );
}

function HistoryIssue({ issue, equipmentId, user }) {
  const [details, setDetails] = useState(null);
  const [error, setError] = useState('');
  const disclosureRef = useRef(null);
  const summaryRef = useRef(null);
  const expandedRef = useRef(false);
  const activeRequest = useRef(null);
  const issuePath = `/issues/${issue._id}`;

  useEffect(() => () => activeRequest.current?.abort(), []);

  async function loadDetails() {
    if (activeRequest.current || !disclosureRef.current?.open) return;
    const controller = new AbortController();
    activeRequest.current = controller;
    setError('');

    function isCurrent() {
      return activeRequest.current === controller && !controller.signal.aborted && disclosureRef.current?.open;
    }

    try {
      const { data } = await api.get(issuePath, { signal: controller.signal });
      if (!isCurrent()) return;
      const item = data?.issue;
      if (!sameId(item?._id, issue._id) || !sameId(equipmentReference(item), equipmentId) ||
        (item.repairNotes != null && typeof item.repairNotes !== 'string') ||
        (item.timeline != null && !Array.isArray(item.timeline))) {
        setError('The server returned invalid repair history.');
        return;
      }
      setDetails(item);
    } catch (requestError) {
      if (isCurrent()) setError(getApiErrorMessage(requestError, 'Unable to load repair notes and timeline.'));
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null;
    }
  }

  function syncHistory(expanded) {
    if (expandedRef.current === expanded) return;
    expandedRef.current = expanded;
    if (expanded) {
      loadDetails();
    } else {
      const controller = activeRequest.current;
      activeRequest.current = null;
      controller?.abort();
      setDetails(null);
      setError('');
    }
  }

  function toggleHistory(event) {
    // Native toggle events can merge a close and reopen. Handle each summary activation immediately.
    event.preventDefault();
    const disclosure = disclosureRef.current;
    disclosure.open = !disclosure.open;
    syncHistory(disclosure.open);
  }

  return (
    <li className="equipment-panel equipment-history-issue">
      <h3>Ticket {issue.ticketId}</h3>
      <dl className="issue-facts">
        <div><dt>Category</dt><dd>{issue.category}</dd></div>
        <div><dt>Priority</dt><dd>{issue.priority}</dd></div>
        <div><dt>Status</dt><dd><StatusBadge status={issue.status} /></dd></div>
        <div><dt>Reported date</dt><dd><IssueDate value={issue.createdAt} /></dd></div>
      </dl>
      <Link to={issuePath} aria-label={`View issue ${issue.ticketId}`}>View issue</Link>
      <details className="issue-section" ref={disclosureRef} onToggle={(event) => syncHistory(event.currentTarget.open)}>
        <summary ref={summaryRef} onClick={toggleHistory} aria-label={`Repair notes and timeline for ticket ${issue.ticketId}`}>
          Repair notes and timeline
        </summary>
        {error ? (
          <HistoryError message={error} onRetry={() => {
            summaryRef.current?.focus();
            loadDetails();
          }} />
        ) : !details ? (
          <p role="status">Loading repair history…</p>
        ) : (
          <>
            <h4>Repair notes</h4>
            <p className="issue-text">{details.repairNotes || 'No repair notes recorded.'}</p>
            <IssueTimeline timeline={details.timeline} currentUser={user}
              headingId={`equipment-timeline-${issue._id}`} headingAs="h4" />
          </>
        )}
      </details>
    </li>
  );
}
