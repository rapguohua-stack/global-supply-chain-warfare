import type { Metadata } from 'next';
import React from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'GLOBAL SUPPLY CHAIN WARFARE | 全球跨境供应链战略战情室',
  description: 'PC 端优先的全球跨境供应链经营模拟战略游戏（16 张 IndexedDB 表 · 12 步确定性结算 · 三表财务勾稽）',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen w-full overflow-hidden bg-[#0B131E] text-[#E6ECE8] antialiased">
        {children}
      </body>
    </html>
  );
}
