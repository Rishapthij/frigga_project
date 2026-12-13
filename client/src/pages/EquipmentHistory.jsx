import React from 'react';
import { useParams } from 'react-router-dom';
import PlaceholderPage from '../components/PlaceholderPage.jsx';

export default function EquipmentHistory() {
  const { id } = useParams();

  return (
    <PlaceholderPage title="Equipment history" action={{ to: '/equipment', label: 'Back to equipment' }}>
      Reported issues, status changes, and repair notes for equipment <strong>{id}</strong> will appear here.
    </PlaceholderPage>
  );
}
