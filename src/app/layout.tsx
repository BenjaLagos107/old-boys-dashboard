import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Old Boys | Estadísticas',
  description: 'Dashboard de estadísticas históricas de Old Grangonian Club (Old Boys)',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
