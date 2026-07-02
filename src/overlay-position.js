(function attachOverlayPosition(root) {
  function clampPanelPosition(position, panelSize, viewportSize, margin = 8) {
    const safeMargin = Math.max(0, toFiniteNumber(margin, 0));
    const maxLeft = Math.max(
      safeMargin,
      toFiniteNumber(viewportSize?.width, 0) - toFiniteNumber(panelSize?.width, 0) - safeMargin
    );
    const maxTop = Math.max(
      safeMargin,
      toFiniteNumber(viewportSize?.height, 0) - toFiniteNumber(panelSize?.height, 0) - safeMargin
    );

    return {
      left: clamp(toFiniteNumber(position?.left, safeMargin), safeMargin, maxLeft),
      top: clamp(toFiniteNumber(position?.top, safeMargin), safeMargin, maxTop)
    };
  }

  function getDraggedPanelPosition(
    startPosition,
    startPointer,
    currentPointer,
    panelSize,
    viewportSize,
    margin = 8
  ) {
    const deltaX =
      toFiniteNumber(currentPointer?.x, 0) - toFiniteNumber(startPointer?.x, 0);
    const deltaY =
      toFiniteNumber(currentPointer?.y, 0) - toFiniteNumber(startPointer?.y, 0);

    return clampPanelPosition(
      {
        left: toFiniteNumber(startPosition?.left, 0) + deltaX,
        top: toFiniteNumber(startPosition?.top, 0) + deltaY
      },
      panelSize,
      viewportSize,
      margin
    );
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function toFiniteNumber(value, fallback) {
    return Number.isFinite(value) ? value : fallback;
  }

  root.CRMOverlayPosition = {
    clampPanelPosition,
    getDraggedPanelPosition
  };
})(globalThis);
