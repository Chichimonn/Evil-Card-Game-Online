import React, { useState, useMemo, useEffect, useRef } from 'react';
import { CardItem } from '../types/card';
import { CardThumbnail } from './CardThumbnail';
import { resolveCardId } from '../data/cardsData';
import { compareCards } from '../utils/cardSort';
import { COPYRIGHT_NOTICE } from '../data/copyrightNotice';
import { formatDeckText, parseDeckText, DECK_SIZE, MAX_COPIES } from '../utils/deckText';
import { playCardDrawSound } from '../utils/audio';
import { formatFusionRequirements, formatTributeRequirements } from '../utils/reinforceRules';
import {
  Plus,
  Minus,
  Trash2,
  Download,
  Copy,
  Search,
  Layers,
  Edit3,
  Save,
  BookmarkCheck,
  FolderOpen,
  X,
  GripVertical,
  ChevronUp,
  ChevronDown
} from 'lucide-react';
import { getCardClasses, hasClass, nameHasWord, nameWords } from '../utils/unitClasses';
 
export interface DeckCardEntry {
  card: CardItem;
  quantity: number;
}
 
export interface SavedDeck {
  id: string;
  name: string;
  updatedAt: string;
  cardCount: number;
  cards: { id: string; quantity: number }[];
}
 
interface DeckbuilderProps {
  cards: CardItem[];
  // Editing a campaign's deck: only the cards the player has in it, and only as many copies as they have
  run?: {
    cards: { id: string; quantity: number }[]; // what the player has
    deck: { id: string; quantity: number }[]; // the deck as it is
    newCardIds: string[]; // cards won and not clicked here yet, newest first: listed on top, marked New
    onTouchCard: (cardId: string) => void; // a new card was clicked (or dragged): it isn't new any more
    savedDecksKey: string; // where its saved decks are kept, apart from the main ones
    onUseDeck: (deck: { id: string; quantity: number }[]) => void; // a full deck was saved, loaded or imported
  };
}
 
const LOCAL_STORAGE_SAVED_DECKS = 'evil_cg_saved_decks';
const LOCAL_STORAGE_ACTIVE_DECK = 'evil_cg_active_deck';
 
// Width of each card tile in the catalog, in pixels. Change this to resize cards.
const TILE_W = 360;

// Tokens can't go in a deck
const isTokenCard = (card: CardItem) => card.isWall || card.art?.includes('token') || card.type === 'token';

// A fairy (counted on its own in the deck's counts)
const isFairyCard = (card: CardItem) => hasClass(card, 'Fairy');

const UNCLASSED = 'unclassed';

// The types the class toggles offer: any word of a name that at least MIN_TYPE_BASICS deckable basic units have (e.g.
// Warden, from Frozen Warden, Warden Mage and the rest). Keys are lower case, values as written in the names.
const MIN_TYPE_BASICS = 6;
const getDeckClasses = (cards: CardItem[]): Map<string, string> => {
  const basicsPerWord = new Map<string, number>();
  cards
    .filter((card) => card.basic && !isTokenCard(card))
    .forEach((card) => new Set(nameWords(card)).forEach((w) => basicsPerWord.set(w, (basicsPerWord.get(w) || 0) + 1)));
  const classes = new Map<string, string>();
  basicsPerWord.forEach((n, w) => n >= MIN_TYPE_BASICS && classes.set(w.toLowerCase(), w));
  return classes;
};

// The types a card's name has, in the order its name gives them
const getCardTypes = (card: CardItem, classes: Map<string, string>): string[] =>
  Array.from(new Set(nameWords(card).filter((w) => classes.has(w.toLowerCase()))));

// The type a card is grouped under when sorting: its first type, else the first type its requirement names
const getCardSortClass = (card: CardItem, classes: Map<string, string>): string | null =>
  getCardTypes(card, classes)[0] ||
  (card.reinforce?.requirement || []).flat().find((name) => name && classes.has(name.toLowerCase())) ||
  null;

// A type filter matches a card of that type, or a promote/tribute/fusion card whose requirement names it
const cardMatchesClass = (card: CardItem, cls: string, classes: Map<string, string>): boolean => {
  // Unclassed: cards that go with no type at all (none in the name, and none named in a requirement)
  if (cls === UNCLASSED) return getCardSortClass(card, classes) === null;
  const target = cls.toLowerCase();
  return (
    nameHasWord(card, cls) ||
    Boolean(card.reinforce?.requirement?.some((options) => options.some((o) => o.toLowerCase() === target)))
  );
};

