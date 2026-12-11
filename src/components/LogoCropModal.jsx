import { useEffect, useMemo, useRef, useState } from 'react';
import { ModalCloseButton } from './ModalCloseButton.jsx';
import {
  LOGO_MAX_ZOOM,
  LOGO_MIN_ZOOM,
  clampLogoOffset,
  cropLogoImageToFile,
  getLogoContainScale,
  sampleImageColorAt,
} from '../utils/logoCrop.js';

const VIEWPORT_SIZE = 320;

function stagePointToImagePixels(image, viewportSize, scale, offsetX, offsetY, clientX, clientY, stageEl) {
  const rect = stageEl.getBoundingClientRect();
  const localX = clientX - rect.left;
  const localY = clientY - rect.top;
  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;
  const imageLeft = viewportSize / 2 - drawWidth / 2 + offsetX;
  const imageTop = viewportSize / 2 - drawHeight / 2 + offsetY;
  const px = (localX - imageLeft) / scale;
  const py = (localY - imageTop) / scale;
  return { px, py };
}

export function LogoCropModal({ file, onCancel, onConfirm }) {
  const stageRef = useRef(null);
  const dragRef = useRef(null);
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ offsetX: 0, offsetY: 0 });
  const [useSolidBackground, setUseSolidBackground] = useState(false);
  const [backgroundColor, setBackgroundColor] = useState('#0a3d62');
  const [eyedropper, setEyedropper] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    setLoading(true);
    setError('');
    setZoom(1);
    setOffset({ offsetX: 0, offsetY: 0 });
    setUseSolidBackground(false);
    setBackgroundColor('#0a3d62');
    setEyedropper(false);
    setImage(null);

    objectUrl = URL.createObjectURL(file);
    const loaded = new Image();
    loaded.onload = () => {
      if (!active) return;
      setImage(loaded);
      setLoading(false);
    };
    loaded.onerror = () => {
      if (!active) return;
      setError('Não foi possível carregar a imagem.');
      setLoading(false);
    };
    loaded.src = objectUrl;

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  const scale = useMemo(() => {
    if (!image) return 1;
    return getLogoContainScale(image, VIEWPORT_SIZE) * zoom;
  }, [image, zoom]);

  const imageStyle = useMemo(() => {
    if (!image) return {};
    const drawWidth = image.width * scale;
    const drawHeight = image.height * scale;
    return {
      width: `${drawWidth}px`,
      height: `${drawHeight}px`,
      transform: `translate(calc(-50% + ${offset.offsetX}px), calc(-50% + ${offset.offsetY}px))`,
    };
  }, [image, scale, offset.offsetX, offset.offsetY]);

  const stageBackgroundStyle = useMemo(() => {
    if (useSolidBackground) {
      return { background: backgroundColor };
    }
    return undefined;
  }, [useSolidBackground, backgroundColor]);

  const updateOffset = (nextOffsetX, nextOffsetY) => {
    if (!image) return;
    setOffset(clampLogoOffset(image, VIEWPORT_SIZE, scale, nextOffsetX, nextOffsetY));
  };

  const resetFit = () => {
    setZoom(1);
    setOffset({ offsetX: 0, offsetY: 0 });
  };

  const pickColorAt = (clientX, clientY) => {
    const stage = stageRef.current;
    if (!image || !stage) return;
    const { px, py } = stagePointToImagePixels(
      image,
      VIEWPORT_SIZE,
      scale,
      offset.offsetX,
      offset.offsetY,
      clientX,
      clientY,
      stage,
    );
    if (px < 0 || py < 0 || px >= image.width || py >= image.height) {
      setError('Clique sobre a imagem para capturar a cor.');
      return;
    }
    try {
      const hex = sampleImageColorAt(image, px, py);
      setBackgroundColor(hex);
      setUseSolidBackground(true);
      setEyedropper(false);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível ler a cor.');
    }
  };

  const onPointerDown = (ev) => {
    if (!image || loading || busy) return;
    if (eyedropper) {
      ev.preventDefault();
      pickColorAt(ev.clientX, ev.clientY);
      return;
    }
    dragRef.current = {
      pointerId: ev.pointerId,
      startX: ev.clientX,
      startY: ev.clientY,
      originX: offset.offsetX,
      originY: offset.offsetY,
    };
    ev.currentTarget.setPointerCapture(ev.pointerId);
  };

  const onPointerMove = (ev) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== ev.pointerId) return;
    updateOffset(
      drag.originX + (ev.clientX - drag.startX),
      drag.originY + (ev.clientY - drag.startY),
    );
  };

  const onPointerUp = (ev) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== ev.pointerId) return;
    dragRef.current = null;
    ev.currentTarget.releasePointerCapture(ev.pointerId);
  };

  const onZoomChange = (ev) => {
    const nextZoom = Number(ev.target.value);
    if (!image) {
      setZoom(nextZoom);
      return;
    }
    const nextScale = getLogoContainScale(image, VIEWPORT_SIZE) * nextZoom;
    setZoom(nextZoom);
    setOffset((current) =>
      clampLogoOffset(image, VIEWPORT_SIZE, nextScale, current.offsetX, current.offsetY),
    );
  };

  const handleConfirm = async () => {
    if (!image) return;
    setBusy(true);
    setError('');
    try {
      const cropped = await cropLogoImageToFile(
        image,
        {
          viewportSize: VIEWPORT_SIZE,
          zoom,
          offsetX: offset.offsetX,
          offsetY: offset.offsetY,
          backgroundColor: useSolidBackground ? backgroundColor : 'transparent',
        },
        file.name,
      );
      await onConfirm?.(cropped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível exportar a logo.');
    } finally {
      setBusy(false);
    }
  };

  const zoomPercent = Math.round(zoom * 100);

  return (
    <div className="logo-crop-backdrop" role="presentation" onClick={onCancel}>
      <div
        className="logo-crop-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="logo-crop-title"
        onClick={(ev) => ev.stopPropagation()}
      >
        <ModalCloseButton onClick={onCancel} className="logo-crop-close" />

        <header className="logo-crop-head">
          <h2 id="logo-crop-title">Ajustar logo</h2>
          <p>
            Arraste para posicionar. <strong>Reduza o zoom</strong> para caber marcas largas no quadro. Opcional: fundo
            sólido com conta-gotas na imagem.
          </p>
        </header>

        <div className="logo-crop-body">
          <div
            ref={stageRef}
            className={`logo-crop-stage${loading ? ' logo-crop-stage--loading' : ''}${
              eyedropper ? ' logo-crop-stage--eyedropper' : ''
            }${useSolidBackground ? ' logo-crop-stage--solid-bg' : ''}`}
            style={{ width: VIEWPORT_SIZE, height: VIEWPORT_SIZE, ...stageBackgroundStyle }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            {image ? (
              <img
                src={image.src}
                alt=""
                className="logo-crop-image"
                style={imageStyle}
                draggable={false}
              />
            ) : null}
            <div className="logo-crop-mask" aria-hidden="true" />
          </div>

          <div className="logo-crop-zoom">
            <div className="logo-crop-zoom-head">
              <span>Zoom · {zoomPercent}%</span>
              <button type="button" className="btn-ghost btn-sm" onClick={resetFit} disabled={loading || !image}>
                Caber no quadro
              </button>
            </div>
            <input
              type="range"
              min={LOGO_MIN_ZOOM}
              max={LOGO_MAX_ZOOM}
              step="0.01"
              value={zoom}
              onChange={onZoomChange}
              disabled={loading || busy || !image}
              aria-label="Zoom da logo"
            />
          </div>

          <div className="logo-crop-bg-tools">
            <label className="logo-crop-bg-toggle checkbox-row">
              <input
                type="checkbox"
                checked={useSolidBackground}
                onChange={(ev) => setUseSolidBackground(ev.target.checked)}
                disabled={loading || busy}
              />
              <span>Fundo sólido na logo final</span>
            </label>
            <div className="logo-crop-bg-row">
              <input
                type="color"
                className="logo-crop-color-input"
                value={backgroundColor}
                onChange={(ev) => {
                  setBackgroundColor(ev.target.value);
                  setUseSolidBackground(true);
                }}
                disabled={loading || busy || !useSolidBackground}
                aria-label="Cor de fundo"
              />
              <button
                type="button"
                className={eyedropper ? 'btn-primary btn-sm' : 'btn-ghost btn-sm'}
                disabled={loading || busy || !image}
                onClick={() => setEyedropper((v) => !v)}
                title="Clique na imagem para capturar a cor"
              >
                {eyedropper ? 'Conta-gotas ativo…' : 'Conta-gotas'}
              </button>
              <button
                type="button"
                className="btn-ghost btn-sm"
                disabled={loading || busy}
                onClick={() => {
                  setUseSolidBackground(false);
                  setEyedropper(false);
                }}
              >
                Transparente
              </button>
            </div>
          </div>

          {loading ? <p className="field-hint">Carregando imagem…</p> : null}
          {error ? <p className="field-hint field-hint-error">{error}</p> : null}
        </div>

        <div className="logo-crop-actions">
          <button type="button" className="btn-ghost" onClick={onCancel} disabled={busy}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={handleConfirm}
            disabled={loading || busy || !image}
          >
            {busy ? 'Processando…' : 'Usar esta logo'}
          </button>
        </div>
      </div>
    </div>
  );
}