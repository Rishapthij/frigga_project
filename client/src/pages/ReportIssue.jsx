import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getApiErrorMessage } from '../services/api.js';

const priorities = ['Low', 'Medium', 'High'];

function isObjectId(value) {
  return typeof value === 'string' && value.length === 24 && !/[^0-9a-fA-F]/.test(value);
}

export default function ReportIssue() {
  const navigate = useNavigate();
  const mounted = useRef(false);
  const [equipment, setEquipment] = useState([]);
  const [loadingEquipment, setLoadingEquipment] = useState(true);
  const [equipmentError, setEquipmentError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [saving, setSaving] = useState(false);
  const submitDisabled = saving || feedback?.saveUnconfirmed;

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoadingEquipment(true);
    setEquipmentError('');

    async function loadEquipment() {
      try {
        const { data } = await api.get('/equipment', { signal: controller.signal });
        if (controller.signal.aborted) return;

        const items = data?.equipment;
        if (!Array.isArray(items) || !items.every((item) =>
          isObjectId(item?._id) &&
          typeof item.name === 'string' && typeof item.equipmentId === 'string')) {
          setEquipmentError('The server returned an invalid equipment list. Try loading equipment again.');
          return;
        }
        setEquipment(items);
      } catch (error) {
        if (!controller.signal.aborted) {
          setEquipmentError(getApiErrorMessage(error, 'Unable to load equipment. Try again.'));
        }
      } finally {
        if (!controller.signal.aborted) setLoadingEquipment(false);
      }
    }

    loadEquipment();
    return () => controller.abort();
  }, [attempt]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitDisabled) return;

    const fields = new FormData(event.currentTarget);
    const equipmentId = fields.get('equipmentId');
    const category = fields.get('category').trim();
    const description = fields.get('description').trim();
    const priority = fields.get('priority');

    if (!equipment.some((item) => item._id === equipmentId)) {
      setFeedback({ message: 'Select an equipment item.' });
      return;
    }
    if (!category || category.length > 100) {
      setFeedback({ message: 'Enter a category of up to 100 characters.' });
      return;
    }
    if (!description || description.length > 2000) {
      setFeedback({ message: 'Enter a description of up to 2,000 characters.' });
      return;
    }
    if (!priorities.includes(priority)) {
      setFeedback({ message: 'Select a priority.' });
      return;
    }

    setFeedback(null);
    setSaving(true);
    try {
      const { data } = await api.post('/issues', { equipmentId, category, description, priority });
      if (!mounted.current) return;

      const issueId = data?.issue?._id;
      if (!isObjectId(issueId)) {
        setFeedback({
          message: 'Your report may have been saved, but LabFix could not open it. Contact lab staff to confirm it was received.',
          saveUnconfirmed: true,
        });
        return;
      }
      navigate(`/issues/${encodeURIComponent(issueId)}`, { replace: true, state: { reported: true } });
    } catch (error) {
      if (!mounted.current) return;
      const { status, data } = error.response ?? {};
      if (status === 409 && data?.code === 'ACTIVE_ISSUE_EXISTS') {
        setFeedback({
          message: getApiErrorMessage(error, 'An active issue already exists for this equipment and category.'),
          existingId: data.issue?._id,
        });
      } else if (status === 503) {
        setFeedback({ message: 'Issue reporting is temporarily unavailable. Your draft is still here. Try again shortly.' });
      } else {
        setFeedback({ message: getApiErrorMessage(error, 'Unable to report this issue. Try again.') });
      }
    } finally {
      if (mounted.current) setSaving(false);
    }
  }

  return (
    <section className="page-card" aria-labelledby="report-issue-heading">
      <h1 id="report-issue-heading">Report an issue</h1>
      {loadingEquipment ? (
        <p role="status">Loading equipment…</p>
      ) : equipmentError || equipment.length === 0 ? (
        <>
          <p role={equipmentError ? 'alert' : 'status'} className={equipmentError ? 'auth-error' : undefined}>
            {equipmentError || 'There is no equipment to report yet.'}
          </p>
          <div className="auth-actions">
            <button className="logout-button" type="button" onClick={() => setAttempt((value) => value + 1)}>
              {equipmentError ? 'Try again' : 'Refresh equipment'}
            </button>
          </div>
        </>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <fieldset className="equipment-fields issue-form-fields" disabled={saving}>
            <legend className="equipment-visually-hidden">Issue report</legend>
            <label className="equipment-field">
              Equipment
              <select name="equipmentId" defaultValue="" required>
                <option value="">Select equipment</option>
                {equipment.map((item) => (
                  <option key={item._id} value={item._id}>{item.name} ({item.equipmentId})</option>
                ))}
              </select>
            </label>
            <label className="equipment-field">
              Category
              <input name="category" maxLength={100} required />
            </label>
            <label className="equipment-field">
              Description
              <textarea name="description" rows={5} maxLength={2000} required />
            </label>
            <label className="equipment-field">
              Priority
              <select name="priority" defaultValue="" required>
                <option value="">Select priority</option>
                {priorities.map((priority) => <option key={priority}>{priority}</option>)}
              </select>
            </label>
          </fieldset>
          {feedback && (
            <div>
              <p className="auth-error" role="alert">{feedback.message}</p>
              {isObjectId(feedback.existingId) && (
                <Link className="page-action" to={`/issues/${encodeURIComponent(feedback.existingId)}`}>
                  View existing issue
                </Link>
              )}
            </div>
          )}
          <button className="auth-submit" type="submit" disabled={submitDisabled}>
            {saving ? 'Submitting…' : 'Submit report'}
          </button>
        </form>
      )}
    </section>
  );
}
