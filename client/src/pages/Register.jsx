import React from 'react';
import PlaceholderPage from '../components/PlaceholderPage.jsx';

export default function Register() {
  return (
    <PlaceholderPage title="Student registration" action={{ to: '/login', label: 'Go to sign-in' }}>
      Students will create an account here to report equipment problems and follow their issues.
    </PlaceholderPage>
  );
}
