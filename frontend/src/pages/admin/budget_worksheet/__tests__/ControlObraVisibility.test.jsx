// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SiteConfigContext } from '../../../../App';
import BudgetWorksheetHeader from '../BudgetWorksheetHeader.jsx';
import UtilitiesModal from '../../../../modules/costbase/components/modals/UtilitiesModal.jsx';

vi.mock('../../../../contexts/DatabaseContext', () => ({
  useDatabaseContext: () => ({
    activeDatabase: { id: 'master', name: 'Base Maestra' },
    setActiveDatabase: vi.fn(),
    databases: [{ id: 'master', name: 'Base Maestra' }],
  }),
}));

afterEach(() => {
  cleanup();
  delete window.ARKO_SITE_CONFIG;
});

function renderHeader(configValue) {
  const portalTarget = document.createElement('div');
  portalTarget.id = 'header-actions-portal';
  document.body.appendChild(portalTarget);

  return render(
    <MemoryRouter>
      <SiteConfigContext.Provider value={{ config: configValue, setConfig: vi.fn() }}>
        <BudgetWorksheetHeader
          budget={{ name: 'Presupuesto Test', items: [] }}
          syncing={false}
          onSyncPrices={vi.fn()}
          showSettings={false}
          setShowSettings={vi.fn()}
          setShowPrintModal={vi.fn()}
          onOpenControlObra={vi.fn()}
        />
      </SiteConfigContext.Provider>
    </MemoryRouter>
  );
}

describe('Visibilidad del botón Control de Obra', () => {
  it('muestra el botón Control de Obra por defecto y lo oculta cuando showControlObraButton es false', () => {
    renderHeader({ showControlObraButton: true });
    expect(screen.getAllByTitle('Control de Obra').length).toBeGreaterThan(0);

    cleanup();
    document.getElementById('header-actions-portal')?.remove();

    renderHeader({ showControlObraButton: false });
    expect(screen.queryByTitle('Control de Obra')).toBeNull();
    document.getElementById('header-actions-portal')?.remove();
  });

  it('renderiza el switch en UtilitiesModal y dispara onToggleControlObraButton al hacer clic', () => {
    const onToggle = vi.fn();
    render(
      <MemoryRouter>
        <UtilitiesModal
          isOpen
          onClose={vi.fn()}
          config={{ showControlObraButton: true }}
          onToggleControlObraButton={onToggle}
        />
      </MemoryRouter>
    );

    const toggle = screen.getByRole('switch', { name: /Mostrar u ocultar botón Control de Obra/i });
    expect(toggle.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(toggle);
    expect(onToggle).toHaveBeenCalledWith(false);
  });
});
