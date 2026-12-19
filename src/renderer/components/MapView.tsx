import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { drawMap } from '../drawMap';
import { useTilesetImages } from '../hooks/useTilesetImages';
import { MapArea, snapToStroke } from '../tileSelection';
import { ScenarioMap, ScenarioPosition } from '../types/ScenarioEntityTypes';
import NeighborChunk, { Neighbor } from './NeighborChunk';
import PlayerStartMarker from './PlayerStartMarker';

// How much of the neighbors to the left and above shows when the chunk doesn't fit in the view
const NEIGHBOR_PEEK = 48;

interface MapViewProps {
  chunk: ScenarioMap;
  neighbors: Neighbor[];
  onOpenNeighbor: (neighbor: Neighbor) => void;
  /** Positions around the chunk, within the world, that have no chunk yet. */
  emptyCells: { x: number, y: number }[];
  onClickEmptyCell: (x: number, y: number) => void;
  mapData: any;
  tilesetPaths: Record<string, string>;
  visibleLayers: Record<number, boolean>;
  activeLayerIdx: number;
  zoom: number;
  /** Size in tiles of what the active tool places, if it's more than one. */
  stampSize?: { cols: number, rows: number } | null;
  /** Whether dragging selects an area, shown while this is on. */
  isSelecting: boolean;
  selectedArea: MapArea | null;
  /** In world tiles. Belongs to a chunk, not to its map file, so it's not drawn with the map. */
  playerStart?: ScenarioPosition;
  chunkSize: number;
  onCellClick: (lIdx: number, tIdx: number) => void;
  onMouseDown?: () => void;
  onMouseUp?: () => void;
}

