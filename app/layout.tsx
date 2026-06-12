import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Product Thesis Stress Test',
  description: 'Hackaton Desafio IA Bago Peru 2026 product thesis evaluator'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
