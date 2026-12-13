import React from 'react';
import { NavLink } from 'react-router-dom';
import { dashboards } from '../context/AuthContext.jsx';

const guestSections = [
  {
    label: 'Account',
    links: [
      { to: '/login', label: 'Sign in' },
      { to: '/register', label: 'Register' },
    ],
  },
];

function Sidebar({ open, onNavigate, user }) {
  const sections = user ? [
    {
      label: 'Dashboard',
      links: [{ to: dashboards[user.role].path, label: dashboards[user.role].label }],
    },
    {
      label: 'Laboratory',
      links: user.role === 'student'
        ? [{ to: '/equipment', label: 'Equipment' }, { to: '/report-issue', label: 'Report an issue' }]
        : [{ to: '/equipment', label: 'Equipment' }],
    },
  ] : guestSections;

  return (
    <nav id="app-sidebar" className={open ? 'sidebar sidebar--open' : 'sidebar'} aria-label="Main navigation">
      {sections.map(({ label, links }) => (
        <div className="nav-group" key={label}>
          <p className="nav-heading">{label}</p>
          <ul>
            {links.map(({ to, label: linkLabel }) => (
              <li key={to}>
                <NavLink to={to} onClick={onNavigate}>{linkLabel}</NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export default Sidebar;
