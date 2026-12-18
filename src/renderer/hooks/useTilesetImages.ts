import { useEffect, useState } from 'react'

/** Loads the images of a map's tilesets, by tileset name. Those that fail to load are left out. */
export const useTilesetImages = (tilesetPaths: Record<string, string>) => {
  const [images, setImages] = useState<Record<string, HTMLImageElement>>({});

  useEffect(() => {
    let cancelled = false;
    const loadedImages: Record<string, HTMLImageElement> = {};
    Promise.all(Object.keys(tilesetPaths).map(name => new Promise<void>(resolve => {
      const img = new Image();
      img.onload = () => {
        loadedImages[name] = img;
        resolve();
      };
      img.onerror = () => resolve();
      img.src = tilesetPaths[name];
    }))).then(() => {
      if (!cancelled) setImages(loadedImages);
    });
    return () => { cancelled = true; };
  }, [tilesetPaths]);

  return images;
};
