import { useCallback, useEffect, useRef, useState } from 'react';
import { LogoCropModal } from './LogoCropModal.jsx';
import {
  LOGO_MAX_SOURCE_BYTES,
  LOGO_MAX_SOURCE_LABEL,
  LOGO_UPLOAD_MAX_BYTES,
  isRasterImageFile,
  isSvgFile,
} from '../utils/logoCrop.js';
import { resolveStoragePublicUrl } from '../utils/storagePublicUrl.js';

const ACCEPT = 'image/png,image/jpeg,image/webp,image/svg+xml';
const PASTE_HINT = 'Clique na área ou Ctrl+V para colar imagem';

export function NetworkLogoField({
  value,
  onChange,
  onRemoveLogo,
  disabled = false,
  tone = 'default',
}) {
  const isHero = tone === 'hero';
  const inputRef = useRef(null);
  const pasteZoneRef = useRef(null);
  const [preview, setPreview] = useState(value ?? null);
  const [fileName, setFileName] = useState('');
  const [cropFile, setCropFile] = useState(null);
  const [fieldError, setFieldError] = useState('');
  /** URL remota que falhou ao carregar (ex.: arquivo apagado no servidor). */
  const [remoteLoadFailed, setRemoteLoadFailed] = useState(false);

  useEffect(() => {
    setPreview(value ?? null);
    if (!value) setFileName('');
    setRemoteLoadFailed(false);
  }, [value]);

  useEffect(() => {
    return () => {
      if (preview?.startsWith('blob:')) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  const applyFileSelection = useCallback(
    (file, displayName) => {
      onChange(file);
      if (preview?.startsWith('blob:')) {
        URL.revokeObjectURL(preview);
      }
      setRemoteLoadFailed(false);
      setPreview(URL.createObjectURL(file));
      setFileName(displayName || file.name || 'logo.png');
    },
    [onChange, preview],
  );

  const ingestImageFile = useCallback(
    (file, { sourceLabel } = {}) => {
      if (!file) return;
      setFieldError('');

      if (file.size > LOGO_MAX_SOURCE_BYTES) {
        setFieldError(`A imagem deve ter no máximo ${LOGO_MAX_SOURCE_LABEL} para editar.`);
        return;
      }

      if (isSvgFile(file)) {
        if (file.size > LOGO_UPLOAD_MAX_BYTES) {
          setFieldError('SVG deve ter até 2 MB.');
          return;
        }
        applyFileSelection(file, sourceLabel || file.name);
        return;
      }

      if (!isRasterImageFile(file)) {
        setFieldError('Use PNG, JPG, WEBP ou SVG.');
        return;
      }

      const named =
        sourceLabel && !file.name
          ? new File([file], sourceLabel, { type: file.type || 'image/png' })
          : file;
      setCropFile(named);
    },
    [applyFileSelection],
  );

  const onFileChange = (ev) => {
    const file = ev.target.files?.[0] ?? null;
    ev.target.value = '';
    if (file) ingestImageFile(file);
    else clearSelection();
  };

  const clearSelection = () => {
    onChange(null);
    if (preview?.startsWith('blob:')) {
      URL.revokeObjectURL(preview);
    }
    setPreview(value ?? null);
    setFileName('');
    setRemoteLoadFailed(false);
    setFieldError('');
  };

  const onCropConfirm = (file) => {
    applyFileSelection(file, file.name);
    setCropFile(null);
  };

  const onPaste = useCallback(
    (ev) => {
      if (disabled) return;
      const items = ev.clipboardData?.items;
      if (!items?.length) return;

      for (const item of items) {
        if (item.kind !== 'file') continue;
        if (!item.type.startsWith('image/')) continue;
        ev.preventDefault();
        const file = item.getAsFile();
        if (file) {
          const ext = item.type.includes('png') ? 'png' : item.type.includes('jpeg') ? 'jpg' : 'png';
          ingestImageFile(file, { sourceLabel: `logo-colar.${ext}` });
        }
        break;
      }
    },
    [disabled, ingestImageFile],
  );

  useEffect(() => {
    const zone = pasteZoneRef.current;
    if (!zone || disabled) return;
    zone.addEventListener('paste', onPaste);
    return () => zone.removeEventListener('paste', onPaste);
  }, [disabled, onPaste]);

  /** Na tela da rede: Ctrl+V com imagem na área de trabalho abre o editor (sem roubar paste de inputs). */
  useEffect(() => {
    if (disabled) return;
    const onDocPaste = (ev) => {
      const el = document.activeElement;
      if (
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.isContentEditable ||
          el.closest?.('[contenteditable="true"]'))
      ) {
        return;
      }
      const hasImage = [...(ev.clipboardData?.items ?? [])].some(
        (item) => item.kind === 'file' && item.type.startsWith('image/'),
      );
      if (hasImage) onPaste(ev);
    };
    document.addEventListener('paste', onDocPaste);
    return () => document.removeEventListener('paste', onDocPaste);
  }, [disabled, onPaste]);

  const previewSrc =
    preview?.startsWith('blob:') || preview?.startsWith('data:')
      ? preview
      : resolveStoragePublicUrl(preview);
  const showImage =
    Boolean(previewSrc) && (!remoteLoadFailed || (preview?.startsWith('blob:') ?? false));
  const canRemoveSaved =
    typeof onRemoveLogo === 'function' &&
    Boolean(value) &&
    !(value ?? '').startsWith('blob:') &&
    !fileName;

  const openPicker = () => {
    if (!disabled) inputRef.current?.click();
  };

  const isSvgPreview =
    isSvgFile({ type: '', name: fileName || value || '' }) ||
    (typeof value === 'string' && /\.svg($|\?)/i.test(value));

  const openCropEditor = useCallback(async () => {
    if (!previewSrc || disabled || isSvgPreview) return;
    setFieldError('');
    try {
      const res = await fetch(previewSrc);
      const blob = await res.blob();
      const file = new File([blob], fileName || 'logo.png', {
        type: blob.type || 'image/png',
      });
      if (!isRasterImageFile(file)) {
        setFieldError('Só é possível ajustar PNG, JPG ou WEBP.');
        return;
      }
      setCropFile(file);
    } catch {
      setFieldError('Não foi possível reabrir o editor. Tente enviar a imagem de novo.');
    }
  }, [disabled, fileName, isSvgPreview, previewSrc]);

  const onPreviewActivate = () => {
    if (disabled) return;
    if (showImage && !isSvgPreview) {
      void openCropEditor();
      return;
    }
    openPicker();
  };

  const onPreviewImgError = () => {
    if (previewSrc && !preview?.startsWith('blob:')) setRemoteLoadFailed(true);
  };

  return (
    <>
      {cropFile ? (
        <LogoCropModal
          file={cropFile}
          onCancel={() => setCropFile(null)}
          onConfirm={onCropConfirm}
        />
      ) : null}

      <div className={`file-upload-field${isHero ? ' logo-field-hero' : ''}`}>
        {!isHero ? <span className="file-upload-label">Logo da rede</span> : null}
        <div className="logo-field">
          <div
              ref={pasteZoneRef}
              className="logo-field-preview logo-field-preview--main logo-field-preview--interactive"
              tabIndex={disabled ? -1 : 0}
              role="button"
              aria-label={
                showImage && !isSvgPreview
                  ? 'Ajustar logo no editor'
                  : PASTE_HINT
              }
              title={
                showImage && !isSvgPreview
                  ? 'Clique para ajustar zoom, posição e fundo'
                  : PASTE_HINT
              }
              onClick={onPreviewActivate}
              onKeyDown={(ev) => {
                if (disabled) return;
                if (ev.key === 'Enter' || ev.key === ' ') {
                  ev.preventDefault();
                  onPreviewActivate();
                }
              }}
            >
              {showImage ? (
                <img
                  src={previewSrc}
                  alt="Logo da rede"
                  className="logo-field-preview-img"
                  onError={onPreviewImgError}
                />
              ) : null}
              {!showImage && remoteLoadFailed && value ? (
                <span className="logo-field-placeholder logo-field-placeholder--broken">
                  Imagem indisponível
                </span>
              ) : null}
              {!showImage && !(remoteLoadFailed && value) ? (
                <span className="logo-field-placeholder">
                  Sem logo
                  <span className="logo-field-paste-hint">Ctrl+V</span>
                </span>
              ) : null}
          </div>

          <div className="logo-field-actions">
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={openPicker}
              disabled={disabled}
            >
              {preview ? 'Trocar logo' : 'Enviar logo'}
            </button>
            {showImage && !isSvgPreview ? (
              <button
                type="button"
                className="btn-ghost btn-sm"
                disabled={disabled}
                onClick={() => void openCropEditor()}
              >
                Ajustar recorte
              </button>
            ) : null}
            {canRemoveSaved ? (
              <button
                type="button"
                className="btn-ghost btn-sm logo-field-remove"
                onClick={() => {
                  onRemoveLogo();
                  if (preview?.startsWith('blob:')) {
                    URL.revokeObjectURL(preview);
                  }
                  setPreview(null);
                  setRemoteLoadFailed(false);
                  setFileName('');
                }}
                disabled={disabled}
              >
                Remover logo
              </button>
            ) : null}
            {fileName ? (
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={clearSelection}
                disabled={disabled}
              >
                Desfazer seleção
              </button>
            ) : null}
            <p className="field-hint">
              Clique na prévia ou em <strong>Ajustar recorte</strong> para enquadrar. Ctrl+V · até 2 MB.
            </p>
            {fileName ? <p className="field-hint">{fileName}</p> : null}
            {fieldError ? <p className="field-hint field-hint-error">{fieldError}</p> : null}
          </div>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={onFileChange}
          disabled={disabled}
        />
      </div>
    </>
  );
}