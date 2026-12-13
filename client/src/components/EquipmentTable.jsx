import React from 'react';
import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge.jsx';

export default function EquipmentTable({ equipment, onEdit, editing }) {
  return (
    <div className="table-scroll" role="region" aria-label="Equipment results" tabIndex={0}>
      <table className="issue-table equipment-table">
        <caption className="equipment-visually-hidden">Laboratory equipment results</caption>
        <thead>
          <tr>
            <th scope="col">Equipment ID</th>
            <th scope="col">Name</th>
            <th scope="col">Category</th>
            <th scope="col">Location</th>
            <th scope="col">Status</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {equipment.map((item) => (
            <tr key={item._id}>
              <th scope="row">{item.equipmentId}</th>
              <td>{item.name}</td>
              <td>{item.category}</td>
              <td>{item.location}</td>
              <td><StatusBadge status={item.status} /></td>
              <td>
                <div className="equipment-table-actions">
                  <Link to={`/equipment/${encodeURIComponent(item._id)}/history`}
                    aria-label={`View history for ${item.name} (${item.equipmentId})`}>
                    History
                  </Link>
                  {onEdit && (
                    <button
                      className="logout-button"
                      type="button"
                      aria-label={`Edit ${item.name} (${item.equipmentId})`}
                      onClick={() => onEdit(item)}
                      disabled={editing}
                    >
                      Edit
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
