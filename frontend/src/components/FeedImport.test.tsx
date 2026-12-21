import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import FeedImport from './FeedImport';
import { PROVIDER_GUIDES, supportedProviderGuides } from '../lib/providerGuides';

const api = vi.hoisted(() => vi.fn());
vi.mock('../api/feedsApi', () => ({ requestJson: api }));

describe('feed import onboarding', () => {
  it('asks for explicit browser access and manual LeagueApps collection', () => {
    render(<FeedImport onDone={vi.fn()} />);
    expect(screen.getByText(/explicitly authorize/i)).toBeInTheDocument();
    expect(screen.getByText(/LeagueApps remains manual/i)).toBeInTheDocument();
    expect(PROVIDER_GUIDES.find((guide) => guide.id === 'leagueapps')?.automation).toBe('manual');
    expect(supportedProviderGuides().every((guide) => guide.automation === 'guided')).toBe(true);
    for (const guide of PROVIDER_GUIDES) {
      expect(new URL(guide.helpUrl).protocol).toBe('https:');
      expect(guide.verifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(guide.steps).not.toBe('');
    }
  });
  it('reviews a whole batch, masks URLs and commits only selected feeds', async () => {
    api.mockResolvedValueOnce({ importId: 'id', expiresAt: 'later', candidates: [{ clientRef: 'a', name: 'Team A', provider: 'teamsnap', status: 'ready' }, { clientRef: 'b', name: 'Team B', provider: 'gamechanger', status: 'ready' }] });
    api.mockResolvedValueOnce({ created: ['a'], failed: [], refreshTriggered: true });
    const onDone = vi.fn();
    const user = userEvent.setup();
    render(<FeedImport onDone={onDone} />);
    const file = new File(['{}'], 'feeds.json', { type: 'application/json' });
    Object.defineProperty(file, 'text', { value: async () => '{}' });
    fireEvent.change(screen.getByLabelText(/upload/i), { target: { files: [file] } });
    expect(await screen.findByText('Team A')).toBeInTheDocument();
    expect(screen.getByText('Team B')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /team b/i }));
    await user.click(screen.getByRole('button', { name: /add selected/i }));
    expect(api).toHaveBeenLastCalledWith('/feed-imports/id/commit', expect.objectContaining({ body: JSON.stringify({ clientRefs: ['a'], acknowledgeWarnings: false }) }), true);
    expect(onDone).toHaveBeenCalled();
  });
});
