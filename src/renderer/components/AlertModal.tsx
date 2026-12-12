import React from 'react'

interface AlertModalProps {
  message: string;
  onClose: () => void;
}

const AlertModal: React.FC<AlertModalProps> = ({ message, onClose }) => {
  return (
    <div className="modal-overlay" style={{ zIndex: 4000 }}>
      <div className="modal-content" style={{ width: '380px' }}>
        <div className="modal-body" style={{ whiteSpace: 'pre-wrap' }}>
          {message}
        </div>
        <div className="modal-actions">
          <button onClick={onClose} autoFocus>OK</button>
        </div>
      </div>
    </div>
  );
};

export default AlertModal;
