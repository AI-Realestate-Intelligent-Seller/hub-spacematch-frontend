import { useEffect, useId, useRef } from 'react';
import { Ellipsis } from 'lucide-react';

export default function ActionMenu({ label, children }) {
  const id = useId();
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    const menu = menuRef.current;
    const trigger = triggerRef.current;

    function position() {
      if (!menu.matches(':popover-open')) return;
      const anchor = trigger.getBoundingClientRect();
      const { width, height } = menu.getBoundingClientRect();
      const gutter = 8;
      const below = anchor.bottom + gutter;
      const above = anchor.top - height - gutter;
      const top = below + height <= window.innerHeight - gutter ? below : above;
      menu.style.left = Math.max(gutter, Math.min(anchor.right - width, window.innerWidth - width - gutter)) + 'px';
      menu.style.top = Math.max(gutter, top) + 'px';
    }

    function toggle(event) {
      if (event.newState !== 'open') {
        stopPositioning();
        return;
      }
      position();
      menu.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
      window.addEventListener('resize', position);
      window.addEventListener('scroll', position, true);
    }

    function stopPositioning() {
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
    }

    menu.addEventListener('toggle', toggle);
    return () => {
      menu.removeEventListener('toggle', toggle);
      stopPositioning();
    };
  }, []);

  function close() {
    menuRef.current.hidePopover();
    triggerRef.current.focus({ preventScroll: true });
  }

  function handleKeys(event) {
    const buttons = Array.from(menuRef.current.querySelectorAll('button:not(:disabled)'));
    const index = buttons.indexOf(document.activeElement);
    if (event.key === 'Escape' || event.key === 'Tab') {
      if (event.key === 'Escape') event.preventDefault();
      close();
      return;
    }
    const next = {
      ArrowDown: (index + 1) % buttons.length,
      ArrowUp: (index + buttons.length - 1) % buttons.length,
      Home: 0,
      End: buttons.length - 1,
    };
    if (!Object.hasOwn(next, event.key)) return;
    event.preventDefault();
    buttons[next[event.key]]?.focus();
  }

  return (
    <>
      <button ref={triggerRef} type="button" className="action-trigger" popoverTarget={id} aria-label={label}>
        <Ellipsis size={19} aria-hidden="true" />
      </button>
      <div ref={menuRef} id={id} className="action-menu" popover="auto" role="group" aria-label={label} onKeyDown={handleKeys}>
        {children(close)}
      </div>
    </>
  );
}