const MapView: React.FC<MapViewProps> = ({ chunk, neighbors, onOpenNeighbor, emptyCells, onClickEmptyCell, mapData, tilesetPaths, visibleLayers, activeLayerIdx, zoom, stampSize, isSelecting, selectedArea, playerStart, chunkSize, onCellClick, onMouseDown, onMouseUp }) => {
  const { width, height, tilewidth, tileheight, layers } = mapData;
  const mapWidth = width * tilewidth;
  const mapHeight = height * tileheight;
  const [hoverPos, setHoverPos] = useState<{ col: number, row: number } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mirrorCanvases = useRef(new Map<string, HTMLCanvasElement>());
  const scroll = useRef({ left: 0, top: 0 });
  const lastView = useRef<{ x: number, y: number, zoom: number, mapWidth: number, mapHeight: number } | null>(null);
  const images = useTilesetImages(tilesetPaths);
  const isMouseDown = useRef(false);
  const strokeStart = useRef<{ col: number, row: number } | null>(null);

  // Keyed by its contents, as the layers change with every edit
  const visibilityKey = JSON.stringify(Object.fromEntries(layers.map((l: any, idx: number) => [l.name, !!visibleLayers[idx]])));
  const layerVisibility = useMemo(() => JSON.parse(visibilityKey), [visibilityKey]);

  // Draw map
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawMap(canvas, mapData, images, (_, lIdx) => visibleLayers[lIdx], zoom);

    // Neighbors with the same map file show the edits too
    mirrorCanvases.current.forEach(mirror => {
      const ctx = mirror.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, mirror.width, mirror.height);
      ctx.drawImage(canvas, 0, 0, mirror.width, mirror.height);
    });
  }, [mapData, visibleLayers, images, zoom, neighbors]);

  // Keep what's on screen in place when zooming or moving to a neighbor, else show the chunk.
  // The scroll position is tracked because the browser may have clamped it to the new size already.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const { clientWidth, clientHeight } = container;
    const last = lastView.current;
    const dx = last ? chunk.x - last.x : 0;
    const dy = last ? chunk.y - last.y : 0;
    let { left, top } = scroll.current;

    if (last && last.mapWidth === mapWidth && last.mapHeight === mapHeight && Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
      const ratio = zoom / last.zoom;
      left = (left + clientWidth / 2) * ratio - clientWidth / 2 - dx * mapWidth * zoom;
      top = (top + clientHeight / 2) * ratio - clientHeight / 2 - dy * mapHeight * zoom;
    } else {
      left = mapWidth * zoom - Math.max(NEIGHBOR_PEEK, (clientWidth - mapWidth * zoom) / 2);
      top = mapHeight * zoom - Math.max(NEIGHBOR_PEEK, (clientHeight - mapHeight * zoom) / 2);
    }
    container.scrollTo(left, top);
    scroll.current = { left: container.scrollLeft, top: container.scrollTop };
    lastView.current = { x: chunk.x, y: chunk.y, zoom, mapWidth, mapHeight };
  }, [chunk.x, chunk.y, zoom, mapWidth, mapHeight]);

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    isMouseDown.current = true;
    strokeStart.current = null;
    onMouseDown?.();
    handleMouseMove(e); // Trigger first click
  };

  const handleMouseUp = () => {
    isMouseDown.current = false;
    onMouseUp?.();
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    let col = Math.floor((e.clientX - rect.left) / zoom / tilewidth);
    let row = Math.floor((e.clientY - rect.top) / zoom / tileheight);
    if (isSelecting && isMouseDown.current) {
        // Reach the edges even if the mouse left the map quickly
        col = Math.min(width - 1, Math.max(0, col));
        row = Math.min(height - 1, Math.max(0, row));
    }

    if (col >= 0 && col < width && row >= 0 && row < height) {
        setHoverPos({ col, row });
        if (isMouseDown.current) {
            if (!strokeStart.current) strokeStart.current = { col, row };
            const tIdx = row * width + col;
            onCellClick(activeLayerIdx, tIdx);
        }
    } else {
        setHoverPos(null);
    }
  };

  const handleMouseLeave = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isSelecting && isMouseDown.current) handleMouseMove(e);
    setHoverPos(null);
    if (isMouseDown.current) {
        isMouseDown.current = false;
        onMouseUp?.();
    }
  };

  // The cells the active tool would change, without those outside the map
  const getHoverArea = ({ col, row }: { col: number, row: number }) => {
    const { cols, rows } = stampSize || { cols: 1, rows: 1 };
    const start = (isMouseDown.current && strokeStart.current) || { col, row };
    const left = snapToStroke(col, start.col, cols);
    const top = snapToStroke(row, start.row, rows);
    const x = Math.max(0, left);
    const y = Math.max(0, top);
    return { x, y, cols: Math.min(width, left + cols) - x, rows: Math.min(height, top + rows) - y };
  };
  const hoverArea = hoverPos && getHoverArea(hoverPos);

  // From the top left of the 3x3 chunks
  const playerStartCell = playerStart && {
    col: playerStart.x - (chunk.x - 1) * chunkSize,
    row: playerStart.y - (chunk.y - 1) * chunkSize
  };
  const isPlayerStartInView = !!playerStartCell && [playerStartCell.col, playerStartCell.row].every(v => v >= 0 && v < chunkSize * 3);

  return (
    <div 
      ref={containerRef}
      onScroll={e => { scroll.current = { left: e.currentTarget.scrollLeft, top: e.currentTarget.scrollTop }; }}
      style={{ flex: '1 1 0', minWidth: 0, background: '#000', overflow: 'auto', position: 'relative' }}
    >
      {/* 3x3 chunks, with the one being edited in the center */}
      <div style={{ position: 'relative', width: mapWidth * zoom * 3, height: mapHeight * zoom * 3 }}>
      {emptyCells.map(({ x, y }) => (
        <div
          key={`empty-${x},${y}`}
          className="map-empty-chunk"
          onClick={() => onClickEmptyCell(x, y)}
          title={`Create chunk at [${x}, ${y}]`}
          style={{
            position: 'absolute',
            left: (x - chunk.x + 1) * mapWidth * zoom,
            top: (y - chunk.y + 1) * mapHeight * zoom,
            width: mapWidth * zoom,
            height: mapHeight * zoom
          }}
        />
      ))}
      {neighbors.map(neighbor => {
        const key = `${neighbor.chunk.x},${neighbor.chunk.y}`;
        return (
          <NeighborChunk
            key={key}
            neighbor={neighbor}
            style={{
              left: (neighbor.dx + 1) * mapWidth * zoom,
              top: (neighbor.dy + 1) * mapHeight * zoom,
              width: mapWidth * zoom,
              height: mapHeight * zoom
            }}
            zoom={zoom}
            mapWidth={mapWidth}
            mapHeight={mapHeight}
            layerVisibility={layerVisibility}
            mirrorRef={canvas => {
              if (canvas) mirrorCanvases.current.set(key, canvas);
              else mirrorCanvases.current.delete(key);
            }}
            onOpen={() => onOpenNeighbor(neighbor)}
          />
        );
      })}
      <div style={{ 
        position: 'absolute',
        left: mapWidth * zoom,
        top: mapHeight * zoom,
        width: mapWidth * zoom,
        height: mapHeight * zoom,
        background: '#111',
        boxShadow: '0 0 0 1px #007acc',
        cursor: 'crosshair'
      }}>
        <canvas
          ref={canvasRef}
          width={mapWidth * zoom}
          height={mapHeight * zoom}
          onMouseDown={handleMouseDown}
          onMouseUp={handleMouseUp}
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          style={{ 
            display: 'block',
            imageRendering: 'pixelated'
          }}
        />

        {/* Hover Highlight - keeping as DOM for simpler interaction feedback */}
        {isSelecting && selectedArea && (
            <div style={{
                position: 'absolute',
                left: selectedArea.x * tilewidth * zoom,
                top: selectedArea.y * tileheight * zoom,
                width: selectedArea.cols * tilewidth * zoom,
                height: selectedArea.rows * tileheight * zoom,
                backgroundColor: 'rgba(0, 122, 204, 0.2)',
                border: '1px dashed #fff',
                pointerEvents: 'none',
                boxSizing: 'border-box'
            }} />
        )}

        {hoverArea && (
            <div style={{
                position: 'absolute',
                left: hoverArea.x * tilewidth * zoom,
                top: hoverArea.y * tileheight * zoom,
                width: hoverArea.cols * tilewidth * zoom,
                height: hoverArea.rows * tileheight * zoom,
                backgroundColor: 'rgba(255, 255, 255, 0.2)',
                border: '1px solid #fff',
                pointerEvents: 'none',
                zIndex: 100,
                boxSizing: 'border-box'
            }} />
        )}
      </div>
      {playerStartCell && isPlayerStartInView && (
        <PlayerStartMarker
          width={tilewidth * zoom}
          height={tileheight * zoom}
          style={{
            position: 'absolute',
            left: playerStartCell.col * tilewidth * zoom,
            top: playerStartCell.row * tileheight * zoom,
            pointerEvents: 'none'
          }}
        />
      )}
      </div>
    </div>
  );
};

export default MapView;
