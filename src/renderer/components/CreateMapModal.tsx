import React, { useState } from 'react'
import { Save, X } from 'lucide-react'
import { useAlert } from '../AlertContext'
import NewMapFields, { withMapExtension } from './NewMapFields'

interface CreateMapModalProps {
  onCancel: () => void;
  onConfirm: (filename: string, floors: number) => void;
}

const STYLES = {
  modalContent: { width: '350px' } as React.CSSProperties
};

const CreateMapModal: React.FC<CreateMapModalProps> = ({ onCancel, onConfirm }) => {
  const showAlert = useAlert();
  const [filename, setFilename] = useState('');
  const [floors, setFloors] = useState(1);

  const handleConfirm = () => {
    if (!filename) {
      showAlert('Please enter a filename.');
      return;
    }
    onConfirm(withMapExtension(filename), floors);
  };

  return (
    <div className="modal-overlay" style={{ zIndex: 2000 }}>
      <div className="modal-content" style={STYLES.modalContent}>
        <div className="modal-header">
          <h3>Create New Map File</h3>
        </div>

        <div className="modal-body">
          <NewMapFields
            filename={filename}
            floors={floors}
            onChangeFilename={setFilename}
            onChangeFloors={setFloors}
          />
        </div>

        <div className="modal-actions">
          <button onClick={onCancel} style={{ backgroundColor: '#444' }}>
            <X size={16} /> Cancel
          </button>
          <button onClick={handleConfirm}>
            <Save size={16} /> Create Map
          </button>
        </div>
      </div>
    </div>
  );
};

export default CreateMapModal;
