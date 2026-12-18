import React, { useEffect, useRef, useState } from 'react'
import { drawMap } from '../drawMap'
import { useTilesetImages } from '../hooks/useTilesetImages'
import { LoadedMap } from '../loadMapFile'
import { ScenarioMap } from '../types/ScenarioEntityTypes'

/** A chunk next to the one being edited. */
export interface Neighbor {
  chunk: ScenarioMap;
  dx: number;
  dy: number;
  /** Uses the map file being edited, so it shows the edited map. */
  isSameFile: boolean;
  /** Undefined while loading, null if it couldn't be loaded. */
  map?: LoadedMap | null;
}

interface NeighborChunkProps {
  neighbor: Neighbor;
  /** Position and size of the chunk's cell. */
  style: React.CSSProperties;
  zoom: number;
  /** Size in pixels, at 1x, of the map being edited. */
  mapWidth: number;
  mapHeight: number;
  /** Visibility of the edited map's layers, by name. Other layers use the one in their file. */
  layerVisibility: Record<string, boolean>;
  /** Receives the canvas of a chunk with the same file, for the edited map to be copied to it. */
  mirrorRef: (canvas: HTMLCanvasElement | null) => void;
  onOpen: () => void;
}

const NO_PATHS = {};

const NeighborChunk: React.FC<NeighborChunkProps> = ({ neighbor, style, zoom, mapWidth, mapHeight, layerVisibility, mirrorRef, onOpen }) => {
  const { chunk, isSameFile, map } = neighbor;
  const [hovered, setHovered] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const images = useTilesetImages(!isSameFile && map ? map.tilesetPaths : NO_PATHS);

  const mapData = isSameFile ? null : map?.mapData;
  const width = mapData ? mapData.width * mapData.tilewidth : mapWidth;
  const height = mapData ? mapData.height * mapData.tileheight : mapHeight;

  useEffect(() => {
    if (!canvasRef.current || !mapData) return;
    drawMap(canvasRef.current, mapData, images, layer => layerVisibility[layer.name] ?? layer.visible !== false);
  }, [mapData, images, layerVisibility]);

  return (
    <div
      onClick={onOpen}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title={`Open chunk [${chunk.x}, ${chunk.y}]: ${chunk.name || chunk.filename}`}
      style={{ ...style, position: 'absolute', overflow: 'hidden', cursor: 'pointer' }}
    >
      {isSameFile || mapData ? (
        <canvas
          key={isSameFile ? 'mirror' : 'own'}
          ref={isSameFile ? mirrorRef : canvasRef}
          width={width}
          height={height}
          style={{
            display: 'block',
            width: width * zoom,
            height: height * zoom,
            imageRendering: 'pixelated',
            background: '#111',
            opacity: hovered ? 0.55 : 0.35
          }}
        />
      ) : (
        <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666' }}>
          {map === null ? `Could not load ${chunk.filename}` : 'Loading...'}
        </div>
      )}
    </div>
  );
};

export default NeighborChunk;
