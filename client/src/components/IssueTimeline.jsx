import React from 'react';

const actionLabels = {
  CREATED: 'Issue reported',
  STATUS_CHANGED: 'Status changed',
  NOTE_ADDED: 'Repair note added',
};
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function timestamp(value) {
  const date = typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isNaN(date) ? Infinity : date;
}

export function IssueDate({ value }) {
  const date = timestamp(value);
  return Number.isFinite(date) ? <time dateTime={value}>{dateFormat.format(date)}</time> : 'Date unavailable';
}

export function issueUserLabel(reference, currentUser) {
  const id = typeof reference === 'string' ? reference : reference?._id;
  if (id && id === currentUser?.id) return 'You';
  if (typeof reference?.name === 'string' && reference.name.trim()) return reference.name;
  return typeof id === 'string' && id.trim() ? id : 'Unknown user';
}

export default function IssueTimeline({
  timeline, currentUser, headingId = 'issue-timeline-heading', headingAs: Heading = 'h2',
}) {
  const entries = (timeline ?? [])
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => typeof entry?.action === 'string' && Object.hasOwn(actionLabels, entry.action))
    .sort((a, b) => timestamp(a.entry.timestamp) - timestamp(b.entry.timestamp) || a.index - b.index);

  return (
    <section className="issue-section" aria-labelledby={headingId}>
      <Heading id={headingId}>Timeline</Heading>
      {entries.length === 0 ? <p>No timeline activity has been recorded.</p> : (
        <ol className="issue-timeline">
          {entries.map(({ entry, index }) => (
            <li key={index}>
              <strong>{actionLabels[entry.action]}</strong>
              <p className="issue-event-meta">
                {issueUserLabel(entry.actor, currentUser)} · <IssueDate value={entry.timestamp} />
              </p>
              {entry.action === 'STATUS_CHANGED' && typeof entry.newStatus === 'string' && (
                <p>
                  {typeof entry.previousStatus === 'string' && `${entry.previousStatus} → `}
                  {entry.newStatus}
                </p>
              )}
              {entry.action === 'NOTE_ADDED' && typeof entry.repairNote === 'string' && (
                <p className="issue-text">{entry.repairNote}</p>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
