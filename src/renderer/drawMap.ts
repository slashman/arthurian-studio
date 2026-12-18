import { createMaskMarker, getMaskLayerName } from './metatiles'

export const getTilesetForGid = (tilesets: any[], gid: number) => {
  for (let i = tilesets.length - 1; i >= 0; i--) {
    if (gid >= tilesets[i].firstgid) {
      return tilesets[i];
    }
  }
  return null;
};

/** Draws a map loaded with loadMapFile, replacing the contents of the canvas. */
export const drawMap = (
  canvas: HTMLCanvasElement,
  mapData: any,
  images: Record<string, HTMLImageElement>,
  isLayerVisible: (layer: any, lIdx: number) => boolean,
  scale = 1
) => {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { tilewidth, tileheight, layers, tilesets } = mapData;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  ctx.scale(scale, scale);

  layers.forEach((layer: any, lIdx: number) => {
    if (!isLayerVisible(layer, lIdx)) return;

    ctx.globalAlpha = layer.opacity ?? 1;

    const maskLayerName = getMaskLayerName(layer.name);
    if (layer.type === 'tilelayer' && maskLayerName) {
      // The game never draws these, and which tile is in each cell makes no difference
      const marker = createMaskMarker(maskLayerName, tilewidth, tileheight, scale);
      layer.data.forEach((gid: number, tIdx: number) => {
        if (gid === 0) return;
        ctx.drawImage(marker, (tIdx % layer.width) * tilewidth, Math.floor(tIdx / layer.width) * tileheight, tilewidth, tileheight);
      });
    } else if (layer.type === 'tilelayer') {
      layer.data.forEach((gid: number, tIdx: number) => {
        if (gid === 0) return;
        const ts = getTilesetForGid(tilesets, gid);
        if (!ts || !images[ts.name]) return;

        const localId = gid - ts.firstgid;
        const columns = ts.columns || Math.floor(ts.imagewidth / ts.tilewidth);
        const tx = (localId % columns) * ts.tilewidth;
        const ty = Math.floor(localId / columns) * ts.tileheight;

        const x = (tIdx % layer.width) * tilewidth;
        const y = Math.floor(tIdx / layer.width) * tileheight;

        ctx.drawImage(
          images[ts.name],
          tx, ty, ts.tilewidth, ts.tileheight,
          x, y, ts.tilewidth, ts.tileheight
        );
      });
    } else if (layer.type === 'objectgroup') {
      (layer.objects || []).forEach((obj: any) => {
        if (obj.visible === false) return;

        // Objects with no drawable tile (e.g. a Sign whose appearance is "blank") would be
        // invisible and impossible to find, so mark their cell with a labelled placeholder.
        const ts = obj.gid ? getTilesetForGid(tilesets, obj.gid) : null;
        if (!ts || !images[ts.name]) {
          if (obj.gid && !ts) return;
          const px = obj.x;
          const py = obj.y - (obj.height || tileheight);
          ctx.save();
          ctx.fillStyle = 'rgba(255, 0, 255, 0.25)';
          ctx.fillRect(px, py, tilewidth, tileheight);
          ctx.strokeStyle = '#ff00ff';
          ctx.lineWidth = 1 / scale;
          ctx.strokeRect(px + 0.5 / scale, py + 0.5 / scale, tilewidth - 1 / scale, tileheight - 1 / scale);
          ctx.fillStyle = '#ffffff';
          ctx.font = `${Math.max(6, tileheight * 0.6)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText((obj.type || '?').charAt(0).toUpperCase(), px + tilewidth / 2, py + tileheight / 2);
          ctx.restore();
          return;
        }

        const localId = obj.gid - ts.firstgid;
        const columns = ts.columns || Math.floor(ts.imagewidth / ts.tilewidth);
        const tx = (localId % columns) * ts.tilewidth;
        const ty = Math.floor(localId / columns) * ts.tileheight;

        const x = obj.x;
        const y = obj.y - obj.height;

        ctx.save();
        ctx.translate(x, y + obj.height);
        ctx.rotate((obj.rotation || 0) * Math.PI / 180);
        ctx.drawImage(
          images[ts.name],
          tx, ty, ts.tilewidth, ts.tileheight,
          0, -obj.height, obj.width, obj.height
        );
        ctx.restore();
      });
    }
  });

  ctx.restore();
  ctx.globalAlpha = 1;
};
