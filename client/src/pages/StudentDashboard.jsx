import React from 'react';
import PlaceholderPage from '../components/PlaceholderPage.jsx';

export default function StudentDashboard() {
  return (
    <PlaceholderPage title="Student dashboard" action={{ to: '/report-issue', label: 'Go to issue reporting' }}>
      Students will see their submitted issues and follow their repair status here.
    </PlaceholderPage>
  );
}
