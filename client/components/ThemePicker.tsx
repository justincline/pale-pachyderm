import { THEMES, type ThemeId } from '../../shared/types';

export default function ThemePicker({ value, onPick }: { value: ThemeId; onPick: (theme: ThemeId) => void }) {
  return (
    <div className="chips" role="group" aria-label="Theme">
      {THEMES.map((t) => (
        <button type="button" key={t.id} className={`theme-option${t.id === value ? ' selected' : ''}`}
          aria-pressed={t.id === value} onClick={() => onPick(t.id)}>
          {/* data-theme on the swatch gives it that theme's own colours. */}
          <span className="swatch" data-theme={t.id} aria-hidden />
          {t.emoji} {t.name}
        </button>
      ))}
    </div>
  );
}
