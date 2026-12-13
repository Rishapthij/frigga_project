import React from 'react';
import { NavLink } from 'react-router-dom';

const sections = [
  {
    label: 'Account',
    links: [
      { to: '/login', label: 'Sign in' },
      { to: '/register', label: 'Register' },
    ],
  },
  {
    label: 'Dashboards',
    links: [
      { to: '/student', label: 'Student' },
      { to: '/staff', label: 'Lab staff' },
      { to: '/admin', label: 'Admin' },
    ],
  },
  {
    label: 'Laboratory',
    links: [
      { to: '/equipment', label: 'Equipment' },
      { to: '/report-issue', label: 'Report an issue' },
    ],
  },
];

function Sidebar({ open, onNavigate }) {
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
