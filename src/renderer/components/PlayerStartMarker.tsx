import React from 'react'

interface PlayerStartMarkerProps {
  width: number;
  height: number;
  style?: React.CSSProperties;
  title?: string;
}

/** Stands for the player's starting position, in the map editor and the world's chunks. */
const PlayerStartMarker: React.FC<PlayerStartMarkerProps> = ({ width, height, style, title }) => (
  <div title={title} style={{
    width,
    height,
    boxSizing: 'border-box',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'rgba(0, 255, 100, 0.35)',
    border: '1px solid #00ff64',
    color: '#fff',
    fontFamily: 'sans-serif',
    fontSize: Math.max(6, height * 0.6),
    lineHeight: 1,
    ...style
  }}>
    P
  </div>
);

export default PlayerStartMarker;
