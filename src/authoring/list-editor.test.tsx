import React, { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import ListEditor from './list-editor.component';

function Host() {
  const [items, setItems] = useState([{ name: 'a' }, { name: 'b' }, { name: 'c' }]);
  return (
    <ListEditor items={items} onChange={setItems} itemLabel={(index) => `Item ${index + 1}`}>
      {(item, onItemChange) => (
        <input aria-label="Name" value={item.name} onChange={(event) => onItemChange({ name: event.target.value })} />
      )}
    </ListEditor>
  );
}

describe('ListEditor', () => {
  it('keeps the focus on the item that was moved, so that moving it again moves it further', async () => {
    const user = userEvent.setup();
    render(<Host />);

    await user.click(screen.getAllByRole('button', { name: 'Move {{item}} down' })[0]);
    expect(screen.getAllByRole('button', { name: 'Move {{item}} down' })[1]).toHaveFocus();
    await user.keyboard('{Enter}');

    expect(screen.getAllByLabelText('Name').map((input) => (input as HTMLInputElement).value)).toEqual(['b', 'c', 'a']);
  });

  it('keeps the focus in the field of an item while it is edited', async () => {
    const user = userEvent.setup();
    render(<Host />);

    await user.type(screen.getAllByLabelText('Name')[1], 'x');

    expect(screen.getAllByLabelText('Name')[1]).toHaveFocus();
    expect(screen.getAllByLabelText('Name')[1]).toHaveValue('bx');
  });
});
