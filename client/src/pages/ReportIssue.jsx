import React from 'react';
import PlaceholderPage from '../components/PlaceholderPage.jsx';

export default function ReportIssue() {
  return (
    <PlaceholderPage title="Report an issue" action={{ to: '/equipment', label: 'Go to equipment' }}>
      Students will select an equipment item, describe the problem, and submit a report here.
      LabFix will check for an existing active issue before creating a new one.
    </PlaceholderPage>
  );
}