export const Deckbuilder: React.FC<DeckbuilderProps> = ({
  cards: allCards,
  run
}) => {
  // The cards to build with, and how many copies of each the deck may have
  const runCards = run?.cards;
  const cards = useMemo(
    () => (runCards ? allCards.filter((c) => runCards.some((r) => r.id === c.id)) : allCards),
    [allCards, runCards]
  );
  const maxCopies = (cardId: string): number =>
    runCards ? Math.min(MAX_COPIES, runCards.find((r) => r.id === cardId)?.quantity ?? 0) : MAX_COPIES;
  const savedDecksKey = run?.savedDecksKey ?? LOCAL_STORAGE_SAVED_DECKS;
  // The new cards on top, as they were when this opened: a clicked one loses its mark at once but keeps its place until
  // the next time, so the cards don't shift under the pointer (e.g. between two clicks on Add)
  const [newOnTop] = useState<string[]>(() => run?.newCardIds ?? []);
  const isNewCard = (cardId: string) => Boolean(run?.newCardIds.includes(cardId));
  const touchCard = (cardId: string) => {
    if (isNewCard(cardId)) run?.onTouchCard(cardId);
  };

  // Load saved state or default
  const [deckName, setDeckName] = useState(run ? "Campaign Deck" : "My EVIL Deck");
  const [deckEntries, setDeckEntries] = useState<DeckCardEntry[]>(() =>
    (run?.deck ?? []).flatMap((e) => {
      const card = allCards.find((c) => c.id === e.id);
      return card ? [{ card, quantity: e.quantity }] : [];
    })
  );
 
  const [searchFilter, setSearchFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'basic' | 'promote' | 'fusion' | 'tribute' | 'token'>('all');
  // The classes turned on in the class toggles (none on: every class shows)
  const [classFilter, setClassFilter] = useState<string[]>([]);
  const [isClassBarOpen, setIsClassBarOpen] = useState(true);
  // How many filters are narrowing the catalog: a type chosen, and each class on (for the hide tab's warning)
  const filtersOn = (categoryFilter !== 'all' ? 1 : 0) + classFilter.length;
  // One class at a time (choosing another turns the last one off), unless several are allowed
  const [allowManyClasses, setAllowManyClasses] = useState(false);
  const toggleClass = (id: string) =>
    setClassFilter((on) => (on.includes(id) ? on.filter((c) => c !== id) : allowManyClasses ? [...on, id] : [id]));
  // (back to one at a time with several on: the last one chosen stays)
  const toggleAllowManyClasses = () => {
    if (allowManyClasses) setClassFilter((on) => on.slice(-1));
    setAllowManyClasses(!allowManyClasses);
  };
  // A short notice at the top (ok: blue with a tick; otherwise red, e.g. why a deck can't be saved)
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showNotice = (text: string, ok = true) => {
    setNotice({ text, ok });
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(null), ok ? 3000 : 6000);
  };
  // Show as Text: the deck as text (see utils/deckText), to copy out or paste a deck in. It follows the deck until
  // it's typed in.
  const [isTextMode, setIsTextMode] = useState(false);
  // The deck's counts of each kind (basics, promotes, tributes, fusions), hidden at first
  const [isDeckCountsOpen, setIsDeckCountsOpen] = useState(false);
  const [deckTextDraft, setDeckTextDraft] = useState('');
  const [isDeckTextEdited, setIsDeckTextEdited] = useState(false);
 
  // Rename Deck feature
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(deckName);
 
  // Saved Decks modal
  const [showSavedDecksModal, setShowSavedDecksModal] = useState(false);
  const [savedDecksList, setSavedDecksList] = useState<SavedDeck[]>(() => {
    try {
      const saved = localStorage.getItem(savedDecksKey);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });
 
  // Auto-persist active deck
  useEffect(() => {
    if (run) return;
    try {
      localStorage.setItem(
        LOCAL_STORAGE_ACTIVE_DECK,
        JSON.stringify({
          name: deckName,
          cards: deckEntries.map(e => ({ id: e.card.id, quantity: e.quantity }))
        })
      );
    } catch {
      // ignore
    }
  }, [deckName, deckEntries]);
 
  // Deck statistics (Limits: max 3 per card, max 40 total)
  const totalCards = useMemo(() => {
    return deckEntries.reduce((sum, entry) => sum + entry.quantity, 0);
  }, [deckEntries]);
 
  const isDeckFull = totalCards >= 40;
 
  // How many of each kind the deck has (shown under the deck's buttons)
  // (fairies are basic units, counted on their own: the five kinds add up to the deck)
  const stats = useMemo(() => {
    const typeCounts: Record<string, number> = { basic: 0, promote: 0, tribute: 0, fusion: 0, fairy: 0 };
    deckEntries.forEach((entry) => {
      if (entry.card.basic && isFairyCard(entry.card)) typeCounts.fairy += entry.quantity;
      else if (entry.card.basic) typeCounts.basic += entry.quantity;
      else if (entry.card.reinforce?.mode === 'promote') typeCounts.promote += entry.quantity;
      else if (entry.card.reinforce?.mode === 'tribute') typeCounts.tribute += entry.quantity;
      else if (entry.card.reinforce?.mode === 'fusion') typeCounts.fusion += entry.quantity;
    });
    return { typeCounts };
  }, [deckEntries]);
 
  // Catalog filtered cards sorted by class (read from card names)
  // Every type with enough basic units (see getDeckClasses); the toggles are ordered in classOptions, Unclassed then Fairy last
  const deckClasses = useMemo(() => getDeckClasses(allCards), [allCards]);

  // The deck's most played types (shown beside the counts of each kind), most first, then by name:
  //   - basics: the classes of its basic units (not fairies, counted apart), a unit with two counting for both;
  //   - upgrades: the classes its promotes, tributes and fusions name in what they need, each once per card.
  // A card with no class among them counts as Other.
  const deckTypeTotals = useMemo(() => {
    // How many of the deck's cards of one kind go with each type (types: the classes a card goes with; none: Other)
    const tally = (isKind: (card: CardItem) => boolean, typesOf: (card: CardItem) => string[]) => {
      const counts = new Map<string, number>();
      deckEntries.forEach((entry) => {
        if (!isKind(entry.card)) return;
        const types = typesOf(entry.card);
        (types.length ? types : ['Other']).forEach((t) => counts.set(t, (counts.get(t) || 0) + entry.quantity));
      });
      return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    };
    const classNames = (words: string[]) =>
      Array.from(new Set(words.map((w) => deckClasses.get(w.toLowerCase())).filter((n): n is string => Boolean(n))));
    return {
      basics: tally(
        (card) => Boolean(card.basic) && !isFairyCard(card),
        (card) => getCardTypes(card, deckClasses)
      ),
      upgrades: tally(
        (card) => !card.basic && Boolean(card.reinforce) && card.reinforce!.mode !== 'basic',
        (card) => classNames((card.reinforce?.requirement || []).flat())
      )
    };
  }, [deckEntries, deckClasses]);
  const classOptions = useMemo(() => {
    const deckable = cards.filter((card) => !isTokenCard(card));
    // Most basic units of the type first, then most upgrades (promotes, tributes and fusions that name it), then by name
    const options = Array.from(deckClasses.values())
      .map((name) => {
        const matching = deckable.filter((card) => cardMatchesClass(card, name, deckClasses));
        const basics = matching.filter((card) => card.basic).length;
        const upgrades = matching.filter((card) => !card.basic && card.reinforce && card.reinforce.mode !== 'basic').length;
        return { id: name, label: name, count: matching.length, basics, upgrades };
      })
      .sort((a, b) => b.basics - a.basics || b.upgrades - a.upgrades || a.label.localeCompare(b.label));
    const unclassedCount = deckable.filter((card) => cardMatchesClass(card, UNCLASSED, deckClasses)).length;
    // (a campaign's cards: only the classes among them)
    if (runCards) options.splice(0, options.length, ...options.filter((o) => o.count > 0));
    if (unclassedCount > 0) options.push({ id: UNCLASSED, label: 'Unclassed', count: unclassedCount, basics: 0, upgrades: 0 });
    // Fairies always last
    const isFairy = (o: { id: string }) => o.id.toLowerCase() === 'fairy';
    return [...options.filter((o) => !isFairy(o)), ...options.filter(isFairy)];
  }, [cards, deckClasses, runCards]);

  // The catalog, and how many cards the search alone hides from it (ones every other filter lets through)
  const { catalogCards, searchHiddenCount } = useMemo(() => {
    const passesSearch = (card: CardItem) => {
      if (!searchFilter.trim()) return true;
      const query = searchFilter.toLowerCase();
      return Boolean(
        card.name.toLowerCase().includes(query) ||
        card.id.toLowerCase().includes(query) ||
        getCardClasses(card).some(t => t.toLowerCase().includes(query)) ||
        card.reinforce?.requirement?.some(options => options.some(o => o !== '*' && o.toLowerCase().includes(query))) ||
        card.abilities?.some(a => a.name.toLowerCase().includes(query))
      );
    };
    const passesFilters = (card: CardItem) => {
      // Disallow tokens from player deck building
      if (isTokenCard(card)) return false;
 
      if (categoryFilter === 'basic' && !card.basic) return false;
      if (categoryFilter === 'promote' && card.reinforce?.mode !== 'promote') return false;
      if (categoryFilter === 'fusion' && card.reinforce?.mode !== 'fusion') return false;
      if (categoryFilter === 'tribute' && card.reinforce?.mode !== 'tribute') return false;
 
      // Class filter
      // (a card of any class turned on)
      if (classFilter.length > 0 && !classFilter.some((cls) => cardMatchesClass(card, cls, deckClasses))) return false;
      return true;
    };
    const filtered = cards.filter(passesFilters);
    const shown = filtered.filter(passesSearch);

    // A campaign's new cards first, newest on top; then basic units, promotes, tributes and fusions, alphabetical within
    // each; fairies last (see utils/cardSort)
    const newRank = (card: CardItem) => {
      const at = newOnTop.indexOf(card.id);
      return at < 0 ? newOnTop.length : at;
    };
    return { catalogCards: [...shown].sort((a, b) => newRank(a) - newRank(b) || compareCards(a, b)), searchHiddenCount: filtered.length - shown.length };
  }, [cards, categoryFilter, classFilter, searchFilter, deckClasses, newOnTop]);
 
  // Add card to deck (Max 3 copies of each card, max 40 total, no tokens)
  const handleAddCard = (card: CardItem) => {
    if (isTokenCard(card)) return;
    if (totalCards >= 40) return;
    const existing = deckEntries.find(e => e.card.id === card.id);
    const max = maxCopies(card.id);
    if ((existing?.quantity ?? 0) >= max) return;
 
    touchCard(card.id);
    playCardDrawSound();
    setDeckEntries(prev => {
      const match = prev.find(e => e.card.id === card.id);
      if (match) {
        if (match.quantity >= max) return prev;
        return prev.map(e => e.card.id === card.id ? { ...e, quantity: e.quantity + 1 } : e);
      }
      return [...prev, { card, quantity: 1 }];
    });
  };
 
  // Remove card from deck
  const handleRemoveCard = (cardId: string) => {
    setDeckEntries(prev => {
      const existing = prev.find(e => e.card.id === cardId);
      if (!existing) return prev;
      if (existing.quantity > 1) {
        return prev.map(e => e.card.id === cardId ? { ...e, quantity: e.quantity - 1 } : e);
      }
      return prev.filter(e => e.card.id !== cardId);
    });
  };
 
  // Remove entire entry
  const handleDeleteCard = (cardId: string) => {
    setDeckEntries(prev => prev.filter(e => e.card.id !== cardId));
  };
 
  // Clear deck
  const handleClearDeck = () => {
    setDeckEntries([]);
  };
 
  // Save Deck Feature (Online browser persistence via localStorage)
  const handleSaveDeck = () => {
    if (totalCards !== DECK_SIZE) {
      showNotice(`A deck needs exactly ${DECK_SIZE} cards to be saved (this one has ${totalCards}).`, false);
      return;
    }
    try {
      const existingStr = localStorage.getItem(savedDecksKey);
      const existing: SavedDeck[] = existingStr ? JSON.parse(existingStr) : [];
      const updatedDeck: SavedDeck = {
        id: `deck_${Date.now()}`,
        name: deckName.trim() || 'Untitled Deck',
        updatedAt: new Date().toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
        cardCount: totalCards,
        cards: deckEntries.map(e => ({ id: e.card.id, quantity: e.quantity }))
      };
 
      // Filter out duplicate names or update
      const filtered = existing.filter(d => d.name.toLowerCase() !== updatedDeck.name.toLowerCase());
      const updatedList = [updatedDeck, ...filtered];
 
      localStorage.setItem(savedDecksKey, JSON.stringify(updatedList));
      setSavedDecksList(updatedList);
      run?.onUseDeck(updatedDeck.cards);
 
      showNotice(`Deck "${updatedDeck.name}" saved!`);
    } catch (err) {
      console.error('Failed to save deck to storage:', err);
    }
  };
 
  // Load a Saved Deck
  const handleLoadSavedDeck = (savedDeck: SavedDeck) => {
    setDeckName(savedDeck.name);
    const loadedEntries: DeckCardEntry[] = [];
    savedDeck.cards.forEach(item => {
      const card = cards.find(c => c.id === resolveCardId(item.id));
      if (card) {
        loadedEntries.push({ card, quantity: Math.min(item.quantity, maxCopies(card.id)) });
      }
    });
    setDeckEntries(loadedEntries);
    if (loadedEntries.reduce((n, e) => n + e.quantity, 0) === DECK_SIZE) {
      run?.onUseDeck(loadedEntries.map((e) => ({ id: e.card.id, quantity: e.quantity })));
    }
    setShowSavedDecksModal(false);
    playCardDrawSound();
  };
 
  // Delete a Saved Deck
  const handleDeleteSavedDeck = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const updated = savedDecksList.filter(d => d.id !== id);
      localStorage.setItem(savedDecksKey, JSON.stringify(updated));
      setSavedDecksList(updated);
    } catch {
      // ignore
    }
  };
 
  // Confirm Rename Deck
  const handleConfirmRename = () => {
    if (renameValue.trim()) {
      setDeckName(renameValue.trim());
    }
    setIsRenaming(false);
  };
 
 
  // The current deck as text
  const deckText = useMemo(() => formatDeckText(deckName, deckEntries), [deckName, deckEntries]);
  const shownDeckText = isDeckTextEdited ? deckTextDraft : deckText;

  // Export: copies the deck as text
  const handleExportDeckText = () => {
    navigator.clipboard
      .writeText(deckText)
      .then(() => showNotice(`"${deckName}" copied to the clipboard as text.`))
      .catch(() => showNotice("Couldn't copy to the clipboard: select the text and copy it yourself.", false));
  };

  // Import: saves the deck typed or pasted in the text box as a new deck (a name already saved gets a number), and
  // opens it here
  const handleImportDeckText = () => {
    const parsed = parseDeckText(shownDeckText, cards.filter((c) => !isTokenCard(c)));
    if (run) {
      parsed.entries
        .filter((e) => e.quantity > maxCopies(e.card.id) && e.quantity <= MAX_COPIES)
        .forEach((e) => parsed.problems.push(`${e.card.name}: ${e.quantity} copies (you have ${maxCopies(e.card.id)}).`));
    }
    if (parsed.problems.length > 0) {
      showNotice(`Can't import: ${parsed.problems.slice(0, 3).join(' ')}`, false);
      return;
    }
    const taken = new Set(savedDecksList.map((d) => d.name.toLowerCase()));
    let name = parsed.name;
    for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${parsed.name} (${n})`;
    const newDeck: SavedDeck = {
      id: `deck_${Date.now()}`,
      name,
      updatedAt: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      cardCount: parsed.total,
      cards: parsed.entries.map((e) => ({ id: e.card.id, quantity: e.quantity }))
    };
    const updatedList = [newDeck, ...savedDecksList];
    try {
      localStorage.setItem(savedDecksKey, JSON.stringify(updatedList));
    } catch {
      // (kept for this visit only)
    }
    setSavedDecksList(updatedList);
    setDeckName(name);
    setDeckEntries(parsed.entries);
    run?.onUseDeck(newDeck.cards);
    setIsDeckTextEdited(false);
    playCardDrawSound();
    showNotice(`Imported and saved "${name}".`);
  };

  // Drag and Drop state between deck and pool
  const [draggingFrom, setDraggingFrom] = useState<'pool' | 'deck' | null>(null);
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [dragCounterDeck, setDragCounterDeck] = useState(0);
  const [dragCounterPool, setDragCounterPool] = useState(0);
  // Reordering the deck (card view): where the card being dragged would go if dropped, as the index of the entry it
  // would go before (deckEntries.length: at the end); null when it isn't over the deck list
  const [deckDropIndex, setDeckDropIndex] = useState<number | null>(null);
 
  const handleGlobalDragEnd = () => {
    setDraggingFrom(null);
    setDraggedCardId(null);
    setDragCounterDeck(0);
    setDragCounterPool(0);
    setDeckDropIndex(null);
  };
 
  // Moves the dragged deck entry to before the entry at index "to" (deckEntries.length: the end)
  const moveDeckEntry = (cardId: string, to: number) => {
    setDeckEntries((prev) => {
      const from = prev.findIndex((e) => e.card.id === cardId);
      if (from < 0) return prev;
      const target = from < to ? to - 1 : to;
      if (target === from) return prev;
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };
 
  // Whether dropping at this index would leave the dragged card where it is (no line is shown there)
  const isNoMoveDrop = (index: number): boolean => {
    const from = deckEntries.findIndex((e) => e.card.id === draggedCardId);
    return from < 0 || index === from || index === from + 1;
  };
 
  const handleDeckDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    if (draggingFrom === 'pool') {
      setDragCounterDeck((prev) => prev + 1);
    }
  };
 
  const handleDeckDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragCounterDeck((prev) => Math.max(0, prev - 1));
    // (out of the deck column altogether: no line)
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDeckDropIndex(null);
  };
 
  const handleDeckDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (draggingFrom === 'pool') {
      e.dataTransfer.dropEffect = 'copy';
    }
  };
 
  const handleDeckDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragCounterDeck(0);
    // A card of the deck dropped back on it: moved to where its line was (dropped anywhere else on the deck: stays put)
    if (draggingFrom === 'deck') {
      if (draggedCardId && deckDropIndex !== null) moveDeckEntry(draggedCardId, deckDropIndex);
      handleGlobalDragEnd();
      return;
    }
    let cardId = draggedCardId;
 
    try {
      const dataStr = e.dataTransfer.getData('text/plain');
      if (dataStr) {
        const parsed = JSON.parse(dataStr);
        if (parsed.cardId) cardId = parsed.cardId;
      }
    } catch {
      // ignore
    }
 
    if (cardId) {
      const card = cards.find((c) => c.id === cardId);
      if (card) {
        handleAddCard(card);
      }
    }
 
    setDraggingFrom(null);
    setDraggedCardId(null);
    setDeckDropIndex(null);
  };
 
  const handlePoolDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    if (draggingFrom === 'deck') {
      setDragCounterPool((prev) => prev + 1);
    }
  };
 
  const handlePoolDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragCounterPool((prev) => Math.max(0, prev - 1));
  };
 
  const handlePoolDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (draggingFrom === 'deck') {
      e.dataTransfer.dropEffect = 'move';
    }
  };
 
  const handlePoolDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragCounterPool(0);
    let cardId = draggedCardId;
 
    try {
      const dataStr = e.dataTransfer.getData('text/plain');
      if (dataStr) {
        const parsed = JSON.parse(dataStr);
        if (parsed.cardId) cardId = parsed.cardId;
      }
    } catch {
      // ignore
    }
 
    if (cardId) {
      handleRemoveCard(cardId);
    }
 
    setDraggingFrom(null);
    setDraggedCardId(null);
  };
 
  return (
    <div className="flex-1 flex flex-col lg:flex-row overflow-hidden max-w-[1800px] mx-auto w-full p-6 gap-6 relative select-none">
      {/* Save Success Toast */}
      {notice && (
        <div
          className={`absolute top-8 left-1/2 -translate-x-1/2 z-50 max-w-[90%] font-bold px-4 py-2 rounded-lg shadow-2xl flex items-center gap-2 text-xs animate-in fade-in slide-in-from-top-3 ${
            notice.ok ? 'bg-sky-400 text-stone-950' : 'bg-rose-900 text-rose-50 border border-rose-500'
          }`}
        >
          {notice.ok ? <BookmarkCheck className="w-4 h-4 shrink-0" /> : <X className="w-4 h-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}
 
      {/* ================= LEFT COLUMN: CURRENT DECK & STATS ================= */}
      <div
        onDragEnter={handleDeckDragEnter}
        onDragLeave={handleDeckDragLeave}
        onDragOver={handleDeckDragOver}
        onDrop={handleDeckDrop}
        className="w-full lg:w-[460px] bg-stone-900/60 border border-stone-800 rounded-xl flex flex-col overflow-hidden shrink-0 shadow-xl relative"
      >
        {/* 50% transparency green overlay with ADD written across when hovering to add a card */}
        {draggingFrom === 'pool' && dragCounterDeck > 0 && (
          <div className="absolute inset-0 z-50 bg-emerald-500/50 backdrop-blur-[2px] flex flex-col items-center justify-center pointer-events-none border-4 border-emerald-400 border-dashed rounded-xl animate-in fade-in duration-150">
            <Plus className="w-16 h-16 text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)] stroke-[4] animate-bounce" />
            <span className="text-5xl sm:text-6xl font-black text-white tracking-widest drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)] uppercase font-mono mt-1">
              ADD
            </span>
            <span className="text-xs font-mono font-bold text-white drop-shadow-md mt-1 bg-black/40 px-11 py-1 rounded-full">
              Drop here to add to deck
            </span>
          </div>
        )}
        {/* Deck Header */}
        <div className="relative z-10 p-4 border-b border-stone-800 bg-stone-900 flex flex-col gap-3">
          {/* Deck Title & Rename Deck Feature */}
          <div className="flex items-center justify-between gap-3">
            {isRenaming ? (
              <div className="flex items-center gap-2 flex-1">
                <input
                  type="text"
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleConfirmRename();
                    if (e.key === 'Escape') setIsRenaming(false);
                  }}
                  autoFocus
                  placeholder="Enter deck name..."
                  className="bg-stone-950 px-2.5 py-1 rounded font-serif font-bold text-lg text-stone-100 border border-sky-400 focus:outline-hidden flex-1"
                />
                <button
                  onClick={handleConfirmRename}
                  className="px-2.5 py-1 bg-red-800 text-red-50 font-bold rounded text-xs hover:bg-red-700"
                >
                  Save
                </button>
                <button
                  onClick={() => setIsRenaming(false)}
                  className="px-2 py-1 bg-stone-800 text-stone-300 rounded text-xs hover:bg-stone-700"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <h3 className="font-serif font-bold text-xl text-stone-100 truncate">
                  {deckName}
                </h3>
                <button
                  onClick={() => {
                    setRenameValue(deckName);
                    setIsRenaming(true);
                  }}
                  className="p-1 text-stone-400 hover:text-red-500 hover:bg-stone-800 rounded transition-colors shrink-0"
                  title="Rename Deck"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
 
            {/* Deck Count Pill: Limit 40 */}
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`px-3 py-1 rounded-md text-xs font-mono font-bold border transition-colors ${
                  isDeckFull
                    ? 'bg-sky-950 text-sky-300 border-sky-400 shadow-sm'
                    : totalCards >= 30
                    ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                    : 'bg-stone-800 text-stone-300 border-stone-700'
                }`}
              >
                {totalCards} / 40 Cards {isDeckFull && '(Full)'}
              </span>
            </div>
          </div>
 
          {/* Quick Deck Actions with Save Deck & Rename Deck */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Save Deck Feature */}
            <button
              onClick={handleSaveDeck}
              className="flex items-center gap-1.5 px-3 py-1 text-xs bg-red-800 hover:bg-red-700 text-red-50 font-bold rounded shadow-xs transition-colors"
              title="Save Deck to online browser storage"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Deck</span>
            </button>
 
            {/* Load Deck: the saved decks */}
            <button
              onClick={() => setShowSavedDecksModal(true)}
              className="flex items-center gap-1 px-2.5 py-1 text-xs bg-stone-800 hover:bg-stone-700 text-stone-200 rounded border border-stone-700 transition-colors"
              title="Open one of your saved decks"
            >
              <FolderOpen className="w-3.5 h-3.5 text-sky-400" />
              <span>Load Deck ({savedDecksList.length})</span>
            </button>

            <button
              onClick={handleClearDeck}
              className="flex items-center gap-1 px-2.5 py-1 text-xs bg-stone-800 hover:bg-rose-900/60 text-stone-300 hover:text-rose-200 rounded border border-stone-700 transition-colors"
              title="Clear all cards"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          </div>

          {/* Show as Text / Show as Cards: switches the deck list for the deck as text (Export copies it, Import saves what's
              typed as a new deck) and back. One width for both labels (the longer one), so it doesn't jump. The deck
              rules sit beside it. */}
          <div className="flex items-center justify-between gap-3">
            <button
              onClick={() => {
                setIsTextMode((on) => !on);
                setIsDeckTextEdited(false);
              }}
              aria-pressed={isTextMode}
              title={isTextMode ? 'Back to the deck list' : 'Show the deck as text, to copy it out or paste a deck in'}
              className="grid px-2.5 py-1 text-xs bg-stone-800 hover:bg-stone-700 text-stone-200 rounded border border-stone-700 transition-colors cursor-pointer"
            >
              {/* (both labels in one spot, the hidden one keeping the width) */}
              <span className={`col-start-1 row-start-1 ${isTextMode ? 'invisible' : ''}`}>Show as Text</span>
              <span className={`col-start-1 row-start-1 ${isTextMode ? '' : 'invisible'}`}>Show as Cards</span>
            </button>
            <span className="text-[11px] text-stone-400 font-mono text-right">Exactly 40 cards, up to 3 of each</span>
          </div>
 
          {/* How many of each kind the deck has (hidden at first: the small tab under the middle of this header shows it) */}
          {/* Three columns, five rows each: how many of each kind (left); the basics' top types (middle); the upgrades'
              (promotes, tributes, fusions) top types, by the types they need (right) */}
          {isDeckCountsOpen && (
            <div className="pt-2 border-t border-stone-800/80 text-xs leading-tight grid grid-cols-3 gap-2">
              <div>
                <div className="text-sky-300">Basics: {stats.typeCounts.basic || 0}</div>
                <div className="text-emerald-300">Promotes: {stats.typeCounts.promote || 0}</div>
                <div className="text-rose-300">Tributes: {stats.typeCounts.tribute || 0}</div>
                <div className="text-purple-300">Fusions: {stats.typeCounts.fusion || 0}</div>
                <div className="text-yellow-300">Fairies: {stats.typeCounts.fairy || 0}</div>
              </div>
              {([['Basics', deckTypeTotals.basics], ['Upgrades', deckTypeTotals.upgrades]] as const).map(([title, list], col) => (
                <div key={title} className={col === 0 ? 'justify-self-center' : 'justify-self-end'}>
                  <div className="text-stone-200 font-bold">{title}:</div>
                  {list.length === 0 ? (
                    <div className="text-stone-500">None yet</div>
                  ) : (
                    list.slice(0, 4).map(([type, n]) => (
                      <div key={type} className="text-stone-300">
                        {type}: {n}
                      </div>
                    ))
                  )}
                </div>
              ))}
            </div>
          )}
          <button
            onClick={() => setIsDeckCountsOpen((open) => !open)}
            title={isDeckCountsOpen ? 'Hide the deck counts' : 'Show how many of each kind the deck has'}
            className="absolute top-full left-1/2 -translate-x-1/2 z-10 px-3 py-0.5 rounded-b-md bg-stone-950/95 border border-t-0 border-stone-800 text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
          >
            {isDeckCountsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
 
        {/* Deck Cards List */}
        {isTextMode ? (
          <div className="flex-1 min-h-0 p-3 flex flex-col gap-2">
            <textarea
              value={shownDeckText}
              onChange={(e) => {
                setDeckTextDraft(e.target.value);
                setIsDeckTextEdited(true);
              }}
              spellCheck={false}
              className="flex-1 min-h-0 w-full bg-stone-950 border border-stone-700 rounded p-2 text-xs font-mono text-stone-100 focus:outline-hidden focus:border-sky-400 resize-none select-text custom-scrollbar"
              placeholder={'Deck: My EVIL Deck\n3x Sentinel Knight'}
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleExportDeckText}
                className="flex items-center gap-1 px-2.5 py-1 text-xs bg-stone-800 hover:bg-stone-700 text-stone-200 rounded border border-stone-700 transition-colors"
                title="Copy this deck as text"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
              <button
                onClick={handleImportDeckText}
                className="flex items-center gap-1 px-2.5 py-1 text-xs bg-stone-800 hover:bg-stone-700 text-stone-200 rounded border border-stone-700 transition-colors"
                title="Save the deck written above as a new deck"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Import</span>
              </button>
            </div>
          </div>
        ) : (
        <div
          className="flex-1 p-3 overflow-y-auto flex flex-col gap-1.5 custom-scrollbar"
          onDragOver={(e) => {
            // Where a card of the deck being dragged would go: before the first card whose middle is below the pointer
            // (over a card, its upper half puts it above, its lower half below; the gaps and the space under the last
            // card count too)
            if (draggingFrom !== 'deck') return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            const rows = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[data-deck-row]'));
            const at = rows.findIndex((row) => {
              const r = row.getBoundingClientRect();
              return e.clientY < r.top + r.height / 2;
            });
            setDeckDropIndex(at < 0 ? rows.length : at);
          }}
        >
          {deckEntries.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 text-stone-500">
              <Layers className="w-10 h-10 mb-2 opacity-40 text-sky-400" />
              <p className="text-sm font-semibold text-stone-300 font-serif">Deck is Empty</p>
              <p className="text-xs text-stone-500 mt-1 max-w-xs">
                Select cards from the card catalog on the right to start building your deck (up to 3 each, max 40 total).
              </p>
            </div>
          ) : (
            deckEntries.map((entry, index) => {
              const max = maxCopies(entry.card.id);
              const isAtMaxCopies = entry.quantity >= max;
              // Where the dragged card would go: a line in the gap above this card, or below it for the last one
              const lineAbove = draggingFrom === 'deck' && deckDropIndex === index && !isNoMoveDrop(index);
              const lineBelow =
                draggingFrom === 'deck' &&
                index === deckEntries.length - 1 &&
                deckDropIndex === deckEntries.length &&
                !isNoMoveDrop(deckEntries.length);
 
              return (
                <div
                  key={`deck-card-${entry.card.id}`}
                  data-deck-row
                  draggable={true}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'deck-to-pool', cardId: entry.card.id }));
                    e.dataTransfer.effectAllowed = 'move';
                    setDraggingFrom('deck');
                    setDraggedCardId(entry.card.id);
                  }}
                  onDragEnd={handleGlobalDragEnd}
                  className={`relative flex items-center justify-between p-2 rounded-lg bg-stone-950/60 border border-stone-800 hover:border-sky-500/50 transition-colors group cursor-grab active:cursor-grabbing select-none ${
                    draggingFrom === 'deck' && draggedCardId === entry.card.id ? 'opacity-50' : ''
                  }`}
                  title="Drag up or down to reorder, or onto the catalog to remove"
                >
                  {/* Where it'll go if released: a line in the gap above (or below) this card */}
                  {lineAbove && (
                    <span aria-hidden className="pointer-events-none absolute -top-[5px] left-0 right-0 h-[3px] rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.9)]" />
                  )}
                  {lineBelow && (
                    <span aria-hidden className="pointer-events-none absolute -bottom-[5px] left-0 right-0 h-[3px] rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.9)]" />
                  )}
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <GripVertical className="w-3.5 h-3.5 text-stone-600 group-hover:text-stone-400 shrink-0 -mr-0.5" />
                    {/* Mini preview thumbnail */}
                    {/* (a face still loading turns over when it arrives, in front of the page: see CardThumbnail) */}
                    <div className="w-8 h-11 rounded overflow-hidden shrink-0 border border-stone-800 bg-stone-950 flex items-center justify-center has-[[data-flipping]]:overflow-visible has-[[data-flipping]]:bg-transparent has-[[data-flipping]]:border-transparent">
                      <CardThumbnail card={entry.card} />
                    </div>
                    <span
                      className={`w-6 h-6 rounded font-mono text-xs font-bold flex items-center justify-center shrink-0 border ${
                        isAtMaxCopies
                          ? 'bg-sky-500 text-stone-950 border-sky-300'
                          : 'bg-sky-950/80 text-sky-300 border-sky-700/80'
                      }`}
                      title={`${entry.quantity} / ${max} copies`}
                    >
                      {entry.quantity}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-sm font-bold text-stone-100 font-serif truncate group-hover:text-sky-300 transition-colors">
                          {entry.card.name}
                        </h4>
                        {isAtMaxCopies && (
                          <span className="text-[9px] font-mono text-sky-400 bg-sky-950/60 px-1 rounded uppercase">
                            Max {max}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-stone-400 font-mono">
                        <span className="text-rose-400">{entry.card.hp} HP</span>
                        <span>·</span>
                        <span className="text-sky-400">{entry.card.ap} AP</span>
                        <span>·</span>
                        <span className={`truncate ${entry.card.reinforce?.mode === 'fusion' ? '' : 'capitalize'}`} title={entry.card.reinforce?.mode === 'fusion' ? formatFusionRequirements(entry.card) : entry.card.reinforce?.mode === 'tribute' ? formatTributeRequirements(entry.card) : undefined}>
                          {entry.card.basic ? 'Basic' : entry.card.reinforce?.mode === 'fusion' ? formatFusionRequirements(entry.card) : entry.card.reinforce?.mode || 'Unit'}
                        </span>
                      </div>
                    </div>
                  </div>
 
                  {/* Counter & Action Buttons */}
                  <div className="flex items-center gap-1 shrink-0 ml-2">
                    <button
                      onClick={() => handleRemoveCard(entry.card.id)}
                      className="p-1.5 text-stone-400 hover:text-rose-400 hover:bg-stone-800 rounded transition-colors"
                      title="Decrease quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleAddCard(entry.card)}
                      disabled={isAtMaxCopies || isDeckFull}
                      className="p-1.5 text-stone-400 hover:text-emerald-400 disabled:opacity-30 disabled:hover:text-stone-400 hover:bg-stone-800 rounded transition-colors"
                      title={isAtMaxCopies ? `Max ${max} ${max === 1 ? 'copy' : 'copies'} reached` : isDeckFull ? "Deck full (40/40)" : "Increase quantity"}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDeleteCard(entry.card.id)}
                      className="p-1.5 text-stone-500 hover:text-rose-500 hover:bg-stone-800 rounded transition-colors ml-0.5"
                      title="Remove from deck"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
        )}
      </div>
 
      {/* ================= RIGHT COLUMN: CARD CATALOG POOL ================= */}
      <div
        onDragEnter={handlePoolDragEnter}
        onDragLeave={handlePoolDragLeave}
        onDragOver={handlePoolDragOver}
        onDrop={handlePoolDrop}
        className="flex-1 bg-stone-900/60 border border-stone-800 rounded-xl flex flex-col overflow-hidden shadow-xl relative"
      >
        {/* 50% transparency red overlay with REMOVE written across at the top when dragging card from deck to pool */}
        {draggingFrom === 'deck' && dragCounterPool > 0 && (
          <div className="absolute inset-0 z-50 bg-rose-600/50 backdrop-blur-[2px] flex flex-col items-center justify-start pt-8 sm:pt-12 pointer-events-none border-4 border-rose-500 border-dashed rounded-xl animate-in fade-in duration-150">
            <Trash2 className="w-14 h-14 text-white drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)] stroke-[3.5] animate-bounce mb-1" />
            <span className="text-5xl sm:text-6xl font-black text-white tracking-widest drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)] uppercase font-mono">
              REMOVE
            </span>
            <span className="text-xs font-mono font-bold text-white drop-shadow-md mt-1.5 bg-black/40 px-3.5 py-1 rounded-full">
              Drop here to remove from deck
            </span>
          </div>
        )}
 
        {/* Catalog Header with Search & Filters */}
        <div className="relative z-10 p-4 border-b border-stone-800 bg-stone-900 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <h3 className="font-serif font-bold text-lg text-stone-100 flex items-center gap-2">
              <span>Showing {catalogCards.length} Cards</span>
            </h3>
 
            {/* Controls Row: Search */}
            <div className="flex items-center gap-2.5">
              {/* Search box */}
              <div className="relative w-56">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Search catalog..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-stone-950 border border-stone-700 rounded text-xs text-stone-100 placeholder:text-stone-500 focus:outline-hidden focus:border-sky-400"
                />
              </div>
            </div>
          </div>
 
          {/* Class toggles: every class, by name; on shows the cards of that class or that require it (any class on
              counts), and with none on every card shows. One at a time, unless the switch under them allows several. The
              small tab under the middle of the row hides it. */}
          {isClassBarOpen && (
          <div className="flex flex-col gap-3">
          {/* Category Filter Chips (No tokens), in the order the cards are listed */}
          <div className="flex flex-wrap gap-1">
            {[
              { id: 'all', label: 'All Types' },
              { id: 'basic', label: 'Basic Units' },
              { id: 'promote', label: 'Promote' },
              { id: 'tribute', label: 'Tribute' },
              { id: 'fusion', label: 'Fusion' }
            ].map(cat => (
              <button
                key={cat.id}
                onClick={() => setCategoryFilter(cat.id as typeof categoryFilter)}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  categoryFilter === cat.id
                    ? 'bg-red-800 text-red-50 font-bold'
                    : 'bg-stone-800 text-stone-400 hover:text-stone-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
            <div className="flex flex-wrap items-center gap-x-1 gap-y-1 pt-1.5 border-t border-stone-800/80">
              {classOptions.map((cls) => {
                const on = classFilter.includes(cls.id);
                return (
                  <button
                    key={cls.id}
                    onClick={() => toggleClass(cls.id)}
                    aria-pressed={on}
                    title={`${on ? 'Hide' : 'Show only'} ${cls.label} cards (${cls.count})`}
                    className={`px-1 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                      on ? 'text-stone-50 bg-red-800/80' : 'text-stone-500 hover:text-stone-300'
                    }`}
                  >
                    {cls.label}
                  </button>
                );
              })}
            </div>
            {/* (a switch on its own line, so it doesn't read as another class) */}
            <button
              type="button"
              role="switch"
              aria-checked={allowManyClasses}
              onClick={toggleAllowManyClasses}
              title={allowManyClasses ? 'Choose one class at a time' : 'Choose several classes at once'}
              className="self-start flex items-center gap-2 text-[11px] text-stone-400 hover:text-stone-200 transition-colors cursor-pointer"
            >
              <span className={`relative w-7 h-4 rounded-full transition-colors ${allowManyClasses ? 'bg-sky-600' : 'bg-stone-700'}`}>
                <span
                  className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-stone-100 transition-transform ${
                    allowManyClasses ? 'translate-x-3' : ''
                  }`}
                />
              </span>
              Allow multiple selections
            </button>
          </div>
          )}
          {/* The tab says in red when the catalog isn't showing every card: a search hiding cards (whether this box is open
              or not), and a type or classes chosen while it's hidden */}
          {(() => {
            const searchApplied = searchHiddenCount > 0;
            const filtersHidden = !isClassBarOpen && filtersOn > 0;
            const warning =
              searchApplied && filtersHidden
                ? `Search and ${filtersOn === 1 ? 'filter' : 'filters'} applied`
                : searchApplied
                  ? 'Search applied'
                  : filtersHidden
                    ? `${filtersOn === 1 ? 'Filter' : 'Filters'} applied`
                    : null;
            return (
          <button
            onClick={() => setIsClassBarOpen((open) => !open)}
            title={
              isClassBarOpen
                ? 'Hide the filters'
                : filtersOn > 0
                  ? `Show the filters (filtering by ${[...(categoryFilter !== 'all' ? [categoryFilter] : []), ...classFilter].join(', ')})`
                  : 'Show the filters'
            }
            className={`absolute top-full left-1/2 -translate-x-1/2 z-10 px-3 py-0.5 rounded-b-md bg-stone-950/95 border border-t-0 transition-colors cursor-pointer flex items-center gap-1.5 ${
              warning
                ? 'border-red-600 text-red-400 hover:text-red-300'
                : 'border-stone-800 text-stone-400 hover:text-stone-100'
            }`}
          >
            {isClassBarOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            {warning && (
              <span className="text-[10px] font-mono font-bold uppercase tracking-wider whitespace-nowrap">{warning}</span>
            )}
          </button>
            );
          })()}
        </div>
 
        {/* Catalog Card Grid: each column is exactly one tile wide */}
        <div
          className="flex-1 min-h-0 p-4 overflow-y-auto grid justify-center auto-rows-max content-start gap-5 custom-scrollbar"
          style={{ gridTemplateColumns: `repeat(auto-fill, ${TILE_W}px)` }}
        >
          {catalogCards.map(card => {
            const currentInDeck = deckEntries.find(e => e.card.id === card.id)?.quantity || 0;
            const max = maxCopies(card.id);
            const isAtMax = currentInDeck >= max;
 
            return (
              /* Card image with a direct Add button */
              <div
                key={`cat-card-${card.id}`}
                draggable={true}
                onClick={() => touchCard(card.id)}
                onDragStart={(e) => {
                  touchCard(card.id);
                  e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'pool-to-deck', cardId: card.id }));
                  e.dataTransfer.effectAllowed = 'copy';
                  setDraggingFrom('pool');
                  setDraggedCardId(card.id);
                }}
                onDragEnd={handleGlobalDragEnd}
                className="relative rounded-xl overflow-hidden shadow-xl border border-stone-800 hover:border-sky-500/60 bg-stone-950 select-none flex flex-col transition-colors has-[[data-flipping]]:overflow-visible has-[[data-flipping]]:bg-transparent has-[[data-flipping]]:border-transparent has-[[data-flipping]]:shadow-none"
                title="Drag to deck to add, or click Add to Deck"
              >
                {/* Card preview image scaled to fit the tile (a face still loading turns over when it arrives, the tile going
                    clear meanwhile so it turns in front of the page: see CardThumbnail) */}
                <div className="w-full relative aspect-[5/7] bg-stone-950 flex items-center justify-center overflow-hidden has-[[data-flipping]]:overflow-visible has-[[data-flipping]]:bg-transparent">
                  <CardThumbnail card={card} />
                  {isNewCard(card.id) && (
                    <div className="absolute top-2.5 left-2.5 z-10 px-3 py-0.5 bg-red-700 text-amber-100 font-title text-xl rounded-lg shadow-lg border-2 border-amber-300 pointer-events-none">
                      New
                    </div>
                  )}
                  {/* Sleek corner pill showing current in deck when > 0 */}
                  {currentInDeck > 0 && (
                    <div className="absolute top-2.5 right-2.5 z-10 px-2.5 py-1 bg-sky-400 text-stone-950 font-mono font-bold text-xs rounded-full shadow-lg border border-sky-300 flex items-center gap-1 pointer-events-none">
                      <span>{currentInDeck} / {max} in deck</span>
                      {isAtMax && <span className="text-[10px] uppercase font-black">(Max)</span>}
                    </div>
                  )}
                </div>
 
                {/* Bottom Bar: the Add button (the card above already shows its name, stats and classes) */}
                <div className="p-3 bg-stone-900/90 border-t border-stone-800 rounded-b-xl flex items-center justify-end gap-2">
                  <button
                    onClick={() => handleAddCard(card)}
                    disabled={isAtMax || isDeckFull}
                    // (a disabled button swallows clicks: on a new card they go through to the card, so it still counts as clicked)
                    className={`px-3.5 py-2 bg-red-800 hover:bg-red-700 disabled:bg-stone-800 disabled:text-stone-500 disabled:cursor-not-allowed text-red-50 font-bold rounded-lg text-xs transition-colors flex items-center justify-center gap-1 shadow-md active:scale-95 cursor-pointer shrink-0 ${
                      isNewCard(card.id) ? 'disabled:pointer-events-none' : ''
                    }`}
                    title={
                      isAtMax
                        ? `Max ${max} ${max === 1 ? 'copy' : 'copies'} reached`
                        : isDeckFull
                        ? 'Deck full (40/40)'
                        : 'Add card to deck'
                    }
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAtMax ? `Max (${max})` : isDeckFull ? 'Deck Full' : 'Add'}</span>
                  </button>
                </div>
              </div>
            );
          })}

          {/* ================= STANDARD BOTTOM NOTICE ================= */}
          <footer className="col-span-full w-full border-t border-stone-800/80 bg-stone-900/90 py-3 px-6 text-center text-stone-400 leading-relaxed mt-4 rounded-xl">
            <div className="max-w-4xl mx-auto">
              {/* (the text is in src/data/copyrightNotice.ts, shared with the card gallery) */}
              <p className="font-serif text-stone-400" style={{ fontSize: '8pt', lineHeight: '1.45' }}>
                {COPYRIGHT_NOTICE}
              </p>
            </div>
          </footer>
        </div>
      </div>
 
      {/* ================= SAVED DECKS MODAL ================= */}
      {showSavedDecksModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-stone-900 border border-stone-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-800">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-sky-400" />
                <h3 className="font-serif font-bold text-lg text-stone-100">Saved Decks</h3>
              </div>
              <button
                onClick={() => setShowSavedDecksModal(false)}
                className="p-1 rounded-md text-stone-400 hover:text-stone-200 hover:bg-stone-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
 
            <div className="max-h-80 overflow-y-auto flex flex-col gap-2 custom-scrollbar">
              {savedDecksList.length === 0 ? (
                <div className="text-center py-8 text-stone-500 text-sm">
                  <BookmarkCheck className="w-8 h-8 mx-auto mb-2 opacity-30 text-sky-400" />
                  <p>No saved decks yet.</p>
                  <p className="text-xs text-stone-600 mt-1">
                    Click "Save Deck" in the deck header to store your creations in browser storage!
                  </p>
                </div>
              ) : (
                savedDecksList.map(deck => (
                  <div
                    key={deck.id}
                    onClick={() => handleLoadSavedDeck(deck)}
                    className="p-3.5 rounded-xl bg-stone-950/80 border border-stone-800 hover:border-sky-400/60 hover:bg-stone-950 transition-all flex items-center justify-between cursor-pointer group"
                  >
                    <div>
                      <h4 className="font-serif font-bold text-stone-100 group-hover:text-sky-400 transition-colors">
                        {deck.name}
                      </h4>
                      <p className="text-xs font-mono text-stone-400 mt-0.5">
                        {deck.cardCount} Cards · Saved {deck.updatedAt}
                      </p>
                    </div>
 
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 text-xs bg-sky-400/10 text-sky-400 border border-sky-400/30 rounded font-medium group-hover:bg-sky-400 group-hover:text-stone-950 transition-colors">
                        Load
                      </span>
                      <button
                        onClick={(e) => handleDeleteSavedDeck(deck.id, e)}
                        className="p-1.5 text-stone-500 hover:text-rose-400 hover:bg-stone-800 rounded transition-colors"
                        title="Delete saved deck"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
 
            <div className="pt-2 border-t border-stone-800 flex justify-end">
              <button
                onClick={() => setShowSavedDecksModal(false)}
                className="px-4 py-1.5 bg-stone-800 hover:bg-stone-700 text-stone-200 rounded-lg text-xs font-medium transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
 