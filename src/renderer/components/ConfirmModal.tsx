import React from 'react'

interface ConfirmModalProps {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}

const ConfirmModal: React.FC<ConfirmModalProps> = ({ message, onConfirm, onCancel }) => {
  return (
    <div className="modal-overlay" style={{ zIndex: 4000 }}>
      <div className="modal-content" style={{ width: '380px' }}>
        <div className="modal-body" style={{ whiteSpace: 'pre-wrap' }}>
          {message}
        </div>
        <div className="modal-actions">
          <button onClick={onCancel} style={{ backgroundColor: '#444' }}>Cancel</button>
          <button onClick={onConfirm} autoFocus>OK</button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;
