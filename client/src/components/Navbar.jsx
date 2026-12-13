import React from 'react';
import { Link } from 'react-router-dom';

function Navbar({ menuOpen, onMenuToggle }) {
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
      <span className="guest-label">Guest</span>
    </header>
  );
}

export default Navbar;
