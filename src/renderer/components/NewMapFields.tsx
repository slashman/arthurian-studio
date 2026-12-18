import React from 'react'
import { useMaxFloors } from '../hooks/useMaxFloors'

interface NewMapFieldsProps {
  filename: string;
  floors: number;
  onChangeFilename: (filename: string) => void;
  onChangeFloors: (floors: number) => void;
}

const STYLES = {
  formGroup: { marginBottom: '15px' } as React.CSSProperties,
  label: { display: 'block', marginBottom: '5px', fontSize: '0.9rem' } as React.CSSProperties,
  input: { width: '100%', padding: '8px', boxSizing: 'border-box' } as React.CSSProperties
};

/** Adds the .json extension to a map filename typed without it. */
export const withMapExtension = (filename: string) => filename.toLowerCase().endsWith('.json') ? filename : `${filename}.json`;

/** The inputs to describe a new map file. */
const NewMapFields: React.FC<NewMapFieldsProps> = ({ filename, floors, onChangeFilename, onChangeFloors }) => {
  const maxFloors = useMaxFloors();

  return (
    <>
      <div style={STYLES.formGroup}>
        <label style={STYLES.label}>Filename</label>
        <input
          style={STYLES.input}
          placeholder="e.g. dungeon1.json"
          value={filename}
          onChange={(e) => onChangeFilename(e.target.value)}
        />
      </div>
      <div style={STYLES.formGroup}>
        <label style={STYLES.label}>Number of Floors</label>
        <input
          style={STYLES.input}
          type="number"
          min={1}
          max={maxFloors}
          value={floors}
          onChange={(e) => onChangeFloors(Math.min(maxFloors, Math.max(1, parseInt(e.target.value) || 1)))}
        />
      </div>
    </>
  );
};

export default NewMapFields;
