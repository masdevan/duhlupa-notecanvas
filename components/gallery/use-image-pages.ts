"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { loadGalleryImages } from "../../lib/storage";
import type { GalleryImage } from "../../lib/types";

const ROWS_PER_PAGE = 5;

export function useImagePages(ids: number[]) {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [visible, setVisible] = useState(0);
  const [columns, setColumns] = useState(1);
  const scrollRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const total = ids.length;
  const hasImages = total > 0;
  const pageSize = Math.max(1, columns * ROWS_PER_PAGE);

  useEffect(() => {
    let cancelled = false;
    loadGalleryImages(ids.slice(0, visible)).then((loaded) => {
      if (!cancelled) {
        setImages(loaded);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [ids, visible]);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) {
      return;
    }
    const measure = () => {
      const track = getComputedStyle(grid).gridTemplateColumns;
      setColumns(Math.max(1, track.split(" ").filter(Boolean).length));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [hasImages]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible((current) =>
            current >= total ? current : current + pageSize,
          );
        }
      },
      { root: scrollRef.current, threshold: 0.1 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [pageSize, total]);

  const loadMore = useCallback(
    () => setVisible((current) => current + pageSize),
    [pageSize],
  );
  const grow = useCallback(
    (count: number) => setVisible((current) => current + count),
    [],
  );
  const reset = useCallback(() => {
    setVisible(0);
    setImages([]);
  }, []);

  return {
    images,
    total,
    pageSize,
    scrollRef,
    gridRef,
    sentinelRef,
    loadMore,
    grow,
    reset,
  };
}
