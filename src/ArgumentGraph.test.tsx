import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, test, expect } from 'vitest';
import ArgumentGraph from './ArgumentGraph';
import type { MapView } from './knowledge';
const map: MapView = { id: 'm', questionId: 'q', questionTitle: 'Вопрос', title: 'Карта', visibility: 'private', version: 0,
  arguments: [{ id: 'a', conclusion: 'Первая мысль', premises: 'Основание', conditions: '', origin: 'manual' }, { id: 'b', conclusion: 'Ответ', premises: '', conditions: '', origin: 'manual' }], relations: [{ id: 'r', fromId: 'b', toId: 'a', type: 'rebuts' }] };
test('map renders directional links and supports keyboard movement, opening and collapsing', async () => {
  const user = userEvent.setup(), open = vi.fn(), removeRelation = vi.fn();
  const { container } = render(<ArgumentGraph map={map} open={open} zoom={1} setZoom={vi.fn()} editable busy={false} removeRelation={removeRelation} />);
  const node = container.querySelector('.graph-node') as HTMLElement;
  expect(node.style.left).toBe('420px');
  fireEvent.keyDown(screen.getByRole('button', { name: 'Переместить довод 1' }), { key: 'ArrowRight' });
  expect(node.style.left).toBe('440px');
  await user.click(screen.getByRole('button', { name: /Первая мысль Основание Открыть/ })); expect(open).toHaveBeenCalledWith(map.arguments[0]);
  await user.click(screen.getByRole('button', { name: 'Свернуть основания' })); expect(screen.queryByText('Основание')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: /Возражает: Ответ → Первая мысль/ }));
  await user.click(screen.getByRole('button', { name: 'Удалить связь' })); expect(removeRelation).toHaveBeenCalledWith(map.relations[0]);
});
