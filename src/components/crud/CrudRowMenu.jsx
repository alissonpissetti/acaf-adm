import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { Eye, Pencil, Trash2, MoreVertical } from 'lucide-react';

/**
 * Menu ⋮ de ações por linha — padrão mobile das listagens (Parceiros, Planos, etc.).
 * No desktop, use `CrudRowActions` na coluna de ações.
 *
 * @param {{
 *   isOpen?: boolean,
 *   onToggle?: () => void,
 *   onClose?: () => void,
 *   onView?: () => void,
 *   onEdit?: () => void,
 *   onDelete?: () => void,
 *   extraItems?: Array<{
 *     key: string,
 *     label: string,
 *     icon: import('react').ComponentType<{ size?: number, strokeWidth?: number, 'aria-hidden'?: string }>,
 *     onClick?: () => void,
 *     disabled?: boolean,
 *     danger?: boolean,
 *   }>,
 * }} props
 */
export function CrudRowMenu({
  isOpen,
  onToggle,
  onClose,
  onView,
  onEdit,
  onDelete,
  deleteDisabled = false,
  deleteLabel = 'Excluir',
  extraItems = [],
}) {
  const menuId = useId();
  const rootRef = useRef(null);
  const dropdownRef = useRef(null);
  const [dropdownStyle, setDropdownStyle] = useState(null);

  const items = [];
  if (onView) {
    items.push({ key: 'view', label: 'Visualizar', icon: Eye, onClick: onView });
  }
  if (onEdit) {
    items.push({ key: 'edit', label: 'Editar', icon: Pencil, onClick: onEdit });
  }
  for (const item of extraItems) {
    items.push(item);
  }
  if (onDelete) {
    items.push({
      key: 'delete',
      label: deleteDisabled ? `${deleteLabel} (indisponível)` : deleteLabel,
      icon: Trash2,
      onClick: deleteDisabled ? undefined : onDelete,
      disabled: deleteDisabled,
      danger: true,
    });
  }

  const updateDropdownPosition = () => {
    const root = rootRef.current;
    const menu = dropdownRef.current;
    const trigger = root?.querySelector('.crud-row-menu__trigger');
    if (!trigger || !menu) return;

    const rect = trigger.getBoundingClientRect();
    const gap = 4;
    const menuWidth = Math.max(menu.offsetWidth, 184);
    const menuHeight = menu.offsetHeight || 160;
    const spaceBelow = window.innerHeight - rect.bottom - gap;
    const flipUp = spaceBelow < menuHeight && rect.top > spaceBelow;
    const top = flipUp ? rect.top - gap - menuHeight : rect.bottom + gap;
    const maxLeft = window.innerWidth - menuWidth - 8;
    const left = Math.max(8, Math.min(rect.right - menuWidth, maxLeft));

    setDropdownStyle({
      position: 'fixed',
      top: Math.max(8, Math.min(top, window.innerHeight - menuHeight - 8)),
      left,
      right: 'auto',
      zIndex: 2000,
    });
  };

  useLayoutEffect(() => {
    if (!isOpen) {
      setDropdownStyle(null);
      return;
    }
    updateDropdownPosition();
    const raf = requestAnimationFrame(updateDropdownPosition);
    const onReflow = () => updateDropdownPosition();
    window.addEventListener('resize', onReflow);
    window.addEventListener('scroll', onReflow, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onReflow);
      window.removeEventListener('scroll', onReflow, true);
    };
  }, [isOpen, items.length]);

  useEffect(() => {
    if (!isOpen) return;
    const onDoc = (ev) => {
      if (rootRef.current?.contains(ev.target)) return;
      onClose?.();
    };
    const onKey = (ev) => {
      if (ev.key === 'Escape') onClose?.();
    };
    document.addEventListener('click', onDoc, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDoc, true);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!items.length) return null;

  return (
    <div className="crud-row-menu" ref={rootRef} onClick={(ev) => ev.stopPropagation()}>
      <button
        type="button"
        className="crud-row-menu__trigger crud-icon-btn"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-controls={menuId}
        title="Mais ações"
        onClick={(ev) => {
          ev.stopPropagation();
          onToggle?.();
        }}
      >
        <MoreVertical size={18} strokeWidth={2} aria-hidden="true" />
        <span className="sr-only">Mais ações</span>
      </button>
      {isOpen ? (
        <ul
          ref={dropdownRef}
          className="crud-row-menu__dropdown crud-row-menu__dropdown--floating"
          id={menuId}
          role="menu"
          style={dropdownStyle ?? undefined}
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.key} role="none">
                <button
                  type="button"
                  role="menuitem"
                  className={`crud-row-menu__item${item.danger ? ' crud-row-menu__item--danger' : ''}`}
                  disabled={item.disabled}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onClose?.();
                    if (!item.disabled) item.onClick?.();
                  }}
                >
                  <Icon size={16} strokeWidth={2} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}