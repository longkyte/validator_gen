// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ContractControlCenter } from '@/components/dashboard/contract-control-center';
import { fetchRegistry } from '@/lib/api-client';
import { useAccount, useWalletClient } from 'wagmi';

vi.mock('wagmi', () => ({
  useAccount: vi.fn(),
  useWalletClient: vi.fn(),
}));

vi.mock('@/lib/api-client', () => ({
  fetchRegistry: vi.fn(),
  trackExecutionTxHash: vi.fn(),
}));

describe('ContractControlCenter', () => {
  const ownerAddress = '0x2222222222222222222222222222222222222222';

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAccount).mockReturnValue({
      address: ownerAddress,
      isConnected: true,
    } as unknown as ReturnType<typeof useAccount>);
    vi.mocked(useWalletClient).mockReturnValue({
      data: { account: { address: ownerAddress } },
    } as unknown as ReturnType<typeof useWalletClient>);
    vi.mocked(fetchRegistry).mockResolvedValue({
      status: 'ready',
      registry: {
        address: '0x1111111111111111111111111111111111111111',
        owner: ownerAddress,
        projectName: 'Test registry',
        dashboardUrl: 'https://example.test',
        watchedContracts: [],
      },
    });
  });

  it('shows unsupported browser write errors after wallet owner preconditions pass', async () => {
    render(createElement(ContractControlCenter, { onIndexedExecution: vi.fn() }));

    await screen.findByText('Registry is ready.');
    fireEvent.change(screen.getByLabelText('Contract address'), {
      target: { value: '0x3333333333333333333333333333333333333333' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add watched contract' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('does not expose a real GenLayer browser write method');
    await waitFor(() => expect(fetchRegistry).toHaveBeenCalledTimes(1));
  });
});
