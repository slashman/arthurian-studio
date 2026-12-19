import React, { useEffect, useRef } from 'react'
import { createMaskMarker, Metatile, METATILES } from '../metatiles'
import PlayerStartMarker from './PlayerStartMarker'

interface MetatilePickerProps {
  selected: Metatile;
  onSelect: (metatile: Metatile) => void;
  /** The floor the metatiles are placed on. */
  floor: number;
  /** Whether the floor has the layers that walls, windows and air are made of. */
  hasMaskLayers: boolean;
}

const SWATCH_SIZE = 16;
const SWATCH_SCALE = 2;

const STYLES = {
  container: { flexGrow: 1, minHeight: 0, overflowY: 'auto', background: '#252526' } as React.CSSProperties,
  header: { padding: '10px 15px', fontSize: '0.8rem', borderBottom: '1px solid #333', background: '#1e1e1e' } as React.CSSProperties,
  list: { padding: '10px' } as React.CSSProperties,
  item: (active: boolean) => ({ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px', marginBottom: '5px', borderRadius: '4px', cursor: 'pointer', background: active ? '#094771' : '#37373d', outline: active ? '1px solid #007acc' : 'none' }) as React.CSSProperties,
  swatch: { flexShrink: 0, background: '#111', border: '1px solid #444' } as React.CSSProperties,
  name: { fontWeight: 'bold', fontSize: '0.85rem' } as React.CSSProperties,
  description: { color: '#aaa', fontSize: '0.75rem' } as React.CSSProperties,
  unavailable: { padding: '5px 5px 15px', fontSize: '0.8rem', color: '#888' } as React.CSSProperties
};

/** A metatile as it looks in the map. */
const Swatch: React.FC<{ metatile: Metatile }> = ({ metatile }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (metatile.isSolid) ctx.drawImage(createMaskMarker('SolidTiles', SWATCH_SIZE, SWATCH_SIZE, SWATCH_SCALE), 0, 0);
    if (metatile.isOpaque) ctx.drawImage(createMaskMarker('OpaqueTiles', SWATCH_SIZE, SWATCH_SIZE, SWATCH_SCALE), 0, 0);
  }, [metatile]);

  return <canvas ref={canvasRef} width={SWATCH_SIZE * SWATCH_SCALE} height={SWATCH_SIZE * SWATCH_SCALE} style={STYLES.swatch} />;
};

/** The palette of the special stamp tool. */
const MetatilePicker: React.FC<MetatilePickerProps> = ({ selected, onSelect, floor, hasMaskLayers }) => {
  const renderItem = (metatile: Metatile, swatch: React.ReactNode) => (
    <div key={metatile.name} onClick={() => onSelect(metatile)} style={STYLES.item(metatile === selected)}>
      {swatch}
      <div>
        <div style={STYLES.name}>{metatile.name}</div>
        {metatile.description && <div style={STYLES.description}>{metatile.description}</div>}
      </div>
    </div>
  );

  return (
    <div style={STYLES.container}>
      <div style={STYLES.header}>Special tiles for Floor {floor}</div>
      <div style={STYLES.list}>
        {hasMaskLayers ? (
          METATILES.filter(m => !m.isPlayerStart).map(metatile => renderItem(metatile, <Swatch metatile={metatile} />))
        ) : (
          <div style={STYLES.unavailable}>
            This floor doesn't have both a SolidTiles and an OpaqueTiles layer, so there's nowhere to place walls, windows or air.
          </div>
        )}
        {floor === 1 ? (
          METATILES.filter(m => m.isPlayerStart).map(metatile => renderItem(
            metatile,
            <PlayerStartMarker width={SWATCH_SIZE * SWATCH_SCALE} height={SWATCH_SIZE * SWATCH_SCALE} style={{ flexShrink: 0 }} />
          ))
        ) : (
          <div style={STYLES.unavailable}>
            The player always starts on Floor 1. Select one of its layers to set the starting position.
          </div>
        )}
      </div>
    </div>
  );
};

export default MetatilePicker;
