import React, { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import ListEditor from './list-editor.component';

function Host() {
  const [items, setItems] = useState([{ name: 'a' }, { name: 'b' }, { name: 'c' }]);
  return (
    <ListEditor
      items={items}
      onChange={setItems}
      createItem={() => ({ name: '' })}
      addLabel="Add item"
      itemLabel={(index) => `Item ${index + 1}`}
    >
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

  it('moves the focus to the other move button of an item moved to the end of the list', async () => {
    const user = userEvent.setup();
    render(<Host />);

    await user.click(screen.getAllByRole('button', { name: 'Move {{item}} down' })[1]);

    expect(screen.getAllByRole('button', { name: 'Move {{item}} up' })[2]).toHaveFocus();
  });

  it('moves the focus to the remove button of the item that takes the place of a removed one', async () => {
    const user = userEvent.setup();
    render(<Host />);

    await user.click(screen.getAllByRole('button', { name: 'Remove {{item}}' })[1]);
    expect(screen.getAllByRole('button', { name: 'Remove {{item}}' })[1]).toHaveFocus();
    await user.click(screen.getAllByRole('button', { name: 'Remove {{item}}' })[1]);
    expect(screen.getAllByRole('button', { name: 'Remove {{item}}' })[0]).toHaveFocus();
    await user.click(screen.getAllByRole('button', { name: 'Remove {{item}}' })[0]);

    expect(screen.getByRole('button', { name: /Add item/ })).toHaveFocus();
  });

  it('moves the focus to the field of an added item', async () => {
    const user = userEvent.setup();
    render(<Host />);

    await user.click(screen.getByRole('button', { name: /Add item/ }));

    expect(screen.getAllByLabelText('Name')[3]).toHaveFocus();
  });

  it('keeps the focus in the field of an item while it is edited', async () => {
    const user = userEvent.setup();
    render(<Host />);

    await user.type(screen.getAllByLabelText('Name')[1], 'x');

    expect(screen.getAllByLabelText('Name')[1]).toHaveFocus();
    expect(screen.getAllByLabelText('Name')[1]).toHaveValue('bx');
  });

  it('keeps the items it has when one is added outside it', async () => {
    const user = userEvent.setup();
    function OutsideAdder() {
      const [items, setItems] = useState(['a']);
      return (
        <>
          <ListEditor items={items} onChange={setItems} itemLabel={(index) => `Item ${index + 1}`}>
            {() => <input aria-label="Note" />}
          </ListEditor>
          <button onClick={() => setItems([...items, 'b'])}>Add outside</button>
        </>
      );
    }
    render(<OutsideAdder />);

    await user.type(screen.getByLabelText('Note'), 'kept');
    await user.click(screen.getByRole('button', { name: 'Add outside' }));

    expect(screen.getAllByLabelText('Note').map((input) => (input as HTMLInputElement).value)).toEqual(['kept', '']);
  });

  it('keeps the items it has when one is inserted or removed in the middle outside it', async () => {
    const user = userEvent.setup();
    const first = { name: 'first' };
    const last = { name: 'last' };
    function OutsideChanges() {
      const [items, setItems] = useState([first, last]);
      return (
        <>
          <ListEditor items={items} onChange={setItems} itemLabel={(index) => `Item ${index + 1}`}>
            {(item) => <input aria-label={`Note on ${item.name}`} />}
          </ListEditor>
          <button onClick={() => setItems([first, { name: 'middle' }, last])}>Insert outside</button>
          <button onClick={() => setItems([last])}>Remove outside</button>
        </>
      );
    }
    render(<OutsideChanges />);
    await user.type(screen.getByLabelText('Note on first'), 'one');
    await user.type(screen.getByLabelText('Note on last'), 'two');

    await user.click(screen.getByRole('button', { name: 'Insert outside' }));
    expect(screen.getByLabelText('Note on first')).toHaveValue('one');
    expect(screen.getByLabelText('Note on middle')).toHaveValue('');
    expect(screen.getByLabelText('Note on last')).toHaveValue('two');

    await user.click(screen.getByRole('button', { name: 'Remove outside' }));
    expect(screen.getByLabelText('Note on last')).toHaveValue('two');
  });
});
