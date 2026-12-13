import React from 'react';
import PlaceholderPage from '../components/PlaceholderPage.jsx';

export default function Login() {
  return (
    <PlaceholderPage title="Sign in to LabFix" action={{ to: '/register', label: 'Go to registration' }}>
      Students, lab staff, and administrators will sign in here when account access is added.
      Use the navigation to preview the available pages.
    </PlaceholderPage>
  );
}
