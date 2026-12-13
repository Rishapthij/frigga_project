import React, { useState } from 'react';
import api, { getApiErrorMessage } from '../services/api.js';

export const equipmentStatuses = ['Available', 'Under Maintenance', 'Not Working'];

const textFields = [
  { name: 'equipmentId', label: 'Equipment ID', required: true },
  { name: 'name', label: 'Name', required: true },
  { name: 'category', label: 'Category', required: true },
  { name: 'location', label: 'Location', required: true },
  { name: 'equipmentNumber', label: 'Equipment number (optional)' },
];

export default function EquipmentForm({ item, onCancel, onSaved }) {
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const values = Object.fromEntries(
      [...formData].map(([name, value]) => [name, value.trim()]),
    );
    const missing = textFields.find(({ name, required }) => required && !values[name]);
    if (missing) {
      setError(`Enter a value for ${missing.label}.`);
      return;
    }
    if (!equipmentStatuses.includes(values.status)) {
      setError('Select a valid equipment status.');
      return;
    }

    const changes = item ? Object.fromEntries(
      Object.entries(values).filter(([name, value]) => value !== (item[name] ?? '')),
    ) : values;

    if (item && Object.keys(changes).length === 0) {
      setError('Change at least one field before saving.');
      return;
    }

    setError('');
    setSaving(true);
    try {
      const { data } = item
        ? await api.put(`/equipment/${item._id}`, changes)
        : await api.post('/equipment', values);
      onSaved(data.message);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Unable to save this equipment. Try again.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="equipment-panel" aria-labelledby="equipment-form-heading">
      <h2 id="equipment-form-heading">{item ? 'Edit equipment' : 'Add equipment'}</h2>
      <form onSubmit={handleSubmit} noValidate>
        <fieldset className="equipment-fields" disabled={saving}>
          <legend className="equipment-visually-hidden">Equipment details</legend>
          {textFields.map(({ name, label, required }) => (
            <label className="equipment-field" key={name}>
              {label}
              <input name={name} required={required} defaultValue={item?.[name] ?? ''} autoFocus={name === 'equipmentId'} />
            </label>
          ))}
          <label className="equipment-field">
            Status
            <select name="status" defaultValue={item?.status ?? 'Available'}>
              {equipmentStatuses.map((status) => <option key={status}>{status}</option>)}
            </select>
          </label>
        </fieldset>
        {error && <p className="auth-error equipment-feedback" role="alert">{error}</p>}
        <div className="auth-actions">
          <button className="auth-submit" type="submit" disabled={saving}>
            {saving ? 'Saving…' : item ? 'Save changes' : 'Add equipment'}
          </button>
          <button className="logout-button" type="button" onClick={onCancel} disabled={saving}>Cancel</button>
        </div>
      </form>
    </section>
  );
}
