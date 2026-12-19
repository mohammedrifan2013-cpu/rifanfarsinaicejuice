import './globals.css';
import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'RF ICE POPS ERP', description: 'RF ICE POPS business management system' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en"><body>{children}</body></html>; }
