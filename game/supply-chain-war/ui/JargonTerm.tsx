'use client';

import React, { useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import { JARGON_DICT } from '../data/glossary';

export function JargonTerm({ term, label }: { term: keyof typeof JARGON_DICT | string; label?: string }) {
  const [open, setOpen] = useState(false);
  const entry = JARGON_DICT[term];
  if (!entry) return <span>{label || term}</span>;

  return (
    <span className="relative inline-block">
      <button
        type="button"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="border-b border-dashed border-[#6BA58E] font-medium text-[#9ED4BD] hover:text-white transition"
      >
        {label || term}
      </button>
      {open && (
        <div
          onMouseEnter={() => setOpen(true)}
          onMouseLeave={() => setOpen(false)}
          className="absolute left-0 top-full z-[70] mt-1.5 w-72 rounded-xl border border-[#2D473C] bg-[#10181D] p-3.5 text-left text-xs shadow-2xl"
        >
          <div className="font-semibold text-[#9ED4BD] mb-2">{entry.term}</div>
          <div className="space-y-1.5 leading-relaxed text-[#CBD5D0]">
            <div><span className="text-[#7E948A]">① 这是什么：</span>{entry.what}</div>
            <div><span className="text-[#7E948A]">② 干嘛用的：</span>{entry.purpose}</div>
            <div><span className="text-[#6BA58E]">③ 做好好处：</span>{entry.benefit}</div>
            <div><span className="text-[#E08E6D]">④ 搞砸后果：</span>{entry.consequence}</div>
          </div>
        </div>
      )}
    </span>
  );
}

export function GlossaryModal({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const entries = Object.values(JARGON_DICT).filter(
    (e) => !q.trim() || `${e.term} ${e.what} ${e.purpose}`.toLowerCase().includes(q.trim().toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-6 backdrop-blur-sm" onClick={onClose}>
      <div
        className="flex max-h-[82vh] w-full max-w-4xl flex-col rounded-2xl border border-[#2B3B42] bg-[#11191F] text-[#E6ECE8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#223038] px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#9ED4BD]">
            <BookOpen className="h-4 w-4" />
            <span>供应链战情室速查宝典 (快捷键 G)</span>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-[#8A9A93] hover:bg-[#1C2830] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="border-b border-[#223038] px-5 py-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#6B7E77]" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜索术语：MOQ / ISF / D&D / 301 / 三单匹配 / CCC..."
              className="w-full rounded-xl border border-[#283942] bg-[#0B1115] py-2 pl-9 pr-3 text-xs text-white placeholder:text-[#5B6E67] focus:border-[#4F856F] focus:outline-none"
            />
          </div>
        </div>
        <div className="grid gap-3 overflow-y-auto p-5 sm:grid-cols-2">
          {entries.map((e) => (
            <div key={e.term} className="rounded-xl border border-[#223038] bg-[#162129] p-4 text-xs space-y-1.5">
              <div className="font-semibold text-[#9ED4BD]">{e.term}</div>
              <div className="text-[#CBD5D0]"><strong className="text-[#889D94]">① 是什么：</strong>{e.what}</div>
              <div className="text-[#CBD5D0]"><strong className="text-[#889D94]">② 干嘛用：</strong>{e.purpose}</div>
              <div className="text-[#7AC4A4]"><strong>③ 做好了：</strong>{e.benefit}</div>
              <div className="text-[#E08E6D]"><strong>④ 搞砸了：</strong>{e.consequence}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
