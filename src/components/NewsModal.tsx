import React, { useEffect, useState } from 'react';
import { NewsItem, isNewsHidden, setNewsHidden } from '../data/news';

// An email address in the news text becomes a link that opens the player's email app
const EMAIL = /([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/;
const withEmailLinks = (text: string): React.ReactNode =>
  text.split(EMAIL).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={`mailto:${part}`} className="text-amber-300 underline underline-offset-2 hover:text-amber-200">
        {part}
      </a>
    ) : (
      part
    )
  );

// ~~text~~ is shown struck through (e.g. the prize spots that are gone)
const STRUCK = /~~(.+?)~~/;
const withMarkup = (text: string): React.ReactNode =>
  text.split(STRUCK).map((part, i) =>
    i % 2 === 1 ? (
      <s key={i} className="text-stone-500 decoration-2">
        {part}
      </s>
    ) : (
      <React.Fragment key={i}>{withEmailLinks(part)}</React.Fragment>
    )
  );

// A heading: a short line ending in ":", maybe followed by a note in brackets (e.g. "The Prize: (1 already claimed!)")
const HEADING = /^([^\n]{1,40}:)\s*(\([^\n]{1,60}\))?$/;

/**
 * The news pop-up on the main screen (see data/news.ts): its picture across the top, its title under it, then its text.
 * It stays until it's closed (the Close button, Escape, or a click outside it). "Don't show this again" beside Close
 * (off unless the player ticked it before) stops it opening by itself for this piece of news, however it's closed.
 */
export const NewsModal: React.FC<{ news: NewsItem; onClose: () => void }> = ({ news, onClose }) => {
  const [imageFailed, setImageFailed] = useState(false);
  const [dontShowAgain, setDontShowAgain] = useState(() => isNewsHidden(news.id));
  const close = () => {
    setNewsHidden(news.id, dontShowAgain);
    onClose();
  };

  // Escape closes it
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [news.id, dontShowAgain]);

  // {claimed} and {left}: the prize spots claimed so far and those still open (see data/news.ts)
  const claimed = news.prize?.claimed ?? 0;
  const left = Math.max(0, (news.prize?.slots ?? 0) - claimed);
  const body = news.body.replace(/\{claimed\}/g, String(claimed)).replace(/\{left\}/g, String(left));
  const paragraphs = body.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

  return (
    <div
      data-input-always
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-150"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="news-title"
        className="relative w-full max-w-5xl max-h-[85vh] flex flex-col rounded-2xl border border-[#433738] bg-[#272021] shadow-2xl overflow-hidden"
      >
        <div className="overflow-y-auto">
          {/* The picture (a 2:1 panel), fitted to the panel's width and top (never stretched; anything taller than the panel is cut off at the bottom), or until it's added, a plain panel with the title */}
          <div className="relative w-full aspect-[2/1] overflow-hidden bg-[#1c1917] border-b border-[#433738] flex items-center justify-center">
            {imageFailed ? (
              <span className="font-title text-3xl text-stone-500 px-6 text-center">{news.title}</span>
            ) : (
              <img src={news.image} alt={news.title} className="absolute top-0 left-0 w-full h-auto" onError={() => setImageFailed(true)} />
            )}
          </div>

          <div className="px-8 py-3.5 flex flex-col gap-1.5">
            <h2 id="news-title" className="font-title text-2xl text-amber-300 leading-tight">
              {news.title}
            </h2>
            {paragraphs.map((p, i) => {
              const heading = p.match(HEADING);
              return heading ? (
                <h3 key={i} className="font-title text-lg text-stone-100 mt-1 leading-tight">
                  {heading[1]}
                  {heading[2] && <span className="ml-2 text-sm font-bold text-amber-300">{heading[2]}</span>}
                </h3>
              ) : (
                <p key={i} className="text-sm leading-snug text-stone-300 whitespace-pre-line">
                  {withMarkup(p)}
                </p>
              );
            })}
          </div>
        </div>

        <div className="px-8 py-2.5 border-t border-[#433738] flex justify-end items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-stone-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="w-4 h-4 accent-amber-500 cursor-pointer"
            />
            Don't show this again
          </label>
          <button
            onClick={close}
            className="px-5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
