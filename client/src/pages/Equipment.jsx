import React, { useEffect, useRef, useState } from 'react';
import EquipmentForm, { equipmentStatuses } from '../components/EquipmentForm.jsx';
import EquipmentTable from '../components/EquipmentTable.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api, { getApiErrorMessage } from '../services/api.js';

export default function Equipment() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const heading = useRef(null);
  const [filters, setFilters] = useState({});
  const [options, setOptions] = useState({ categories: [], locations: [] });
  const [requestId, setRequestId] = useState(0);
  const [results, setResults] = useState({ loading: true, equipment: [], error: '' });
  const [editor, setEditor] = useState(null);
  const [success, setSuccess] = useState('');
  const hasFilters = Object.keys(filters).length > 0;

  useEffect(() => {
    const controller = new AbortController();
    setResults({ loading: true, equipment: [], error: '' });

    async function loadEquipment() {
      try {
        const { data } = await api.get('/equipment', { params: filters, signal: controller.signal });
        if (controller.signal.aborted) return;
        setResults({ loading: false, equipment: data.equipment, error: '' });
        if (!hasFilters) {
          setOptions({
            categories: [...new Set(data.equipment.map((item) => item.category).filter(Boolean))].sort(),
            locations: [...new Set(data.equipment.map((item) => item.location).filter(Boolean))].sort(),
          });
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        setResults({
          loading: false,
          equipment: [],
          error: getApiErrorMessage(error, 'Unable to load equipment. Try again.'),
        });
      }
    }

    loadEquipment();
    return () => controller.abort();
  }, [filters, hasFilters, requestId]);

  function applyFilters(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const values = [...fields].map(([name, value]) => [name, value.trim()]);
    setFilters(Object.fromEntries(values.filter(([, value]) => value)));
  }

  function refresh() {
    setRequestId((id) => id + 1);
  }

  function openEditor(item) {
    if (!isAdmin) return;
    setSuccess('');
    setEditor({ item });
  }

  function closeEditor() {
    setEditor(null);
    heading.current?.focus();
  }

  function handleSaved(message) {
    closeEditor();
    setSuccess(message);
    refresh();
  }

  return (
    <section className="equipment-page" aria-labelledby="equipment-heading">
      <div className="equipment-heading">
        <h1 id="equipment-heading" ref={heading} tabIndex={-1}>Laboratory equipment</h1>
        {isAdmin && (
          <button className="auth-submit" type="button" onClick={() => openEditor()} disabled={Boolean(editor)}>
            Add Equipment
          </button>
        )}
      </div>

      {isAdmin && editor && <EquipmentForm item={editor.item} onCancel={closeEditor} onSaved={handleSaved} />}
      {success && <p className="auth-success equipment-feedback" role="status">{success}</p>}

      <div className="equipment-panel">
        <form aria-label="Equipment filters" onSubmit={applyFilters} onReset={() => setFilters({})}>
          <div className="equipment-fields">
            <label className="equipment-field">
              Search
              <input type="search" name="search" placeholder="Name or equipment ID" />
            </label>
            <label className="equipment-field">
              Category
              <input name="category" list="equipment-categories" placeholder="All categories" />
              <datalist id="equipment-categories">
                {options.categories.map((category) => <option value={category} key={category} />)}
              </datalist>
            </label>
            <label className="equipment-field">
              Location
              <input name="location" list="equipment-locations" placeholder="All locations" />
              <datalist id="equipment-locations">
                {options.locations.map((location) => <option value={location} key={location} />)}
              </datalist>
            </label>
            <label className="equipment-field">
              Status
              <select name="status" defaultValue="">
                <option value="">All statuses</option>
                {equipmentStatuses.map((status) => <option key={status}>{status}</option>)}
              </select>
            </label>
          </div>
          <div className="auth-actions">
            <button className="auth-submit" type="submit">Apply filters</button>
            <button className="logout-button" type="reset">Clear filters</button>
          </div>
        </form>

        <div className="equipment-results" aria-busy={results.loading}>
          {results.loading ? (
            <p className="table-empty" role="status">Loading equipment…</p>
          ) : results.error ? (
            <div>
              <p className="auth-error equipment-feedback" role="alert">{results.error}</p>
              <button className="logout-button" type="button" onClick={refresh}>Try again</button>
            </div>
          ) : results.equipment.length === 0 ? (
            <p className="table-empty" role="status">
              {hasFilters ? 'No equipment matches your filters.' : 'No equipment has been added yet.'}
            </p>
          ) : (
            <>
              <p className="equipment-count" role="status">
                {results.equipment.length} {results.equipment.length === 1 ? 'item' : 'items'}
              </p>
              <EquipmentTable equipment={results.equipment} onEdit={isAdmin ? openEditor : undefined} editing={Boolean(editor)} />
            </>
          )}
        </div>
      </div>
    </section>
  );
}
