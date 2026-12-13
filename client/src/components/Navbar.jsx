import React from 'react';
import { Link } from 'react-router-dom';
import { dashboards } from '../context/AuthContext.jsx';

function Navbar({ menuOpen, onMenuToggle, user, onLogout }) {
  return (
    <header className="navbar">
      <div className="navbar-start">
        <button
          className="menu-button"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="app-sidebar"
          onClick={onMenuToggle}
        >
          <span className="menu-icon" aria-hidden="true" />
          Menu
        </button>
        <Link className="brand" to="/">
          <span className="brand-mark" aria-hidden="true">LF</span>
          LabFix
        </Link>
      </div>
      {user ? (
        <div className="navbar-account">
          <div className="navbar-identity">
            <strong>{user.name}</strong>
            <span>{dashboards[user.role].label}</span>
          </div>
          <button className="logout-button" type="button" onClick={onLogout}>Log out</button>
        </div>
      ) : (
        <span className="guest-label">Guest</span>
      )}
    </header>
  );
}

export default Navbar;
