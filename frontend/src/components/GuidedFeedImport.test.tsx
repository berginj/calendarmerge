import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import FeedImport from './GuidedFeedImport';
import { IMPORT_PROMPT, stageEndpoint } from '../lib/feedImportGuide';

const api = vi.hoisted(() => vi.fn());
vi.mock('../api/feedsApi', () => ({ requestJson: api }));

const ready = { clientRef: 'a', name: 'Team A', provider: 'teamsnap', scope: 'team', status: 'ready', eventCount: 3 };
const warning = { clientRef: 'b', name: 'Team B', provider: 'sportsengine', scope: 'organization', status: 'warning', warnings: ['No upcoming events'] };
const duplicate = { clientRef: 'c', name: 'Team C', provider: 'gamechanger', scope: 'team', status: 'duplicate' };
const invalid = { clientRef: 'd', name: 'Team D', provider: 'unknown', scope: 'unknown', status: 'invalid' };
const unresolved = { clientRef: 'e', name: 'Team E', provider: 'leagueapps', scope: 'team', reason: 'manual-required' };
const preview = { importId: 'id', expiresAt: 'later', candidates: [ready, warning, duplicate, invalid], unresolved: [unresolved] };
function upload() {
  const file = new File(['{}'], 'feeds.json', { type: 'application/json' });
  Object.defineProperty(file, 'text', { value: async () => '{}' });
  fireEvent.change(screen.getByLabelText(/upload/i), { target: { files: [file] } });
}

beforeEach(() => api.mockReset());

describe('guided feed import', () => {
  it('offers an in-app prompt and explicit browser and LeagueApps boundaries', async () => {
    const user = userEvent.setup();
    render(<FeedImport onDone={vi.fn()} />);
    expect(screen.getByRole('list', { name: 'Import steps' })).toHaveTextContent('Sign in');
    expect(screen.getByText(/explicitly authorize/i)).toBeInTheDocument();
    expect(screen.getByText(/LeagueApps remains manual/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copy agent prompt' }));
    expect(await navigator.clipboard.readText()).toBe(IMPORT_PROMPT);
    expect(IMPORT_PROMPT).toContain('LeagueApps is MANUAL ONLY');
    expect(IMPORT_PROMPT).toContain('unresolved');
    expect(stageEndpoint('/api', 'https://example.com')).toBe('https://example.com/api/feed-imports/stage');
    expect(stageEndpoint('https://api.example.com/v1/', 'https://example.com')).toBe('https://api.example.com/v1/feed-imports/stage');
  });

  it('copies complete generated handoff instructions and automatically reviews staged results', async () => {
    api.mockResolvedValueOnce({ token: 'staging-secret', expiresAt: '2099-01-01T00:00:00Z' })
      .mockResolvedValueOnce({ expired: false })
      .mockResolvedValueOnce({ importId: 'id', expired: false })
      .mockResolvedValueOnce(preview);
    const user = userEvent.setup();
    render(<FeedImport onDone={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Create direct handoff' }));
    await user.click(screen.getByRole('button', { name: 'Copy direct handoff instructions' }));
    const copied = await navigator.clipboard.readText();
    expect(copied).toContain('Authorization: Bearer staging-secret');
    expect(copied).toContain('/api/feed-imports/stage');
    expect(copied).toContain('do not return or ask me to copy an import ID');
    expect(screen.queryByLabelText('Handoff token')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Agent stopped?' }));
    expect(screen.getByText(/collection interrupted/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Team A')).toBeInTheDocument(), { timeout: 4000 });
    expect(screen.getByRole('button', { name: 'Copy direct handoff instructions' })).toBeDisabled();
  });

  it('provides retry and local-manifest recovery when the status check fails', async () => {
    api.mockResolvedValueOnce({ token: 'token', expiresAt: '2099-01-01T00:00:00Z' })
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce({ expired: false });
    const user = userEvent.setup();
    render(<FeedImport onDone={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Create direct handoff' }));
    expect(await screen.findByText(/could not check staging/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/upload/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry staging check' }));
    expect(await screen.findByText(/waiting for your agent/i)).toBeInTheDocument();
  });

  it('distinguishes statuses, keeps duplicates and invalid disabled, and adds all ready separately from warnings', async () => {
    api.mockResolvedValueOnce(preview).mockResolvedValueOnce({ created: ['a'], failed: [], refreshTriggered: true });
    const user = userEvent.setup();
    render(<FeedImport onDone={vi.fn()} />);
    upload();
    expect(await screen.findByText('Team A')).toBeInTheDocument();
    expect(screen.getByText(/TeamSnap \/ Team/)).toBeInTheDocument();
    expect(screen.getByText(/SportsEngine \/ Organization/)).toBeInTheDocument();
    expect(screen.getByText(/1 ready · 1 warnings · 1 duplicates · 1 invalid · 1 unresolved/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /team c/i })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /team d/i })).toBeDisabled();
    expect(screen.getByText(/manual collection required/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /official LeagueApps/i })).toHaveAttribute('href', 'https://support.leagueapps.com/hc/en-us/articles/360039381354-Calendar-Sync');
    await user.click(screen.getByRole('button', { name: /add all ready/i }));
    expect(api).toHaveBeenLastCalledWith('/feed-imports/id/commit', expect.objectContaining({ body: JSON.stringify({ clientRefs: ['a'], acknowledgeWarnings: false }) }), true);
  });

  it('requires explicit warning acknowledgement and retries only failed feeds', async () => {
    api.mockResolvedValueOnce(preview)
      .mockResolvedValueOnce({ created: ['a'], failed: [{ clientRef: 'b', message: 'Try again' }], refreshTriggered: true })
      .mockResolvedValueOnce({ created: ['b'], failed: [], refreshTriggered: true });
    const user = userEvent.setup();
    render(<FeedImport onDone={vi.fn()} />);
    upload();
    await screen.findByText('Team A');
    await user.click(screen.getByRole('checkbox', { name: /team b/i }));
    expect(screen.getByRole('button', { name: 'Add selected calendars' })).toBeDisabled();
    await user.click(screen.getByRole('checkbox', { name: /acknowledge/i }));
    await user.click(screen.getByRole('button', { name: 'Add selected calendars' }));
    expect(await screen.findByText('Try again')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /team a/i })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Retry failed feeds' }));
    await waitFor(() => expect(api).toHaveBeenLastCalledWith('/feed-imports/id/commit', expect.objectContaining({ body: JSON.stringify({ clientRefs: ['b'], acknowledgeWarnings: true }) }), true));
  });

  it('offers selectable instructions when clipboard access is blocked', async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('blocked'));
    render(<FeedImport onDone={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: 'Copy agent prompt' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/clipboard was blocked/i);
    expect(screen.getByRole('textbox', { name: /copy these instructions/i })).toHaveValue(IMPORT_PROMPT);
  });
});
