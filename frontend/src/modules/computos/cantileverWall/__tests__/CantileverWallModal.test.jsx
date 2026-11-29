// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { CantileverWallModal } from '../index.js';

afterEach(cleanup);

describe('CantileverWallModal', () => {
  it('renderiza las 3 pestañas de altura y permite cambiar entre pared con machones y muro macizo', () => {
    render(
      <CantileverWallModal
        isOpen
        onClose={() => {}}
        onApply={() => {}}
      />
    );

    expect(screen.getByText(/Sección Transversal · 3 Alturas/i)).toBeTruthy();
    expect(screen.getByText(/Excavación \/ Zapata/i)).toBeTruthy();
    expect(screen.getByText(/Empuje \/ Pantalla/i)).toBeTruthy();
    expect(screen.getByText(/Corona \/ Pared/i)).toBeTruthy();

    fireEvent.click(screen.getByText(/Corona \/ Pared/i));
    const select = screen.getByLabelText(/Tipo de remate sobre corona/i);
    expect(select.value).toBe('concrete_block_wall');

    fireEvent.change(select, { target: { value: 'clay_block_wall' } });
    expect(screen.getByDisplayValue(/Pared de Bloque de arcilla 15 cm/i)).toBeTruthy();

    fireEvent.change(select, { target: { value: 'solid_wall' } });
    expect(screen.getByText(/Espesor muro macizo superior/i)).toBeTruthy();
    expect(screen.getByDisplayValue(/Concreto en muro macizo superior sobre corona/i)).toBeTruthy();

    const h3Input = screen.getByLabelText(/H3 Corona\+/i);
    fireEvent.change(h3Input, { target: { value: '0' } });
    expect(screen.queryByDisplayValue(/Concreto en muro macizo superior sobre corona/i)).toBeNull();
  });
});
