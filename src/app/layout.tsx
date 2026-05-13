import type { Metadata } from 'next';
import './globals.css';
import { WalletProvider } from '@/components/providers/wallet-provider';

export const metadata: Metadata = {
  title: 'GenLayer Consensus Watch',
  description: 'Public dashboard for GenLayer validator consensus behavior',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <WalletProvider>{children}</WalletProvider>
      </body>
    </html>
  );
}
