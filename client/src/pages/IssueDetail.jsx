import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import IssueTimeline, { IssueDate, issueUserLabel } from '../components/IssueTimeline.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api, { getApiErrorMessage } from '../services/api.js';

const nextStatus = { Pending: 'In Progress', 'In Progress': 'Resolved' };

function isObjectId(value) {
  return typeof value === 'string' && /^[0-9a-fA-F]{24}$/.test(value);
}

function isIssueDetails(item, id) {
  return isObjectId(id) && isObjectId(item?._id) && item._id.toLowerCase() === id.toLowerCase() &&
    ['ticketId', 'status', 'category', 'priority', 'description'].every(
      (field) => typeof item[field] === 'string' && item[field].trim(),
    ) && Number.isSafeInteger(item.revision) && item.revision >= 0 &&
    (item.repairNotes == null || typeof item.repairNotes === 'string') &&
    (item.timeline == null || Array.isArray(item.timeline));
}

function confirmsRepair(updated, { previousStatus, timelineLength, changes, actorId }) {
  if (updated.revision !== changes.revision + 1 || updated.status !== (changes.status ?? previousStatus)) {
    return false;
  }

  const expected = [];
  if (changes.status) {
    expected.push({ action: 'STATUS_CHANGED', previousStatus, newStatus: changes.status });
  }
  if (changes.repairNote) expected.push({ action: 'NOTE_ADDED', repairNote: changes.repairNote });

  // A higher revision or matching text in older notes does not confirm this update.
  const entries = updated.timeline?.slice(timelineLength) ?? [];
  return entries.length === expected.length && entries.every((entry, index) => (
    isObjectId(actorId) && isObjectId(entry?.actor) && entry.actor.toLowerCase() === actorId.toLowerCase() &&
    typeof entry.timestamp === 'string' && Number.isFinite(Date.parse(entry.timestamp)) &&
    Object.entries(expected[index]).every(([field, value]) => entry[field] === value)
  ));
}

export default function IssueDetail() {
  const { id } = useParams();
  const { state } = useLocation();
  return <IssueDetails key={id} id={id} reported={state?.reported} />;
}

