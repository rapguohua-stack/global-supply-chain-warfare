'use client';

import React, { useRef, useState } from 'react';
import { GripHorizontal, Maximize2, Minimize2, X } from 'lucide-react';

export interface FloatingWindowProps {
  id: string;
  title: string;
  zIndex: number;
  defaultPos: { x: number; y: number };
  widthClass?: string;
  onFocus: () => void;
  onClose: () => void;
  children: React.ReactNode;
}

export default function DraggableWindow({
  title,
  zIndex,
  defaultPos,
  widthClass = 'w-[680px]',
  onFocus,
  onClose,
  children,
}: FloatingWindowProps) {
  const [pos, setPos] = useState(defaultPos);
  const [maximized, setMaximized] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  return (
    <div
      onMouseDown={onFocus}
      style={
        maximized
          ? { zIndex, left: 12, top: 12, right: 12, bottom: 12 }
          : { zIndex, left: pos.x, top: pos.y }
      }
      className={`fixed flex flex-col overflow-hidden rounded-xl border border-[#2B3C45] bg-[#10181D]/95 text-[#E6ECE8] shadow-[0_18px_50px_rgba(0,0,0,0.55)] backdrop-blur-md ${
        maximized ? 'w-auto h-auto' : `${widthClass} max-h-[76vh] max-w-[92vw]`
      }`}
    >
      <div
        onMouseDown={(e) => {
          onFocus();
          if (maximized) return;
          dragRef.current = { startX: e.clientX, startY: e.clientY, origX: pos.x, origY: pos.y };
          const onMove = (ev: MouseEvent) => {
            if (!dragRef.current) return;
            setPos({
              x: Math.max(0, dragRef.current.origX + (ev.clientX - dragRef.current.startX)),
              y: Math.max(52, dragRef.current.origY + (ev.clientY - dragRef.current.startY)),
            });
          };
          const onUp = () => {
            dragRef.current = null;
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
          };
          window.addEventListener('mousemove', onMove);
          window.addEventListener('mouseup', onUp);
        }}
        className="flex cursor-move select-none items-center justify-between border-b border-[#22313A] bg-[#16222A] px-4 py-2.5"
      >
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[#A5D6C0]">
          <GripHorizontal className="h-3.5 w-3.5 text-[#668579]" />
          <span>{title}</span>
        </div>
        <div className="flex items-center gap-1" onMouseDown={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setMaximized((v) => !v)}
            className="rounded p-1 text-[#869991] hover:bg-[#23323C] hover:text-white"
            title={maximized ? '还原窗口' : '最大化'}
          >
            {maximized ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-[#869991] hover:bg-[#5E2822] hover:text-white"
            title="关闭 (Esc)"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-4">{children}</div>
    </div>
  );
}