function IssueDetails({ id, reported }) {
  const { user } = useAuth();
  const canEdit = user?.role === 'staff' || user?.role === 'admin';
  const mounted = useRef(false);
  const issueHeading = useRef(null);
  const repairHeading = useRef(null);
  const repairNoteField = useRef(null);
  const [issue, setIssue] = useState(null);
  const [equipment, setEquipment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [repairRequest, setRepairRequest] = useState('');
  const [status, setStatus] = useState('');
  const [repairNote, setRepairNote] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [unconfirmedUpdate, setUnconfirmedUpdate] = useState(null);
  const [draftMessage, setDraftMessage] = useState('');
  const repairBusy = Boolean(repairRequest);
  const issuePath = `/issues/${encodeURIComponent(id)}`;
  const equipmentReference = issue?.equipment;
  const equipmentId = typeof equipmentReference === 'string' ? equipmentReference : equipmentReference?._id;
  const hasEquipmentName = typeof equipmentReference?.name === 'string' && Boolean(equipmentReference.name.trim());
  const allowedStatus = Object.hasOwn(nextStatus, issue?.status) ? nextStatus[issue.status] : '';
  const canReconcile = unconfirmedUpdate && issue?.revision > unconfirmedUpdate.changes.revision + 1;
  const hasLocalDraft = unconfirmedUpdate && !unconfirmedUpdate.draftDiscarded;
  const canDiscardDraft = hasLocalDraft && unconfirmedUpdate.checkedRevision === unconfirmedUpdate.changes.revision;

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');

    async function loadIssue() {
      try {
        const { data } = await api.get(issuePath, { signal: controller.signal });
        if (controller.signal.aborted) return;

        const item = data?.issue;
        if (!isIssueDetails(item, id)) {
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
  }, [id, issuePath, attempt]);

  useEffect(() => {
    if (!isObjectId(equipmentId) || hasEquipmentName) return;
    const controller = new AbortController();

    async function loadEquipment() {
      try {
        const { data } = await api.get(`/equipment/${encodeURIComponent(equipmentId)}`, { signal: controller.signal });
        const item = data?.equipment;
        if (!controller.signal.aborted && isObjectId(item?._id) &&
          item._id.toLowerCase() === equipmentId.toLowerCase()) {
          setEquipment(item);
        }
      } catch {
        // Keep the issue visible even when the equipment lookup fails.
      }
    }

    loadEquipment();
    return () => controller.abort();
  }, [equipmentId, hasEquipmentName]);

  function refreshIssue() {
    setLoading(true);
    setAttempt((value) => value + 1);
  }

  function clearRepairDraft() {
    setStatus('');
    setRepairNote('');
    setUnconfirmedUpdate(null);
    setDraftMessage('');
  }

  function finishRepair(updated) {
    setIssue(updated);
    clearRepairDraft();
    setFeedback({ message: 'Issue updated.' });
  }

  async function confirmRepair(submission) {
    setRepairRequest('checking');
    let checkedRevision;
    try {
      const { data } = await api.get(issuePath);
      if (!mounted.current) return;

      const latest = data?.issue;
      if (data?.success === true && isIssueDetails(latest, id)) {
        if (confirmsRepair(latest, submission)) {
          finishRepair(latest);
          return;
        }
        setIssue(latest);
        checkedRevision = latest.revision;
      }
    } catch {
      // Keep the submitted draft available if the outcome cannot be verified.
    }

    if (!mounted.current) return;
    setUnconfirmedUpdate({ ...submission, checkedRevision });
    setFeedback({
      error: true,
      message: submission.draftDiscarded
        ? 'The local draft was discarded. The server update is still unconfirmed, so Save remains unavailable.'
        : 'LabFix could not confirm whether the update was saved. Your repair draft is still here. Use Check update status to look for the saved update.',
    });
  }

  async function checkUpdateStatus() {
    if (repairBusy || loading || !unconfirmedUpdate) return;
    repairHeading.current?.focus();
    try {
      await confirmRepair(unconfirmedUpdate);
    } finally {
      if (mounted.current) setRepairRequest('');
    }
  }

  function reconcileRepair() {
    if (!canEdit || !canReconcile || repairBusy || loading) return;
    repairHeading.current?.focus();
    clearRepairDraft();
    setFeedback({ message: 'Local repair draft cleared.' });
  }

  async function copyRepairNote() {
    if (!canEdit || !hasLocalDraft || !repairNote || repairBusy || loading) return;
    try {
      await navigator.clipboard.writeText(repairNote);
      if (mounted.current) setDraftMessage('Repair note copied.');
    } catch {
      if (!mounted.current) return;
      repairNoteField.current?.focus();
      repairNoteField.current?.select();
      setDraftMessage('Use your browser’s copy command to copy the selected repair note.');
    }
  }

  function discardLocalDraft() {
    if (!canEdit || !canDiscardDraft || repairBusy || loading) return;
    repairHeading.current?.focus();
    setStatus('');
    setRepairNote('');
    setDraftMessage('');
    setUnconfirmedUpdate({ ...unconfirmedUpdate, draftDiscarded: true });
    setFeedback({
      error: true,
      message: 'The local draft was discarded. The server update is still unconfirmed, so Save remains unavailable.',
    });
  }

  async function saveRepair(event) {
    event.preventDefault();
    if (!canEdit || !issue || loading || repairBusy || error || unconfirmedUpdate) return;

    const note = repairNote.trim();
    if (status && status !== allowedStatus) {
      setFeedback({ error: true, message: 'Select the next available status.' });
      return;
    }
    if (!status && !note) {
      setFeedback({ error: true, message: 'Choose a status change or enter a repair note.' });
      return;
    }
    if (note.length > 2000) {
      setFeedback({ error: true, message: 'Repair notes must fit within 2,000 characters.' });
      return;
    }

    const changes = { revision: issue.revision };
    if (status) changes.status = status;
    if (note) changes.repairNote = note;
    const submission = { previousStatus: issue.status, timelineLength: issue.timeline?.length ?? 0, changes, actorId: user.id };
    repairHeading.current?.focus();
    setRepairRequest('saving');
    setFeedback(null);
    try {
      const { data } = await api.patch(issuePath, changes);
      if (!mounted.current) return;

      const updated = data?.issue;
      if (data?.success === true && isIssueDetails(updated, id) && confirmsRepair(updated, submission)) {
        finishRepair(updated);
        refreshIssue();
      } else {
        await confirmRepair(submission);
      }
    } catch (requestError) {
      if (!mounted.current) return;
      if (requestError.response?.status === 409) {
        setStatus('');
        setFeedback({
          error: true,
          message: 'The issue was updated elsewhere or the selected transition is no longer valid. Review the latest details before saving again.',
        });
        refreshIssue();
      } else if (!requestError.response || requestError.response.status >= 500) {
        await confirmRepair(submission);
      } else {
        setFeedback({ error: true, message: getApiErrorMessage(requestError, 'Unable to save this update. Try again.') });
      }
    } finally {
      if (mounted.current) setRepairRequest('');
    }
  }

  const equipmentMatches = isObjectId(equipmentId) && equipment?._id.toLowerCase() === equipmentId.toLowerCase();
  const equipmentDetails = hasEquipmentName ? equipmentReference : equipmentMatches ? equipment : null;
  const equipmentName = typeof equipmentDetails?.name === 'string' ? equipmentDetails.name : '';
  const equipmentCode = typeof equipmentDetails?.equipmentId === 'string' ? equipmentDetails.equipmentId : '';
  const equipmentLabel = equipmentName && equipmentCode ? `${equipmentName} (${equipmentCode})` :
    equipmentName || equipmentCode || (typeof equipmentId === 'string' && equipmentId) || 'Unavailable';
  const hasTimelineNotes = issue?.timeline?.some((entry) =>
    entry?.action === 'NOTE_ADDED' && typeof entry.repairNote === 'string' && entry.repairNote.trim());

  return (
    <section className="page-card" aria-labelledby="issue-detail-heading">
      <h1 id="issue-detail-heading" ref={issueHeading} tabIndex={-1}>Issue details</h1>
      {reported && <p className="auth-success" role="status">Issue reported successfully.</p>}
      {loading && <p role="status">{issue ? 'Refreshing issue…' : 'Loading issue…'}</p>}
      {error && (
        <div className="issue-section">
          <p className="auth-error" role="alert">{error}</p>
          <div className="auth-actions">
            <button className="logout-button" type="button" onClick={() => {
              issueHeading.current?.focus();
              refreshIssue();
            }}>Try again</button>
          </div>
        </div>
      )}
      {issue && (
        <>
          <dl className="issue-facts">
            <div><dt>Ticket</dt><dd>{issue.ticketId}</dd></div>
            <div><dt>Status</dt><dd><StatusBadge status={issue.status} /></dd></div>
            <div><dt>Equipment</dt><dd>{equipmentLabel}</dd></div>
            <div><dt>Category</dt><dd>{issue.category}</dd></div>
            <div><dt>Priority</dt><dd>{issue.priority}</dd></div>
            <div><dt>Reported date</dt><dd><IssueDate value={issue.createdAt} /></dd></div>
            <div><dt>Reported by</dt><dd>{issueUserLabel(issue.reportedBy, user)}</dd></div>
          </dl>
          <h2>Description</h2>
          <p className="issue-text">{issue.description}</p>
          <IssueTimeline timeline={issue.timeline} currentUser={user} />
          {issue.repairNotes && (hasTimelineNotes ? (
            <details className="issue-section">
              <summary>All repair notes</summary>
              <p className="issue-text">{issue.repairNotes}</p>
            </details>
          ) : (
            <section className="issue-section">
              <h2>Repair notes</h2>
              <p className="issue-text">{issue.repairNotes}</p>
            </section>
          ))}
          {canEdit && (
            <section className="issue-section" aria-labelledby="repair-heading">
              <h2 id="repair-heading" ref={repairHeading} tabIndex={-1}>Manage repair</h2>
              {feedback && (
                <p className={feedback.error ? 'auth-error' : 'auth-success'} role={feedback.error ? 'alert' : 'status'}>
                  {feedback.message}
                </p>
              )}
              {canReconcile && (
                <p id="repair-reconciliation-help">
                  A later revision is shown. Confirm only after you find your submitted update in the timeline.
                  This clears only your local draft. If you cannot find the update, keep the draft.
                </p>
              )}
              {canDiscardDraft && (
                <p id="repair-discard-help">
                  The last check returned the original revision. You can discard your local draft, but this does not resolve whether the server saved your update.
                </p>
              )}
              <form className="auth-form" onSubmit={saveRepair}>
                <fieldset className="equipment-fields issue-form-fields" disabled={repairBusy || loading || Boolean(error)}>
                  <legend className="equipment-visually-hidden">Repair update</legend>
                  {allowedStatus && (
                    <label className="equipment-field">
                      Status change
                      <select value={status} disabled={Boolean(unconfirmedUpdate)} onChange={(event) => setStatus(event.target.value)}>
                        <option value="">Keep current status</option>
                        <option>{allowedStatus}</option>
                      </select>
                    </label>
                  )}
                  <label className="equipment-field">
                    Repair note
                    <textarea ref={repairNoteField} rows={4} maxLength={2000} value={repairNote} readOnly={Boolean(unconfirmedUpdate)}
                      onChange={(event) => setRepairNote(event.target.value)} />
                  </label>
                </fieldset>
                <button className="auth-submit" type="submit" disabled={repairBusy || loading || Boolean(error) || Boolean(unconfirmedUpdate)}>
                  {repairRequest === 'saving' ? 'Saving…' : 'Save update'}
                </button>
                {unconfirmedUpdate && (
                  <button className="logout-button" type="button" disabled={repairBusy || loading} onClick={checkUpdateStatus}>
                    Check update status
                  </button>
                )}
                {canReconcile && (
                  <button className="logout-button" type="button" disabled={repairBusy || loading}
                    aria-describedby="repair-reconciliation-help" onClick={reconcileRepair}>
                    Confirm and clear draft
                  </button>
                )}
                {hasLocalDraft && repairNote && (
                  <button className="logout-button" type="button" disabled={repairBusy || loading} onClick={copyRepairNote}>
                    Copy repair note
                  </button>
                )}
                {canDiscardDraft && (
                  <button className="logout-button" type="button" disabled={repairBusy || loading}
                    aria-describedby="repair-discard-help" onClick={discardLocalDraft}>
                    Discard local draft
                  </button>
                )}
                {draftMessage && <p role="status">{draftMessage}</p>}
              </form>
              <div role="status">{repairRequest === 'checking' ? 'Checking update status…' : ''}</div>
            </section>
          )}
        </>
      )}
      <Link className="page-action" to="/issues">Back to issues</Link>
    </section>
  );
}
